import crypto from 'crypto'
import os from 'os'
import path from 'path'
import fs from 'fs/promises'
import { getRawDb } from '../db'
import { readSetting } from '../ipc/helpers'
import { getAssetManager } from './asset-manager'
import { getFFmpeg } from './ffmpeg'
import { hydratePayloadMedia } from './media-persist'
import { SEED_AUDIO_LANGUAGES, SEED_AUDIO_MAX_PROMPT, SEED_AUDIO_MAX_REFERENCE_AUDIOS, normalizeSeedAudioLanguage } from './kie/seed-audio'

/*
 * Seed Audio 1.5 on BytePlus ModelArk, ByteDance's own API (no aggregator).
 * Docs (read 2026-12-10): docs.byteplus.com/en/docs/modelark/seed-audio-1-5,
 * /generate-audio-api and /model-pricing.
 *
 *   POST https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations
 *   Authorization: Bearer <ModelArk API key>
 *
 * The call is synchronous: there is no task id, the response carries the audio URLs (kept 24 h),
 * and video dubbing can take around 10 minutes. The task type comes from the `role` of the
 * content items: reference_audio / reference_image / reference_video (generate), separate_audio
 * (track separation) or dubbing_video (translation and dubbing).
 *
 * Price per minute of output (usage.duration_ms): text or audio/image references $0.15, with a
 * reference video $0.90, dubbing $0.60, separation $0.05 per output track.
 *
 * The ModelArk key is not the BytePlus Voice key used by Seed TTS 3.0 (byteplusApiKey).
 */

const ARK_BASE = 'https://ark.ap-southeast.bytepluses.com'
export const BYTEPLUS_SEED_AUDIO_MODEL = 'dola-seed-audio-1-5-261128'
/** Dubbing "typically takes around 10 minutes" (API reference) */
const REQUEST_TIMEOUT_MS = 20 * 60_000

export type BytePlusSeedAudioTask = 'generate' | 'separate' | 'dubbing'

/** USD per second of output, by task (per track on separation) */
export const BYTEPLUS_SEED_AUDIO_USD_PER_SECOND = {
  generate: 0.0025,
  generateWithVideo: 0.015,
  dubbing: 0.01,
  separate: 0.05 / 60,
}

export interface BytePlusSeedAudioMedia {
  /** Public URLs or data URIs */
  audios: string[]
  images: string[]
  /** Public URLs only */
  videos: string[]
}

function arkKey(): string {
  const key = readSetting('byteplusArkApiKey')
  if (!key) throw new Error('Falta la API key de BytePlus ModelArk en Providers.')
  return key
}

/** Request body of /contents/generations for a Seed Audio 1.5 payload (exported for offline checks) */
export function buildBytePlusSeedAudioBody(payload: any, media: BytePlusSeedAudioMedia): Record<string, any> {
  const requested = String(payload?.seedAudioTask || payload?.taskType || 'generate').toLowerCase()
  const task: BytePlusSeedAudioTask = requested === 'separate' || requested === 'dubbing' ? requested : 'generate'
  const prompt = String(payload?.prompt || payload?.text || '').trim()
  if (prompt.length > SEED_AUDIO_MAX_PROMPT) {
    throw new Error(`Seed Audio 1.5 acepta hasta ${SEED_AUDIO_MAX_PROMPT.toLocaleString('es')} caracteres en el prompt.`)
  }
  const format = String(payload?.outputFormat || '').toLowerCase()
  const body: Record<string, any> = {
    model: BYTEPLUS_SEED_AUDIO_MODEL,
    content: [],
    // The API defaults to wav; the app asks for mp3 unless told otherwise
    output_format: ['mp3', 'wav', 'ogg_opus'].includes(format) ? format : 'mp3',
  }
  const audioConfig: Record<string, number> = {}
  const sampleRate = Number(payload?.sampleRate)
  if ([8000, 16000, 24000, 32000, 44100, 48000].includes(sampleRate)) audioConfig.sample_rate = sampleRate
  const audioItem = (url: string, role: string) => ({ type: 'audio_url', audio_url: { url }, role })
  const videoItem = (url: string, role: string) => ({ type: 'video_url', video_url: { url }, role })

  if (task === 'dubbing') {
    if (!media.videos[0]) throw new Error('Seed Audio 1.5 (doblaje) requiere un video con voz en chino o inglés, como URL pública.')
    const language = normalizeSeedAudioLanguage(payload?.targetLanguage)
    if (!language) throw new Error(`Seed Audio 1.5 (doblaje) requiere un idioma de destino: ${SEED_AUDIO_LANGUAGES.join(', ')}.`)
    body.content.push(videoItem(media.videos[0], 'dubbing_video'))
    body.dubbing_config = {
      target_language: language,
      ...(['low', 'medium', 'high'].includes(payload?.dialogueEnhancement) ? { dialogue_enhancement: payload.dialogueEnhancement } : {}),
    }
    body.include = ['video_url']
  } else if (task === 'separate') {
    if (!media.audios[0]) throw new Error('Seed Audio 1.5 (separación) requiere un audio (MP3 o WAV, 2–360 s).')
    if (prompt) body.content.push({ type: 'text', text: prompt })
    body.content.push(audioItem(media.audios[0], 'separate_audio'))
  } else {
    if (!prompt) throw new Error('Seed Audio 1.5 requiere un prompt.')
    if (media.audios.length > SEED_AUDIO_MAX_REFERENCE_AUDIOS) {
      throw new Error(`Seed Audio 1.5 admite como máximo ${SEED_AUDIO_MAX_REFERENCE_AUDIOS} audios de referencia.`)
    }
    if (media.images.length && (media.audios.length || media.videos.length)) {
      throw new Error('Seed Audio 1.5 acepta una imagen de referencia o audios / video, no ambos.')
    }
    body.content.push({ type: 'text', text: prompt })
    for (const url of media.audios) body.content.push(audioItem(url, 'reference_audio'))
    if (media.videos[0]) body.content.push(videoItem(media.videos[0], 'reference_video'))
    // The docs name the role but do not show this item: shape assumed from the audio / video items
    if (media.images[0]) body.content.push({ type: 'image_url', image_url: { url: media.images[0] }, role: 'reference_image' })
    // speech_rate is -50..100; assumed to be a percentage over normal speed (0.5x..2x)
    const speed = Number(payload?.speed)
    if (Number.isFinite(speed) && speed > 0 && speed !== 1) audioConfig.speech_rate = Math.round(Math.min(100, Math.max(-50, (speed - 1) * 100)))
    const pitch = Number(payload?.pitch)
    if (Number.isFinite(pitch) && Math.round(pitch) !== 0) audioConfig.pitch_rate = Math.round(Math.min(12, Math.max(-12, pitch)))
  }
  if (Object.keys(audioConfig).length) body.audio_config = audioConfig
  return body
}

/** Attached media as the API takes it: audio and image as URL or data URI, video as public URL */
async function collectMedia(payload: any): Promise<BytePlusSeedAudioMedia> {
  await hydratePayloadMedia(payload)
  const toUrl = (ref: any, fallbackMime: string): string | null => {
    if (typeof ref?.url === 'string' && /^https?:/.test(ref.url)) return ref.url
    if (ref?.base64) return `data:${ref.mime || fallbackMime};base64,${ref.base64}`
    return null
  }
  const list = (refs: any, mime: string) => (Array.isArray(refs) ? refs : []).map((r: any) => toUrl(r, mime)).filter((u): u is string => !!u)
  const videos = (Array.isArray(payload.videoRefs) ? payload.videoRefs : []).map((r: any) => {
    if (typeof r?.url === 'string' && /^https?:/.test(r.url)) return r.url as string
    throw new Error('BytePlus solo acepta el video como URL pública (https): no se puede enviar un archivo local.')
  })
  const images = list(payload.imageRefs, 'image/png')
  if (!images.length && payload.imageBase64) images.push(`data:${payload.imageMime || 'image/png'};base64,${payload.imageBase64}`)
  return { audios: list(payload.audioRefs, 'audio/mpeg'), images, videos }
}

async function arkError(res: Response): Promise<Error> {
  let message = ''
  try {
    const text = await res.text()
    try {
      const j = JSON.parse(text)
      message = j?.error?.message || j?.message || text
    } catch { message = text }
  } catch {}
  if (res.status === 401) return new Error(`BytePlus ModelArk rechazó la API key: revísala en Providers${message ? ` (${message.slice(0, 200)})` : ''}`)
  return new Error(`BytePlus ModelArk (${res.status})${message ? `: ${message.slice(0, 300)}` : ''}`)
}

export interface BytePlusSeedAudioResult {
  assetIds: string[]
  durationSeconds: number | null
  estimatedUsd: number
}

/** Runs a Seed Audio 1.5 request on BytePlus and stores every output (tracks, dubbed video) in the library */
export async function generateBytePlusSeedAudio(payload: any): Promise<BytePlusSeedAudioResult> {
  const key = arkKey()
  const started = Date.now()
  const media = await collectMedia(payload)
  const body = buildBytePlusSeedAudioBody(payload, media)
  const res = await fetch(`${ARK_BASE}/api/v3/contents/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  if (!res.ok) throw await arkError(res)
  const json: any = await res.json()
  if (json?.error?.message) throw new Error(`BytePlus ModelArk: ${String(json.error.message).slice(0, 300)}`)

  const audios: any[] = Array.isArray(json?.content?.audios) ? json.content.audios.filter((a: any) => typeof a?.url === 'string') : []
  if (!audios.length) throw new Error('BytePlus ModelArk no devolvió audio.')
  const outputs: { kind: 'audio' | 'video'; url: string; stem?: string; description?: string }[] = audios.map((a) => ({
    kind: 'audio' as const, url: a.url, stem: a.type, description: a.description,
  }))
  if (typeof json?.content?.video_url === 'string') outputs.push({ kind: 'video', url: json.content.video_url })

  const elapsedMs = Date.now() - started
  const secs = Number((elapsedMs / 1000).toFixed(1))
  const billedSeconds = Number(json?.usage?.duration_ms) > 0 ? Number(json.usage.duration_ms) / 1000 : null
  const task = body.dubbing_config ? 'dubbing' : body.content.some((c: any) => c.role === 'separate_audio') ? 'separate' : 'generate'
  const rate = task === 'dubbing' ? BYTEPLUS_SEED_AUDIO_USD_PER_SECOND.dubbing
    : task === 'separate' ? BYTEPLUS_SEED_AUDIO_USD_PER_SECOND.separate
    : media.videos.length ? BYTEPLUS_SEED_AUDIO_USD_PER_SECOND.generateWithVideo
    : BYTEPLUS_SEED_AUDIO_USD_PER_SECOND.generate
  const estimatedUsd = Math.round((billedSeconds || 0) * rate * 10000) / 10000

  const db = getRawDb()
  const assetIds: string[] = []
  let durationSeconds: number | null = null
  for (const out of outputs) {
    const download = await fetch(out.url, { signal: AbortSignal.timeout(300_000) })
    if (!download.ok) throw new Error(`No se pudo descargar el resultado de BytePlus (${download.status})`)
    const ext = out.kind === 'video' ? '.mp4' : (path.extname(new URL(out.url).pathname) || `.${body.output_format === 'ogg_opus' ? 'ogg' : body.output_format}`)
    const tmp = path.join(os.tmpdir(), `openfield-seed-audio-${crypto.randomUUID()}${ext}`)
    await fs.writeFile(tmp, Buffer.from(await download.arrayBuffer()))
    try {
      const asset = await getAssetManager().importFile(tmp, out.kind)
      let duration: number | null = null
      try {
        const info = await getFFmpeg().probe((asset as any).localPath || asset.filePath)
        duration = info.duration > 0 ? Math.round(info.duration * 100) / 100 : null
      } catch {}
      if (out.kind === 'audio' && durationSeconds === null) durationSeconds = duration
      db.prepare(
        `UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = ?, credits_used = 0${duration ? ', duration = ?' : ''} WHERE id = ?`,
      ).run(
        String(payload?.prompt || ''),
        BYTEPLUS_SEED_AUDIO_MODEL,
        JSON.stringify({
          engine: 'byteplusark',
          provider: 'byteplusark',
          model: BYTEPLUS_SEED_AUDIO_MODEL,
          kind: task === 'separate' ? undefined : 'voice',
          seedAudioTask: task,
          outputFormat: body.output_format,
          ...(payload?.speed ? { speed: payload.speed } : {}),
          ...(payload?.targetLanguage ? { targetLanguage: payload.targetLanguage } : {}),
          ...(out.stem ? { stem: out.stem, stemDescription: out.description || '' } : {}),
          estimatedUsd,
          generationTimeSeconds: secs,
          generationTime: `${secs}s`,
          generationTimeMs: elapsedMs,
        }),
        'byteplusark',
        ...(duration ? [duration] : []),
        asset.id,
      )
      assetIds.push(asset.id)
    } finally {
      fs.unlink(tmp).catch(() => {})
    }
  }
  db.saveSync?.()
  return { assetIds, durationSeconds, estimatedUsd }
}

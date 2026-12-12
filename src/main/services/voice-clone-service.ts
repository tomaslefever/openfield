import crypto from 'crypto'
import os from 'os'
import path from 'path'
import fs from 'fs/promises'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { app } from 'electron'
import { getRawDb } from '../db'
import { readSetting } from '../ipc/helpers'
import { getAssetManager } from './asset-manager'
import { getFFmpeg } from './ffmpeg'
import { FalApiClient } from './fal'
import { ApimartApiClient } from './apimart'
import { VOICE_DEFAULTS, synthesizeSpeech } from './voice-service'
import { getActiveWorkspaceId } from './workspace-service'

/*
 * Voice cloning in Voice Studio → "Clonar voz". One reference clip (kept on disk next to the
 * database) and its transcript become a voice, then any text is spoken with it. Engines:
 *
 *   fal-qwen3        Qwen3-TTS 1.7B on fal.ai (the same model Voicebox runs locally)
 *                      1. fal-ai/qwen-3-tts/clone-voice/1.7b: clip + transcript → speaker embedding
 *                         (.safetensors hosted by fal, kept in embedding_url)
 *                      2. fal-ai/qwen-3-tts/text-to-speech/1.7b speaks with that embedding
 *   replicate-qwen3  Qwen3-TTS on Replicate (qwen/qwen3-tts, mode voice_clone): zero-shot, the
 *                    clip and transcript travel with every line, so there is no clone step to pay
 *   elevenlabs-ivc   ElevenLabs Instant Voice Cloning (/v1/voices/add): the clip becomes a voice
 *                    of the account (its voice_id is kept in embedding_url) and lines use the
 *                    normal ElevenLabs TTS. Needs a plan with instant cloning and a free voice slot.
 *   byteplus-seedtts3  ByteDance Seed TTS 3.0 on BytePlus (direct API, X-Api-Key):
 *                      1. POST /api/v3/tts/voice_clone registers the clip (10–60 s) as a speaker of
 *                         the account (its speaker_id is kept in embedding_url)
 *                      2. POST /api/v3/text-to-speech/{speaker_id}/streaming speaks with it (JSONL
 *                         with base64 audio chunks). The text may carry audio tags: [whispering]…
 *   apimart-seedaudio  ByteDance Seed Audio 1.5 on APIMart (POST /v1/audios/generations, task_type
 *                      generate): zero-shot, the clip (2–30 s, uploaded to /v1/uploads/audios) goes
 *                      in audio_urls and the prompt asks for "the voice in @音频1". Billed per second
 *                      of audio. APIMart also registers voices (/v1/audios/voices) but they expire
 *                      after 3 days, so the reference travels with every line instead.
 *
 * Generated lines land in the library as voice assets (model_used contains "text-to-speech" or
 * "elevenlabs:", so the Timeline treats them as voices for autoducking), like ElevenLabs lines.
 */

export const CLONE_MODEL = 'fal-ai/qwen-3-tts/clone-voice/1.7b'
export const TTS_MODEL = 'fal-ai/qwen-3-tts/text-to-speech/1.7b'
const REPLICATE_TTS_MODEL = 'qwen/qwen3-tts'
const TRANSCRIBE_MODEL = 'fal-ai/whisper'
const REPLICATE_WHISPER = 'openai/whisper'
const ELEVEN_BASE = 'https://api.elevenlabs.io'
const REPLICATE_BASE = 'https://api.replicate.com/v1'
const BYTEPLUS_BASE = 'https://voice.ap-southeast-1.bytepluses.com'
/** Seed TTS 3.0 model id on BytePlus; also the assets' model_used (contains "tts": a voice for the Timeline) */
export const SEED_TTS_MODEL = 'dola-seed-tts-3.0'

export type CloneEngineId = 'fal-qwen3' | 'replicate-qwen3' | 'elevenlabs-ivc' | 'byteplus-seedtts3' | 'apimart-seedaudio'
type CloneProvider = 'fal' | 'replicate' | 'elevenlabs' | 'byteplus' | 'apimart'
/** Seed Audio 1.5 model id on APIMart; also the assets' model_used */
export const APIMART_SEED_AUDIO_MODEL = 'seed-audio-1.5'

interface CloneEngineDef {
  id: CloneEngineId
  label: string
  provider: CloneProvider
  providerLabel: string
  /** TTS model id stored in cloned_voices.model and in the assets' model_used */
  ttsModel: string
  /** What cloning a voice costs once (0 when the engine has no clone step) */
  cloneUsd: number
  /** Estimated cost of the speech, per 1,000 characters */
  usdPer1kChars: number
  /** Price in words, for the model select */
  priceLabel: string
  /** Qwen3-TTS needs the exact transcript of the clip; ElevenLabs does not */
  needsTranscript: boolean
  /** Longest reference accepted */
  maxSeconds: number
  /** Shortest reference accepted (0 = no minimum) */
  minSeconds: number
  /** Length that clones best, in words for the UI */
  idealLength: string
  /** The engine reads audio tags such as [whispering] in the text */
  audioTags: boolean
  keySetting: string
  note: string
}

/*
 * Prices (read on the providers' pages 2026-11-29):
 *   fal: clone-voice/1.7b $0.0008 per minute of reference, text-to-speech/1.7b $0.09 per 1,000 chars.
 *   Replicate qwen/qwen3-tts: $0.02 per 1,000 input characters (official model), no clone step.
 *   ElevenLabs: instant cloning is included from the Starter plan; Multilingual v2/v3 speech is
 *   $0.08 per 1,000 characters at API rates (plans bill it as credits, 1 per character).
 *   BytePlus Seed TTS 3.0 (docs.byteplus.com/en/docs/byteplusvoice, read 2026-11-29): speech $20 per
 *   million characters pay-as-you-go (audio tags count, a Chinese character counts 2); a cloned voice
 *   is $2 once, charged on its first synthesis (activation gives 20,000 characters and 10 voices free).
 *   APIMart Seed Audio 1.5 (project notes of 2026-12-10, Gold tier): $0.15 per minute of generated
 *   audio, about $0.18 per 1,000 characters at ~14 characters per second; no clone step.
 * KIE and MachGen have no voice-cloning endpoint (their TTS only takes preset voices).
 * MiniMax voice cloning (fal / Replicate) is left out: $1.5–3 per clone and the voice expires
 * if unused for 7 days.
 */
export const CLONE_ENGINES: CloneEngineDef[] = [
  {
    id: 'fal-qwen3',
    label: 'Qwen3-TTS 1.7B',
    provider: 'fal',
    providerLabel: 'fal.ai',
    ttsModel: TTS_MODEL,
    cloneUsd: 0.001,
    usdPer1kChars: 0.09,
    priceLabel: 'clonar < $0.01 · $0.09 / 1.000 car.',
    needsTranscript: true,
    maxSeconds: 30,
    minSeconds: 0,
    idealLength: '5–20 s',
    audioTags: false,
    keySetting: 'falApiKey',
    note: 'Clona una vez (embedding en fal) y genera con él.',
  },
  {
    id: 'replicate-qwen3',
    label: 'Qwen3-TTS',
    provider: 'replicate',
    providerLabel: 'Replicate',
    ttsModel: REPLICATE_TTS_MODEL,
    cloneUsd: 0,
    usdPer1kChars: 0.02,
    priceLabel: 'clonar gratis · $0.02 / 1.000 car.',
    needsTranscript: true,
    maxSeconds: 30,
    minSeconds: 0,
    idealLength: '5–20 s',
    audioTags: false,
    keySetting: 'replicateApiKey',
    note: 'Sin paso de clonación: la referencia viaja con cada línea.',
  },
  {
    id: 'elevenlabs-ivc',
    label: 'Instant Voice Cloning',
    provider: 'elevenlabs',
    providerLabel: 'ElevenLabs',
    ttsModel: VOICE_DEFAULTS.model,
    cloneUsd: 0,
    usdPer1kChars: 0.08,
    priceLabel: 'clonar incluido en el plan · ~$0.08 / 1.000 car. (créditos)',
    needsTranscript: false,
    maxSeconds: 120,
    minSeconds: 0,
    idealLength: '30 s a 2 min',
    audioTags: false,
    keySetting: 'elevenlabsApiKey',
    note: 'Crea una voz en tu cuenta de ElevenLabs (usa un espacio de voz propia).',
  },
  {
    id: 'byteplus-seedtts3',
    label: 'Seed TTS 3.0',
    provider: 'byteplus',
    providerLabel: 'BytePlus',
    ttsModel: SEED_TTS_MODEL,
    cloneUsd: 2,
    usdPer1kChars: 0.02,
    priceLabel: 'voz $2 al primer uso · $0.02 / 1.000 car.',
    needsTranscript: false,
    maxSeconds: 60,
    minSeconds: 10,
    idealLength: '14–30 s',
    audioTags: true,
    keySetting: 'byteplusApiKey',
    note: 'Registra la voz en tu cuenta de BytePlus: cuesta $2 una vez, al generar la primera línea (al activar BytePlus trae 10 voces y 20.000 caracteres gratis). Acepta etiquetas como [whispering] o [laughs] en el texto y habla otros idiomas con la misma voz.',
  },
  {
    id: 'apimart-seedaudio',
    label: 'Seed Audio 1.5',
    provider: 'apimart',
    providerLabel: 'APIMart',
    ttsModel: APIMART_SEED_AUDIO_MODEL,
    cloneUsd: 0,
    usdPer1kChars: 0.18,
    priceLabel: 'clonar gratis · $0.15 / min de audio (~$0.18 / 1.000 car.)',
    needsTranscript: false,
    maxSeconds: 30,
    minSeconds: 2,
    idealLength: '10–30 s',
    audioTags: false,
    keySetting: 'apimartApiKey',
    note: 'Sin paso de clonación: la referencia viaja con cada línea. Se cobra por la duración del audio generado, no por caracteres.',
  },
]

const DEFAULT_ENGINE: CloneEngineId = 'fal-qwen3'

function engineDef(id?: string | null): CloneEngineDef {
  return CLONE_ENGINES.find((e) => e.id === id) || CLONE_ENGINES.find((e) => e.id === DEFAULT_ENGINE)!
}

/** Engine of a stored voice: rows from before engines existed are all fal Qwen3-TTS */
function engineOfRow(r: any): CloneEngineDef {
  if (r.provider === 'replicate') return engineDef('replicate-qwen3')
  if (r.provider === 'elevenlabs') return engineDef('elevenlabs-ivc')
  if (r.provider === 'byteplus') return engineDef('byteplus-seedtts3')
  if (r.provider === 'apimart') return engineDef('apimart-seedaudio')
  return engineDef('fal-qwen3')
}

/** fal list price of the TTS endpoint (kept for callers that predate per-engine prices) */
export const USD_PER_1K_CHARS = engineDef('fal-qwen3').usdPer1kChars

export const CLONE_LANGUAGES = ['Auto', 'Spanish', 'English', 'Portuguese', 'French', 'German', 'Italian', 'Japanese', 'Korean', 'Chinese', 'Russian'] as const
export const WHISPER_CODES: Record<string, string> = {
  Spanish: 'es', English: 'en', Portuguese: 'pt', French: 'fr', German: 'de', Italian: 'it',
  Japanese: 'ja', Korean: 'ko', Chinese: 'zh', Russian: 'ru',
}
/** fal accepts references up to 300 s; a short clean clip clones best */
const MAX_REFERENCE_BYTES = 25 * 1024 * 1024

export interface ClonedVoice {
  id: string
  name: string
  provider: string
  model: string
  engine: CloneEngineId
  engineLabel: string
  providerLabel: string
  usdPer1kChars: number
  /** fal voices can be cloned again from the stored reference when fal drops the embedding */
  canReclone: boolean
  /** The engine reads audio tags such as [whispering] and takes style instructions */
  audioTags: boolean
  language: string
  referenceText: string
  referenceSeconds: number | null
  hasEmbedding: boolean
  createdAt: number
  updatedAt: number
}

export interface AudioInput {
  base64: string
  mime?: string
  fileName?: string
}

function falKey(): string {
  const key = readSetting('falApiKey')
  if (!key) throw new Error('fal.ai API key not configured. Add it in Providers.')
  return key
}

export const hasFalKey = () => !!readSetting('falApiKey')

function replicateKey(): string {
  const key = readSetting('replicateApiKey')
  if (!key) throw new Error('Replicate API key not configured. Add it in Providers.')
  return key
}

function elevenKey(): string {
  const key = readSetting('elevenlabsApiKey')
  if (!key) throw new Error('ElevenLabs API key not configured. Add it in Providers.')
  return key
}

function byteplusKey(): string {
  const key = readSetting('byteplusApiKey')
  if (!key) throw new Error('Falta la API key de BytePlus en Providers.')
  return key
}

function apimartKey(): string {
  const key = readSetting('apimartApiKey')
  if (!key) throw new Error('Falta la API key de APIMart en Providers.')
  return key
}

const hasKey = (engine: CloneEngineDef) => !!readSetting(engine.keySetting)

/** Whether any clone engine has its provider key, i.e. the Clone tab can do something */
export const hasAnyCloneKey = () => CLONE_ENGINES.some(hasKey)

// ─── fal ───────────────────────────────────────────────────────────────────

/** fal's `detail` (string, validation list or object) as one line */
async function falErrorDetail(res: Response): Promise<string> {
  try {
    const j: any = await res.json()
    const d = j?.detail ?? j?.message ?? j
    return typeof d === 'string' ? d : Array.isArray(d) ? d.map((x: any) => x?.msg || JSON.stringify(x)).join('; ') : JSON.stringify(d)
  } catch {
    return ''
  }
}

/**
 * fal answers 403 both for a bad key and for an account it locked (no balance left: "User is
 * locked. Reason: Exhausted balance"). Say which, so the user tops up instead of re-entering the key.
 */
function falError(what: string, status: number, detail: string): Error {
  const locked = /exhausted balance|user is locked|insufficient (balance|credit)/i.test(detail)
  let message: string
  if (locked) {
    message = 'Tu saldo de fal.ai se agotó y fal bloqueó la cuenta. Recarga en fal.ai/dashboard/billing o elige otro modelo de clonación.'
  } else if ((status === 401 || status === 403) && !detail) {
    message = 'fal.ai rejected the API key'
  } else {
    message = `fal.ai ${what} (${status})${detail ? `: ${detail.slice(0, 400)}` : ''}`
  }
  const err: any = new Error(message)
  err.status = status
  err.falLocked = locked
  return err
}

/**
 * fetch whose network failures say who did not answer and why: Node reports them all as
 * "fetch failed" and keeps the reason (DNS, reset, timeout) in `cause`.
 */
async function netFetch(who: string, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (err: any) {
    const cause = err?.cause?.code || err?.cause?.message || err?.name || ''
    throw new Error(`${who} no respondió (${new URL(url).host}): ${err?.message || err}${cause ? ` · ${cause}` : ''}`)
  }
}

export async function falRun<T = any>(model: string, input: Record<string, any>, timeoutMs = 300_000): Promise<T> {
  const res = await netFetch('fal.ai', `https://fal.run/${model}`, {
    method: 'POST',
    headers: { Authorization: `Key ${falKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) throw falError(model, res.status, await falErrorDetail(res))
  return await res.json() as T
}

/**
 * Uploads a file to fal storage and returns its CDN URL. Some endpoints (Whisper) reject data URLs,
 * so references always travel this way.
 */
export async function uploadToFal(buffer: Buffer, mime: string, fileName: string): Promise<string> {
  let lastError: unknown
  for (const host of ['https://rest.fal.ai', 'https://rest.alpha.fal.ai']) {
    try {
      const init = await netFetch('fal.ai storage', `${host}/storage/upload/initiate?storage_type=fal-cdn-v3`, {
        method: 'POST',
        headers: { Authorization: `Key ${falKey()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content_type: mime, file_name: fileName }),
        signal: AbortSignal.timeout(30_000),
      })
      if (!init.ok) {
        const err = falError('storage', init.status, await falErrorDetail(init))
        // A locked account or a bad key fails the same on the other host
        if (init.status === 401 || init.status === 403) throw Object.assign(err, { final: true })
        throw err
      }
      const { upload_url: uploadUrl, file_url: fileUrl } = await init.json() as { upload_url?: string; file_url?: string }
      if (!uploadUrl || !fileUrl) throw new Error('fal.ai storage returned no upload URL')
      const put = await netFetch('fal.ai storage', uploadUrl, { method: 'PUT', headers: { 'Content-Type': mime }, body: new Uint8Array(buffer), signal: AbortSignal.timeout(120_000) })
      if (!put.ok) throw new Error(`fal.ai storage upload (${put.status})`)
      return fileUrl
    } catch (err: any) {
      if (err?.final) throw err
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not upload the audio to fal.ai')
}

// ─── Replicate ─────────────────────────────────────────────────────────────

async function replicateFetch(url: string, init: RequestInit = {}, timeoutMs = 60_000): Promise<any> {
  const res = await netFetch('Replicate', url.startsWith('http') ? url : `${REPLICATE_BASE}${url}`, {
    ...init,
    headers: { Authorization: `Bearer ${replicateKey()}`, ...(init.headers || {}) },
    signal: AbortSignal.timeout(timeoutMs),
  })
  const text = await res.text()
  let body: any = null
  try { body = text ? JSON.parse(text) : null } catch {}
  if (!res.ok) {
    const detail = String(body?.detail || body?.title || body?.error || text || '').slice(0, 400)
    let message: string
    if (res.status === 402 || /insufficient credit/i.test(detail)) {
      message = 'Tu saldo de Replicate se agotó. Recarga en replicate.com/account/billing o elige otro modelo de clonación.'
    } else if (res.status === 401) {
      message = 'Replicate rechazó la API key'
    } else {
      message = `Replicate (${res.status})${detail ? `: ${detail}` : ''}`
    }
    const err: any = new Error(message)
    err.status = res.status
    throw err
  }
  return body
}

/** Uploads a file to Replicate (files API) and returns the URL predictions accept */
async function uploadToReplicate(buffer: Buffer, mime: string, fileName: string): Promise<string> {
  const form = new FormData()
  form.append('content', new Blob([new Uint8Array(buffer)], { type: mime }), fileName)
  const file = await replicateFetch('/files', { method: 'POST', body: form }, 120_000)
  const url = file?.urls?.get
  if (!url) throw new Error('Replicate returned no file URL')
  return url
}

const whisperVersion: { id?: string } = {}

/**
 * Runs a Replicate prediction and returns its output. `model` is "owner/name" (official models
 * take no version) or "owner/name:version".
 */
async function replicateRun(model: string, input: Record<string, any>, timeoutMs = 300_000): Promise<any> {
  const [ref, version] = model.split(':')
  const created = await replicateFetch(version ? '/predictions' : `/models/${ref}/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'wait=60' },
    body: JSON.stringify(version ? { version, input } : { input }),
  }, 90_000)
  let p = created
  const deadline = Date.now() + timeoutMs
  while (p && !['succeeded', 'failed', 'canceled'].includes(p.status)) {
    if (Date.now() > deadline) {
      replicateFetch(`/predictions/${p.id}/cancel`, { method: 'POST' }).catch(() => {})
      throw new Error(`Replicate ${ref}: tardó más de ${Math.round(timeoutMs / 1000)} s`)
    }
    await new Promise((r) => setTimeout(r, 1500))
    p = await replicateFetch(`/predictions/${p.id}`)
  }
  if (p?.status !== 'succeeded') throw new Error(`Replicate ${ref}: ${String(p?.error || p?.status || 'falló').slice(0, 400)}`)
  return p.output
}

// ─── ElevenLabs ────────────────────────────────────────────────────────────

async function elevenError(res: Response): Promise<Error> {
  let status = ''
  let message = ''
  try {
    const j: any = await res.json()
    const d = j?.detail
    status = typeof d === 'object' ? String(d?.status || '') : ''
    message = typeof d === 'string' ? d : d?.message || ''
  } catch {}
  if (res.status === 401 && !/instant|clon/i.test(message + status)) return new Error('ElevenLabs rejected the API key')
  if (/voice_limit_reached|voice limit/i.test(status + message)) {
    return new Error('Tu cuenta de ElevenLabs no tiene espacios libres para voces propias: borra una en Diseñar voz o en ElevenLabs y vuelve a intentar.')
  }
  if (/instant|can_not_use|cannot_use|subscription|plan/i.test(status + message)) {
    return new Error('Tu plan de ElevenLabs no incluye clonación instantánea (desde el plan Starter).')
  }
  return new Error(`ElevenLabs (${res.status})${message ? `: ${message.slice(0, 300)}` : ''}`)
}

/** Instant Voice Cloning: the clip becomes a voice of the account; returns its voice_id */
async function elevenAddVoice(name: string, buffer: Buffer, mime: string, fileName: string): Promise<string> {
  const form = new FormData()
  form.append('name', name)
  form.append('description', 'Voz clonada en Openfield')
  form.append('files', new Blob([new Uint8Array(buffer)], { type: mime }), fileName)
  const res = await fetch(`${ELEVEN_BASE}/v1/voices/add`, {
    method: 'POST',
    headers: { 'xi-api-key': elevenKey() },
    body: form,
    signal: AbortSignal.timeout(120_000),
  })
  if (!res.ok) throw await elevenError(res)
  const j: any = await res.json()
  if (!j?.voice_id) throw new Error('ElevenLabs returned no voice id')
  return j.voice_id
}

async function elevenDeleteVoice(voiceId: string): Promise<void> {
  await fetch(`${ELEVEN_BASE}/v1/voices/${encodeURIComponent(voiceId)}`, {
    method: 'DELETE',
    headers: { 'xi-api-key': elevenKey() },
    signal: AbortSignal.timeout(30_000),
  }).catch(() => {})
}

// ─── BytePlus Seed TTS 3.0 ─────────────────────────────────────────────────

const execFileAsync = promisify(execFile)

/** Cloning language ids of the voice_clone API (Seed TTS 3.0 → Supported Languages) */
const BYTEPLUS_CLONE_LANGUAGE: Record<string, number> = {
  Chinese: 0, English: 1, Japanese: 2, Spanish: 3, Portuguese: 5, German: 6, French: 7, Korean: 8, Italian: 9, Russian: 12,
}

/**
 * Name of a post-paid custom voice. BytePlus wants [A-Za-z][A-Za-z0-9_-]{6,254}[A-Za-z0-9], no two-letter
 * prefix such as "es_", no reserved prefix (BV, S_, icl_…) and no reserved suffix (_bigtts, _tob…).
 */
export function newBytePlusSpeakerId(): string {
  return `openfield-${crypto.randomBytes(6).toString('hex')}`
}

async function byteplusError(res: Response, what: string): Promise<Error> {
  let message = ''
  let code = ''
  try {
    const raw = await res.text()
    try {
      const j: any = JSON.parse(raw)
      const e = j?.error && typeof j.error === 'object' ? j.error : j
      message = String(e?.message || e?.msg || j?.message || '')
      code = String(e?.code ?? j?.code ?? '')
    } catch {
      message = raw.slice(0, 300)
    }
  } catch {}
  if (res.status === 401) return new Error(`BytePlus rechazó la API key: revísala en Providers${message ? ` (${message.slice(0, 200)})` : ''}`)
  const logId = res.headers.get('x-tt-logid')
  return new Error(`BytePlus ${what} (${res.status}${code && code !== 'undefined' ? ` · ${code}` : ''})${message ? `: ${message.slice(0, 300)}` : ''}${logId ? ` [logid ${logId}]` : ''}`)
}

/** The reference as 24 kHz mono 16-bit WAV: the format BytePlus recommends (it takes no webm or flac) */
async function toMonoWav(file: string): Promise<Buffer> {
  const out = path.join(os.tmpdir(), `openfield-ref-${crypto.randomUUID()}.wav`)
  try {
    await execFileAsync(
      getFFmpeg().getBinaryPath(),
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '24000', '-c:a', 'pcm_s16le', out],
      { timeout: 60_000, windowsHide: true },
    )
    return await fs.readFile(out)
  } finally {
    fs.unlink(out).catch(() => {})
  }
}

/** Request body of voice_clone: a console voice id (S_…) when given, else a new post-paid custom voice */
export function bytePlusCloneBody(wav: Buffer, language: string, referenceText: string, speakerSlot?: string) {
  const lang = BYTEPLUS_CLONE_LANGUAGE[language]
  if (lang === undefined) throw new Error('Seed TTS necesita saber en qué idioma habla el audio de referencia: elige el idioma (no Automático).')
  const slot = (speakerSlot || '').trim()
  return {
    ...(slot ? { speaker_id: slot } : { speaker_id: 'custom_speaker_id', custom_speaker_id: newBytePlusSpeakerId() }),
    audio: { data: wav.toString('base64'), format: 'wav' },
    language: lang,
    ...(referenceText ? { extra_params: { prompt_text: referenceText } } : {}),
  }
}

/** Registers the clip as a voice of the BytePlus account; returns its speaker_id */
async function bytePlusRegisterVoice(refPath: string, referenceText: string, language: string, speakerSlot?: string): Promise<string> {
  const wav = await toMonoWav(refPath)
  const body = bytePlusCloneBody(wav, language, referenceText, speakerSlot)
  const res = await fetch(`${BYTEPLUS_BASE}/api/v3/tts/voice_clone`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Api-Key': byteplusKey(), 'X-Api-Request-Id': crypto.randomUUID() },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  })
  if (!res.ok) throw await byteplusError(res, 'no pudo registrar la voz')
  const j: any = await res.json().catch(() => null)
  if (!j?.speaker_id) throw new Error(`BytePlus no devolvió el id de la voz${j?.message ? `: ${j.message}` : ''}`)
  // 2 Success and 4 Active can speak; 0 NotFound means the registration did not take
  if (j.status === 0) throw new Error(`BytePlus no encontró la voz después de registrarla${j?.message ? `: ${j.message}` : ''}`)
  return String(j.speaker_id)
}

/**
 * Audio of a Seed TTS streaming response: JSON lines ("data:" SSE lines also accepted) whose
 * {"event":"audio","audio":"<base64>"} chunks join into one file; {"event":"error"} throws.
 */
export function parseSeedStream(raw: string): Buffer {
  const parts: Buffer[] = []
  const take = (ev: any) => {
    if (ev?.event === 'error' || (ev?.error && typeof ev.error === 'object')) {
      const e = ev.error || {}
      throw new Error(`BytePlus: ${e.message || e.msg || JSON.stringify(e).slice(0, 300)}`)
    }
    if (typeof ev?.audio === 'string' && ev.audio) parts.push(Buffer.from(ev.audio, 'base64'))
  }
  for (const line of raw.split(/\r?\n/)) {
    const s = line.replace(/^data:\s*/, '').trim()
    if (!s.startsWith('{')) continue
    let ev: any
    try { ev = JSON.parse(s) } catch { continue }
    take(ev)
  }
  // A single pretty-printed JSON instead of lines
  if (!parts.length && raw.trim().startsWith('{')) {
    try { take(JSON.parse(raw)) } catch (err: any) { if (/^BytePlus/.test(err?.message)) throw err }
  }
  if (!parts.length) throw new Error('BytePlus no devolvió audio')
  return Buffer.concat(parts)
}

/** Request body of the streaming TTS: language "auto" lets Seed TTS read it from the text */
export function seedSpeechBody(text: string, language: string, instructions?: string) {
  const style = (instructions || '').trim()
  return {
    text,
    model_id: SEED_TTS_MODEL,
    language_code: WHISPER_CODES[language] || 'auto',
    ...(style ? { voice_settings: { instructions: [style] } } : {}),
  }
}

/** File extension of the generated audio, from its first bytes (the API answers mp3 by default) */
function audioExt(buf: Buffer): string {
  const head = buf.subarray(0, 4).toString('latin1')
  if (head === 'RIFF') return '.wav'
  if (head === 'OggS') return '.ogg'
  if (head === 'fLaC') return '.flac'
  return '.mp3'
}

/** Seed TTS 3.0 line in a registered voice → audio bytes */
async function speakOnBytePlus(row: any, text: string, language: string, instructions?: string): Promise<Buffer> {
  if (!row.embeddingUrl) throw new Error(`La voz “${row.name}” no está registrada en BytePlus: bórrala y vuelve a crearla.`)
  const res = await fetch(`${BYTEPLUS_BASE}/api/v3/text-to-speech/${encodeURIComponent(row.embeddingUrl)}/streaming`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Api-Key': byteplusKey(), 'X-Request-Id': crypto.randomUUID() },
    body: JSON.stringify(seedSpeechBody(text, language, instructions)),
    signal: AbortSignal.timeout(300_000),
  })
  if (!res.ok) throw await byteplusError(res, 'no pudo generar el audio')
  return parseSeedStream(await res.text())
}

// ─── APIMart Seed Audio 1.5 ────────────────────────────────────────────────

const LANGUAGE_NAMES = new Set(['Spanish', 'English', 'Portuguese', 'French', 'German', 'Italian', 'Japanese', 'Korean', 'Chinese', 'Russian'])

/**
 * Prompt of a line: Seed Audio reads the words to speak between quotes and takes the voice from the
 * first reference audio (@音频1). Style, when given, leads the sentence.
 */
export function seedAudioClonePrompt(text: string, language: string, instructions?: string): string {
  const style = (instructions || '').trim().replace(/[.\s]+$/, '')
  const lang = LANGUAGE_NAMES.has(language) ? ` in ${language}` : ''
  const spoken = text.replace(/"/g, '”')
  return `${style ? `${style}. ` : ''}Use the voice in @音频1 to say${lang}: "${spoken}"`
}

/** Seed Audio 1.5 line with the stored reference as its voice → URL of the generated audio */
async function speakOnApimart(row: any, text: string, language: string, instructions?: string): Promise<string> {
  const client = new ApimartApiClient(apimartKey())
  // The upload takes MP3, WAV or M4A only: send the reference as WAV whatever it was recorded in
  const tmp = path.join(os.tmpdir(), `openfield-apimart-ref-${crypto.randomUUID()}.wav`)
  let referenceUrl: string
  try {
    await fs.writeFile(tmp, await toMonoWav(row.referencePath))
    referenceUrl = await client.uploadMedia(tmp, 'audio', 'audio/wav')
  } finally {
    fs.unlink(tmp).catch(() => {})
  }
  const submit = await client.generateAudio({
    model: APIMART_SEED_AUDIO_MODEL,
    task_type: 'generate',
    prompt: seedAudioClonePrompt(text, language, instructions),
    audio_urls: [referenceUrl],
    output_format: 'mp3',
  })
  const taskId = submit.data?.[0]?.task_id || submit.data?.[0]?.id || submit.task_id || submit.id
  if (!taskId) throw new Error(`APIMart no devolvió el id de la tarea${submit.error?.message ? `: ${submit.error.message}` : ''}`)
  const deadline = Date.now() + 600_000
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000))
    const st = await client.getTaskStatus(taskId)
    const data: any = st.data || st
    if (data?.status === 'completed') {
      const first = data.result?.audios?.[0]
      const url = typeof first === 'string' ? first : Array.isArray(first?.url) ? first.url[0] : first?.url || first?.items?.[0]?.url
      if (!url) throw new Error('APIMart terminó la tarea sin audio')
      return url
    }
    if (data?.status === 'failed' || data?.status === 'cancelled') {
      throw new Error(`APIMart Seed Audio: ${String(data?.error?.message || st.error?.message || data?.status).slice(0, 400)}`)
    }
    if (Date.now() > deadline) throw new Error('APIMart Seed Audio tardó más de 10 minutos')
  }
}

// ─── Engines available right now ───────────────────────────────────────────

export interface CloneEngineInfo {
  id: CloneEngineId
  label: string
  provider: CloneProvider
  providerLabel: string
  cloneUsd: number
  usdPer1kChars: number
  priceLabel: string
  needsTranscript: boolean
  maxSeconds: number
  minSeconds: number
  idealLength: string
  audioTags: boolean
  note: string
  available: boolean
  /** Why it cannot be used now (no key, no balance, plan without cloning…) */
  reason?: string
}

async function availability(engine: CloneEngineDef): Promise<string | undefined> {
  if (!hasKey(engine)) return `Falta la API key de ${engine.providerLabel} en Providers`
  try {
    if (engine.provider === 'fal') {
      const balance = await Promise.race([
        new FalApiClient(falKey()).getBalance(),
        new Promise<null>((r) => setTimeout(() => r(null), 8000)),
      ])
      if (balance != null && balance <= 0) return `Sin saldo en fal.ai ($${balance.toFixed(2)}): recarga en fal.ai/dashboard/billing`
    }
    if (engine.provider === 'apimart') {
      const balance: any = await Promise.race([
        new ApimartApiClient(apimartKey()).getBalance(),
        new Promise<null>((r) => setTimeout(() => r(null), 8000)),
      ])
      if (balance && typeof balance.remain_balance === 'number' && balance.remain_balance <= 0) return 'Sin saldo en APIMart: recarga en apimart.ai'
    }
    if (engine.provider === 'elevenlabs') {
      const res = await fetch(`${ELEVEN_BASE}/v1/user/subscription`, { headers: { 'xi-api-key': elevenKey() }, signal: AbortSignal.timeout(8000) })
      if (res.ok) {
        const s: any = await res.json()
        if (s?.can_use_instant_voice_cloning === false) return `Tu plan de ElevenLabs (${s?.tier || 'actual'}) no incluye clonación instantánea: desde Starter`
        if (typeof s?.voice_limit === 'number' && typeof s?.voice_slots_used === 'number' && s.voice_slots_used >= s.voice_limit) {
          return `Sin espacios para voces propias en ElevenLabs (${s.voice_slots_used}/${s.voice_limit}): libera uno en Diseñar voz`
        }
      }
    }
  } catch {
    // Offline or the check failed: let the clone itself report the problem
  }
  return undefined
}

/** Every engine that can clone, with its price and whether the user's accounts can use it now */
export async function listCloneEngines(): Promise<CloneEngineInfo[]> {
  return Promise.all(CLONE_ENGINES.map(async (e) => {
    const reason = await availability(e)
    return {
      id: e.id,
      label: e.label,
      provider: e.provider,
      providerLabel: e.providerLabel,
      cloneUsd: e.cloneUsd,
      usdPer1kChars: e.usdPer1kChars,
      priceLabel: e.priceLabel,
      needsTranscript: e.needsTranscript,
      maxSeconds: e.maxSeconds,
      minSeconds: e.minSeconds,
      idealLength: e.idealLength,
      audioTags: e.audioTags,
      note: e.note,
      available: !reason,
      ...(reason ? { reason } : {}),
    }
  }))
}

// ─── Stored voices ─────────────────────────────────────────────────────────

const voicesDir = () => path.join(app.getPath('userData'), 'cloned-voices')

const EXT_BY_MIME: Record<string, string> = {
  'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/wave': '.wav',
  'audio/webm': '.webm', 'audio/ogg': '.ogg', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/aac': '.aac', 'audio/flac': '.flac',
}
const MIME_BY_EXT: Record<string, string> = Object.fromEntries(Object.entries(EXT_BY_MIME).map(([m, e]) => [e, m]))

function normalizeAudio(input: AudioInput): { buffer: Buffer; mime: string; ext: string } {
  const b64 = (input.base64 || '').replace(/^data:[^;]+;base64,/, '')
  if (!b64) throw new Error('Reference audio is empty')
  const buffer = Buffer.from(b64, 'base64')
  if (buffer.length > MAX_REFERENCE_BYTES) throw new Error('Reference audio is too large: use a clip of 5-30 seconds')
  const nameExt = path.extname(input.fileName || '').toLowerCase()
  const mime = (input.mime && input.mime !== 'application/octet-stream' ? input.mime : MIME_BY_EXT[nameExt]) || 'audio/wav'
  const ext = EXT_BY_MIME[mime.split(';')[0]] || nameExt || '.wav'
  return { buffer, mime: mime.split(';')[0], ext }
}

const referenceFileName = (mime: string) => `reference${EXT_BY_MIME[mime] || '.wav'}`

function rowToVoice(r: any): ClonedVoice {
  const engine = engineOfRow(r)
  return {
    id: r.id,
    name: r.name,
    provider: r.provider,
    model: r.model,
    engine: engine.id,
    engineLabel: engine.label,
    providerLabel: engine.providerLabel,
    usdPer1kChars: engine.usdPer1kChars,
    canReclone: engine.provider === 'fal',
    audioTags: engine.audioTags,
    language: r.language || 'Auto',
    referenceText: r.referenceText,
    referenceSeconds: r.referenceSeconds ?? null,
    hasEmbedding: !!r.embeddingUrl,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

function getRow(id: string): any {
  const row = getRawDb().prepare('SELECT * FROM cloned_voices WHERE id = ?').get(id)
  if (!row) throw new Error(`Cloned voice '${id}' not found`)
  return row
}

export function listClonedVoices(): ClonedVoice[] {
  return (getRawDb().prepare('SELECT * FROM cloned_voices ORDER BY updated_at DESC').all() as any[]).map(rowToVoice)
}

export function getClonedVoice(id: string): ClonedVoice {
  return rowToVoice(getRow(id))
}

/** Whisper on Replicate, used when fal cannot transcribe (no key, or the account is locked) */
async function transcribeOnReplicate(buffer: Buffer, mime: string, code?: string): Promise<{ text: string; language?: string }> {
  if (!whisperVersion.id) {
    const model = await replicateFetch(`/models/${REPLICATE_WHISPER}`)
    whisperVersion.id = model?.latest_version?.id
    if (!whisperVersion.id) throw new Error('Replicate: no version of openai/whisper')
  }
  const out = await replicateRun(`${REPLICATE_WHISPER}:${whisperVersion.id}`, {
    audio: await uploadToReplicate(buffer, mime, referenceFileName(mime)),
    transcription: 'plain text',
    language: code || 'auto',
  })
  return { text: String(out?.transcription || ''), language: out?.detected_language || undefined }
}

/** Transcript of a reference clip (fal Whisper, or Whisper on Replicate), to prefill the reference text */
export async function transcribeReference(input: AudioInput & { language?: string }): Promise<{ text: string; language?: string }> {
  const { buffer, mime } = normalizeAudio(input)
  const code = input.language ? WHISPER_CODES[input.language] : undefined
  const canReplicate = !!readSetting('replicateApiKey')
  let res: { text: string; language?: string }
  if (hasFalKey()) {
    try {
      const out = await falRun<{ text?: string; inferred_languages?: string[] }>(TRANSCRIBE_MODEL, {
        audio_url: await uploadToFal(buffer, mime, referenceFileName(mime)),
        task: 'transcribe',
        chunk_level: 'none',
        ...(code ? { language: code } : {}),
      })
      res = { text: out.text || '', language: out.inferred_languages?.[0] }
    } catch (err: any) {
      // fal locked (no balance), down or unreachable: Whisper on Replicate reads the clip just as well
      if (!canReplicate) throw err
      res = await transcribeOnReplicate(buffer, mime, code)
    }
  } else if (canReplicate) {
    res = await transcribeOnReplicate(buffer, mime, code)
  } else {
    throw new Error('Para transcribir hace falta la API key de fal.ai o de Replicate en Providers. También puedes escribir la transcripción a mano.')
  }
  const text = (res.text || '').replace(/\s+/g, ' ').trim()
  if (!text) throw new Error('No speech found in the reference audio')
  return { text, language: res.language }
}

async function cloneEmbedding(buffer: Buffer, mime: string, referenceText: string): Promise<string> {
  const res = await falRun<{ speaker_embedding?: { url?: string } }>(CLONE_MODEL, {
    audio_url: await uploadToFal(buffer, mime, referenceFileName(mime)),
    reference_text: referenceText,
  })
  const url = res.speaker_embedding?.url
  if (!url) throw new Error('fal.ai returned no speaker embedding')
  return url
}

async function probeSeconds(file: string): Promise<number | null> {
  try {
    const info = await getFFmpeg().probe(file)
    return info.duration > 0 ? Math.round(info.duration * 100) / 100 : null
  } catch {
    return null
  }
}

/** Longest reference accepted by Qwen3-TTS: it clones best from 5–20 s of clean speech */
export const MAX_REFERENCE_SECONDS = 30
/**
 * Below this many characters per second the transcript cannot cover the whole clip (speech runs at
 * ~12–16). A transcript that leaves part of the audio out makes Qwen3-TTS babble instead of speaking.
 */
const MIN_CHARS_PER_SECOND = 7

function checkReference(seconds: number | null, referenceText: string, engine: CloneEngineDef) {
  if (!seconds) return
  if (seconds > engine.maxSeconds) {
    throw new Error(`El audio de referencia dura ${seconds.toFixed(1)} s: recórtalo a ${engine.idealLength} de voz limpia (máximo ${engine.maxSeconds} s).`)
  }
  if (engine.minSeconds && seconds < engine.minSeconds) {
    throw new Error(`El audio de referencia dura ${seconds.toFixed(1)} s: ${engine.label} necesita al menos ${engine.minSeconds} s de voz (ideal ${engine.idealLength}).`)
  }
  if (!engine.needsTranscript) return
  const cps = referenceText.replace(/\s+/g, ' ').length / seconds
  if (cps < MIN_CHARS_PER_SECOND) {
    throw new Error(`La transcripción parece incompleta: el audio dura ${seconds.toFixed(1)} s y el texto solo cubre una parte. Escribe todo lo que se dice o usa "Transcribir automáticamente"; si sobra audio, recórtalo.`)
  }
}

/**
 * Codec tokens to allow for a line. Qwen3-TTS runs at 12 tokens per second and fal's default of
 * 200 cuts speech at ~16 s; allow about twice the expected length (speech ~14 chars/s).
 */
function maxTokensFor(text: string): number {
  const expectedSeconds = text.length / 14
  return Math.max(200, Math.min(4096, Math.ceil(expectedSeconds * 2 * 12) + 60))
}

/** Saves the reference clip, clones it with the chosen engine and stores the voice */
export async function createClonedVoice(input: AudioInput & {
  name: string
  referenceText?: string
  language?: string
  engine?: string
  /** BytePlus only: a voice id bought in the console (S_…) to train, instead of a new post-paid voice */
  speakerSlot?: string
}): Promise<ClonedVoice> {
  const engine = engineDef(input.engine)
  const name = (input.name || '').trim()
  const referenceText = (input.referenceText || '').trim()
  if (!name) throw new Error('Give the voice a name')
  if (engine.needsTranscript && !referenceText) throw new Error('The transcript of the reference audio is required')
  if (!hasKey(engine)) throw new Error(`Falta la API key de ${engine.providerLabel} en Providers`)
  const { buffer, mime, ext } = normalizeAudio(input)

  const id = crypto.randomUUID()
  await fs.mkdir(voicesDir(), { recursive: true })
  const refPath = path.join(voicesDir(), `${id}${ext}`)
  await fs.writeFile(refPath, buffer)
  try {
    const seconds = await probeSeconds(refPath)
    checkReference(seconds, referenceText, engine)
    // fal: speaker embedding URL · ElevenLabs: voice_id of the account · BytePlus: speaker_id of the
    // account · Replicate: nothing (zero-shot)
    let handle: string | null = null
    if (engine.provider === 'fal') handle = await cloneEmbedding(buffer, mime, referenceText)
    else if (engine.provider === 'elevenlabs') handle = await elevenAddVoice(name, buffer, mime, referenceFileName(mime))
    else if (engine.provider === 'byteplus') handle = await bytePlusRegisterVoice(refPath, referenceText, input.language || 'Spanish', input.speakerSlot)
    const now = Date.now()
    const db = getRawDb()
    db.prepare(
      `INSERT INTO cloned_voices (id, name, provider, model, language, reference_path, reference_mime, reference_text, reference_seconds, embedding_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, name, engine.provider, engine.ttsModel, input.language || 'Spanish', refPath, mime, referenceText, seconds, handle, now, now)
    db.saveSync?.()
    return getClonedVoice(id)
  } catch (err) {
    await fs.unlink(refPath).catch(() => {})
    throw err
  }
}

export function updateClonedVoice(id: string, patch: { name?: string; language?: string }): ClonedVoice {
  const row = getRow(id)
  const name = patch.name !== undefined ? patch.name.trim() : row.name
  if (!name) throw new Error('Give the voice a name')
  const language = patch.language || row.language
  const db = getRawDb()
  db.prepare('UPDATE cloned_voices SET name = ?, language = ?, updated_at = ? WHERE id = ?').run(name, language, Date.now(), id)
  db.saveSync?.()
  return getClonedVoice(id)
}

export async function deleteClonedVoice(id: string): Promise<void> {
  const row = getRow(id)
  const db = getRawDb()
  db.prepare('DELETE FROM cloned_voices WHERE id = ?').run(id)
  db.saveSync?.()
  await fs.unlink(row.referencePath).catch(() => {})
  // An ElevenLabs clone takes up one of the plan's voice slots: free it with the voice
  if (row.provider === 'elevenlabs' && row.embeddingUrl && readSetting('elevenlabsApiKey')) await elevenDeleteVoice(row.embeddingUrl)
}

/**
 * Every line generated with a cloned voice in the active workspace, newest first. The Clone tab
 * lists and filters them by voice, model and provider (they carry mode "cloned-voice").
 */
export function listClonedGenerations(limit = 500): any[] {
  const ws = getActiveWorkspaceId()
  const scoped = ws !== 'all'
  return getRawDb().prepare(
    `SELECT * FROM assets WHERE type = 'audio' AND parameters LIKE ? AND (is_archived = 0 OR is_archived IS NULL)${scoped ? ' AND workspace_id = ?' : ''} ORDER BY created_at DESC LIMIT ?`,
  ).all('%"mode":"cloned-voice"%', ...(scoped ? [ws] : []), limit) as any[]
}

/** The stored reference clip, for listening in the UI */
export async function readReference(id: string): Promise<{ base64: string; mime: string }> {
  const row = getRow(id)
  const buffer = await fs.readFile(row.referencePath)
  return { base64: buffer.toString('base64'), mime: row.referenceMime || 'audio/wav' }
}

/** Clones the stored reference again (new embedding), e.g. when fal no longer serves the old one */
export async function recloneVoice(id: string): Promise<string> {
  const row = getRow(id)
  if (engineOfRow(row).provider !== 'fal') throw new Error('Solo las voces de fal.ai se vuelven a clonar: esta voz no guarda un embedding.')
  const buffer = await fs.readFile(row.referencePath)
  const url = await cloneEmbedding(buffer, row.referenceMime || 'audio/wav', row.referenceText)
  const db = getRawDb()
  db.prepare('UPDATE cloned_voices SET embedding_url = ?, updated_at = ? WHERE id = ?').run(url, Date.now(), id)
  db.saveSync?.()
  return url
}

export interface ClonedSpeechResult {
  assetId: string
  durationSeconds: number | null
  characters: number
  estimatedUsd: number
  generationSeconds: number
}

/** fal Qwen3-TTS line → URL of the generated audio */
async function speakOnFal(row: any, text: string, language: string): Promise<string> {
  const speak = (embeddingUrl: string) => falRun<{ audio?: { url?: string; content_type?: string } | string }>(TTS_MODEL, {
    text,
    language,
    speaker_voice_embedding_file_url: embeddingUrl,
    reference_text: row.referenceText,
    max_new_tokens: maxTokensFor(text),
  })

  let embeddingUrl: string = row.embeddingUrl || await recloneVoice(row.id)
  let res
  try {
    res = await speak(embeddingUrl)
  } catch (err: any) {
    // The hosted embedding can expire: clone the stored reference again and retry once
    const status = Number(err?.status)
    if (!(status >= 400 && status < 500) || status === 401 || status === 403) throw err
    embeddingUrl = await recloneVoice(row.id)
    res = await speak(embeddingUrl)
  }
  const audio = res.audio
  const url = typeof audio === 'string' ? audio : audio?.url
  if (!url) throw new Error('fal.ai returned no audio')
  return url
}

/** Replicate Qwen3-TTS (voice_clone mode) line → URL of the generated audio */
async function speakOnReplicate(row: any, text: string, language: string): Promise<string> {
  const buffer = await fs.readFile(row.referencePath)
  const mime = row.referenceMime || 'audio/wav'
  const out = await replicateRun(REPLICATE_TTS_MODEL, {
    text,
    mode: 'voice_clone',
    language: language === 'Auto' ? 'auto' : language,
    reference_audio: await uploadToReplicate(buffer, mime, referenceFileName(mime)),
    reference_text: row.referenceText,
  })
  const url = typeof out === 'string' ? out : Array.isArray(out) ? out[0] : out?.audio || out?.url
  if (!url) throw new Error('Replicate returned no audio')
  return url
}

/** One line in a cloned voice → audio asset in the library. `name` becomes the asset's file name. */
export async function synthesizeClonedSpeech(input: {
  voiceId: string
  text: string
  language?: string
  name?: string
  source?: 'voice-studio' | 'mcp'
  /** Seed TTS 3.0 only: how to say it, e.g. "Warm and natural" (voice_settings.instructions) */
  instructions?: string
  /** ElevenLabs voices only: the TTS model that speaks the line (default VOICE_DEFAULTS.model) */
  model?: string
}): Promise<ClonedSpeechResult> {
  const started = Date.now()
  const text = (input.text || '').trim()
  if (!text) throw new Error('Text is required')
  const row = getRow(input.voiceId)
  const engine = engineOfRow(row)
  const language = input.language || row.language || 'Auto'
  // Voices saved before this check existed may babble: say so instead of charging for noise
  try {
    checkReference(row.referenceSeconds ?? null, row.referenceText, engine)
  } catch (err: any) {
    throw new Error(`La voz “${row.name}” no está bien clonada. ${err.message} Bórrala y vuelve a crearla.`)
  }
  const estimatedUsd = Math.round((text.length / 1000) * engine.usdPer1kChars * 10000) / 10000
  const instructions = engine.provider === 'byteplus' || engine.provider === 'apimart' ? (input.instructions || '').trim() : ''
  const meta = {
    kind: 'voice',
    mode: 'cloned-voice',
    cloneEngine: engine.id,
    clonedVoiceId: row.id,
    clonedVoiceName: row.name,
    voiceName: row.name,
    language,
    source: input.source || 'voice-studio',
    estimatedUsd,
    ...(instructions ? { instructions } : {}),
  }

  if (engine.provider === 'elevenlabs') {
    if (!row.embeddingUrl) throw new Error(`La voz “${row.name}” no tiene voz de ElevenLabs: bórrala y vuelve a crearla.`)
    const r = await synthesizeSpeech({
      text,
      voiceId: row.embeddingUrl,
      languageCode: WHISPER_CODES[language],
      settings: input.model?.trim() ? { ...VOICE_DEFAULTS, model: input.model.trim() } : VOICE_DEFAULTS,
      name: input.name,
    })
    // Tag the line as this cloned voice so the Clone panel lists it
    const db = getRawDb()
    const asset = db.prepare('SELECT parameters FROM assets WHERE id = ?').get(r.assetId) as any
    let params: any = {}
    try { params = JSON.parse(asset?.parameters || '{}') } catch {}
    db.prepare('UPDATE assets SET parameters = ? WHERE id = ?').run(JSON.stringify({ ...params, ...meta }), r.assetId)
    db.saveSync?.()
    return { assetId: r.assetId, durationSeconds: r.durationSeconds, characters: text.length, estimatedUsd, generationSeconds: r.generationSeconds }
  }

  let buffer: Buffer
  let ext: string
  if (engine.provider === 'byteplus') {
    // Seed TTS streams the audio itself (base64 chunks), there is no file URL to download
    buffer = await speakOnBytePlus(row, text, language, instructions)
    ext = audioExt(buffer)
  } else {
    const url = engine.provider === 'replicate' ? await speakOnReplicate(row, text, language)
      : engine.provider === 'apimart' ? await speakOnApimart(row, text, language, instructions)
      : await speakOnFal(row, text, language)
    // The line is already paid for when it gets here: a dropped connection must not lose it
    let got: Buffer | null = null
    let lastErr: any = null
    for (let attempt = 0; attempt < 4 && !got; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 2000 * attempt))
      try {
        const download = await netFetch(`${engine.providerLabel} (descarga del audio)`, url, {
          // Replicate's file URLs need the key; its CDN and fal's do not mind it missing
          ...(url.startsWith(REPLICATE_BASE) ? { headers: { Authorization: `Bearer ${replicateKey()}` } } : {}),
          signal: AbortSignal.timeout(120_000),
        })
        if (!download.ok) {
          lastErr = new Error(`Could not download the generated audio (${download.status})`)
          if (download.status < 500 && download.status !== 429) break
          continue
        }
        got = Buffer.from(await download.arrayBuffer())
      } catch (err) {
        lastErr = err
      }
    }
    if (!got) throw lastErr || new Error('Could not download the generated audio')
    buffer = got
    ext = path.extname(new URL(url).pathname) || '.mp3'
  }

  const tmp = path.join(os.tmpdir(), `openfield-clone-${crypto.randomUUID()}${ext}`)
  await fs.writeFile(tmp, buffer)
  try {
    const asset = await getAssetManager().importFile(tmp, 'audio')
    const duration = await probeSeconds((asset as any).localPath || asset.filePath)
    const elapsedMs = Date.now() - started
    const secs = Number((elapsedMs / 1000).toFixed(1))
    const fileName = input.name ? (path.extname(input.name) ? input.name : `${input.name}${ext}`) : undefined
    // The Timeline treats a model_used containing "tts" as a voice (autoducking)
    const modelUsed = engine.provider === 'replicate' ? REPLICATE_TTS_MODEL
      : engine.provider === 'byteplus' ? SEED_TTS_MODEL
      : engine.provider === 'apimart' ? `apimart/${APIMART_SEED_AUDIO_MODEL}`
      : TTS_MODEL
    const db = getRawDb()
    db.prepare(
      `UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = ?, credits_used = 0${duration ? ', duration = ?' : ''}${fileName ? ', file_name = ?' : ''} WHERE id = ?`,
    ).run(
      text,
      modelUsed,
      JSON.stringify({
        engine: engine.provider,
        provider: engine.provider,
        model: engine.ttsModel,
        ...meta,
        generationTimeSeconds: secs,
        generationTime: `${secs}s`,
        generationTimeMs: elapsedMs,
      }),
      engine.provider,
      ...(duration ? [duration] : []),
      ...(fileName ? [fileName] : []),
      asset.id,
    )
    db.saveSync?.()
    return { assetId: asset.id, durationSeconds: duration, characters: text.length, estimatedUsd, generationSeconds: secs }
  } finally {
    fs.unlink(tmp).catch(() => {})
  }
}

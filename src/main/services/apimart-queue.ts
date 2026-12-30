import { EventEmitter } from 'events'
import * as crypto from 'crypto'
import * as fs from 'fs/promises'
import * as syncFs from 'fs'
import { getRawDb } from '../db'
import { getActiveWorkspaceId, workspaceAssetSubDir, getTaskWorkspace } from './workspace-service'
import { ensurePlayableVideo } from './asset-manager'
import { attachTaskNotifications } from './task-notifications'
import { redactPayload } from './payload-redact'
import { persistMediaToAssets } from './media-persist'
import { ApimartApiClient, getApimartModel, APIMART_MODE_SUFFIX_RE, type ApimartTaskStatusResponse, type ApimartModelDef } from './apimart'
import { registerRecoverableProvider, readApiKey, RemoteJobFailedError, forgetFailedJob, markPlaceholderFailed, canAutoResume, type RecoverableQueue, type RemoteTaskStatus } from './task-recovery'
import { resolveAssetFileForUpload, prepareUploadFile } from './asset-file'
import { updateDraftAssetFlags, releaseDraftOfFinal } from './draft-final'
import { SEED_AUDIO_LANGUAGES, SEED_AUDIO_MAX_PROMPT, SEED_AUDIO_MAX_REFERENCE_AUDIOS, normalizeSeedAudioLanguage } from './kie/seed-audio'
import { pixverseV7Prompt } from './pixverse-v7'

const POLL_INTERVAL_MS = 2000
const MAX_RETRIES = 3

function logRun(raw: any, taskId: string, step: string, message: string, payload?: any, level = 'info', workspaceId?: string) {
  try {
    const ws = workspaceId || getTaskWorkspace(taskId)
    raw.prepare('INSERT INTO run_logs (id, task_id, step, level, message, payload, workspace_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(crypto.randomUUID(), taskId, step, level, message, payload ? JSON.stringify(redactPayload(payload)) : null, ws, Date.now())
  } catch {}
}

/** Recorded costs are stored as credits, 200 per dollar (CREDITS_PER_DOLLAR in the renderer). */
const CREDITS_PER_DOLLAR = 200
const COST_BACKFILL_DAYS = 7
const COST_BACKFILL_MAX = 300

/**
 * What APIMart charged for a finished task, as credits. The status response carries it as `cost`,
 * in the dollars of the account balance (docs.apimart.ai/en/api-reference/tasks/status), so
 * reference images and token settlement are already in it. Null when the response has none.
 */
function apimartTaskCostCredits(statusRes: ApimartTaskStatusResponse | null | undefined): number | null {
  const data: any = statusRes?.data || statusRes
  const dollars = Number(data?.cost)
  if (data?.cost == null || !Number.isFinite(dollars) || dollars <= 0) return null
  return Math.round(dollars * CREDITS_PER_DOLLAR * 10000) / 10000
}

/** Both figures as APIMart sent them, kept in the log so the unit can be checked against the balance. */
function apimartRawCost(statusRes: ApimartTaskStatusResponse | null | undefined): { cost: unknown; credits_cost: unknown } {
  const data: any = statusRes?.data || statusRes
  return { cost: data?.cost ?? null, credits_cost: data?.credits_cost ?? null }
}

const HTTP_RE = /^https?:\/\//i

function clampInt(value: any, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function hasAny(payload: any, keys: string[]): boolean {
  return keys.some((k) => !!payload?.[k])
}

/**
 * APIMart Seedance 2.5 documents its media tags as @图片1 / @视频1 / @音频1 (English aliases
 * "may" work). The composer writes @image1 / @video1 / @audio1; send the documented form.
 */
function seedancePromptTags(prompt: string): string {
  return prompt
    .replace(/@image[_ ]?(\d+)/gi, '@图片$1')
    .replace(/@video[_ ]?(\d+)/gi, '@视频$1')
    .replace(/@audio[_ ]?(\d+)/gi, '@音频$1')
}

/** The catalog spelling of the requested resolution (case-insensitive), else `fallback`. */
function pickResolution(modelDef: ApimartModelDef, requested: string, fallback?: string): string {
  const list = modelDef.resolutions || []
  return list.find((r) => r.toLowerCase() === requested.toLowerCase()) || fallback || list[0] || requested
}

/** The composer's sound switch (sent for every video), else the model's documented default. */
function wantsAudio(payload: any, fallback: boolean): boolean {
  if (payload?.sound != null) return Boolean(payload.sound)
  if (payload?.audio != null) return Boolean(payload.audio)
  return fallback
}

/** A seed the API accepts (0..max), else undefined. */
function validSeed(payload: any, max = 2147483647): number | undefined {
  if (payload?.seed == null || payload.seed === '') return undefined
  const seed = Math.round(Number(payload.seed))
  return Number.isFinite(seed) && seed >= 0 && seed <= max ? seed : undefined
}

/** @image1 / @video1 / @audio1 (composer tags) → the form a model documents. */
function retagPrompt(prompt: string, tags: { image?: (n: string) => string; video?: (n: string) => string; audio?: (n: string) => string }): string {
  let out = prompt
  if (tags.image) out = out.replace(/@image[_ ]?(\d+)/gi, (_, n) => tags.image!(n))
  if (tags.video) out = out.replace(/@video[_ ]?(\d+)/gi, (_, n) => tags.video!(n))
  if (tags.audio) out = out.replace(/@audio[_ ]?(\d+)/gi, (_, n) => tags.audio!(n))
  return out
}

const FIRST_FRAME_KEYS = ['firstFrameUrl', 'firstFrameBase64', 'firstFrameAssetId']
const LAST_FRAME_KEYS = ['lastFrameUrl', 'lastFrameBase64', 'lastFrameAssetId']

/** Media for the per-model builders: images are uploaded to APIMart, video/audio must be public URLs. */
interface ApimartMedia {
  firstFrame: string | null
  lastFrame: string | null
  /** Reference images (excludes explicit first/last frames). */
  images: string[]
  videos: string[]
  audios: string[]
  hasExplicitFirst: boolean
  hasExplicitLast: boolean
}

export class ApimartQueue extends EventEmitter implements RecoverableQueue {
  private apiClient: ApimartApiClient
  readonly processing = new Set<string>()
  private coolingDown = new Set<string>()
  private uploadCache = new Map<string, string>()
  private maxConcurrent = 2

  constructor(apiKey: string) {
    super()
    this.apiClient = new ApimartApiClient(apiKey)
    attachTaskNotifications(this, 'APIMart')
  }

  setApiKey(apiKey: string) {
    this.apiClient.setApiKey(apiKey)
  }

  async enqueue(requestedType: string, payload: any): Promise<string> {
    // Flow Music models are audio tasks whatever the caller passed
    const type = getApimartModel(payload?.model)?.type === 'audio' ? 'audio' : requestedType
    const taskId = crypto.randomUUID()
    const raw = getRawDb()
    const now = Date.now()
    const wsId = getActiveWorkspaceId()

    // Media is persisted as binary assets on disk; the DB only stores asset IDs.
    const storedPayload = redactPayload(await persistMediaToAssets(payload))

    logRun(raw, taskId, 'enqueue', `APIMart task enqueued: model=${payload?.model}, mode=${payload?.mode}`, undefined, 'info', wsId)

    raw.prepare(
      'INSERT INTO tasks (task_id, provider, status, type, payload, workspace_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(taskId, 'apimart', 'pending', type, JSON.stringify(storedPayload), wsId, now, now)

    // Optimistic placeholder asset
    const assetId = crypto.randomUUID()
    const isImage = type === 'image'
    const isAudio = type === 'audio'
    const assetType = isImage ? 'image' : isAudio ? 'audio' : 'video'
    const mimeType = isImage ? 'image/png' : isAudio ? 'audio/mpeg' : 'video/mp4'
    raw.prepare(
      `INSERT INTO assets (id, type, file_path, local_path, file_name, mime_type, model_used, provider, prompt, parameters, credits_used, task_id, workspace_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      assetId, assetType, '', '', `pending-${taskId}`, mimeType,
      payload?.model || '', 'apimart', payload?.prompt || '', JSON.stringify(storedPayload),
      0, taskId, wsId, now, now
    )
    raw.save()

    this.emit('task:enqueued', { taskId, type, assetId })
    this.processQueue()
    return taskId
  }

  async processQueue() {
    if (this.processing.size >= this.maxConcurrent) return
    const raw = getRawDb()
    const pending = raw.prepare('SELECT * FROM tasks WHERE provider = ? AND status = ? ORDER BY created_at ASC').all('apimart', 'pending')
    for (const task of pending) {
      const taskId = task.taskId || task.task_id
      if (this.processing.size >= this.maxConcurrent) break
      if (this.coolingDown.has(taskId)) continue
      if (!this.processing.has(taskId)) this.processTask(task)
    }
  }

  private async resolveSource(source?: string, assetId?: string, defaultMime = 'image/png'): Promise<string | null> {
    const raw = getRawDb()
    let resolvedSource = source
    let mime = defaultMime

    const file = assetId ? await resolveAssetFileForUpload(assetId) : null
    if (file) {
      resolvedSource = file.path
      mime = file.mime || defaultMime
    }

    if (!resolvedSource) return null

    // Check upload cache
    const cacheKey = assetId || (resolvedSource.length < 500 ? resolvedSource : null)
    if (cacheKey && this.uploadCache.has(cacheKey)) {
      return this.uploadCache.get(cacheKey)!
    }

    const trimmed = resolvedSource.trim()
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed
    }

    try {
      if (!trimmed.startsWith('data:') && syncFs.existsSync(trimmed)) {
        const prepared = await prepareUploadFile(trimmed, mime)
        resolvedSource = prepared.path
        mime = prepared.mime || mime
      }
      const uploadedUrl = await this.apiClient.uploadImage(resolvedSource, mime)
      if (cacheKey) this.uploadCache.set(cacheKey, uploadedUrl)
      return uploadedUrl
    } catch (e: any) {
      console.warn('[ApimartQueue] Failed to upload source image:', e.message)
      return null
    }
  }

  private async processTask(task: any) {
    const raw = getRawDb()
    const taskId = task.taskId || task.task_id
    this.processing.add(taskId)

    logRun(raw, taskId, 'processing', 'APIMart task started processing')

    raw.prepare('UPDATE tasks SET status = ?, started_at = ?, updated_at = ? WHERE task_id = ?')
      .run('processing', Date.now(), Date.now(), taskId)

    this.emit('task:started', { taskId })

    try {
      // Retry of an already-submitted task: resume the same APIMart job instead of resubmitting
      const existingJobId = task.requestId || task.externalId
      if (existingJobId) {
        logRun(raw, taskId, 'recovery', `Resuming existing APIMart task: ${existingJobId}`)
        const resumed = await this.pollTask(taskId, existingJobId, task)
        await this.handleSuccess(task, resumed)
        return
      }

      const payload = typeof task.payload === 'string' ? JSON.parse(task.payload) : task.payload
      const isImage = task.type === 'image' || payload?.mode === 'image' || payload?.type === 'image'

      const rawModel = payload?.model || ''
      const modelDef = getApimartModel(rawModel)
      const modelId = modelDef?.id || rawModel.replace(/^apimart\//, '').replace(APIMART_MODE_SUFFIX_RE, '').trim()
      const modeSuffix = (String(rawModel).match(APIMART_MODE_SUFFIX_RE)?.[1] || '').toLowerCase()

      if (!modelId) {
        throw new Error('APIMart error: Model ID is empty or invalid.')
      }

      logRun(raw, taskId, 'submit', `Submitting to APIMart: model=${modelId}, type=${task.type === 'audio' ? 'audio' : isImage ? 'image' : 'video'}${modeSuffix ? `, mode=${modeSuffix}` : ''}`, payload)

      // Every catalog model has a builder that sends only its documented fields. An unknown id
      // (a model removed from the catalog, e.g. the old "veo3") fails here instead of being
      // sent with guessed fields.
      if (!modelDef?.builder) {
        throw new Error(`APIMart: el modelo "${modelId}" ya no está en el catálogo de Openfield. Elige otro modelo de APIMart.`)
      }
      const body = await this.buildModelRequest(modelDef, modeSuffix, payload)
      logRun(raw, taskId, 'submit-body', `APIMart ${modelDef.builder} request`, body)
      const submitRes: any = modelDef.builder === 'flowmusic'
        ? await this.apiClient.generateMusic(body)
        : modelDef.builder === 'seed-audio'
          ? await this.apiClient.generateAudio(body)
        : modelDef.type === 'image' || isImage
          ? await this.apiClient.generateImage(body)
          : await this.apiClient.generateVideo(body)

      // Classic shape {data:[{task_id}]}; the 2026-07-27 unified shape is {data:{id}}
      const apimartTaskId = submitRes?.data?.[0]?.task_id || submitRes?.data?.[0]?.id || submitRes?.data?.task_id || submitRes?.data?.id || submitRes?.task_id || submitRes?.id

      if (!apimartTaskId) {
        throw new Error(`APIMart did not return a valid task_id: ${JSON.stringify(submitRes)}`)
      }

      logRun(raw, taskId, 'submitted', `APIMart task_id assigned: ${apimartTaskId}`)

      raw.prepare('UPDATE tasks SET request_id = ?, external_id = ?, updated_at = ? WHERE task_id = ?')
        .run(apimartTaskId, apimartTaskId, Date.now(), taskId)

      const finalStatus = await this.pollTask(taskId, apimartTaskId, task)
      await this.handleSuccess(task, finalStatus)
    } catch (err: any) {
      logRun(raw, taskId, 'error', `Task failed: ${err.message}`, null, 'error')
      forgetFailedJob(taskId, err)
      await this.handleFailure(task, err.message)
    } finally {
      this.processing.delete(taskId)
      this.processQueue()
    }
  }

  /**
   * Video and audio references as public URLs. A local file (asset on disk or localPath) is
   * uploaded to APIMart (/v1/uploads/videos, /audios); a provider URL that may have expired is
   * only used when there is no local copy.
   */
  private async resolveRemoteMedia(ref: any, kind: 'video' | 'audio'): Promise<string> {
    if (typeof ref === 'string' && HTTP_RE.test(ref.trim())) return ref.trim()
    const assetId = typeof ref === 'object' ? ref?.assetId : undefined
    const pathCandidate = typeof ref === 'string' ? ref.trim() : ref?.localPath
    const localPath = typeof pathCandidate === 'string' && pathCandidate && syncFs.existsSync(pathCandidate) ? pathCandidate : null
    const file = assetId ? await resolveAssetFileForUpload(assetId) : null
    const cacheKey = assetId || localPath
    if (cacheKey && this.uploadCache.has(cacheKey)) return this.uploadCache.get(cacheKey)!

    const localFile = file?.path || localPath
    if (localFile) {
      const prepared = await prepareUploadFile(localFile, file?.mime || ref?.mime || null)
      const url = await this.apiClient.uploadMedia(prepared.path, kind, prepared.mime || file?.mime || ref?.mime)
      if (cacheKey) this.uploadCache.set(cacheKey, url)
      return url
    }

    const src = typeof ref === 'object' ? ref?.url : undefined
    if (typeof src === 'string' && HTTP_RE.test(src.trim())) return src.trim()
    if (assetId) {
      try {
        const asset = getRawDb().prepare('SELECT file_path FROM assets WHERE id = ?').get(assetId) as any
        const fp = asset?.filePath ?? asset?.file_path
        if (typeof fp === 'string' && HTTP_RE.test(fp)) return fp
      } catch {}
    }
    throw new Error(
      kind === 'video'
        ? 'APIMart: no se encontró el archivo del video de referencia (ni local ni como URL https).'
        : 'APIMart: no se encontró el archivo del audio de referencia (ni local ni como URL https).'
    )
  }

  /** Raw video references as the composer sent them (before any upload). */
  private videoSources(payload: any): any[] {
    return [
      ...(Array.isArray(payload?.videoRefs) ? payload.videoRefs : []),
      ...(Array.isArray(payload?.video_urls) ? payload.video_urls : []),
      ...(payload?.videoUrl ? [payload.videoUrl] : []),
      ...(payload?.video_url ? [payload.video_url] : []),
    ]
  }

  /**
   * APIMart task id of the completed generation that produced a video reference, when it came
   * from one of `modelIds` (catalog ids). Extensions (Pixverse v6) take a task id, not a file.
   */
  private findApimartSourceJob(ref: any, modelIds: string[]): string | null {
    const raw = getRawDb()
    const rows: any[] = []
    try {
      const assetId = typeof ref === 'object' ? ref?.assetId : undefined
      if (assetId) rows.push(raw.prepare('SELECT task_id FROM assets WHERE id = ?').get(assetId))
      const loc = typeof ref === 'string' ? ref.trim() : (ref?.localPath || ref?.url)
      if (typeof loc === 'string' && loc) {
        rows.push(raw.prepare('SELECT task_id FROM assets WHERE local_path = ? OR file_path = ? ORDER BY created_at DESC').get(loc, loc))
      }
      for (const row of rows) {
        const localTaskId = row?.taskId ?? row?.task_id
        if (!localTaskId) continue
        const t = raw.prepare("SELECT request_id, status, payload FROM tasks WHERE task_id = ? AND provider = 'apimart'").get(localTaskId) as any
        const jobId = t?.requestId ?? t?.request_id
        if (!jobId || t?.status !== 'completed') continue
        let model = ''
        try { model = JSON.parse(t.payload || '{}')?.model || '' } catch {}
        const def = getApimartModel(model)
        if (def && modelIds.includes(def.id)) return String(jobId)
      }
    } catch (e: any) {
      console.warn('[ApimartQueue] source job lookup failed:', e?.message)
    }
    return null
  }

  private async collectMedia(payload: any, opts: { skipVideos?: boolean } = {}): Promise<ApimartMedia> {
    const hasExplicitFirst = hasAny(payload, FIRST_FRAME_KEYS)
    const hasExplicitLast = hasAny(payload, LAST_FRAME_KEYS)

    const firstFrame = hasExplicitFirst
      ? await this.resolveSource(payload.firstFrameUrl || payload.firstFrameBase64, payload.firstFrameAssetId, 'image/png')
      : null
    if (hasExplicitFirst && !firstFrame) throw new Error('APIMart: no se pudo subir el primer fotograma.')
    const lastFrame = hasExplicitLast
      ? await this.resolveSource(payload.lastFrameUrl || payload.lastFrameBase64, payload.lastFrameAssetId, 'image/png')
      : null
    if (hasExplicitLast && !lastFrame) throw new Error('APIMart: no se pudo subir el último fotograma.')

    const images: string[] = []
    const pushImage = (u: string | null) => {
      if (u && u !== firstFrame && u !== lastFrame && !images.includes(u)) images.push(u)
    }
    const refs = Array.isArray(payload.imageRefs) ? payload.imageRefs : []
    for (const ref of refs) {
      pushImage(await this.resolveSource(ref?.url || ref?.base64 || ref?.localPath, ref?.assetId, ref?.mime || 'image/png'))
    }
    // The composer duplicates imageRefs[0] into imageBase64; only use it when there are no refs
    if (refs.length === 0 && (payload.imageBase64 || payload.imageAssetId || payload.imageUrl)) {
      pushImage(await this.resolveSource(payload.imageUrl || payload.imageBase64, payload.imageAssetId, payload.imageMime || 'image/png'))
    }
    if (Array.isArray(payload.image_urls)) {
      for (const u of payload.image_urls) if (typeof u === 'string' && HTTP_RE.test(u)) pushImage(u)
    }

    const videoSources: any[] = opts.skipVideos ? [] : this.videoSources(payload)
    const videos: string[] = []
    for (const v of videoSources) {
      const u = await this.resolveRemoteMedia(v, 'video')
      if (!videos.includes(u)) videos.push(u)
    }

    const audioSources: any[] = [
      ...(Array.isArray(payload.audioRefs) ? payload.audioRefs : []),
      ...(Array.isArray(payload.audio_urls) ? payload.audio_urls : []),
    ]
    const audios: string[] = []
    for (const a of audioSources) {
      const u = await this.resolveRemoteMedia(a, 'audio')
      if (!audios.includes(u)) audios.push(u)
    }

    return { firstFrame, lastFrame, images, videos, audios, hasExplicitFirst, hasExplicitLast }
  }

  /** Request body for models with a `builder` in the catalog. Only documented fields are sent. */
  private async buildModelRequest(modelDef: ApimartModelDef, modeSuffix: string, payload: any): Promise<any> {
    const prompt = String(payload?.prompt || '').trim()
    const aspect = String(payload?.aspectRatio || payload?.aspect_ratio || payload?.size || '').trim()
    const resStr = String(payload?.resolution || '').trim().toLowerCase()
    const apiModel = modelDef.apiModel || modelDef.id

    switch (modelDef.builder) {
      case 'flowmusic': {
        // docs.apimart.ai/en/api-reference/audios/flow-music/music-lyria-3-5
        const lyrics = String(payload?.lyrics || '').trim()
        const soundPrompt = String(payload?.soundPrompt || payload?.style || prompt).trim()
        if (!soundPrompt && !lyrics) throw new Error('Lyria 3.5 necesita un prompt de estilo o una letra.')
        const length = payload?.duration ?? payload?.length
        const bpm = Math.round(Number(payload?.bpm))
        return {
          model: apiModel,
          version: modelDef.apiVersion,
          ...(soundPrompt ? { sound_prompt: soundPrompt } : {}),
          ...(lyrics ? { lyrics } : {}),
          ...(payload?.title ? { title: String(payload.title).slice(0, 200) } : {}),
          ...(Number.isFinite(bpm) && bpm >= 1 ? { bpm: String(bpm) } : {}),
          ...(length != null && Number.isFinite(Number(length)) ? { length: clampInt(length, 1, 240, 60) } : {}),
          ...(payload?.seed != null && payload.seed !== '' ? { seed: String(payload.seed) } : {}),
        }
      }

      case 'seed-audio': {
        // docs.apimart.ai/en/api-reference/audios/seed-audio-1-5/generation: one model, three
        // task types. generate: prompt + up to 6 reference audios, or one image, or one video;
        // separate: one audio (+ optional prompt); dubbing: one video + target language.
        const requested = String(payload?.seedAudioTask || payload?.taskType || 'generate').toLowerCase()
        const taskType = requested === 'separate' || requested === 'dubbing' ? requested : 'generate'
        if (prompt.length > SEED_AUDIO_MAX_PROMPT) {
          throw new Error(`Seed Audio 1.5 acepta hasta ${SEED_AUDIO_MAX_PROMPT.toLocaleString('es')} caracteres en el prompt.`)
        }
        const media = await this.collectMedia(payload)
        const format = String(payload?.outputFormat || '').toLowerCase()
        const body: Record<string, any> = {
          model: apiModel,
          task_type: taskType,
          ...(['mp3', 'wav', 'ogg_opus'].includes(format) ? { output_format: format } : {}),
        }
        const sampleRate = Number(payload?.sampleRate)
        const audioConfig: Record<string, number> = {}
        if ([8000, 16000, 24000, 32000, 44100, 48000].includes(sampleRate)) audioConfig.sample_rate = sampleRate

        if (taskType === 'dubbing') {
          if (!media.videos[0]) throw new Error('Seed Audio 1.5 (doblaje) requiere un video con voz en chino o inglés.')
          const language = normalizeSeedAudioLanguage(payload?.targetLanguage)
          if (!language) throw new Error(`Seed Audio 1.5 (doblaje) requiere un idioma de destino: ${SEED_AUDIO_LANGUAGES.join(', ')}.`)
          const glossaries = (Array.isArray(payload?.glossaries) ? payload.glossaries : [])
            .filter((g: any) => g?.source && g?.target)
            .slice(0, 20)
            .map((g: any) => ({ source: String(g.source), target: String(g.target) }))
          body.video_urls = [media.videos[0]]
          body.dubbing_config = {
            target_language: language,
            ...(glossaries.length ? { glossaries } : {}),
            ...(['low', 'medium', 'high'].includes(payload?.dialogueEnhancement) ? { dialogue_enhancement: payload.dialogueEnhancement } : {}),
          }
          // The dubbed video is only returned when asked for
          body.include = ['video_url']
        } else if (taskType === 'separate') {
          if (!media.audios[0]) throw new Error('Seed Audio 1.5 (separación) requiere un audio (MP3 o WAV, 2–360 s).')
          body.audio_urls = [media.audios[0]]
          // The docs mark the prompt as required for separation: default to the three standard tracks
          body.prompt = prompt || 'Split this audio into separate tracks for vocals, sound effects, and background music.'
        } else {
          if (!prompt) throw new Error('Seed Audio 1.5 requiere un prompt.')
          const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
          if (media.audios.length > SEED_AUDIO_MAX_REFERENCE_AUDIOS) {
            throw new Error(`Seed Audio 1.5 admite como máximo ${SEED_AUDIO_MAX_REFERENCE_AUDIOS} audios de referencia.`)
          }
          if (images.length && (media.audios.length || media.videos.length)) {
            throw new Error('Seed Audio 1.5 acepta una imagen de referencia o audios / video, no ambos.')
          }
          // References are named @音频N upstream; the app's own spelling is "Audio N" (or @audioN)
          body.prompt = retagPrompt(prompt, { audio: (n) => `@音频${n}` }).replace(/\bAudio (\d)\b/g, (_, n) => `@音频${n}`)
          if (media.audios.length) body.audio_urls = media.audios
          if (media.videos[0]) body.video_urls = [media.videos[0]]
          if (images[0]) body.image_urls = [images[0]]
          // speech_rate is -50..100; assumed to be a percentage over normal speed (0.5x..2x)
          const speed = Number(payload?.speed)
          if (Number.isFinite(speed) && speed > 0 && speed !== 1) audioConfig.speech_rate = clampInt((speed - 1) * 100, -50, 100, 0)
          const pitch = Number(payload?.pitch)
          if (Number.isFinite(pitch) && Math.round(pitch) !== 0) audioConfig.pitch_rate = clampInt(pitch, -12, 12, 0)
        }
        if (Object.keys(audioConfig).length) body.audio_config = audioConfig
        return body
      }

      case 'image-basic': {
        // Images with model / prompt / size / resolution / n / image_urls: Nano Banana 2 and Pro,
        // Imagen 4, GPT Image 2 and 2.5 Ext, Seedream 4.5 / 5.0, Qwen Image 3.0. Resolution is
        // sent in the catalog's spelling (GPT Image 2 is lowercase 1k/2k/4k).
        if (!prompt) throw new Error(`${modelDef.name} necesita un prompt.`)
        const media = await this.collectMedia(payload, { skipVideos: true })
        const max = modelDef.maxImages ?? 10
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        if (max === 0 && images.length > 0) throw new Error(`${modelDef.name} no acepta imágenes de referencia.`)
        if (images.length > max) throw new Error(`${modelDef.name} admite como máximo ${max} imágenes de referencia.`)
        const allowed = modelDef.aspectRatios || []
        let size = allowed.includes(aspect) ? aspect : allowed.includes('auto') ? 'auto' : (allowed[0] || '1:1')
        if (size === 'auto' && modelDef.autoNeedsImages && images.length === 0) size = '1:1'
        return {
          model: apiModel,
          prompt,
          size,
          resolution: pickResolution(modelDef, resStr),
          n: 1,
          ...(modelDef.apiVersion ? { version: modelDef.apiVersion } : {}),
          ...(images.length > 0 ? { image_urls: images } : {}),
        }
      }

      case 'grok-image': {
        // docs.apimart.ai/en/api-reference/images/grok-imagine-2.0-ext/generation: no 1K/2K tiers;
        // resolution "quality" (text-to-image only) is what the 2K option sends. Up to 5 references.
        if (!prompt) throw new Error('Grok Imagine 2.0 necesita un prompt.')
        const media = await this.collectMedia(payload, { skipVideos: true })
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        if (images.length > 5) throw new Error('Grok Imagine 2.0 admite como máximo 5 imágenes de referencia.')
        const allowed = modelDef.aspectRatios || []
        return {
          model: apiModel,
          prompt,
          size: allowed.includes(aspect) ? aspect : '1:1',
          n: 1,
          ...(images.length > 0 ? { image_urls: images } : resStr === '2k' ? { resolution: 'quality' } : {}),
        }
      }

      case 'nano-banana-2.1': {
        // docs.apimart.ai/en/api-reference/images/gemini-nano-banana-2.1/generation
        const media = await this.collectMedia(payload)
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        const resolution = resStr.includes('4k') ? '4K' : resStr.includes('2k') ? '2K' : '1K'
        const allowed = modelDef.aspectRatios || []
        // Nano Banana 3 only (docs.apimart.ai/en/api-reference/images/gemini-nano-banana-3/generation):
        // thinking_level minimal | medium | high (default medium; "low" is a 400) and
        // media_resolution low | medium | high | ultra_high (how closely references are read).
        const isV3 = /nano-banana-3/.test(String(apiModel))
        const thinking = String(payload?.thinking_level ?? payload?.thinkingLevel ?? '').toLowerCase()
        const mediaRes = String(payload?.media_resolution ?? payload?.mediaResolution ?? '').toLowerCase()
        return {
          model: apiModel,
          prompt,
          size: allowed.includes(aspect) ? aspect : 'auto',
          resolution,
          n: 1,
          ...(images.length > 0 ? { image_urls: images.slice(0, 14) } : {}),
          ...(isV3 && ['minimal', 'medium', 'high'].includes(thinking) ? { thinking_level: thinking } : {}),
          ...(isV3 && ['low', 'medium', 'high', 'ultra_high'].includes(mediaRes) ? { media_resolution: mediaRes } : {}),
        }
      }

      case 'gpt-image-2.6': {
        // docs.apimart.ai/en/api-reference/images/gpt-image-2.6/generation
        const media = await this.collectMedia(payload)
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u).slice(0, 16)
        const resolution = resStr.includes('4k') ? '4k' : resStr.includes('2k') ? '2k' : '1k'
        const allowed = modelDef.aspectRatios || []
        // "auto" (or no size) lets an edit inherit the input image's aspect ratio
        const size = allowed.includes(aspect) && aspect !== 'auto' ? aspect : 'auto'
        // Quality / complexity / moderation from the composer (Gpt26Controls, "apimart" variant) or
        // MCP extra_params. "auto" quality is not offered: it reserves funds at max and quality varies
        // run to run, so anything outside the list falls back to high (matches Replicate/fal).
        const pick = (v: unknown, ok: string[]) => (typeof v === 'string' && ok.includes(v) ? v : undefined)
        const quality = pick(payload?.quality, ['low', 'medium', 'high', 'xhigh', 'max']) ?? 'high'
        const complexity = pick(payload?.complexity, ['low', 'medium', 'high'])
        const moderation = pick(payload?.moderation, ['auto', 'low'])
        return {
          model: apiModel,
          prompt,
          size,
          resolution,
          quality,
          ...(complexity ? { complexity } : {}),
          ...(moderation ? { moderation } : {}),
          n: 1,
          ...(images.length > 0 ? { image_urls: images } : {}),
        }
      }

      case 'flux-3': {
        // docs.apimart.ai/en/api-reference/images/flux-3-image(-klein)/generation
        const media = await this.collectMedia(payload)
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        const resolutions = modelDef.resolutions || []
        const resolution = resolutions.includes(resStr) ? resStr : '1k'
        const allowed = modelDef.aspectRatios || []
        const isKlein = modelDef.id === 'flux-3-image-klein'
        const seed = Math.round(Number(payload?.seed))
        return {
          model: apiModel,
          prompt,
          aspect_ratio: allowed.includes(aspect) ? aspect : 'auto',
          resolution,
          n: 1,
          ...(images.length > 0 ? { image_urls: images.slice(0, 10) } : {}),
          ...(isKlein && payload?.seed != null && Number.isFinite(seed) ? { seed } : {}),
        }
      }

      case 'veo-official': {
        // docs.apimart.ai/en/api-reference/videos/veo3/generation-official
        const media = await this.collectMedia(payload)
        // A single attached image (no FF toggle) is used as the first frame
        const firstFrame = media.firstFrame || media.images[0] || null
        if (media.videos.length > 0 || media.audios.length > 0) {
          throw new Error('Veo 3.1 (APIMart) no acepta videos ni audios de referencia.')
        }
        const requested = clampInt(payload?.duration, 4, 8, 8)
        const duration = requested <= 4 ? 4 : requested <= 6 ? 6 : 8
        const resolution = resStr.includes('4k') ? '4K' : resStr.includes('1080') ? '1080p' : '720p'
        const generateAudio = payload?.sound != null ? Boolean(payload.sound) : payload?.audio != null ? Boolean(payload.audio) : false
        const negative = String(payload?.negativePrompt || payload?.negative_prompt || '').trim()
        const seed = Math.round(Number(payload?.seed))
        if (!prompt) throw new Error('Veo 3.1 necesita un prompt.')
        return {
          model: apiModel,
          prompt,
          duration,
          aspect_ratio: aspect === '9:16' ? '9:16' : '16:9',
          resolution,
          generate_audio: generateAudio,
          ...(firstFrame ? { first_frame_image: firstFrame } : {}),
          ...(media.lastFrame && firstFrame ? { last_frame_image: media.lastFrame } : {}),
          ...(negative ? { negative_prompt: negative } : {}),
          ...(payload?.seed != null && Number.isFinite(seed) ? { seed } : {}),
        }
      }

      case 'kling-v4': {
        // docs.apimart.ai/en/api-reference/videos/kling-v4/generation
        const media = await this.collectMedia(payload)
        const resolution = resStr.includes('1080') ? '1080p' : '720p'
        const duration = clampInt(payload?.duration, 3, 30, 5)
        const baseAspects = ['16:9', '9:16', '1:1', '21:9']

        if (modeSuffix === 'edit' || modeSuffix === 'extend') {
          if (media.videos.length === 0) throw new Error(`Kling V4 ${modeSuffix === 'edit' ? 'Edit' : 'Extend'} necesita un video de origen.`)
          if (!prompt) throw new Error('Kling V4 necesita un prompt para editar o extender un video.')
          if (modeSuffix === 'edit') {
            // Duration and aspect ratio follow the input video; original audio is kept by default
            const editImages = [media.firstFrame, ...media.images].filter((u): u is string => !!u).slice(0, 10)
            return {
              model: apiModel,
              prompt,
              omni_reference_task_type: 'edit',
              video_url: media.videos[0],
              resolution,
              ...(editImages.length > 0 ? { image_urls: editImages } : {}),
            }
          }
          return {
            model: apiModel,
            prompt,
            omni_reference_task_type: 'extend',
            video_url: media.videos[0],
            duration,
            resolution,
            ...(media.lastFrame ? { last_frame_image: media.lastFrame } : {}),
          }
        }

        // Like KIE Kling 4.0: one image and nothing else is a first frame (image-to-video)
        const singleImage = !media.hasExplicitFirst && !media.hasExplicitLast && media.images.length === 1 && media.videos.length === 0 && media.audios.length === 0
        if (singleImage) {
          return {
            model: apiModel,
            ...(prompt ? { prompt } : {}),
            duration,
            resolution,
            image_with_roles: [{ url: media.images[0], role: 'first_frame' }],
          }
        }

        if (media.hasExplicitFirst || media.hasExplicitLast) {
          if (!media.firstFrame) throw new Error('Kling V4: el último fotograma necesita también un primer fotograma.')
          if (media.videos.length > 0 || media.audios.length > 0) {
            throw new Error('Kling V4: los fotogramas inicial/final no se pueden combinar con videos o audios de referencia.')
          }
          // Other attached images become intermediate keyframes (max 8, 10 images in total)
          const keyframes = media.images.slice(0, 8)
          return {
            model: apiModel,
            ...(prompt ? { prompt } : {}),
            duration,
            resolution,
            image_with_roles: [
              { url: media.firstFrame, role: 'first_frame' },
              ...keyframes.map((url) => ({ url, role: 'keyframe' })),
              ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
            ],
          }
        }

        const refImages = media.images.slice(0, 10)
        const refVideos = media.videos.slice(0, 5)
        const refAudios = media.audios.slice(0, 3)
        if (refImages.length + refVideos.length + refAudios.length > 0) {
          if (!prompt) throw new Error('Kling V4 necesita un prompt en modo referencias.')
          if (refImages.length + refVideos.length + refAudios.length > 15) {
            throw new Error('Kling V4 admite como máximo 15 referencias en total (imágenes, videos y audios).')
          }
          return {
            model: apiModel,
            prompt,
            omni_reference_task_type: 'reference',
            duration,
            resolution,
            aspect_ratio: [...baseAspects, 'auto'].includes(aspect) ? aspect : 'auto',
            ...(refImages.length > 0 ? { image_with_roles: refImages.map((url) => ({ url, role: 'reference_image' })) } : {}),
            ...(refVideos.length > 0 ? { video_urls: refVideos } : {}),
            ...(refAudios.length > 0 ? { audio_urls: refAudios } : {}),
          }
        }

        if (!prompt) throw new Error('Kling V4 necesita un prompt.')
        return {
          model: apiModel,
          prompt,
          duration,
          resolution,
          aspect_ratio: baseAspects.includes(aspect) ? aspect : '16:9',
        }
      }

      case 'kling-v4.5-preview': {
        // docs.apimart.ai/en/api-reference/videos/kling-v4.5-preview/generation: text-to-video or
        // first / first+last frame. No references, edit, extend, seed or audio switch (the
        // output always has audio). The prompt is required in every mode.
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('Kling 4.5 Preview necesita un prompt (también con fotogramas).')
        if (media.videos.length > 0 || media.audios.length > 0) {
          throw new Error('Kling 4.5 Preview no admite videos ni audios de referencia: solo texto o primer/último fotograma.')
        }
        if (media.lastFrame && !media.firstFrame) throw new Error('Kling 4.5 Preview: el último fotograma necesita también un primer fotograma.')
        // Like Kling V4: one image and nothing else is a first frame (image-to-video)
        const singleImage = !media.hasExplicitFirst && !media.hasExplicitLast && media.images.length === 1
        const first = media.firstFrame || (singleImage ? media.images[0] : null)
        if (media.images.length > (singleImage ? 1 : 0)) {
          throw new Error('Kling 4.5 Preview no admite imágenes de referencia: usa una imagen como primer fotograma, o primer y último fotograma.')
        }
        const common = {
          model: apiModel,
          prompt,
          duration: clampInt(payload?.duration, 3, 45, 5),
          // Only 480p and 1080p exist; anything else is a 400
          resolution: resStr.includes('480') ? '480p' : '1080p',
        }
        if (first) {
          // No aspect_ratio: image-to-video follows the first frame
          return {
            ...common,
            image_with_roles: [
              { url: first, role: 'first_frame' },
              ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
            ],
          }
        }
        return { ...common, aspect_ratio: (modelDef.aspectRatios || []).includes(aspect) ? aspect : '16:9' }
      }

      case 'muse-video': {
        // docs.apimart.ai/en/api-reference/videos/muse-video-ext/generation: always 720p, 4-30 s
        // (default 10), n = 1. Attached images are references (generation_type "reference":
        // without it the first image would become the opening frame); only the FF/LF toggle
        // sends first_frame_image / last_frame_image. Edit / extend come from the renderer id
        // suffix. At most 10 attachments, frames included. No seed or negative prompt.
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('Muse Video 2.0 necesita un prompt.')
        const isEdit = modeSuffix === 'edit'
        const isExtend = modeSuffix === 'extend'
        if ((isEdit || isExtend) && media.videos.length === 0) {
          throw new Error(`Muse Video 2.0 ${isEdit ? 'Edit' : 'Extend'} necesita un video de origen.`)
        }
        if (media.lastFrame && !media.firstFrame) throw new Error('Muse Video 2.0: el último fotograma necesita también un primer fotograma.')
        const frameCount = (media.firstFrame ? 1 : 0) + (media.lastFrame ? 1 : 0)
        const refCount = media.images.length + media.videos.length + media.audios.length
        if (frameCount + refCount > 10) {
          throw new Error('Muse Video 2.0 admite como máximo 10 archivos por solicitud (fotogramas, imágenes, videos y audios).')
        }
        const allowed = modelDef.aspectRatios || []
        const fixedAspect = aspect !== 'auto' && allowed.includes(aspect) ? aspect : null
        const common = {
          model: apiModel,
          prompt: retagPrompt(prompt, { image: (n) => `@Image${n}`, video: (n) => `@Video${n}`, audio: (n) => `@Audio${n}` }),
          duration: clampInt(payload?.duration, 4, 30, 10),
          resolution: '720p',
          generate_audio: wantsAudio(payload, true),
        }
        const refs = {
          ...(media.images.length > 0 ? { image_urls: media.images } : {}),
          ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
          ...(media.audios.length > 0 ? { audio_urls: media.audios } : {}),
        }

        if (isEdit || isExtend) {
          // The source video sets the frame, so no aspect_ratio. Extend returns only the new
          // clip, `duration` being its length.
          return {
            ...common,
            generation_type: modeSuffix,
            ...refs,
            ...(media.firstFrame ? { first_frame_image: media.firstFrame } : {}),
            ...(media.lastFrame ? { last_frame_image: media.lastFrame } : {}),
          }
        }
        if (media.firstFrame) {
          return {
            ...common,
            // Frames alone name their mode; with other media the mode is left to the API
            ...(refCount === 0 ? { generation_type: media.lastFrame ? 'first_last' : 'first_frame' } : {}),
            first_frame_image: media.firstFrame,
            ...(media.lastFrame ? { last_frame_image: media.lastFrame } : {}),
            ...refs,
            // Omitted = follow the frame
            ...(fixedAspect ? { aspect_ratio: fixedAspect } : {}),
          }
        }
        if (refCount > 0) {
          return { ...common, generation_type: 'reference', ...refs, aspect_ratio: fixedAspect || 'auto' }
        }
        // Text only: "auto" means 16:9 there
        return { ...common, aspect_ratio: fixedAspect || '16:9' }
      }

      case 'vidu-q4': {
        // docs.apimart.ai/en/api-reference/videos/vidu-q4-preview/generation
        const media = await this.collectMedia(payload)
        if (media.lastFrame) throw new Error('Vidu Q4 no admite último fotograma.')
        if (media.videos.length > 0) throw new Error('Vidu Q4 no admite videos de referencia.')
        const duration = clampInt(payload?.duration, 3, 16, 5)
        const resolutions: Record<string, string> = { '540p': '540p', '720p': '720p', '1080p': '1080p', '2k': '2K', '4k': '4K' }
        const resolution = resolutions[resStr] || '720p'
        const audio = payload?.sound != null ? Boolean(payload.sound) : true
        const seed = Math.round(Number(payload?.seed))
        const common = {
          model: apiModel,
          duration,
          resolution,
          audio,
          ...(payload?.seed != null && Number.isFinite(seed) ? { seed } : {}),
        }

        if (media.firstFrame) {
          if (media.images.length > 0 || media.audios.length > 0) {
            throw new Error('Vidu Q4: el primer fotograma no se puede combinar con otras imágenes o audios de referencia.')
          }
          return { ...common, ...(prompt ? { prompt } : {}), first_frame_image: media.firstFrame }
        }
        // Like KIE Vidu Q4: one image without audio is image-to-video; 2+ images or audio are references
        if (media.images.length === 1 && media.audios.length === 0) {
          return { ...common, ...(prompt ? { prompt } : {}), first_frame_image: media.images[0] }
        }

        if (media.images.length === 0) throw new Error('Vidu Q4 necesita al menos una imagen (no tiene texto a video).')
        if (!prompt) throw new Error('Vidu Q4 necesita un prompt en modo referencias.')
        return {
          ...common,
          prompt,
          aspect_ratio: (modelDef.aspectRatios || []).includes(aspect) ? aspect : '16:9',
          image_with_roles: media.images.slice(0, 15).map((url) => ({ url, role: 'reference_image' })),
          ...(media.audios.length > 0 ? { audio_urls: media.audios.slice(0, 3) } : {}),
        }
      }

      case 'minimax-h3': {
        // docs.apimart.ai/en/api-reference/videos/minimax-h3/generation (MiniMax-H3: 768P / 2K,
        // 4-15 s) and minimax-h3/max (MiniMax-H3-Max: 480P / 768P / 1080P, 5-15 s). Same fields.
        const label = modelDef.id === 'MiniMax-H3-Max' ? 'MiniMax H3 Max' : 'MiniMax H3'
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error(`${label} necesita un prompt.`)
        const minDuration = Number(modelDef.durationOptions?.[0]) || 5
        const duration = clampInt(payload?.duration, minDuration, 15, 5)
        const resolution = pickResolution(modelDef, resStr, '768P')
        const aspects = modelDef.aspectRatios || []
        const common = { model: apiModel, prompt: prompt.slice(0, 7000), duration, resolution }

        if (media.firstFrame || media.lastFrame) {
          if (media.videos.length > 0 || media.audios.length > 0) {
            throw new Error(`${label}: los fotogramas no se pueden combinar con videos o audios de referencia.`)
          }
          return {
            ...common,
            ...(media.firstFrame ? { first_frame_image: media.firstFrame } : {}),
            ...(media.lastFrame ? { last_frame_image: media.lastFrame } : {}),
          }
        }

        // Like MachGen MiniMax H3: one image and nothing else is a first frame
        if (media.images.length === 1 && media.videos.length === 0 && media.audios.length === 0) {
          return { ...common, first_frame_image: media.images[0] }
        }

        const refImages = media.images.slice(0, 9)
        const refVideos = media.videos.slice(0, 3)
        const refAudios = media.audios.slice(0, 3)
        if (refAudios.length > 0 && refImages.length === 0 && refVideos.length === 0) {
          throw new Error(`${label}: el audio de referencia necesita al menos una imagen o un video.`)
        }
        if (refImages.length + refVideos.length + refAudios.length > 0) {
          return {
            ...common,
            ...(aspects.includes(aspect) ? { aspect_ratio: aspect } : {}),
            ...(refImages.length > 0 ? { image_urls: refImages } : {}),
            ...(refVideos.length > 0 ? { video_urls: refVideos } : {}),
            ...(refAudios.length > 0 ? { audio_urls: refAudios } : {}),
          }
        }
        return { ...common, aspect_ratio: aspects.includes(aspect) ? aspect : '16:9' }
      }

      case 'seedance-2.5': {
        // docs.apimart.ai/es/api-reference/videos/seedance-2-5/generation. Attached images are
        // references; only the FF/LF toggle sends first_frame / last_frame. The task type
        // (t2v / reference / first-last frame / edit / extend) is inferred upstream unless the
        // renderer id carries /edit or /extend.
        // Seedance 2.6 (docs.apimart.ai/en/api-reference/videos/seedance-2-6/generation) takes the
        // same request, without draft mode or 480p. 2.6 Flash has 480p, but no 4k and fewer references.
        const isFlash = apiModel === 'seedance-2-6-flash'
        const is26 = apiModel === 'seedance-2-6' || isFlash
        const sd = isFlash ? 'Seedance 2.6 Flash' : is26 ? 'Seedance 2.6' : 'Seedance 2.5'
        const maxImages = isFlash ? 10 : 30
        const maxClips = isFlash ? 5 : 10
        if (is26 && (payload?.draft === true || payload?.draftSourceTaskId)) {
          throw new Error(`${sd} (APIMart) todavía no tiene modo borrador: usa Seedance 2.5 para borradores.`)
        }

        // Final of a draft: only the draft's task id plus the fields a final may set. Prompt,
        // references, duration, size, seed and audio are inherited; resending any of them is a 400.
        if (payload?.draftSourceTaskId) {
          return {
            model: apiModel,
            draft_task_id: String(payload.draftSourceTaskId),
            resolution: resStr.includes('4k') ? '4k' : '1080p',
          }
        }
        // Draft: a 480p sample (billed as a normal 480p video), valid 3 days for its final
        const isDraft = payload?.draft === true

        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error(`${sd} necesita un prompt.`)
        const isEdit = modeSuffix === 'edit'
        const isExtend = modeSuffix === 'extend'
        if ((isEdit || isExtend) && media.videos.length === 0) {
          throw new Error(`${sd} ${isEdit ? 'Edit' : 'Extend'} necesita un video de origen.`)
        }
        const frames = [
          ...(media.firstFrame ? [{ url: media.firstFrame, role: 'first_frame' }] : []),
          ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
        ]
        if (media.images.length + frames.length > maxImages) throw new Error(`${sd} admite como máximo ${maxImages} imágenes.`)
        if (media.videos.length > maxClips) throw new Error(`${sd} admite como máximo ${maxClips} videos de referencia (30 s en total).`)
        if (media.audios.length > maxClips) throw new Error(`${sd} admite como máximo ${maxClips} audios de referencia (30 s en total).`)

        const resolution = isDraft ? '480p' : resStr.includes('4k') && !isFlash ? '4k' : resStr.includes('1080') ? '1080p' : resStr.includes('480') && (!is26 || isFlash) ? '480p' : '720p'
        // Edit follows the source video's length (-1); everything else is 4-30 s
        const duration = isEdit ? -1 : clampInt(payload?.duration, 4, 30, 5)
        // First/last-frame, edit and extend jobs only accept "adaptive". With a video or audio
        // reference the frames are turned into reference images, so the chosen ratio applies.
        const framesMode = frames.length > 0 && media.videos.length === 0 && media.audios.length === 0
        const allowed = modelDef.aspectRatios || []
        const size = isEdit || isExtend || framesMode ? 'adaptive' : allowed.includes(aspect) ? aspect : 'adaptive'
        const generateAudio = payload?.sound != null ? Boolean(payload.sound) : payload?.audio != null ? Boolean(payload.audio) : true
        const seed = Math.round(Number(payload?.seed))
        // @图片N / @视频N / @音频N count from 1 in array order: references first so the composer's
        // @image1… tags (which only count attached refs) keep pointing at the same files
        const images = [...media.images.map((url) => ({ url, role: 'reference_image' })), ...frames]
        return {
          model: apiModel,
          prompt: seedancePromptTags(prompt),
          size,
          resolution,
          duration,
          generate_audio: generateAudio,
          ...(isDraft ? { draft: true } : {}),
          ...(isEdit ? { omni_reference_task_type: 'edit', output_format: 'mov' } : {}),
          ...(isExtend ? { omni_reference_task_type: 'extend' } : {}),
          ...(frames.length > 0
            ? { image_with_roles: images }
            : images.length > 0 ? { image_urls: images.map((i) => i.url) } : {}),
          ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
          ...(media.audios.length > 0 ? { audio_urls: media.audios } : {}),
          ...(payload?.seed != null && payload.seed !== '' && Number.isFinite(seed) && seed >= 0 ? { seed } : {}),
        }
      }

      case 'magi-2': {
        // docs.apimart.ai/es/api-reference/videos/magi-2/generation. Always 1080p, 4-30 s, one
        // rate for every mode. Attached images are references; the FF/LF toggle is image-to-video.
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('MAGI-2 necesita un prompt.')
        const duration = clampInt(payload?.duration, 4, 30, 5)
        const generateAudio = payload?.sound != null ? Boolean(payload.sound) : payload?.audio != null ? Boolean(payload.audio) : true
        const seed = Math.round(Number(payload?.seed))
        const aspects = modelDef.aspectRatios || []
        const common = {
          model: apiModel,
          prompt: prompt.slice(0, 15000),
          duration,
          resolution: '1080p',
          generate_audio: generateAudio,
          ...(payload?.seed != null && payload.seed !== '' && Number.isFinite(seed) && seed >= 0 && seed <= 2147483647 ? { seed } : {}),
        }

        if (media.firstFrame || media.lastFrame) {
          if (!media.firstFrame) throw new Error('MAGI-2: el último fotograma necesita también un primer fotograma.')
          if (media.images.length > 0 || media.videos.length > 0 || media.audios.length > 0) {
            throw new Error('MAGI-2: los fotogramas inicial/final no se pueden combinar con referencias.')
          }
          // No aspect_ratio: image-to-video follows the first frame
          return {
            ...common,
            first_frame_image: media.firstFrame,
            ...(media.lastFrame ? { last_frame_image: media.lastFrame } : {}),
          }
        }

        const aspect_ratio = aspects.includes(aspect) ? aspect : '16:9'
        if (media.images.length + media.videos.length + media.audios.length > 0) {
          if (media.images.length > 10) throw new Error('MAGI-2 admite como máximo 10 imágenes de referencia.')
          if (media.videos.length > 5) throw new Error('MAGI-2 admite como máximo 5 videos de referencia (30 s en total).')
          if (media.audios.length > 5) throw new Error('MAGI-2 admite como máximo 5 audios de referencia (30 s en total).')
          return {
            ...common,
            aspect_ratio,
            omni_reference_task_type: 'reference',
            ...(media.images.length > 0 ? { image_urls: media.images } : {}),
            ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
            ...(media.audios.length > 0 ? { audio_urls: media.audios } : {}),
          }
        }
        return { ...common, aspect_ratio }
      }

      case 'seedance-2.0': {
        // docs.apimart.ai/en/api-reference/videos/seedance-2-0/generation: model "seedance-2.0",
        // 4-15 s, `size` + `resolution`. First/last frame (image_with_roles) cannot be combined
        // with video/audio references; 9 images, 3 videos (<15.2 s), 3 audios (<=15 s, need an
        // image or a video).
        const media = await this.collectMedia(payload)
        const frames = [
          ...(media.firstFrame ? [{ url: media.firstFrame, role: 'first_frame' }] : []),
          ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
        ]
        if (media.lastFrame && !media.firstFrame) throw new Error('Seedance 2.0: el último fotograma necesita también un primer fotograma.')
        if (frames.length > 0 && (media.videos.length > 0 || media.audios.length > 0)) {
          throw new Error('Seedance 2.0: los fotogramas inicial/final no se pueden combinar con videos o audios de referencia.')
        }
        if (media.images.length > 9) throw new Error('Seedance 2.0 admite como máximo 9 imágenes de referencia.')
        if (media.videos.length > 3) throw new Error('Seedance 2.0 admite como máximo 3 videos de referencia (15 s en total).')
        if (media.audios.length > 3) throw new Error('Seedance 2.0 admite como máximo 3 audios de referencia (15 s en total).')
        if (media.audios.length > 0 && media.images.length === 0 && media.videos.length === 0) {
          throw new Error('Seedance 2.0: el audio de referencia necesita al menos una imagen o un video.')
        }
        const hasMedia = frames.length + media.images.length + media.videos.length > 0
        if (!prompt && !hasMedia) throw new Error('Seedance 2.0 necesita un prompt.')
        const allowed = modelDef.aspectRatios || []
        const seed = validSeed(payload)
        return {
          model: apiModel,
          ...(prompt ? { prompt: prompt.slice(0, 4000) } : {}),
          duration: clampInt(payload?.duration, 4, 15, 5),
          size: frames.length > 0 ? 'adaptive' : allowed.includes(aspect) ? aspect : 'adaptive',
          resolution: pickResolution(modelDef, resStr, '720p'),
          generate_audio: wantsAudio(payload, true),
          ...(frames.length > 0
            ? { image_with_roles: [...media.images.map((url) => ({ url, role: 'reference_image' })), ...frames] }
            : media.images.length > 0 ? { image_urls: media.images } : {}),
          ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
          ...(media.audios.length > 0 ? { audio_urls: media.audios } : {}),
          ...(seed != null ? { seed } : {}),
        }
      }

      case 'hailuo': {
        // docs.apimart.ai/en/api-reference/videos/minimax-hailuo-2.3/generation: optional first
        // frame, 6 or 10 s (1080p only 6 s), no aspect ratio, no last frame or references
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('Hailuo 2.3 necesita un prompt.')
        if (media.videos.length > 0 || media.audios.length > 0) throw new Error('Hailuo 2.3 no acepta videos ni audios de referencia.')
        if (media.lastFrame) throw new Error('Hailuo 2.3 no admite último fotograma.')
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        if (images.length > 1) throw new Error('Hailuo 2.3 admite una sola imagen (primer fotograma).')
        const resolution = pickResolution(modelDef, resStr, '768p')
        const duration = resolution !== '1080p' && Number(payload?.duration) >= 10 ? 10 : 6
        return {
          model: apiModel,
          prompt: prompt.slice(0, 2000),
          duration,
          resolution,
          ...(images[0] ? { first_frame_image: images[0] } : {}),
        }
      }

      case 'flux-3-video': {
        // docs.apimart.ai/en/api-reference/videos/flux-3-video/generation: 5-20 s, hd / fhd,
        // image_urls are keyframes in order (1 = first frame, 2 = first + last, more = evenly
        // spaced), a video is continued (V2V). No reference images or audio.
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('FLUX 3 Video necesita un prompt.')
        if (media.audios.length > 0) throw new Error('FLUX 3 Video no acepta audios de referencia.')
        if (media.videos.length > 1) throw new Error('FLUX 3 Video continúa un solo video.')
        const allowed = modelDef.aspectRatios || []
        const common = {
          model: apiModel,
          prompt,
          duration: clampInt(payload?.duration, 5, 20, 5),
          resolution: resStr.includes('fhd') || resStr.includes('1080') ? 'fhd' : 'hd',
          aspect_ratio: allowed.includes(aspect) ? aspect : 'auto',
          audio: wantsAudio(payload, true),
        }
        if (media.videos.length > 0) return { ...common, video_url: media.videos[0] }
        const keyframes = [media.firstFrame, ...media.images, media.lastFrame].filter((u): u is string => !!u)
        if (keyframes.length > 10) throw new Error('FLUX 3 Video admite como máximo 10 fotogramas clave.')
        return { ...common, ...(keyframes.length > 0 ? { image_urls: keyframes } : {}) }
      }

      case 'skyreels-v4': {
        // docs.apimart.ai/en/api-reference/videos/skyreels-v4/generation: first/end frame (I2V) or
        // Omni references (tagged ref_images, one ref_video), never both. Every tag must appear
        // in the prompt, so missing @imageN / @video1 are prepended.
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('SkyReels V4 necesita un prompt.')
        if (media.audios.length > 0) throw new Error('SkyReels V4 no acepta audios de referencia.')
        const common = {
          model: apiModel,
          duration: clampInt(payload?.duration, 3, 15, 5),
          resolution: pickResolution(modelDef, resStr, '720p'),
        }
        const allowed = modelDef.aspectRatios || []
        const aspect_ratio = allowed.includes(aspect) ? aspect : '16:9'
        const singleImage = !media.firstFrame && !media.lastFrame && media.images.length === 1 && media.videos.length === 0
        if (media.firstFrame || media.lastFrame || singleImage) {
          if (media.videos.length > 0 || (!singleImage && media.images.length > 0)) {
            throw new Error('SkyReels V4: los fotogramas inicial/final no se pueden combinar con referencias.')
          }
          const first = media.firstFrame || (singleImage ? media.images[0] : null)
          return {
            ...common,
            prompt: prompt.slice(0, 5000),
            ...(first ? { first_frame_image: first } : {}),
            ...(media.lastFrame ? { end_frame_image: media.lastFrame } : {}),
          }
        }
        if (media.images.length > 3) throw new Error('SkyReels V4 admite como máximo 3 imágenes de referencia.')
        if (media.videos.length > 1) throw new Error('SkyReels V4 admite un solo video de referencia.')
        const tags = [...media.images.map((_, i) => `@image${i + 1}`), ...media.videos.map((_, i) => `@video${i + 1}`)]
        const missing = tags.filter((t) => !new RegExp(`${t}(?!\\d)`, 'i').test(prompt))
        return {
          ...common,
          prompt: (missing.length > 0 ? `${missing.join(' ')} ${prompt}` : prompt).slice(0, 5000),
          aspect_ratio,
          ...(media.images.length > 0 ? { ref_images: media.images.map((url, i) => ({ tag: `@image${i + 1}`, type: 'image', image_urls: [url] })) } : {}),
          ...(media.videos.length > 0 ? { ref_videos: [{ tag: '@video1', type: 'reference', video_url: media.videos[0] }] } : {}),
        }
      }

      case 'happyhorse': {
        // docs.apimart.ai/en/api-reference/videos/happyhorse-1.0/generation: t2v, first frame
        // (no last frame) or 1-9 reference images; size is ignored with a first frame
        const media = await this.collectMedia(payload)
        if (media.videos.length > 0 || media.audios.length > 0) throw new Error('HappyHorse (APIMart) no acepta videos ni audios de referencia.')
        if (media.lastFrame) throw new Error('HappyHorse no admite último fotograma.')
        const allowed = modelDef.aspectRatios || []
        const seed = validSeed(payload)
        const common = {
          model: apiModel,
          resolution: pickResolution(modelDef, resStr, '1080P'),
          duration: clampInt(payload?.duration, 3, 15, 5),
          ...(seed != null ? { seed } : {}),
        }
        const first = media.firstFrame || (media.images.length === 1 ? media.images[0] : null)
        if (first) {
          if (media.firstFrame && media.images.length > 0) throw new Error('HappyHorse: el primer fotograma no se puede combinar con imágenes de referencia.')
          return { ...common, ...(prompt ? { prompt: prompt.slice(0, 2500) } : {}), first_frame_image: first }
        }
        if (!prompt) throw new Error('HappyHorse necesita un prompt.')
        if (media.images.length > 9) throw new Error('HappyHorse admite como máximo 9 imágenes de referencia.')
        return {
          ...common,
          prompt: prompt.slice(0, 2500),
          size: allowed.includes(aspect) ? aspect : '16:9',
          ...(media.images.length > 0 ? { image_urls: media.images } : {}),
        }
      }

      case 'happywan': {
        // docs.apimart.ai/en/api-reference/videos/happywan/generation: frames (first, last or
        // both) or references (50 images, 10 videos, 10 audios), never both; edit / extend take
        // the source in video_urls. Media are cited as 图N / 视频N / 音频N.
        const media = await this.collectMedia(payload)
        const allowed = modelDef.aspectRatios || []
        const base = {
          model: apiModel,
          resolution: pickResolution(modelDef, resStr, '720P'),
          audio: wantsAudio(payload, true),
        }
        const text = retagPrompt(prompt, { image: (n) => `图${n}`, video: (n) => `视频${n}`, audio: (n) => `音频${n}` }).slice(0, 20000)
        const duration = clampInt(payload?.duration, 2, 45, 5)
        const refImages = media.images.slice(0, 50).map((url) => ({ url, role: 'reference_image' }))

        if (modeSuffix === 'edit' || modeSuffix === 'extend') {
          if (media.videos.length === 0) throw new Error(`HappyWan ${modeSuffix === 'edit' ? 'Edit' : 'Extend'} necesita un video de origen.`)
          if (!text) throw new Error('HappyWan necesita un prompt para editar o extender un video.')
          if (media.videos.length > 10) throw new Error('HappyWan admite como máximo 10 videos (45 s en total).')
          // Edit follows the source length and ratio; extend returns only the new segment
          return {
            ...base,
            prompt: text,
            omni_reference_task_type: modeSuffix,
            video_urls: media.videos,
            ...(modeSuffix === 'extend' ? { duration } : {}),
            ...(modeSuffix === 'edit' && refImages.length > 0 ? { image_with_roles: refImages } : {}),
            ...(modeSuffix === 'edit' && media.audios.length > 0 ? { audio_urls: media.audios.slice(0, 10) } : {}),
          }
        }

        const common = { ...base, aspect_ratio: allowed.includes(aspect) ? aspect : 'adaptive', duration }
        const singleImage = !media.firstFrame && !media.lastFrame && media.images.length === 1 && media.videos.length === 0 && media.audios.length === 0
        if (media.firstFrame || media.lastFrame || singleImage) {
          if (!singleImage && (media.images.length > 0 || media.videos.length > 0 || media.audios.length > 0)) {
            throw new Error('HappyWan: los fotogramas inicial/final no se pueden combinar con referencias.')
          }
          const first = media.firstFrame || (singleImage ? media.images[0] : undefined)
          return {
            ...common,
            ...(text ? { prompt: text } : {}),
            image_with_roles: [
              ...(first ? [{ url: first, role: 'first_frame' }] : []),
              ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
            ],
          }
        }
        if (media.images.length + media.videos.length + media.audios.length > 0) {
          if (media.images.length > 50) throw new Error('HappyWan admite como máximo 50 imágenes de referencia.')
          if (media.videos.length > 10) throw new Error('HappyWan admite como máximo 10 videos de referencia (45 s en total).')
          if (media.audios.length > 10) throw new Error('HappyWan admite como máximo 10 audios de referencia (45 s en total).')
          return {
            ...common,
            ...(text ? { prompt: text } : {}),
            omni_reference_task_type: 'reference',
            generation_type: 'reference',
            ...(refImages.length > 0 ? { image_with_roles: refImages } : {}),
            ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
            ...(media.audios.length > 0 ? { audio_urls: media.audios } : {}),
          }
        }
        if (!text) throw new Error('HappyWan necesita un prompt.')
        // "adaptive" has no media to follow in plain text-to-video
        return { ...common, aspect_ratio: common.aspect_ratio === 'adaptive' ? '16:9' : common.aspect_ratio, prompt: text }
      }

      case 'wan3.0': {
        // docs.apimart.ai/en/api-reference/videos/wan3.0-video/generation: frames (first / last)
        // or references (10 images, 5 videos, 5 audios), never both. Media are cited as 图N /
        // 视频N / 音频N.
        const media = await this.collectMedia(payload)
        const allowed = modelDef.aspectRatios || []
        const seed = validSeed(payload)
        const common = {
          model: apiModel,
          resolution: pickResolution(modelDef, resStr, '720P'),
          size: allowed.includes(aspect) ? aspect : 'adaptive',
          duration: clampInt(payload?.duration, 2, 30, 5),
          audio: wantsAudio(payload, true),
          ...(seed != null ? { seed } : {}),
        }
        const text = retagPrompt(prompt, { image: (n) => `图${n}`, video: (n) => `视频${n}`, audio: (n) => `音频${n}` }).slice(0, 20000)
        const singleImage = !media.firstFrame && !media.lastFrame && media.images.length === 1 && media.videos.length === 0 && media.audios.length === 0
        if (media.firstFrame || media.lastFrame || singleImage) {
          if (media.lastFrame && !media.firstFrame) throw new Error('Wan 3.0: el último fotograma necesita también un primer fotograma.')
          if (!singleImage && (media.images.length > 0 || media.videos.length > 0 || media.audios.length > 0)) {
            throw new Error('Wan 3.0: los fotogramas inicial/final no se pueden combinar con referencias.')
          }
          const first = media.firstFrame || media.images[0]
          return {
            ...common,
            ...(text ? { prompt: text } : {}),
            image_with_roles: [
              { url: first, role: 'first_frame' },
              ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
            ],
          }
        }
        if (media.images.length + media.videos.length + media.audios.length > 0) {
          if (media.images.length > 10) throw new Error('Wan 3.0 admite como máximo 10 imágenes de referencia.')
          if (media.videos.length > 5) throw new Error('Wan 3.0 admite como máximo 5 videos de referencia (15 s en total).')
          if (media.audios.length > 5) throw new Error('Wan 3.0 admite como máximo 5 audios de referencia (15 s en total).')
          return {
            ...common,
            ...(text ? { prompt: text } : {}),
            generation_type: 'reference',
            ...(media.images.length > 0 ? { image_with_roles: media.images.map((url) => ({ url, role: 'reference_image' })) } : {}),
            ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
            ...(media.audios.length > 0 ? { audio_urls: media.audios } : {}),
          }
        }
        if (!text) throw new Error('Wan 3.0 necesita un prompt.')
        return { ...common, prompt: text }
      }

      case 'wan2.7': {
        // docs.apimart.ai/en/api-reference/videos/wan2.7/generation (t2v, first / first+last
        // frame) and wan2.7-r2v/generation (2+ images or videos, 5 in total; cited as
        // "image 1" / "video 1"). The model is picked from the inputs.
        const media = await this.collectMedia(payload)
        const allowed = modelDef.aspectRatios || []
        const seed = validSeed(payload)
        const negative = String(payload?.negativePrompt || payload?.negative_prompt || '').trim().slice(0, 500)
        const common = {
          resolution: pickResolution(modelDef, resStr, '720P'),
          ...(negative ? { negative_prompt: negative } : {}),
          ...(seed != null ? { seed } : {}),
        }
        const singleImage = !media.firstFrame && !media.lastFrame && media.images.length === 1 && media.videos.length === 0
        if (media.audios.length > 0 && (media.images.length > 0 || media.videos.length > 0 || media.firstFrame || media.lastFrame)) {
          throw new Error('Wan 2.7: el audio solo se puede usar en texto a video (música de fondo), sin imágenes ni videos.')
        }
        if (media.audios.length > 1) throw new Error('Wan 2.7 admite un solo audio.')

        if (media.firstFrame || media.lastFrame || singleImage) {
          if (media.lastFrame && !media.firstFrame) throw new Error('Wan 2.7: el último fotograma necesita también un primer fotograma.')
          if (!singleImage && (media.images.length > 0 || media.videos.length > 0)) {
            throw new Error('Wan 2.7: los fotogramas inicial/final no se pueden combinar con referencias.')
          }
          const first = media.firstFrame || media.images[0]
          return {
            ...common,
            model: 'wan2.7',
            ...(prompt ? { prompt: prompt.slice(0, 5000) } : {}),
            duration: clampInt(payload?.duration, 2, 15, 5),
            image_with_roles: [
              { url: first, role: 'first_frame' },
              ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
            ],
          }
        }

        if (media.images.length > 0 || media.videos.length > 0) {
          if (!prompt) throw new Error('Wan 2.7 necesita un prompt en modo referencias.')
          if (media.images.length + media.videos.length > 5) throw new Error('Wan 2.7 admite como máximo 5 referencias (imágenes y videos).')
          return {
            ...common,
            model: 'wan2.7-r2v',
            prompt: retagPrompt(prompt, { image: (n) => `image ${n}`, video: (n) => `video ${n}` }).slice(0, 5000),
            size: allowed.includes(aspect) ? aspect : '16:9',
            duration: clampInt(payload?.duration, 2, media.videos.length > 0 ? 10 : 15, 5),
            ...(media.images.length > 0 ? { image_with_roles: media.images.map((url) => ({ url, role: 'reference_image' })) } : {}),
            ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
          }
        }

        if (!prompt) throw new Error('Wan 2.7 necesita un prompt.')
        return {
          ...common,
          model: 'wan2.7',
          prompt: prompt.slice(0, 5000),
          size: allowed.includes(aspect) ? aspect : '16:9',
          duration: clampInt(payload?.duration, 2, 15, 5),
          ...(media.audios.length > 0 ? { audio_url: media.audios[0] } : {}),
        }
      }

      case 'kling-classic': {
        // kling-v2-6 / kling-v3 (image_urls = first [+ last] frame), kling-v3-omni and
        // kling-video-o1 (image_with_roles with references cited as <<<image_N>>>, one reference
        // video in video_list). `mode` std = 720p, pro = 1080p, 4k (v3 / v3 Omni).
        const id = modelDef.id
        const isOmni = id === 'kling-v3-omni' || id === 'kling-video-o1'
        const label = modelDef.name
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error(`${label} necesita un prompt.`)
        if (media.audios.length > 0) throw new Error(`${label} no acepta audios de referencia.`)
        if (media.lastFrame && !media.firstFrame) throw new Error(`${label}: el último fotograma necesita también un primer fotograma.`)
        const fourK = resStr.includes('4k') && (id === 'kling-v3' || id === 'kling-v3-omni')
        const mode = fourK ? '4k' : resStr.includes('1080') || resStr === 'pro' ? 'pro' : 'std'
        const duration = id === 'kling-v2-6' || id === 'kling-video-o1'
          ? (Number(payload?.duration) >= 10 ? 10 : 5)
          : clampInt(payload?.duration, 3, 15, 5)
        const allowed = modelDef.aspectRatios || []
        const negative = String(payload?.negativePrompt || payload?.negative_prompt || '').trim().slice(0, 2500)
        const common = {
          model: apiModel,
          mode,
          duration,
          aspect_ratio: allowed.includes(aspect) ? aspect : '16:9',
          ...(negative && id !== 'kling-video-o1' ? { negative_prompt: negative } : {}),
        }

        if (!isOmni) {
          if (media.videos.length > 0) throw new Error(`${label} no acepta videos de referencia.`)
          const first = media.firstFrame || media.images[0] || null
          if ((media.firstFrame && media.images.length > 0) || media.images.length > 1) {
            throw new Error(`${label} solo usa primer y último fotograma; para imágenes de referencia usa Kling v3 Omni.`)
          }
          const frames = [first, media.lastFrame].filter((u): u is string => !!u)
          if (id === 'kling-v2-6' && media.lastFrame && mode !== 'pro') {
            throw new Error('Kling 2.6 necesita 1080p (modo pro) para usar el último fotograma.')
          }
          // v2.6: audio only in pro and never with a last frame
          const audio = wantsAudio(payload, false) && (id !== 'kling-v2-6' || (mode === 'pro' && !media.lastFrame))
          return {
            ...common,
            prompt: prompt.slice(0, 2500),
            audio,
            ...(frames.length > 0 ? { image_urls: frames } : {}),
          }
        }

        if (media.videos.length > 1) throw new Error(`${label} admite un solo video de referencia.`)
        // With a "feature" reference video only a first frame may accompany it
        if (media.videos.length > 0 && (media.lastFrame || media.images.length > (media.firstFrame ? 0 : 1))) {
          throw new Error(`${label}: con un video de referencia solo se puede usar un primer fotograma.`)
        }
        const singleImage = !media.firstFrame && !media.lastFrame && media.images.length === 1
        const first = media.firstFrame || (singleImage ? media.images[0] : null)
        const refs = singleImage ? [] : media.images
        if (id === 'kling-video-o1' && first && refs.length + (media.lastFrame ? 2 : 1) > 2) {
          throw new Error('Kling O1 no admite fotogramas inicial/final junto con más de 2 imágenes.')
        }
        // References first so the composer's @image1… point at the same files
        const roles = [
          ...refs.map((url) => ({ url, role: 'reference' })),
          ...(first ? [{ url: first, role: 'first_frame' }] : []),
          ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
        ]
        const audio = id === 'kling-v3-omni' && media.videos.length === 0 && wantsAudio(payload, false)
        return {
          ...common,
          prompt: retagPrompt(prompt, { image: (n) => `<<<image_${n}>>>` }),
          ...(id === 'kling-v3-omni' ? { audio } : {}),
          ...(roles.length > 0 ? { image_with_roles: roles } : {}),
          ...(media.videos.length > 0 ? { video_list: [{ video_url: media.videos[0], refer_type: 'feature', keep_original_sound: 'no' }] } : {}),
        }
      }

      case 'kling-3.0-turbo': {
        // docs.apimart.ai/en/api-reference/videos/kling-3.0-turbo/generation: first_frame_image +
        // resolution (no mode, last frame, references or audio field); aspect_ratio is t2v only
        const media = await this.collectMedia(payload)
        if (media.videos.length > 0 || media.audios.length > 0) throw new Error('Kling 3.0 Turbo no acepta videos ni audios de referencia.')
        if (media.lastFrame) throw new Error('Kling 3.0 Turbo no admite último fotograma.')
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        if (images.length > 1) throw new Error('Kling 3.0 Turbo admite una sola imagen (primer fotograma).')
        if (!prompt && images.length === 0) throw new Error('Kling 3.0 Turbo necesita un prompt.')
        const allowed = modelDef.aspectRatios || []
        return {
          model: apiModel,
          ...(prompt ? { prompt: prompt.slice(0, 2500) } : {}),
          resolution: resStr.includes('1080') ? '1080p' : '720p',
          duration: clampInt(payload?.duration, 3, 15, 5),
          ...(images[0] ? { first_frame_image: images[0] } : { aspect_ratio: allowed.includes(aspect) ? aspect : '16:9' }),
        }
      }

      case 'vidu-q3': {
        // vidu-q3-pro/generation (viduq3-pro / viduq3-turbo: 0 images t2v, 1 first frame, 2
        // first + last; aspect ratio only without images) and vidu-q3/generation (viduq3:
        // reference-to-video only, 1-7 images required, 3-16 s, no audio field)
        const isRef = modelDef.id === 'vidu-q3'
        const media = await this.collectMedia(payload)
        if (media.videos.length > 0 || media.audios.length > 0) throw new Error(`${modelDef.name} no acepta videos ni audios de referencia.`)
        const allowed = modelDef.aspectRatios || []
        const aspect_ratio = allowed.includes(aspect) ? aspect : '16:9'
        const resolution = pickResolution(modelDef, resStr, '720p')
        const seed = validSeed(payload, 4294967295)
        if (isRef) {
          const images = [media.firstFrame, ...media.images, media.lastFrame].filter((u): u is string => !!u)
          if (images.length === 0) throw new Error('Vidu Q3 (referencias) necesita entre 1 y 7 imágenes; no tiene texto a video.')
          if (images.length > 7) throw new Error('Vidu Q3 admite como máximo 7 imágenes de referencia.')
          if (!prompt) throw new Error('Vidu Q3 necesita un prompt.')
          return {
            model: apiModel,
            prompt: prompt.slice(0, 5000),
            image_urls: images,
            duration: clampInt(payload?.duration, 3, 16, 5),
            resolution,
            aspect_ratio,
            ...(seed != null ? { seed } : {}),
          }
        }
        if (media.lastFrame && !media.firstFrame) throw new Error(`${modelDef.name}: el último fotograma necesita también un primer fotograma.`)
        if ((media.firstFrame && media.images.length > 0) || media.images.length > 1) {
          throw new Error(`${modelDef.name} solo usa primer y último fotograma (sin imágenes de referencia).`)
        }
        const frames = [media.firstFrame || media.images[0], media.lastFrame].filter((u): u is string => !!u)
        if (!prompt && frames.length === 0) throw new Error(`${modelDef.name} necesita un prompt.`)
        return {
          model: apiModel,
          ...(prompt ? { prompt: prompt.slice(0, 2000) } : {}),
          duration: clampInt(payload?.duration, 1, 16, 5),
          resolution,
          audio: wantsAudio(payload, true),
          ...(frames.length > 0 ? { image_urls: frames } : { aspect_ratio }),
          ...(seed != null ? { seed } : {}),
        }
      }

      case 'grok-video': {
        // docs.apimart.ai/en/api-reference/videos/grok-imagine/official: base model
        // "grok-imagine-video", 480p / 720p, 1-15 s; image_urls optional; a video is edited
        // (video.url, with no other generation fields)
        const media = await this.collectMedia(payload)
        if (!prompt) throw new Error('Grok Imagine necesita un prompt.')
        if (media.audios.length > 0) throw new Error('Grok Imagine no acepta audios de referencia.')
        if (media.lastFrame) throw new Error('Grok Imagine no admite último fotograma.')
        if (media.videos.length > 1) throw new Error('Grok Imagine edita un solo video.')
        if (media.videos.length > 0) return { model: apiModel, prompt: prompt.slice(0, 8000), video: { url: media.videos[0] } }
        const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
        const allowed = modelDef.aspectRatios || []
        return {
          model: apiModel,
          prompt: prompt.slice(0, 8000),
          duration: clampInt(payload?.duration, 1, 15, 5),
          resolution: resStr.includes('720') ? '720p' : '480p',
          aspect_ratio: allowed.includes(aspect) ? aspect : '16:9',
          ...(images.length > 0 ? { image_urls: images } : {}),
        }
      }

      case 'pixverse-v6': {
        // docs.apimart.ai/en/api-reference/videos/pixverse-v6/generation: `size`, 1-15 s.
        // One image = image_urls (i2v), first + last frame (5 or 8 s), 2+ images = img_references,
        // a video = extend_from_task_id of the APIMart Pixverse v6 task that made it.
        if (!prompt) throw new Error('Pixverse v6 necesita un prompt.')
        const sources = this.videoSources(payload)
        const media = await this.collectMedia(payload, { skipVideos: true })
        if (media.audios.length > 0) throw new Error('Pixverse v6 no acepta audios de referencia.')
        const allowed = modelDef.aspectRatios || []
        const size = allowed.includes(aspect) ? aspect : '16:9'
        const seed = validSeed(payload)
        const negative = String(payload?.negativePrompt || payload?.negative_prompt || '').trim().slice(0, 2048)
        const requested = clampInt(payload?.duration, 1, 15, 5)
        const common = {
          model: apiModel,
          prompt: prompt.slice(0, 5000),
          resolution: pickResolution(modelDef, resStr, '540p'),
          audio: wantsAudio(payload, false),
          ...(negative ? { negative_prompt: negative } : {}),
          ...(seed != null ? { seed } : {}),
        }
        if (sources.length > 0) {
          if (sources.length > 1) throw new Error('Pixverse v6 extiende un solo video.')
          const jobId = this.findApimartSourceJob(sources[0], ['pixverse-v6'])
          if (!jobId) throw new Error('Pixverse v6 (APIMart) solo puede extender un video generado con Pixverse v6 en APIMart. Adjunta ese video desde la biblioteca.')
          return { ...common, duration: requested, extend_from_task_id: jobId }
        }
        if (media.lastFrame && !media.firstFrame) throw new Error('Pixverse v6: el último fotograma necesita también un primer fotograma.')
        if (media.firstFrame && media.lastFrame) {
          if (media.images.length > 0) throw new Error('Pixverse v6: los fotogramas inicial/final no se pueden combinar con referencias.')
          return { ...common, duration: requested <= 6 ? 5 : 8, first_frame_image: media.firstFrame, last_frame_image: media.lastFrame }
        }
        const first = media.firstFrame || (media.images.length === 1 ? media.images[0] : null)
        if (first) {
          if (media.firstFrame && media.images.length > 0) throw new Error('Pixverse v6: el primer fotograma no se puede combinar con imágenes de referencia.')
          return { ...common, duration: requested, image_urls: [first] }
        }
        if (media.images.length > 7) throw new Error('Pixverse v6 admite como máximo 7 imágenes de referencia.')
        return {
          ...common,
          duration: requested,
          size,
          ...(media.images.length > 0 ? { img_references: media.images } : {}),
        }
      }

      case 'pixverse-v7': {
        // docs.apimart.ai/en/api-reference/videos/pixverse-v7/generation: one model, no `mode`.
        // A first frame alone = single-image-to-video; any other media = Fusion with
        // image/video/audio_references named image1 / video1 / audio1 and cited as "@name ".
        // No last frame, extension, seed or negative prompt.
        const media = await this.collectMedia(payload)
        if (media.lastFrame) throw new Error('PixVerse V7 no admite último fotograma: usa un primer fotograma o referencias.')
        const text = pixverseV7Prompt(prompt)
        const allowed = modelDef.aspectRatios || []
        const common = {
          model: apiModel,
          duration: clampInt(payload?.duration, 3, 60, 5),
          resolution: pickResolution(modelDef, resStr.replace('-audio', ''), '720p'),
          audio: wantsAudio(payload, false),
        }
        // Same routing as on fal and KIE: the first frame alone animates; attached images are references
        if (media.firstFrame && media.images.length === 0 && media.videos.length === 0 && media.audios.length === 0) {
          return { ...common, image_urls: [media.firstFrame], ...(text ? { prompt: text } : {}) }
        }
        const refImages = [...(media.firstFrame ? [media.firstFrame] : []), ...media.images]
        if (refImages.length + media.videos.length > 0) {
          if (refImages.length > 30) throw new Error('PixVerse V7 admite como máximo 30 imágenes de referencia.')
          if (media.videos.length > 5 || media.audios.length > 5) throw new Error('PixVerse V7 admite como máximo 5 videos y 5 audios de referencia (30 s en total por tipo).')
          if (!text) throw new Error('PixVerse V7 Fusion necesita un prompt que cite las referencias (@image1, @video1, @audio1).')
          return {
            ...common,
            prompt: text.slice(0, 20000),
            aspect_ratio: aspect === 'auto' || aspect === 'adaptive' ? 'auto' : allowed.includes(aspect) ? aspect : 'auto',
            ...(refImages.length > 0 ? { image_references: refImages.map((url, i) => ({ url, ref_name: `image${i + 1}` })) } : {}),
            ...(media.videos.length > 0 ? { video_references: media.videos.map((url, i) => ({ url, ref_name: `video${i + 1}` })) } : {}),
            ...(media.audios.length > 0 ? { audio_references: media.audios.map((url, i) => ({ url, ref_name: `audio${i + 1}` })) } : {}),
          }
        }
        if (media.audios.length > 0) throw new Error('PixVerse V7: los audios de referencia necesitan al menos una imagen o un video de referencia.')
        if (!text) throw new Error('PixVerse V7 necesita un prompt.')
        return { ...common, prompt: text.slice(0, 20000), aspect_ratio: allowed.includes(aspect) ? aspect : '16:9' }
      }

      case 'gemini-omni': {
        // gemini-omni-1.1-flash-ext (omni-flash-ext: duration 4/6/8/10, 1 image frame or 1/3
        // reference images, one video), gemini-omni-1.1-flash (no duration, first/last frame,
        // references, one video to edit) and gemini-omni-flash-preview (720p only, 16 images,
        // one video). Output always has audio; no audio input.
        const id = modelDef.id
        const label = modelDef.name
        const media = await this.collectMedia(payload)
        if (media.audios.length > 0) throw new Error(`${label} no acepta audios de referencia.`)
        if (media.videos.length > 1) throw new Error(`${label} admite un solo video.`)
        const aspect_ratio = aspect === '9:16' ? '9:16' : '16:9'
        const resolution = pickResolution(modelDef, resStr, '720p')

        if (id === 'gemini-omni-1.1-flash-ext') {
          if (!prompt) throw new Error(`${label} necesita un prompt.`)
          if (media.lastFrame) throw new Error(`${label} no admite último fotograma.`)
          const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
          if (images.length === 2 || images.length > 3) throw new Error(`${label} admite 1 o 3 imágenes (no ${images.length}).`)
          const requested = clampInt(payload?.duration, 4, 10, 6)
          const duration = [4, 6, 8, 10].reduce((best, d) => (Math.abs(d - requested) < Math.abs(best - requested) ? d : best), 6)
          return {
            model: apiModel,
            prompt,
            resolution,
            aspect_ratio,
            ...(media.videos.length > 0 ? { video_urls: media.videos } : { duration }),
            ...(images.length > 0
              ? { image_urls: images, generation_type: images.length === 1 ? 'frame' : 'reference' }
              : {}),
          }
        }

        if (id === 'gemini-omni-flash-preview') {
          if (media.lastFrame) throw new Error(`${label} no admite último fotograma.`)
          const images = [media.firstFrame, ...media.images].filter((u): u is string => !!u)
          if (images.length > 16) throw new Error(`${label} admite como máximo 16 imágenes.`)
          if (!prompt && images.length === 0 && media.videos.length === 0) throw new Error(`${label} necesita un prompt.`)
          return {
            model: apiModel,
            ...(prompt ? { prompt } : {}),
            resolution: '720p',
            aspect_ratio,
            ...(images.length > 0 ? { image_urls: images } : {}),
            ...(media.videos.length > 0 ? { video_urls: media.videos } : {}),
          }
        }

        // gemini-omni-1.1-flash
        if (media.lastFrame && !media.firstFrame) throw new Error(`${label}: el último fotograma necesita también un primer fotograma.`)
        if (!prompt && !media.firstFrame && media.images.length === 0 && media.videos.length === 0) throw new Error(`${label} necesita un prompt.`)
        const common = { model: apiModel, ...(prompt ? { prompt } : {}), resolution, aspect_ratio }
        if (media.videos.length > 0) {
          if (!prompt) throw new Error(`${label} necesita un prompt para editar el video.`)
          return {
            ...common,
            video_urls: media.videos,
            metadata: { task: 'edit' },
            ...(media.images.length > 0 ? { image_urls: media.images } : {}),
          }
        }
        if (media.firstFrame) {
          // Frames and references together go through image_with_roles (image_urls would win)
          if (media.images.length > 0) {
            return {
              ...common,
              image_with_roles: [
                { url: media.firstFrame, role: 'first_frame' },
                ...(media.lastFrame ? [{ url: media.lastFrame, role: 'last_frame' }] : []),
                ...media.images.map((url) => ({ url, role: 'reference' })),
              ],
            }
          }
          return {
            ...common,
            first_frame_image: media.firstFrame,
            ...(media.lastFrame ? { last_frame_image: media.lastFrame } : {}),
          }
        }
        return {
          ...common,
          // One image is a starting frame; several are subject/style references
          ...(media.images.length > 0 ? { image_urls: media.images } : {}),
          ...(media.images.length > 1 ? { metadata: { task: 'reference_to_video' } } : {}),
        }
      }

      default:
        throw new Error(`APIMart: builder desconocido para ${modelDef.id}`)
    }
  }

  private async getStatus(task: any, apimartTaskId: string): Promise<ApimartTaskStatusResponse> {
    // Flow Music tasks have their own query endpoint; Seed Audio 1.5 uses the common one
    let taskModel = ''
    try { taskModel = (typeof task?.payload === 'string' ? JSON.parse(task.payload) : task?.payload)?.model || '' } catch {}
    if (task?.type === 'audio' && getApimartModel(taskModel)?.builder !== 'seed-audio') {
      return (await this.apiClient.getMusicTaskStatus(apimartTaskId)) as unknown as ApimartTaskStatusResponse
    }
    return this.apiClient.getTaskStatus(apimartTaskId)
  }

  private async pollTask(taskId: string, apimartTaskId: string, task?: any): Promise<ApimartTaskStatusResponse> {
    const raw = getRawDb()
    while (true) {
      const statusRes = await this.getStatus(task, apimartTaskId)
      const data = statusRes.data || (statusRes as any)
      const status = data.status || statusRes.status

      this.emit('task:progress', {
        taskId,
        state: status,
        progress: data.progress,
      })

      if (status === 'completed' || status === 'SUCCESS') {
        return statusRes
      }

      if (status === 'failed' || status === 'FAILED') {
        const msg = data.error?.message || data.fail_reason || statusRes.error?.message || 'APIMart task failed'
        throw new RemoteJobFailedError(msg)
      }

      if (status === 'cancelled') {
        throw new Error('APIMart task was cancelled')
      }

      raw.prepare('UPDATE tasks SET updated_at = ? WHERE task_id = ?').run(Date.now(), taskId)
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS))
    }
  }

  private extractOutputUrl(statusRes: ApimartTaskStatusResponse): string | null {
    const data = statusRes.data || (statusRes as any)
    const result = data.result || statusRes.result

    if (!result) return null

    // Check images
    if (result.images && Array.isArray(result.images) && result.images.length > 0) {
      const item = result.images[0]
      if (typeof item === 'string') return item
      if (item?.url) {
        return Array.isArray(item.url) ? item.url[0] : item.url
      }
    }

    // Check videos
    if (result.videos && Array.isArray(result.videos) && result.videos.length > 0) {
      const item = result.videos[0]
      if (typeof item === 'string') return item
      if (item?.url) {
        return Array.isArray(item.url) ? item.url[0] : item.url
      }
    }

    // Flow Music: result.music[0].audio_url (m4a); wav_url as fallback
    if (Array.isArray(result.music) && result.music.length > 0) {
      const item = result.music[0]
      if (typeof item === 'string') return item
      if (item?.audio_url) return item.audio_url
      if (item?.wav_url) return item.wav_url
    }

    // Seed Audio 1.5: result.audios[0].url, or its items[] (one per track) on separation
    if (Array.isArray(result.audios) && result.audios.length > 0) {
      const item = result.audios[0]
      if (typeof item === 'string') return item
      if (item?.url) return Array.isArray(item.url) ? item.url[0] : item.url
      if (Array.isArray(item?.items) && item.items[0]?.url) return item.items[0].url
    }

    if (result.url) {
      return Array.isArray(result.url) ? result.url[0] : result.url
    }

    return null
  }

  /**
   * Outputs of a Seed Audio 1.5 task beyond the one extractOutputUrl returns: the other
   * separated tracks (result.audios[0].items) and the dubbed video (result.dubbed_video).
   */
  private extractExtraOutputs(statusRes: ApimartTaskStatusResponse, primaryUrl: string | null): { kind: 'audio' | 'video'; url: string; stem?: string; description?: string }[] {
    const data = statusRes.data || (statusRes as any)
    const result: any = data.result || statusRes.result
    if (!result) return []
    const out: { kind: 'audio' | 'video'; url: string; stem?: string; description?: string }[] = []
    const items = Array.isArray(result.audios?.[0]?.items) ? result.audios[0].items : []
    for (const item of items) {
      if (typeof item?.url === 'string' && item.url !== primaryUrl) out.push({ kind: 'audio', url: item.url, stem: item.type, description: item.description })
    }
    const video = typeof result.dubbed_video === 'string' ? result.dubbed_video : result.dubbed_video?.url
    if (typeof video === 'string' && HTTP_RE.test(video)) out.push({ kind: 'video', url: video })
    return out
  }

  private async handleSuccess(task: any, statusRes: ApimartTaskStatusResponse) {
    const raw = getRawDb()
    const taskId = task.taskId || task.task_id
    const taskPayload = typeof task.payload === 'string' ? JSON.parse(task.payload) : (task.payload || {})
    const assetId = crypto.randomUUID()
    const remoteUrl = this.extractOutputUrl(statusRes)
    // The real charge, on the task and on its first asset (a task is billed once)
    const costCredits = apimartTaskCostCredits(statusRes)
    if (costCredits != null) {
      logRun(raw, taskId, 'cost', `Coste informado por APIMart: $${(costCredits / CREDITS_PER_DOLLAR).toFixed(4)}`, apimartRawCost(statusRes))
      raw.prepare('UPDATE tasks SET credits_used = ? WHERE task_id = ?').run(costCredits, taskId)
    }
    // Without a cost no 'cost' line is logged, so backfillCosts asks again on the next start

    const updatePlaceholder = (rawFields: Record<string, any>) => {
      const placeholder = raw.prepare('SELECT id FROM assets WHERE task_id = ? ORDER BY created_at ASC LIMIT 1').get(taskId) as any
      if (!placeholder) return null
      const fields = costCredits != null ? { ...rawFields, credits_used: costCredits } : rawFields
      const sets = Object.keys(fields).map((k) => `${k} = ?`).join(', ')
      raw.prepare(`UPDATE assets SET ${sets}, updated_at = ? WHERE id = ?`)
        .run(...Object.values(fields), Date.now(), placeholder.id)
      return placeholder.id
    }

    let localAssetId: string | null = null

    if (remoteUrl) {
      const isAudio = task.type === 'audio'
      const isImage = !isAudio && (task.type === 'image' || taskPayload?.mode === 'image')
      const isWav = isAudio && /\.wav(\?|$)/i.test(remoteUrl)
      // Seed Audio 1.5 answers mp3 unless another format was asked for; Flow Music answers m4a
      const isMp3 = isAudio && !isWav && (/\.mp3(\?|$)/i.test(remoteUrl) || (getApimartModel(taskPayload?.model)?.builder === 'seed-audio' && !/\.(m4a|ogg|opus)(\?|$)/i.test(remoteUrl)))
      const ext = isImage ? 'png' : isAudio ? (isWav ? 'wav' : isMp3 ? 'mp3' : 'm4a') : 'mp4'
      const mime = isImage ? 'image/png' : isAudio ? (isWav ? 'audio/wav' : isMp3 ? 'audio/mpeg' : 'audio/mp4') : 'video/mp4'
      const fileName = `${assetId}.${ext}`
      const taskWs = task.workspace_id || getTaskWorkspace(taskId)
      const subDir = workspaceAssetSubDir(isImage ? 'image' : isAudio ? 'audio' : 'video', taskWs)
      const localPath = `${subDir}/${fileName}`

      try {
        logRun(raw, taskId, 'download', `Downloading asset: ${remoteUrl.substring(0, 80)}...`)
        const buffer = await this.apiClient.downloadAsset(remoteUrl)
        await fs.mkdir(subDir, { recursive: true })
        await fs.writeFile(localPath, buffer)

        let fileSize = buffer.length
        if (!isImage && !isAudio) {
          try {
            const res = await ensurePlayableVideo(localPath)
            fileSize = res.size
          } catch {}
        }

        localAssetId = updatePlaceholder({
          file_path: remoteUrl,
          local_path: localPath,
          file_name: fileName,
          mime_type: mime,
          model_used: taskPayload?.model || '',
          prompt: taskPayload?.prompt || '',
          parameters: JSON.stringify(redactPayload(taskPayload)),
          file_size: fileSize,
        })
      } catch (err: any) {
        logRun(raw, taskId, 'download-error', `Download failed: ${err.message}`, null, 'error')
        console.error('[ApimartQueue] Failed to download asset:', err.message)
        localAssetId = updatePlaceholder({
          file_path: remoteUrl,
          file_name: `remote-${assetId}`,
          mime_type: mime,
          model_used: taskPayload?.model || '',
          prompt: taskPayload?.prompt || '',
          parameters: JSON.stringify(redactPayload(taskPayload)),
        })
      }
    } else {
      const isImage = task.type === 'image'
      const mime = isImage ? 'image/png' : task.type === 'audio' ? 'audio/mp4' : 'video/mp4'
      localAssetId = updatePlaceholder({
        file_path: '',
        file_name: `completed-${assetId}`,
        mime_type: mime,
        model_used: taskPayload?.model || '',
        prompt: taskPayload?.prompt || '',
        parameters: JSON.stringify(redactPayload(taskPayload)),
      })
    }

    // Seed Audio 1.5: the other separated tracks and the dubbed video become extra assets of the task
    for (const extra of this.extractExtraOutputs(statusRes, remoteUrl)) {
      const extraId = crypto.randomUUID()
      const isVideo = extra.kind === 'video'
      const extraExt = isVideo ? 'mp4' : /\.wav(\?|$)/i.test(extra.url) ? 'wav' : 'mp3'
      const extraMime = isVideo ? 'video/mp4' : extraExt === 'wav' ? 'audio/wav' : 'audio/mpeg'
      const taskWs = task.workspace_id || getTaskWorkspace(taskId)
      const extraDir = workspaceAssetSubDir(extra.kind, taskWs)
      let extraPath: string | null = null
      let extraSize = 0
      try {
        const buffer = await this.apiClient.downloadAsset(extra.url)
        await fs.mkdir(extraDir, { recursive: true })
        extraPath = `${extraDir}/${extraId}.${extraExt}`
        await fs.writeFile(extraPath, buffer)
        extraSize = buffer.length
      } catch (err: any) {
        logRun(raw, taskId, 'download-error', `Extra output download failed: ${err.message}`, null, 'error')
      }
      raw.prepare(
        `INSERT INTO assets (id, type, file_path, local_path, file_name, mime_type, model_used, provider, prompt, parameters, file_size, credits_used, task_id, workspace_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        extraId, extra.kind, extra.url, extraPath, extraPath ? `${extraId}.${extraExt}` : `remote-${extraId}`, extraMime,
        taskPayload?.model || '', 'apimart', taskPayload?.prompt || '',
        JSON.stringify({ ...redactPayload(taskPayload), ...(extra.stem ? { stem: extra.stem, stemDescription: extra.description || '' } : {}) }),
        extraSize, 0, taskId, taskWs, Date.now(), Date.now()
      )
    }

    raw.prepare(
      'UPDATE tasks SET status = ?, result_asset_id = ?, completed_at = ?, updated_at = ? WHERE task_id = ?'
    ).run('completed', localAssetId, Date.now(), Date.now(), taskId)
    // A Seedance 2.5 final: mark its draft as finalized and link the final asset
    if (taskPayload?.draftSourceTaskId && localAssetId) {
      updateDraftAssetFlags('apimart', String(taskPayload.draftSourceTaskId), { draftFinalTaskId: taskId, draftFinalAssetId: localAssetId, draftFinalError: null })
    }
    raw.save()

    logRun(raw, taskId, 'completed', 'APIMart task completed successfully', { assetId: localAssetId })
    this.emit('task:completed', { taskId, assetId: localAssetId, result: statusRes })
  }

  private async handleFailure(task: any, errorMessage: string) {
    const raw = getRawDb()
    const taskId = task.taskId || task.task_id
    const retryCount = (task.retryCount ?? task.retry_count ?? 0) + 1

    const isNonRetryable =
      errorMessage.includes('400') ||
      errorMessage.includes('401') ||
      errorMessage.includes('403') ||
      errorMessage.includes('404') ||
      errorMessage.includes('422') ||
      errorMessage.toLowerCase().includes('validation') ||
      errorMessage.toLowerCase().includes('unsupported') ||
      errorMessage.toLowerCase().includes('invalid')

    // Only resume an accepted job; never resubmit (see canAutoResume)
    if (retryCount <= MAX_RETRIES && !isNonRetryable && canAutoResume(taskId)) {
      logRun(raw, taskId, 'retry', `Retrying task (attempt ${retryCount}/${MAX_RETRIES}): ${errorMessage}`, null, 'warn')
      raw.prepare('UPDATE tasks SET status = ?, retry_count = ?, error_message = ?, updated_at = ? WHERE task_id = ?')
        .run('pending', retryCount, errorMessage, Date.now(), taskId)
      this.coolingDown.add(taskId)
      setTimeout(() => {
        this.coolingDown.delete(taskId)
        this.processQueue()
      }, 5000)
    } else {
      logRun(raw, taskId, 'failed', `Task permanently failed: ${errorMessage}`, null, 'error')
      raw.prepare('UPDATE tasks SET status = ?, error_message = ?, updated_at = ? WHERE task_id = ?')
        .run('failed', errorMessage, Date.now(), taskId)
      markPlaceholderFailed(taskId, errorMessage)
      releaseDraftOfFinal('apimart', task, errorMessage)
      this.emit('task:failed', { taskId, error: errorMessage })
    }
    raw.save()
  }

  /**
   * Fills in the real cost of tasks that finished before it was recorded, or whose status came
   * back without one: asks APIMart once per task of the last days. A task that was asked leaves
   * a 'cost' line in its log and is not asked again.
   */
  async backfillCosts(): Promise<{ asked: number; saved: number }> {
    const raw = getRawDb()
    const since = Date.now() - COST_BACKFILL_DAYS * 24 * 60 * 60 * 1000
    const rows = raw.prepare(
      `SELECT task_id, type, payload, external_id FROM tasks
       WHERE provider = 'apimart' AND status = 'completed' AND external_id IS NOT NULL AND external_id != ''
         AND COALESCE(credits_used, 0) = 0 AND completed_at >= ?
         AND NOT EXISTS (SELECT 1 FROM run_logs l WHERE l.task_id = tasks.task_id AND l.step = 'cost')
       ORDER BY completed_at DESC LIMIT ?`
    ).all(since, COST_BACKFILL_MAX) as any[]
    let saved = 0
    for (const row of rows) {
      const taskId = row.taskId || row.task_id
      const externalId = row.externalId || row.external_id
      try {
        const statusRes = await this.getStatus(row, externalId)
        const costCredits = apimartTaskCostCredits(statusRes)
        if (costCredits != null) {
          raw.prepare('UPDATE tasks SET credits_used = ? WHERE task_id = ?').run(costCredits, taskId)
          raw.prepare(
            'UPDATE assets SET credits_used = ? WHERE id = (SELECT id FROM assets WHERE task_id = ? ORDER BY created_at ASC LIMIT 1)'
          ).run(costCredits, taskId)
          logRun(raw, taskId, 'cost', `Coste informado por APIMart (recuperado): $${(costCredits / CREDITS_PER_DOLLAR).toFixed(4)}`, apimartRawCost(statusRes))
          saved++
        } else {
          logRun(raw, taskId, 'cost', 'APIMart no informó el coste de esta tarea')
        }
      } catch (err: any) {
        // No log line: the task is asked again on the next start
        console.warn('[ApimartQueue] cost backfill failed for', taskId, err?.message)
      }
      await new Promise((r) => setTimeout(r, 250))
    }
    if (rows.length > 0) raw.save()
    return { asked: rows.length, saved }
  }

  // ─── RecoverableQueue (see task-recovery.ts) ─────────────────

  async checkRemote(task: any, apimartTaskId: string): Promise<RemoteTaskStatus> {
    const statusRes = await this.getStatus(task, apimartTaskId)
    const data = statusRes.data || (statusRes as any)
    const status = data.status || statusRes.status
    if (status === 'completed' || status === 'SUCCESS') return { state: 'completed', result: statusRes }
    if (status === 'failed' || status === 'FAILED') {
      return { state: 'failed', error: data.error?.message || data.fail_reason || statusRes.error?.message || 'APIMart task failed' }
    }
    if (status === 'cancelled') return { state: 'failed', error: 'APIMart task was cancelled' }
    return { state: 'running', detail: status, progress: data.progress }
  }

  async completeRemote(task: any, result: ApimartTaskStatusResponse): Promise<void> {
    await this.handleSuccess(task, result)
  }

  async cancelTask(taskId: string): Promise<boolean> {
    const raw = getRawDb()
    raw.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE task_id = ?').run('cancelled', Date.now(), taskId)
    markPlaceholderFailed(taskId, 'Cancelled by user')
    releaseDraftOfFinal('apimart', raw.prepare('SELECT payload FROM tasks WHERE task_id = ?').get(taskId), 'Cancelled by user')
    raw.save()
    this.processing.delete(taskId)
    this.emit('task:failed', { taskId, error: 'Cancelled by user' })
    return true
  }
}

// Global queue singleton
let globalQueue: ApimartQueue | null = null

export function getApimartQueue(apiKey: string): ApimartQueue {
  if (!globalQueue) {
    globalQueue = new ApimartQueue(apiKey)
    // Once per run, away from start-up work
    const queue = globalQueue
    setTimeout(() => {
      queue.backfillCosts()
        .then((r) => { if (r.asked > 0) console.log(`[ApimartQueue] cost backfill: ${r.saved}/${r.asked} tasks`) })
        .catch((err) => console.warn('[ApimartQueue] cost backfill failed:', err?.message))
    }, 20000)
  } else {
    globalQueue.setApiKey(apiKey)
  }
  return globalQueue
}

registerRecoverableProvider('apimart', () => {
  const key = readApiKey('apimartApiKey')
  return key ? getApimartQueue(key) : null
})

import crypto from 'crypto'
import os from 'os'
import path from 'path'
import fs from 'fs/promises'
import type { IpcContext } from './context'
import { readSetting } from './helpers'
import { getAssetManager } from '../services/asset-manager'
import { getRawDb } from '../db'

const ELEVENLABS_BASE = 'https://api.elevenlabs.io'
const DEFAULT_MODEL = 'eleven_multilingual_v3'

// Fallback list when the models endpoint is unavailable (v3 models included)
const ELEVENLABS_MODELS_FALLBACK = [
  { id: 'eleven_v4', name: 'Eleven v4 (flagship)' },
  { id: 'eleven_v4_turbo', name: 'Eleven v4 Turbo (~100 ms)' },
  { id: 'eleven_v3_flash', name: 'Eleven v3 Flash (fastest)' },
  { id: 'eleven_v3', name: 'Eleven v3' },
  { id: 'eleven_multilingual_v3_flash', name: 'Eleven Multilingual v3 Flash' },
  { id: 'eleven_multilingual_v3', name: 'Eleven Multilingual v3' },
  { id: 'eleven_turbo_v2_5', name: 'Eleven Turbo v2.5' },
  { id: 'eleven_flash_v2_5', name: 'Eleven Flash v2.5' },
  { id: 'eleven_multilingual_v2', name: 'Eleven Multilingual v2' },
  { id: 'eleven_turbo_v2', name: 'Eleven Turbo v2' },
  { id: 'eleven_flash_v2', name: 'Eleven Flash v2' },
  { id: 'eleven_monolingual_v1', name: 'Eleven Monolingual v1' },
  { id: 'eleven_multilingual_v1', name: 'Eleven Multilingual v1' },
]

// Sound-effect models; the first is the default (SFX v2 is deprecated, removed 2027-03-01)
const SFX_MODELS = ['eleven_text_to_sound_v3', 'eleven_text_to_sound_v2'] as const

function requireElevenLabsKey(): string {
  const key = readSetting('elevenlabsApiKey')
  if (!key) throw new Error('ElevenLabs API key not configured. Add it in Settings → Providers.')
  return key
}

async function request<T>(endpoint: string, options: RequestInit = {}, apiKey?: string, timeoutMs = 120000): Promise<T> {
  const key = apiKey || requireElevenLabsKey()
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${ELEVENLABS_BASE}${endpoint}`, {
      ...options,
      headers: {
        'xi-api-key': key,
        ...(options.body && typeof options.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      let detail = `ElevenLabs API Error (${response.status})`
      try {
        const body = await response.json()
        const d = body?.detail
        if (d) {
          // Structured errors ({ message, status }) keep the status code so the renderer can react to it
          detail = typeof d === 'string' ? d : d.message ? `${d.message}${d.status ? ` [${d.status}]` : ''}` : JSON.stringify(d)
        }
      } catch { /* non-JSON error body */ }
      if (response.status === 401) detail = 'Unauthorized - invalid ElevenLabs API key'
      if (response.status === 422) detail = 'Validation error: check the voice and text'
      throw new Error(detail)
    }

    const contentType = response.headers.get('content-type') || ''
    if (
      contentType.includes('application/json') ||
      endpoint.includes('/v1/voices') ||
      endpoint.includes('/v2/voices') ||
      endpoint.includes('/v1/shared-voices') ||
      endpoint.includes('/v1/models') ||
      endpoint.includes('/v1/user')
    ) {
      return await response.json()
    }
    return await response.arrayBuffer() as unknown as T
  } catch (err: any) {
    clearTimeout(timeoutId)
    if (err.name === 'AbortError') throw new Error('ElevenLabs request timed out')
    throw err
  }
}

export function registerElevenLabsHandlers({ handle }: IpcContext) {
  handle('elevenlabs:models', async () => {
    try {
      const models = await request<Array<{ model_id: string; name: string; description?: string }>>('/v1/models')
      if (models.length === 0) return ELEVENLABS_MODELS_FALLBACK
      return models.map((m) => ({
        id: m.model_id,
        label: m.name,
        detail: m.description,
      }))
    } catch {
      return ELEVENLABS_MODELS_FALLBACK
    }
  })

  handle('elevenlabs:voices', async (_e, opts?: {
    pageSize?: number
    nextPageToken?: string
    search?: string
    searchLibrary?: boolean
    language?: string
    accent?: string
    gender?: string
  }) => {
    interface VoiceLike {
      voice_id: string
      name?: string
      category?: string
      labels?: Record<string, string>
      preview_url?: string
      verified_languages?: Array<{ language?: string; accent?: string; locale?: string }>
      voice_verification?: { language?: string }
      accent?: string
      gender?: string
      age?: string
      descriptive?: string
      use_case?: string
      language?: string
    }

    const pageSize = Math.min(100, Math.max(1, opts?.pageSize || 50))
    const searchQuery = opts?.search?.trim() || ''
    const language = opts?.language?.trim().toLowerCase() || ''
    const accent = opts?.accent?.trim().toLowerCase() || ''
    const gender = opts?.gender?.trim().toLowerCase() || ''
    const hasAttrFilters = !!(language || accent || gender)
    const useLibrary = opts?.searchLibrary !== false && (!!searchQuery || hasAttrFilters)
    const cap = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : undefined)

    // Library pages are numeric; they travel in the same token as `lib:<page>`
    const libPage = opts?.nextPageToken?.startsWith('lib:') ? Number(opts.nextPageToken.slice(4)) || 0 : 0
    const isLibraryContinuation = useLibrary && !!opts?.nextPageToken?.startsWith('lib:')

    const normalize = (v: VoiceLike) => {
      const verified = v.verified_languages?.[0]
      const lang = v.language || verified?.language || v.voice_verification?.language || undefined
      const acc = v.accent || v.labels?.accent || cap(verified?.accent) || undefined
      const gen = v.gender || v.labels?.gender || undefined
      const category = v.category || (v.use_case ? `${v.use_case}` : undefined)
      return {
        id: v.voice_id,
        label: v.name,
        language: lang,
        accent: acc,
        gender: gen ? cap(gen) : undefined,
        category,
        detail: [category, acc || gen || lang, v.descriptive].filter(Boolean).join(' · ') || undefined,
        previewUrl: v.preview_url || undefined,
      }
    }

    // /v2/voices has no language/accent/gender params, so account voices are
    // matched here against the normalized fields
    const matchesAttrs = (v: ReturnType<typeof normalize>) =>
      (!language || (v.language || '').toLowerCase() === language) &&
      (!accent || (v.accent || '').toLowerCase().includes(accent)) &&
      (!gender || (v.gender || '').toLowerCase() === gender)

    // 1. Account & default catalog voices (/v2/voices). With filters active only
    //    the first page is merged; paging then continues through the library.
    let v2Voices: VoiceLike[] = []
    let hasMore = false
    let nextPageToken: string | undefined

    if (!isLibraryContinuation) {
      const query = new URLSearchParams({ page_size: String(useLibrary ? 100 : pageSize) })
      if (!useLibrary && opts?.nextPageToken) query.set('next_page_token', opts.nextPageToken)
      if (searchQuery) query.set('search', searchQuery)
      try {
        const data = await request<{ voices: VoiceLike[]; has_more?: boolean; next_page_token?: string }>(`/v2/voices?${query.toString()}`)
        v2Voices = data.voices || []
        if (!useLibrary) {
          hasMore = !!data.has_more
          nextPageToken = data.has_more ? data.next_page_token : undefined
        }
      } catch (v2Err) {
        console.warn('[ElevenLabs] /v2/voices query failed, trying /v1/voices:', v2Err)
        try {
          const v1Data = await request<{ voices: VoiceLike[] }>('/v1/voices')
          v2Voices = v1Data.voices || []
        } catch (v1Err) {
          console.error('[ElevenLabs] Failed fetching voices:', v1Err)
        }
      }
    }

    // 2. Public Voice Library (/v1/shared-voices) filtered server-side
    let sharedVoices: VoiceLike[] = []
    if (useLibrary) {
      try {
        const sharedQuery = new URLSearchParams({ page_size: String(pageSize), page: String(libPage) })
        if (searchQuery) sharedQuery.set('search', searchQuery)
        if (language) sharedQuery.set('language', language)
        if (accent) sharedQuery.set('accent', accent)
        if (gender) sharedQuery.set('gender', gender)
        const sharedData = await request<{ voices: VoiceLike[]; has_more?: boolean }>(`/v1/shared-voices?${sharedQuery.toString()}`)
        if (Array.isArray(sharedData?.voices)) sharedVoices = sharedData.voices
        hasMore = !!sharedData?.has_more
        nextPageToken = hasMore ? `lib:${libPage + 1}` : undefined
      } catch (sharedErr) {
        console.warn('[ElevenLabs] /v1/shared-voices query notice:', sharedErr)
      }
    }

    // 3. Merge & Deduplicate
    const seenIds = new Set<string>()
    const voices = []
    for (const v of v2Voices) {
      if (!v.voice_id || seenIds.has(v.voice_id)) continue
      const n = normalize(v)
      if (hasAttrFilters && !matchesAttrs(n)) continue
      seenIds.add(v.voice_id)
      voices.push(n)
    }
    for (const v of sharedVoices) {
      if (!v.voice_id || seenIds.has(v.voice_id)) continue
      seenIds.add(v.voice_id)
      voices.push(normalize(v))
    }

    return {
      voices,
      hasMore,
      nextPageToken,
    }
  })

  handle('elevenlabs:generate', async (event, params) => {
    const startTime = Date.now()
    const sender = event.sender
    const apiKey = requireElevenLabsKey()
    const voiceId: string = params?.voiceId
    const text: string = params?.prompt
    if (!voiceId) throw new Error('Select a voice first')
    if (!text || !text.trim()) throw new Error('Text is required')

    const clamp01 = (v: any, d = 0) => Math.max(0, Math.min(1, Number.isFinite(Number(v)) ? Number(v) : d))
    // ElevenLabs only accepts speed between 0.7 and 1.2
    const speed = Math.max(0.7, Math.min(1.2, Number(params?.speed) || 1))
    const stability = clamp01(params?.stability, 0.5)
    const similarityBoost = clamp01(params?.similarityBoost, 0.75)
    const style = clamp01(params?.style, 0)
    const useSpeakerBoost = params?.useSpeakerBoost !== false
    const modelId = params?.model || DEFAULT_MODEL

    sender.send('local:audio:progress', { status: 'generating', message: 'Generando audio con ElevenLabs...', pct: 40 })
    const buffer = await request<ArrayBuffer>(
      `/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: {
            stability,
            similarity_boost: similarityBoost,
            style,
            use_speaker_boost: useSpeakerBoost,
            speed,
          },
        }),
      },
      apiKey,
    )

    const tmpPath = path.join(os.tmpdir(), `openfield-elevenlabs-${crypto.randomUUID()}.mp3`)
    await fs.writeFile(tmpPath, Buffer.from(buffer))
    try {
      sender.send('local:audio:progress', { status: 'saving', message: 'Guardando audio...', pct: 90 })
      const asset = await getAssetManager().importFile(tmpPath, 'audio')
      const db = getRawDb()
      const elapsedMs = Math.max(0, Date.now() - startTime)
      const genTimeSeconds = Number((elapsedMs / 1000).toFixed(1))
      const storedParams = JSON.stringify({
        engine: 'elevenlabs',
        voiceId,
        model: modelId,
        speed,
        stability,
        similarityBoost,
        style,
        useSpeakerBoost,
        generationTimeSeconds: genTimeSeconds,
        generationTime: `${genTimeSeconds}s`,
        generationTimeMs: elapsedMs,
      })
      db.prepare(
        `UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = 'elevenlabs', credits_used = 0 WHERE id = ?`
      ).run(text, `elevenlabs:${voiceId}`, storedParams, asset.id)
      db.saveSync()
      sender.send('local:audio:progress', { status: 'completed', message: 'Audio generado', pct: 100 })
      return asset
    } finally {
      fs.unlink(tmpPath).catch(() => {})
    }
  })

  handle('elevenlabs:generateDialogue', async (event, params: {
    inputs: Array<{ text: string; voiceId: string }>
    model?: string
    languageCode?: string
  }) => {
    const startTime = Date.now()
    const sender = event.sender
    const apiKey = requireElevenLabsKey()
    const rawInputs = params?.inputs || []
    if (!Array.isArray(rawInputs) || rawInputs.length === 0) {
      throw new Error('Dialogue inputs are required')
    }

    const inputs = rawInputs
      .map((item) => ({
        text: (item.text || '').trim(),
        voice_id: item.voiceId,
      }))
      .filter((item) => item.text && item.voice_id)

    if (inputs.length === 0) {
      throw new Error('At least one dialogue line with a valid voiceId is required')
    }

    const modelId = params?.model || 'eleven_v3'

    sender.send('local:audio:progress', { status: 'generating', message: 'Generando diálogo multi-voz con ElevenLabs...', pct: 40 })

    const buffer = await request<ArrayBuffer>(
      '/v1/text-to-dialogue',
      {
        method: 'POST',
        body: JSON.stringify({
          inputs,
          model_id: modelId.startsWith('eleven_') ? modelId : 'eleven_v3',
          ...(params?.languageCode ? { language_code: params.languageCode } : {}),
        }),
      },
      apiKey,
    )

    const tmpPath = path.join(os.tmpdir(), `openfield-elevenlabs-dialogue-${crypto.randomUUID()}.mp3`)
    await fs.writeFile(tmpPath, Buffer.from(buffer))
    try {
      sender.send('local:audio:progress', { status: 'saving', message: 'Guardando diálogo...', pct: 90 })
      const asset = await getAssetManager().importFile(tmpPath, 'audio')
      const db = getRawDb()
      const elapsedMs = Math.max(0, Date.now() - startTime)
      const genTimeSeconds = Number((elapsedMs / 1000).toFixed(1))
      const combinedText = inputs.map((i) => i.text).join(' ')
      const storedParams = JSON.stringify({
        engine: 'elevenlabs:dialogue',
        inputs,
        model: modelId,
        generationTimeSeconds: genTimeSeconds,
        generationTime: `${genTimeSeconds}s`,
        generationTimeMs: elapsedMs,
      })
      db.prepare(
        `UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = 'elevenlabs', credits_used = 0 WHERE id = ?`
      ).run(combinedText, `elevenlabs:dialogue:${modelId}`, storedParams, asset.id)
      db.saveSync()
      sender.send('local:audio:progress', { status: 'completed', message: 'Diálogo generado', pct: 100 })
      return asset
    } finally {
      fs.unlink(tmpPath).catch(() => {})
    }
  })

  handle('elevenlabs:voiceChange', async (event, params) => {
    const sender = event.sender
    const apiKey = requireElevenLabsKey()
    const voiceId: string = params?.voiceId
    if (!voiceId) throw new Error('Select a target voice first')
    const audioBase64: string = params?.audioBase64
    if (!audioBase64) throw new Error('No audio provided. Insert, upload, drop or record an audio clip.')
    const mime: string = params?.audioMime || 'audio/wav'
    const fileName: string = params?.fileName || `voicechanger-${Date.now()}.wav`

    sender.send('local:audio:progress', { status: 'generating', message: 'Convirtiendo la voz con ElevenLabs...', pct: 40 })

    const form = new FormData()
    form.append('audio', new Blob([Buffer.from(audioBase64, 'base64')], { type: mime }), fileName)
    // Speech-to-speech conversion model (the TTS models are not valid here)
    const stsModel = params?.model && String(params.model).includes('sts') ? params.model : 'eleven_multilingual_sts_v2'
    form.append('model_id', stsModel)
    form.append('output_format', 'mp3_44100_128')

    let response: Response
    try {
      response = await fetch(`${ELEVENLABS_BASE}/v1/speech-to-speech/${encodeURIComponent(voiceId)}`, {
        method: 'POST',
        headers: { 'xi-api-key': apiKey },
        body: form,
        signal: AbortSignal.timeout(120000),
      })
    } catch (err: any) {
      if (err?.name === 'TimeoutError' || err?.name === 'AbortError') throw new Error('ElevenLabs request timed out')
      throw err
    }

    if (!response.ok) {
      let detail = `ElevenLabs API Error (${response.status})`
      try {
        const body = await response.json()
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
      } catch { /* non-JSON error body */ }
      if (response.status === 401) detail = 'Unauthorized - invalid ElevenLabs API key'
      if (response.status === 422) detail = 'Validation error: check the audio format and the target voice'
      throw new Error(detail)
    }

    const buffer = Buffer.from(await response.arrayBuffer())
    const tmpPath = path.join(os.tmpdir(), `openfield-elevenlabs-vc-${crypto.randomUUID()}.mp3`)
    await fs.writeFile(tmpPath, buffer)
    try {
      sender.send('local:audio:progress', { status: 'saving', message: 'Guardando audio...', pct: 90 })
      const asset = await getAssetManager().importFile(tmpPath, 'audio')
      const db = getRawDb()
      db.prepare(
        `UPDATE assets SET prompt = ?, model_used = ?, provider = 'elevenlabs', credits_used = 0 WHERE id = ?`
      ).run(params?.prompt || `Voice changer → ${voiceId}`, `elevenlabs:vc:${voiceId}`, asset.id)
      db.saveSync()
      sender.send('local:audio:progress', { status: 'completed', message: 'Audio generado', pct: 100 })
      return asset
    } finally {
      fs.unlink(tmpPath).catch(() => {})
    }
  })

  handle('elevenlabs:music', async (event, params) => {
    const sender = event.sender
    const apiKey = requireElevenLabsKey()
    const prompt: string = params?.prompt
    if (!prompt || !prompt.trim()) throw new Error('Prompt is required')

    const durationSec = Number(params?.duration) || 30
    const musicLengthMs = Math.max(3000, Math.min(600000, Math.round(durationSec * 1000)))
    const modelId = params?.modelId || 'music_v2'

    sender.send('local:audio:progress', { status: 'generating', message: 'Generando música con ElevenLabs...', pct: 30 })
    const buffer = await request<ArrayBuffer>(
      '/v1/music',
      {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          music_length_ms: musicLengthMs,
          model_id: modelId,
        }),
      },
      apiKey,
      300000, // 5 min timeout for music generation
    )

    const tmpPath = path.join(os.tmpdir(), `openfield-elevenlabs-music-${crypto.randomUUID()}.mp3`)
    await fs.writeFile(tmpPath, Buffer.from(buffer))
    try {
      sender.send('local:audio:progress', { status: 'saving', message: 'Guardando música...', pct: 90 })
      const asset = await getAssetManager().importFile(tmpPath, 'audio')
      const db = getRawDb()
      const storedParams = JSON.stringify({
        kind: 'music',
        duration: Math.round(musicLengthMs / 1000),
        music_length_ms: musicLengthMs,
        model_id: modelId,
      })
      db.prepare(
        `UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = 'elevenlabs', credits_used = 0 WHERE id = ?`
      ).run(prompt.trim(), 'elevenlabs:music', storedParams, asset.id)
      db.saveSync()
      sender.send('local:audio:progress', { status: 'completed', message: 'Música generada', pct: 100 })
      return asset
    } finally {
      fs.unlink(tmpPath).catch(() => {})
    }
  })

  // Sound effects (https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert). SFX v3
  // is sent explicitly: the API still defaults to eleven_text_to_sound_v2, which is removed on
  // 2027-03-01. 0.5-30 s (omitted = the model picks the length from the prompt), optional loop.
  handle('elevenlabs:sfx', async (event, params) => {
    const sender = event.sender
    const apiKey = requireElevenLabsKey()
    const text: string = params?.prompt
    if (!text || !text.trim()) throw new Error('Text is required')
    const requested = Number(params?.duration)
    const duration = Number.isFinite(requested) && requested > 0 ? Math.max(0.5, Math.min(30, requested)) : null
    const modelId = params?.model === SFX_MODELS[1] ? SFX_MODELS[1] : SFX_MODELS[0]
    const loop = params?.loop === true
    const promptInfluence = Number(params?.promptInfluence)

    sender.send('local:audio:progress', { status: 'generating', message: 'Generando efecto de sonido con ElevenLabs...', pct: 40 })
    const buffer = await request<ArrayBuffer>(
      '/v1/sound-generation',
      {
        method: 'POST',
        body: JSON.stringify({
          text,
          model_id: modelId,
          ...(duration != null ? { duration_seconds: duration } : {}),
          ...(loop ? { loop: true } : {}),
          ...(Number.isFinite(promptInfluence) && params?.promptInfluence !== undefined ? { prompt_influence: Math.max(0, Math.min(1, promptInfluence)) } : {}),
        }),
      },
      apiKey,
    )

    const tmpPath = path.join(os.tmpdir(), `openfield-elevenlabs-sfx-${crypto.randomUUID()}.mp3`)
    await fs.writeFile(tmpPath, Buffer.from(buffer))
    try {
      sender.send('local:audio:progress', { status: 'saving', message: 'Guardando audio...', pct: 90 })
      const asset = await getAssetManager().importFile(tmpPath, 'audio')
      const db = getRawDb()
      db.prepare(
        `UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = 'elevenlabs', credits_used = 0 WHERE id = ?`
      ).run(text, 'elevenlabs:sfx', JSON.stringify({
        kind: 'sfx',
        model_id: modelId,
        ...(duration != null ? { duration_seconds: duration } : {}),
        ...(loop ? { loop: true } : {}),
      }), asset.id)
      db.saveSync()
      sender.send('local:audio:progress', { status: 'completed', message: 'Audio generado', pct: 100 })
      return asset
    } finally {
      fs.unlink(tmpPath).catch(() => {})
    }
  })

  // Voice Design: a text description becomes a few preview voices to choose from.
  // Each preview is stored in the library so the take can be heard again later.
  handle('elevenlabs:designVoice', async (_e, params: {
    description: string
    text?: string
    autoGenerateText?: boolean
    modelId?: string
    loudness?: number
    guidanceScale?: number
    seed?: number
  }) => {
    const apiKey = requireElevenLabsKey()
    const description = String(params?.description || '').trim()
    if (description.length < 20) throw new Error('La descripción de la voz necesita al menos 20 caracteres')
    const text = String(params?.text || '').trim()
    const autoGenerateText = !!params?.autoGenerateText || !text
    if (!autoGenerateText && (text.length < 100 || text.length > 1000)) throw new Error('El texto de prueba debe tener entre 100 y 1000 caracteres')
    const modelId = params?.modelId || 'eleven_ttv_v3'
    const startTime = Date.now()

    const result = await request<{ previews: Array<{ generated_voice_id: string; audio_base_64: string; media_type?: string; duration_secs?: number }>; text: string }>(
      '/v1/text-to-voice/design',
      {
        method: 'POST',
        body: JSON.stringify({
          voice_description: description,
          model_id: modelId,
          ...(autoGenerateText ? { auto_generate_text: true } : { text }),
          ...(Number.isFinite(Number(params?.loudness)) ? { loudness: Number(params.loudness) } : {}),
          ...(Number.isFinite(Number(params?.guidanceScale)) ? { guidance_scale: Number(params.guidanceScale) } : {}),
          ...(Number.isFinite(Number(params?.seed)) ? { seed: Math.round(Number(params.seed)) } : {}),
        }),
      },
      apiKey,
      180000,
    )

    const elapsedMs = Math.max(0, Date.now() - startTime)
    const am = getAssetManager()
    const db = getRawDb()
    const previews = []
    for (const [i, p] of (result.previews || []).entries()) {
      let assetId = ''
      try {
        const asset = await am.importBase64(p.audio_base_64, p.media_type || 'audio/mpeg', `voice-design-${i + 1}.mp3`, { modelUsed: 'elevenlabs-design' })
        assetId = asset?.id || ''
        if (assetId) {
          db.prepare(`UPDATE assets SET prompt = ?, model_used = ?, parameters = ?, provider = 'elevenlabs', credits_used = 0 WHERE id = ?`).run(
            result.text || text,
            `elevenlabs-design:${p.generated_voice_id}`,
            JSON.stringify({ engine: 'elevenlabs', mode: 'voiceDesign', model: modelId, description, generatedVoiceId: p.generated_voice_id, preview: i + 1, generationTimeMs: elapsedMs }),
            assetId,
          )
        }
      } catch (err: any) {
        console.warn('[elevenlabs] Could not store voice preview:', err?.message)
      }
      previews.push({
        generatedVoiceId: p.generated_voice_id,
        audioBase64: p.audio_base_64,
        mediaType: p.media_type || 'audio/mpeg',
        durationSecs: p.duration_secs || 0,
        assetId,
      })
    }
    db.saveSync()
    return { text: result.text || text, modelId, generationTimeMs: elapsedMs, previews }
  })

  // Saves the chosen preview as a permanent voice in the ElevenLabs account
  handle('elevenlabs:createDesignedVoice', async (_e, params: { name: string; description: string; generatedVoiceId: string }) => {
    const apiKey = requireElevenLabsKey()
    const name = String(params?.name || '').trim()
    if (!name) throw new Error('Ponle un nombre a la voz')
    if (!params?.generatedVoiceId) throw new Error('Elige una de las previews')
    const voice = await request<{ voice_id: string; name?: string }>(
      '/v1/text-to-voice',
      {
        method: 'POST',
        body: JSON.stringify({
          voice_name: name,
          voice_description: String(params.description || '').trim(),
          generated_voice_id: params.generatedVoiceId,
        }),
      },
      apiKey,
    )
    return { voiceId: voice.voice_id, name: voice.name || name }
  })

  // Voices that take a custom-voice slot (designed, cloned, added from the library); premade ones don't
  handle('elevenlabs:customVoices', async () => {
    const data = await request<{ voices: Array<{ voice_id: string; name?: string; category?: string; created_at_unix?: number }> }>(
      '/v2/voices?voice_type=non-default&page_size=100',
    )
    return (data.voices || [])
      .filter((v) => v.voice_id && v.category !== 'premade')
      .map((v) => ({ id: v.voice_id, name: v.name || v.voice_id, category: v.category || '', createdAt: v.created_at_unix || 0 }))
  })

  handle('elevenlabs:deleteVoice', async (_e, voiceId: string) => {
    const id = String(voiceId || '').trim()
    if (!id) throw new Error('Falta el voice ID')
    await request(`/v1/voices/${encodeURIComponent(id)}`, { method: 'DELETE' })
    return { ok: true }
  })

  handle('elevenlabs:account', async () => {
    try {
      const data = await request<{ first_name?: string; last_name?: string; email?: string; subscription?: { tier?: string } }>('/v1/user')
      return {
        name: [data.first_name, data.last_name].filter(Boolean).join(' '),
        email: data.email,
        tier: data.subscription?.tier,
      }
    } catch { return null }
  })
}

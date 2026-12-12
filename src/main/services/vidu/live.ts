/**
 * Vidu S3 real-time sessions (platform.vidu.com/vidu-stream/doc, read 2026-12-09).
 *
 * Two live products, both chosen with `model: "vidu-s3"` (omitting it gives S2):
 *   - Avatar   POST /live/s_avatar/realtime   a digital human from one image that talks back
 *   - Editing  POST /live/v1/streams          the webcam re-rendered live from a prompt (0–2 images)
 *
 * The API key stays in the main process: it only creates, queries and enhances. The renderer joins
 * with what the create call returns: `client_secret` for the control WebSocket and the `rtc`
 * credentials for the media room (Alibaba ARTC by default).
 *
 * Billing: 1 credit = $0.005. Avatar 1.5 credits/s ($0.45/min), Editing 1 credit/s ($0.30/min).
 * A session that receives no stream for 15 s after creation is hung up.
 */

const VIDU_BASE = 'https://api.vidu.com'
export const VIDU_WS_BASE = 'wss://api.vidu.com'

export type ViduLiveMode = 'avatar' | 'editing'

export interface ViduAvatarInput {
  persona: string
  /** Public URL or data URI (PNG / JPG / WebP, base64 under 20 MB) */
  image: string
  voice?: string
  resolution?: '720p' | '1080p' | '2k'
  greetingInstruction?: string
  transcription?: boolean
  recording?: boolean
}

export interface ViduEditingInput {
  prompt: string
  /** 0–2 reference images (URL or data URI, 10 MiB each), cited in the prompt as <Image1> / <Image2> */
  images?: string[]
  enhance?: boolean
  resolution?: '720p' | '1080p'
}

export interface ViduLiveSession {
  mode: ViduLiveMode
  liveId: string
  model: string
  resolution: string
  clientSecret: string
  wsUrl: string
  rtc: { provider: string; appId: string; channelId: string; userId: string; token: string; tokenExpireAt?: number }
  /** Editing only: the uid that publishes the edited video */
  renderUid?: string
  creditsPerSecond: number
}

export const VIDU_LIVE_RATES: Record<ViduLiveMode, number> = { avatar: 1.5, editing: 1 }
export const VIDU_CREDIT_USD = 0.005

function authHeader(key: string, form: 'token' | 'bare'): string {
  const k = key.trim().replace(/^(Token|Bearer)\s+/i, '')
  return form === 'token' ? `Token ${k}` : k
}

async function viduError(res: Response, what: string): Promise<Error> {
  let detail = ''
  try {
    const body: any = await res.json()
    detail = [body?.reason, body?.message].filter(Boolean).join(': ')
    if (body?.metadata?.trace_id) detail += ` (trace ${body.metadata.trace_id})`
  } catch {}
  if (res.status === 401 || res.status === 403) return new Error(`Vidu rechazó la API key (${res.status}). Revisa la key en Providers → Vidu. ${detail}`.trim())
  if (res.status === 429) return new Error(`Vidu: límite de sesiones simultáneas o de solicitudes alcanzado. ${detail}`.trim())
  if (res.status === 503) return new Error(`Vidu: el proveedor de RTC no está habilitado para esta cuenta. ${detail}`.trim())
  return new Error(`Vidu ${what} (${res.status}). ${detail}`.trim())
}

/**
 * The docs give two header forms: `Token vda_…` on the Avatar pages and the bare key on the
 * Editing pages. Each call starts with its documented form and retries once with the other on 401.
 */
async function viduFetch(key: string, path: string, init: { method?: string; body?: any }, prefer: 'token' | 'bare'): Promise<Response> {
  const forms: ('token' | 'bare')[] = prefer === 'token' ? ['token', 'bare'] : ['bare', 'token']
  let res: Response | undefined
  for (const form of forms) {
    res = await fetch(`${VIDU_BASE}${path}`, {
      method: init.method || 'GET',
      headers: { Authorization: authHeader(key, form), 'Content-Type': 'application/json' },
      body: init.body ? JSON.stringify(init.body) : undefined,
    })
    if (res.status !== 401) return res
  }
  return res!
}

/**
 * Session and user ids can be integers past 2^53; JSON.parse would round them, and the id is then
 * wrong in the WebSocket URL. They are quoted before parsing.
 */
async function readJson(res: Response): Promise<any> {
  const text = await res.text()
  return JSON.parse(text.replace(/"(id|live_id|user_id|render_uid|channel_id)"\s*:\s*(\d{15,})/g, '"$1":"$2"'))
}

function sessionFrom(mode: ViduLiveMode, body: any): ViduLiveSession {
  const live = body?.live
  const rtc = body?.rtc
  const liveId = live?.id != null ? String(live.id) : ''
  if (!liveId || !body?.client_secret) throw new Error('Vidu no devolvió el id de sesión ni el client_secret.')
  if (!rtc?.token || !rtc?.user_id) throw new Error('Vidu no devolvió las credenciales RTC de la sesión.')
  if (live.model && live.model !== 'vidu-s3') throw new Error(`Vidu creó la sesión con ${live.model} en vez de vidu-s3.`)
  if (mode === 'editing' && !body.render_uid) throw new Error('Vidu no devolvió render_uid: no se puede saber qué video es el editado.')
  const query = new URLSearchParams({ conn_id: '1', client_secret: body.client_secret })
  const wsUrl = mode === 'avatar'
    ? `${VIDU_WS_BASE}/live/ws/live/connect?live_id=${encodeURIComponent(liveId)}&${query}`
    : `${VIDU_WS_BASE}/live/s_editing/realtime/${encodeURIComponent(liveId)}/stream?${query}`
  return {
    mode,
    liveId,
    model: live.model || 'vidu-s3',
    resolution: live.resolution || '720p',
    clientSecret: body.client_secret,
    wsUrl,
    rtc: {
      provider: rtc.provider || 'artc',
      appId: String(rtc.app_id || ''),
      channelId: String(rtc.channel_id || ''),
      userId: String(rtc.user_id),
      token: rtc.token,
      tokenExpireAt: rtc.token_expire_at != null ? Number(rtc.token_expire_at) : undefined,
    },
    renderUid: body.render_uid ? String(body.render_uid) : undefined,
    creditsPerSecond: VIDU_LIVE_RATES[mode],
  }
}

export async function createAvatarLive(key: string, input: ViduAvatarInput): Promise<ViduLiveSession> {
  const persona = (input.persona || '').trim()
  if (!persona) throw new Error('El avatar necesita una descripción del personaje (persona).')
  if (!input.image) throw new Error('El avatar necesita una imagen del personaje.')
  const avatar: Record<string, any> = { persona, image_uri: input.image }
  if (input.voice?.trim()) avatar.voice = input.voice.trim()
  if (input.greetingInstruction?.trim()) avatar.greeting_instruction = input.greetingInstruction.trim().slice(0, 200)
  const body: Record<string, any> = {
    model: 'vidu-s3',
    resolution: ['720p', '1080p', '2k'].includes(input.resolution || '') ? input.resolution : '720p',
    // "audio" is documented only as "pure voice", which may drop the avatar's video: always video.
    // The user's own camera stays optional and is decided when joining the room.
    call_mode: 'video',
    avatar,
    rtc: { provider: 'artc' },
  }
  if (input.transcription !== false) body.audio = { enable_transcription: true }
  if (input.recording) body.enable_recording = true
  const res = await viduFetch(key, '/live/s_avatar/realtime', { method: 'POST', body }, 'token')
  if (!res.ok) throw await viduError(res, 'no pudo crear el avatar')
  return sessionFrom('avatar', await readJson(res))
}

export async function createEditingLive(key: string, input: ViduEditingInput): Promise<ViduLiveSession> {
  const prompt = (input.prompt || '').trim()
  if (!prompt) throw new Error('La edición en vivo necesita un prompt.')
  if (Buffer.byteLength(prompt, 'utf8') > 8192) throw new Error('El prompt supera los 8192 bytes que admite Vidu.')
  const body = {
    model: 'vidu-s3',
    prompt,
    images: (input.images || []).filter(Boolean).slice(0, 2),
    enhance: input.enhance !== false,
    resolution: input.resolution === '1080p' ? '1080p' : '720p',
    managed_rtc: { provider: 'artc' },
  }
  const res = await viduFetch(key, '/live/v1/streams', { method: 'POST', body }, 'bare')
  if (!res.ok) throw await viduError(res, 'no pudo crear la edición en vivo')
  return sessionFrom('editing', await readJson(res))
}

/** Free prompt enhancement for Editing; returns the rewritten prompt (send it with enhance: false). */
export async function recaptionEditing(key: string, prompt: string, images: string[] = []): Promise<string> {
  const res = await viduFetch(key, '/live/v1/streams/recaption', {
    method: 'POST',
    body: { live_type: 'editing', model: 'vidu-s3', prompt, images: images.slice(0, 2) },
  }, 'bare')
  if (!res.ok) throw await viduError(res, 'no pudo mejorar el prompt')
  const body: any = await res.json()
  return String(body?.prompt || prompt)
}

export interface ViduLiveStatus {
  status: string
  billedSeconds?: number
  creditsCost?: number
  recordingUrl?: string
}

export async function getLiveStatus(key: string, liveId: string): Promise<ViduLiveStatus> {
  const res = await viduFetch(key, `/live/v1/lives/${encodeURIComponent(liveId)}`, {}, 'token')
  if (!res.ok) throw await viduError(res, 'no pudo consultar la sesión')
  const body: any = await readJson(res)
  const live = body?.live || body
  return {
    status: String(live?.status || 'unknown'),
    billedSeconds: live?.billed_seconds != null ? Number(live.billed_seconds) : undefined,
    creditsCost: live?.credits_cost != null ? Number(live.credits_cost) : undefined,
  }
}

/** MP4 of a recorded Avatar session (the link lasts 24 h); null while it is not ready. */
export async function getLiveRecording(key: string, liveId: string): Promise<string | null> {
  const res = await viduFetch(key, `/live/v1/lives/${encodeURIComponent(liveId)}/recording`, {}, 'token')
  if (!res.ok) return null
  const body: any = await res.json()
  return body?.recording?.video_url || null
}

/**
 * Browser side of a Vidu S3 live session (Avatar or Editing).
 *
 * Two channels, as in Vidu's own quick-start demo:
 *   - a control WebSocket authenticated with the session's client_secret (JSON frames
 *     `{ type, live_id, conn_id, seq_id, payload }`): handshake, text, prompt updates, hang-up;
 *   - an Alibaba ARTC room for the media: we publish the microphone (and camera), and play the
 *     remote video. Editing publishes its result as `renderUid`; Avatar is the only remote user.
 *
 * The RTC SDK is loaded on demand so the rest of the app never pays for it.
 */

export interface ViduLiveSession {
  mode: 'avatar' | 'editing'
  liveId: string
  model: string
  resolution: string
  clientSecret: string
  wsUrl: string
  rtc: { provider: string; appId: string; channelId: string; userId: string; token: string; tokenExpireAt?: number }
  renderUid?: string
  creditsPerSecond: number
}

export type ViduLiveState = 'connecting' | 'live' | 'ended'

export interface ViduLiveEvents {
  onState?: (state: ViduLiveState, detail?: string) => void
  /** Avatar transcripts (type 10) and action text (type 9), when transcription is on */
  onTranscript?: (text: string, kind: 'reply' | 'action') => void
  onError?: (message: string) => void
  onLog?: (line: string) => void
}

export interface ViduLiveOptions {
  localVideo: HTMLVideoElement | null
  remoteVideo: HTMLVideoElement
  /** Publish the camera (Editing always; Avatar in video call mode) */
  camera: boolean
  events: ViduLiveEvents
}

const TYPE = { connInit: 1, connInitAck: 2, hangup: 5, hangupNotice: 6, interrupt: 7, action: 9, transcript: 10, editing: 19, textMsg: 99, error: 103, result: 104 } as const
const CAMERA_TRACK = 1
const SUBSCRIBED = 3

const HANGUP_REASONS: Record<string, string> = {
  timeout: 'la sesión no recibió señal a tiempo',
  credit_insufficient: 'no quedan créditos en la cuenta de Vidu',
  audit_violation: 'el contenido fue bloqueado por la moderación',
  user_hangup: 'la sesión se cerró',
  client_reconnect_timeout: 'se perdió la conexión',
}

export class ViduLiveClient {
  private ws: WebSocket | null = null
  private engine: any = null
  private seq = 1
  private connId = String(Date.now())
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private initStartedAt = 0
  private state: ViduLiveState = 'connecting'
  private closed = false
  private msgCounter = 0

  constructor(private session: ViduLiveSession, private opts: ViduLiveOptions) {}

  async start(): Promise<void> {
    this.setState('connecting')
    // The session is hung up if nothing is pushed within 15 s, so both channels start together
    await Promise.all([this.openSocket(), this.joinRoom()])
  }

  /** Avatar: say something to the character as text */
  sendText(content: string) {
    const text = content.trim()
    if (!text) return
    const msg_id = `of-${Date.now()}-${++this.msgCounter}`
    this.send(TYPE.textMsg, { text_msg: { msg_id, content: text, timestamp: Date.now() } })
  }

  /** Avatar: cut the character off mid-sentence */
  interrupt() {
    this.send(TYPE.interrupt, {})
  }

  /** Editing: replace the prompt and reference images (nothing carries over from the last update) */
  updateEditing(prompt: string, images: string[], enhance: boolean) {
    this.send(TYPE.editing, { editing: { prompt, images: images.slice(0, 2), enhance } })
  }

  setMicMuted(muted: boolean) {
    try { this.engine?.muteLocalMic?.(muted) } catch {}
  }

  async stop(): Promise<void> {
    if (this.closed) return
    this.closed = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    try { this.send(TYPE.hangup, this.session.mode === 'editing' ? { hangup: { hangup_reason: 'user_hangup' } } : {}) } catch {}
    const ws = this.ws
    this.ws = null
    // Give the hang-up frame a moment to leave before closing
    setTimeout(() => { try { ws?.close() } catch {} }, 300)
    await this.leaveRoom()
    this.setState('ended')
  }

  private setState(state: ViduLiveState, detail?: string) {
    if (this.state === state && state !== 'ended') return
    this.state = state
    this.opts.events.onState?.(state, detail)
  }

  private log(line: string) {
    this.opts.events.onLog?.(line)
  }

  private send(type: number, payload: Record<string, any>) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify({ type, live_id: this.session.liveId, conn_id: this.connId, seq_id: this.seq++, payload }))
  }

  private openSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = new URL(this.session.wsUrl)
      url.searchParams.set('conn_id', this.connId)
      const ws = new WebSocket(url.toString())
      this.ws = ws
      let settled = false
      const settle = (err?: Error) => {
        if (settled) return
        settled = true
        if (err) reject(err); else resolve()
      }
      ws.addEventListener('open', () => {
        this.initStartedAt = Date.now()
        this.send(TYPE.connInit, { conn_init: { version: 1 } })
      })
      ws.addEventListener('message', (event) => {
        let msg: any
        try { msg = JSON.parse(String(event.data)) } catch { return }
        const p = msg?.payload || {}
        switch (msg?.type) {
          case TYPE.connInitAck: {
            const ack = p.conn_init_ack || {}
            if (ack.success) { this.log('Conexión de control lista'); settle(); break }
            if (ack.error_code === 'NOT_READY' && Date.now() - this.initStartedAt < 60_000) {
              this.retryTimer = setTimeout(() => this.send(TYPE.connInit, { conn_init: { version: 1 } }), 2000)
              break
            }
            settle(new Error(`Vidu no aceptó la conexión: ${ack.error_code || ''} ${ack.error_msg || ''}`.trim()))
            break
          }
          case TYPE.hangupNotice: {
            const reason = p.hangup?.hangup_reason || ''
            this.finish(HANGUP_REASONS[reason] || reason || 'la sesión terminó')
            break
          }
          case TYPE.transcript:
          case TYPE.action: {
            const text = firstString(p)
            if (text) this.opts.events.onTranscript?.(text, msg.type === TYPE.transcript ? 'reply' : 'action')
            break
          }
          case TYPE.error: {
            const e = p.error || {}
            this.opts.events.onError?.(`${e.code || 'Error'}: ${e.message || 'Vidu devolvió un error'}`)
            break
          }
          case TYPE.result: {
            const m = p.msg || {}
            if (m.success === false) this.opts.events.onError?.(`${m.code || 'Error'}: ${m.message || 'Vidu rechazó el cambio'}`)
            else if (m.source === 'editing') this.log('Edición actualizada')
            break
          }
        }
      })
      ws.addEventListener('error', () => settle(new Error('No se pudo abrir la conexión de control con Vidu.')))
      ws.addEventListener('close', (event) => {
        settle(new Error(`Vidu cerró la conexión de control (${event.code}).`))
        if (!this.closed) this.finish(event.code === 4001 ? 'la sesión se abrió en otro lugar' : 'se perdió la conexión de control')
      })
    })
  }

  private async joinRoom(): Promise<void> {
    if (this.session.rtc.provider !== 'artc') throw new Error(`Proveedor RTC no soportado: ${this.session.rtc.provider}`)
    const mod: any = await import('aliyun-rtc-sdk')
    const AliRtcEngine = mod.default || mod.AliRtcEngine
    const support = await AliRtcEngine.isSupported?.()
    if (support && support.support === false) throw new Error(`Este equipo no soporta la sala RTC: ${support.reason || 'motivo desconocido'}`)
    try { AliRtcEngine.setLogLevel?.(4) } catch {}
    const engine = AliRtcEngine.getInstance()
    this.engine = engine

    engine.on('videoSubscribeStateChanged', (uid: string, _old: number, next: number) => {
      if (next !== SUBSCRIBED) return
      // Editing: only the platform's render stream is the result; other users are our own echo
      if (this.session.renderUid && uid !== this.session.renderUid) return
      const video = this.opts.remoteVideo
      engine.setRemoteViewConfig(video, uid, CAMERA_TRACK)
      video.play().catch(() => {})
      this.setState('live')
    })
    engine.on('remoteUserOffLineNotify', (uid: string) => {
      if (!this.session.renderUid || uid === this.session.renderUid) {
        try { engine.setRemoteViewConfig(null, uid, CAMERA_TRACK) } catch {}
      }
    })
    engine.on('bye', () => { if (!this.closed) this.finish('la sala de video se cerró') })
    engine.on('authInfoExpired', () => { if (!this.closed) this.finish('la sesión superó el tiempo máximo de la sala (1 h)') })

    engine.setChannelProfile?.('communication')
    engine.setDefaultSubscribeAllRemoteAudioStreams?.(true)
    engine.setDefaultSubscribeAllRemoteVideoStreams?.(true)
    // Vidu returns the ARTC token as a base64 authInfo, joined under the session's user id
    await engine.joinChannel(this.session.rtc.token, this.session.rtc.userId)
    if (this.closed) return

    if (this.opts.camera) {
      try {
        if (this.opts.localVideo) await engine.setLocalViewConfig(this.opts.localVideo, CAMERA_TRACK)
        await engine.startPreview?.()
        await engine.publishLocalVideoStream(true)
      } catch (err: any) {
        throw new Error(`No se pudo usar la cámara: ${err?.message || err}`)
      }
    } else {
      try { await engine.publishLocalVideoStream(false) } catch {}
    }
    try {
      await engine.publishLocalAudioStream(true)
    } catch (err: any) {
      // Editing works without a microphone; an avatar cannot hear the user without one
      if (this.session.mode === 'avatar') throw new Error(`No se pudo usar el micrófono: ${err?.message || err}`)
    }
    this.log('Sala de video unida')
  }

  private async leaveRoom() {
    const engine = this.engine
    this.engine = null
    if (!engine) return
    try { await engine.stopPreview?.() } catch {}
    try { await engine.leaveChannel() } catch {}
    try { await engine.destroy?.() } catch {}
  }

  private finish(reason: string) {
    if (this.closed) return
    this.closed = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    try { this.ws?.close() } catch {}
    this.ws = null
    void this.leaveRoom()
    this.setState('ended', reason)
  }
}

/** Transcript frames nest their text under a key the docs do not pin down; take the first string found */
function firstString(value: any, depth = 0): string {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object' || depth > 3) return ''
  for (const key of ['content', 'text', 'transcript']) if (typeof value[key] === 'string') return value[key]
  for (const v of Object.values(value)) {
    const found = firstString(v, depth + 1)
    if (found) return found
  }
  return ''
}

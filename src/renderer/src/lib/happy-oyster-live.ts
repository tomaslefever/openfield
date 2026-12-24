import type { Travel } from '@happy-oyster/js-sdk'

/**
 * Browser side of a Happy Oyster 1.5 travel. Alibaba's web SDK joins the room, plays the video and
 * carries the controls; it is loaded on demand so the rest of the app never pays for it. Text
 * instructions go through fal from the main process.
 */

export interface OysterSession {
  worldId: string
  ticket: string
  token: string
  apiHost: string
  model: string
  seconds: number
  resolution: string
  costUsd: number
  expiresAt: number
}

export type OysterState = 'entering' | 'live' | 'paused' | 'ended'

/** Interactions of happyoyster-1.5-adventure (Model Studio, "Adventure Control Commands", 2026-12-22) */
export const OYSTER_ACTIONS: { id: string; label: string; key?: string; code?: string }[] = [
  { id: 'JUMP', label: 'Saltar', key: 'Espacio', code: 'Space' },
  { id: 'SPRINT', label: 'Correr', key: 'Shift', code: 'ShiftLeft' },
  { id: 'ATTACK', label: 'Atacar', key: 'J', code: 'KeyJ' },
  { id: 'PICK_UP', label: 'Recoger', key: 'E', code: 'KeyE' },
  { id: 'SIT_DOWN', label: 'Sentarse' },
  { id: 'STAND_UP', label: 'Pararse' },
  { id: 'WAVE', label: 'Saludar' },
  { id: 'CLAP', label: 'Aplaudir' },
  { id: 'THUMBS_UP', label: 'Pulgar arriba' },
  { id: 'LIGHTS_ON', label: 'Encender luces' },
  { id: 'HONK', label: 'Bocina' },
]

const MOVE_KEYS: Record<string, [number, number]> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] }
const LOOK_KEYS: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
const ACTION_KEYS: Record<string, string> = {
  ShiftRight: 'SPRINT',
  ...Object.fromEntries(OYSTER_ACTIONS.filter((a) => a.code).map((a) => [a.code!, a.id])),
}

export const isControlKey = (code: string) => code in MOVE_KEYS || code in LOOK_KEYS || code in ACTION_KEYS

export interface OysterCommand { translation: string; rotation: string; interaction: string }

/** Opposite keys cancel out; the look vector comes from the arrows or, without them, from the drag. */
export function commandFrom(held: Iterable<string>, drag: { x: number; y: number }, tapped: string | null): OysterCommand {
  let mx = 0, my = 0, lx = 0, ly = 0
  let interaction = tapped
  for (const code of held) {
    const move = MOVE_KEYS[code]
    const look = LOOK_KEYS[code]
    if (move) { mx += move[0]; my += move[1] }
    if (look) { lx += look[0]; ly += look[1] }
    if (!interaction && ACTION_KEYS[code]) interaction = ACTION_KEYS[code]
  }
  if (!lx && !ly) { lx = drag.x; ly = drag.y }
  const name = (x: number, y: number, up: string, down: string) =>
    [y > 0 ? up : y < 0 ? down : '', x < 0 ? 'Left' : x > 0 ? 'Right' : ''].filter(Boolean).join('_')
  const look = name(lx, ly, 'Up', 'Down')
  return {
    translation: name(mx, my, 'Front', 'Back') || 'None',
    rotation: look ? `Mouse_${look}` : 'None',
    interaction: interaction || 'None',
  }
}

const isIdle = (c: OysterCommand) => c.translation === 'None' && c.rotation === 'None' && c.interaction === 'None'

/** The SDK sends at most one command every ~42 ms and keeps only the last one of each window. */
const SEND_EVERY_MS = 42
/** Long enough for a tapped action to be the one that goes out in at least two windows */
const TAP_MS = 130

const TICKET_INVALID = 10000005
const TICKET_USED = 10000006
const START_CANCELLED = 10020106

const MESSAGES: Record<number, string> = {
  [TICKET_INVALID]: 'El ticket del viaje venció.',
  [TICKET_USED]: 'El ticket del viaje ya se usó.',
  10000007: 'El mundo todavía no está listo.',
  10000008: 'Alibaba no tiene capacidad libre en este momento.',
  10000010: 'Happy Oyster rechazó el contenido por moderación.',
  10000011: 'Happy Oyster rechazó el contenido por derechos de autor.',
  10010002: 'Alibaba desactivó esta versión de su SDK. Hay que actualizar Openfield.',
  10020001: 'Se cortó el video del viaje.',
  10020103: 'No se pudo entrar a la sala de video.',
  10020104: 'El video del mundo no llegó a tiempo.',
  10020105: 'El video del mundo no llegó a tiempo.',
  10020107: 'Los controles no se conectaron a tiempo.',
}

export function oysterMessage(err: any): string {
  return MESSAGES[err?.code] || String(err?.message || err)
}

/** Fails before anything is charged when the SDK cannot load. */
export const loadOysterSdk = () => import('@happy-oyster/js-sdk')

export interface OysterEvents {
  onState: (state: OysterState) => void
  /** The travel has an id: the ticket is spent and there will be a recording */
  onEntered: (travelId: string) => void
  onError: (message: string) => void
}

export class HappyOysterClient {
  travelId: string | null = null
  private travel: Travel | null = null
  private state: OysterState = 'entering'
  private held = new Set<string>()
  private drag = { x: 0, y: 0 }
  private tapped: string | null = null
  private tappedUntil = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private wasIdle = true
  private stopped = false
  private session: OysterSession
  private video: HTMLVideoElement
  private events: OysterEvents

  constructor(session: OysterSession, video: HTMLVideoElement, events: OysterEvents) {
    this.session = session
    this.video = video
    this.events = events
  }

  /** Resolves once the world is playing. `ticketLeft` tells whether the paid ticket can be tried again. */
  async start(): Promise<{ ok: true } | { ok: false; cancelled: boolean; ticketLeft: boolean; message: string }> {
    try {
      const { HappyOysterEngine } = await loadOysterSdk()
      if (this.stopped) return { ok: false, cancelled: true, ticketLeft: true, message: '' }
      const engine = new HappyOysterEngine({ APIHost: this.session.apiHost, model: this.session.model, token: this.session.token })
      const travel = engine.createTravel({ ticket: this.session.ticket, videoElement: this.video, maxExperienceTimeSec: this.session.seconds })
      this.travel = travel
      travel.on('travelInfoReady', (info) => {
        this.travelId = info.encryptedTravelId
        this.events.onEntered(info.encryptedTravelId)
      })
      travel.on('statusChanged', (status) => {
        if (status === 'running') this.setState('live')
        else if (status === 'paused') this.setState('paused')
        else if (status === 'completed' || (status === 'idle' && this.state !== 'entering')) this.setState('ended')
      })
      travel.onError((err) => { if (this.state !== 'entering' && this.state !== 'ended') this.events.onError(oysterMessage(err)) })
      await travel.start()
      this.setState('live')
      return { ok: true }
    } catch (err: any) {
      this.stopLoop()
      const cancelled = this.stopped || err?.code === START_CANCELLED
      return {
        ok: false,
        cancelled,
        ticketLeft: !this.travelId && err?.code !== TICKET_USED && err?.code !== TICKET_INVALID,
        message: oysterMessage(err),
      }
    }
  }

  private setState(state: OysterState) {
    if (this.state === state || this.state === 'ended') return
    this.state = state
    if (state === 'live') this.startLoop()
    else this.stopLoop()
    this.events.onState(state)
  }

  private startLoop() {
    if (this.timer) return
    // Starts with an explicit "None", also after a pause that cut a held key
    this.wasIdle = false
    this.timer = setInterval(() => this.tick(), SEND_EVERY_MS)
  }

  private stopLoop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.releaseAll()
  }

  private tick() {
    if (this.tapped && Date.now() > this.tappedUntil) this.tapped = null
    const command = commandFrom(this.held, this.drag, this.tapped)
    const idle = isIdle(command)
    // Once everything is released the world needs one explicit "None"
    if (idle && this.wasIdle) return
    if (!this.travel?.can('sendCommand')) return
    this.wasIdle = idle
    // A lost frame is replaced by the next one, except the release, which must arrive
    this.travel.sendCommand(command).catch(() => { if (idle) this.wasIdle = false })
  }

  press(code: string) { this.held.add(code) }
  release(code: string) { this.held.delete(code) }
  look(x: number, y: number) { this.drag = { x: Math.sign(x), y: Math.sign(y) } }
  tap(action: string) { this.tapped = action; this.tappedUntil = Date.now() + TAP_MS }
  releaseAll() { this.held.clear(); this.drag = { x: 0, y: 0 }; this.tapped = null }

  canPause() { return !!this.travel?.can('pause') }
  async pause() { await this.travel?.pause() }
  async resume() { await this.travel?.resume() }

  async stop() {
    this.stopped = true
    this.stopLoop()
    try { await this.travel?.end() } catch { /* the main process ends it too */ }
    this.setState('ended')
  }
}

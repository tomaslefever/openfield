import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Film, Globe, ImagePlus, Images, Loader, Pause, Play, RotateCcw, Send, Square, Trash2, X } from 'lucide-react'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { ImageLibraryPicker } from '../components/ImageLibraryPicker'
import {
  HappyOysterClient, OYSTER_ACTIONS, isControlKey, loadOysterSdk, type OysterSession, type OysterState,
} from '../lib/happy-oyster-live'
import { useAppStore } from '../stores/app-store'
import { useProvidersStore } from '../stores/providers-store'
import { useWorkspaceStore } from '../stores/workspace-store'

type Resolution = '480p' | '720p'
type Perspective = 'first_person' | 'third_person'
type Phase = 'idle' | 'paying' | OysterState

interface World {
  id: string
  prompt: string
  perspective: Perspective
  resolution: Resolution
  status: 'generating' | 'ready' | 'failed'
  imageUrl: string
  error?: string
}

interface PendingTravel { id: string; prompt: string; seconds: number; startedAt: number }

/** fal's prices for Happy Oyster 1.5, read 2026-12-23; same figures as services/happy-oyster/live.ts */
const WORLD_USD = 0.008556
const SECOND_USD: Record<Resolution, number> = { '480p': 0.034224, '720p': 0.051336 }
const LENGTHS = [60, 120, 180, 300, 600]
const POLL_MS = 10_000
/** After this long the recording is only looked for when the user asks */
const COLLECT_FOR_MS = 20 * 60_000
const DRAG_DEAD_ZONE = 24

/** A charged ticket not used yet. Outside the component: leaving the page must not lose it. */
let paidSession: OysterSession | null = null

const cleanError = (err: any) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const usd = (n: number) => `$${n.toFixed(2)}`

/**
 * The first frame must be landscape, 1.5 to 2.0 wide. Anything else is cropped to 16:9 from its
 * centre, and big files are brought down to 1920 px.
 */
async function prepareFrame(src: string): Promise<{ src: string; cropped: boolean }> {
  const img = new Image()
  img.src = src
  await img.decode().catch(() => { throw new Error('No se pudo leer la imagen.') })
  const ratio = img.naturalWidth / img.naturalHeight
  const cropped = ratio < 1.5 || ratio > 2
  if (!cropped && img.naturalWidth <= 1920 && /^data:image\/(jpeg|png|webp);/.test(src)) return { src, cropped }
  const target = cropped ? 16 / 9 : ratio
  const sw = Math.min(img.naturalWidth, img.naturalHeight * target)
  const sh = sw / target
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(Math.min(1920, sw))
  canvas.height = Math.round(canvas.width / target)
  canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height)
  return { src: canvas.toDataURL('image/jpeg', 0.94), cropped }
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    reader.readAsDataURL(file)
  })
}

export function WorldsPage() {
  const api = (window as any).electronAPI
  const setPage = useAppStore((s) => s.setPage)
  const hasKey = useProvidersStore((s) => !!s.configuredProviders.fal)
  const workspaceId = useWorkspaceStore((s) => s.activeId)

  const [worlds, setWorlds] = useState<World[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [removing, setRemoving] = useState<World | null>(null)

  const [prompt, setPrompt] = useState('')
  const [frame, setFrame] = useState<{ src: string; cropped: boolean } | null>(null)
  const [perspective, setPerspective] = useState<Perspective>('first_person')
  const [resolution, setResolution] = useState<Resolution>('480p')
  const [creating, setCreating] = useState(false)
  const [picker, setPicker] = useState(false)

  const [seconds, setSeconds] = useState(60)
  const [phase, setPhase] = useState<Phase>('idle')
  const [session, setSession] = useState<OysterSession | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [ticket, setTicket] = useState<OysterSession | null>(paidSession)
  const [instruction, setInstruction] = useState('')
  const [sending, setSending] = useState(false)
  const [log, setLog] = useState<{ id: number; text: string }[]>([])

  const [travels, setTravels] = useState<PendingTravel[]>([])
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set())

  const videoRef = useRef<HTMLVideoElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const clientRef = useRef<HappyOysterClient | null>(null)
  const mounted = useRef(true)
  const dragFrom = useRef<{ x: number; y: number } | null>(null)

  const world = worlds.find((w) => w.id === selectedId) || null
  const busy = phase === 'paying' || phase === 'entering' || phase === 'live' || phase === 'paused'
  const canControl = phase === 'live'
  const usableTicket = ticket && world && ticket.worldId === world.id && ticket.expiresAt > Date.now() ? ticket : null

  const keepTicket = useCallback((next: OysterSession | null) => { paidSession = next; setTicket(next) }, [])

  const loadTravels = useCallback(async () => {
    try { setTravels(await api.oyster.listTravels()) } catch (err) { toast.error(cleanError(err)) }
  }, [api])

  useEffect(() => {
    let current = true
    api.oyster.listWorlds().then((list: World[]) => {
      if (!current) return
      setWorlds(list)
      setSelectedId((id) => (id && list.some((w) => w.id === id) ? id : list[0]?.id || null))
    }).catch((err: any) => toast.error(cleanError(err)))
    void loadTravels()
    return () => { current = false }
  }, [api, workspaceId, loadTravels])

  // Leaving the page ends the travel; its recording is still collected on the next visit
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const client = clientRef.current
      clientRef.current = null
      if (client) void client.stop().then(() => { if (client.travelId) void api.oyster.endTravel(client.travelId) })
    }
  }, [api])

  // Worlds fal was still building when the create call returned
  const building = worlds.filter((w) => w.status === 'generating').map((w) => w.id).join('|')
  useEffect(() => {
    if (!building) return
    const timer = setInterval(() => {
      for (const id of building.split('|')) {
        api.oyster.refreshWorld(id).then((next: World) => setWorlds((list) => list.map((w) => (w.id === id ? next : w)))).catch(() => {})
      }
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [api, building])

  useEffect(() => {
    if (phase !== 'live') return
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [phase])

  const collect = useCallback(async (id: string, byHand = false) => {
    try {
      const result = await api.oyster.collect(id)
      if (result.status === 'saved') toast.success('La grabación del viaje quedó en la biblioteca.')
      if (result.status === 'unavailable') setUnavailable((s) => new Set(s).add(id))
      if (result.status === 'processing' && byHand) toast.info('La grabación todavía se está preparando.')
      if (result.status === 'saved') await loadTravels()
    } catch (err) {
      if (byHand) toast.error(cleanError(err))
    }
  }, [api, loadTravels])

  const waiting = travels
    .filter((t) => !(busy && t.id === clientRef.current?.travelId) && !unavailable.has(t.id) && Date.now() - t.startedAt < t.seconds * 1000 + COLLECT_FOR_MS)
    .map((t) => t.id).join('|')
  useEffect(() => {
    if (!waiting || !hasKey) return
    const look = () => { for (const id of waiting.split('|')) void collect(id) }
    look()
    const timer = setInterval(look, POLL_MS)
    return () => clearInterval(timer)
  }, [waiting, hasKey, collect])

  const loadFrame = useCallback(async (src: string) => {
    try { setFrame(await prepareFrame(src)) } catch (err) { toast.error(cleanError(err)) }
  }, [])

  const onPick = async (picked: any | any[]) => {
    setPicker(false)
    const asset = Array.isArray(picked) ? picked[0] : picked
    if (!asset) return
    try {
      const [file] = await api.assets.readBase64([asset.id])
      if (!file) throw new Error('La imagen no está disponible en este equipo.')
      await loadFrame(`data:${file.mime || 'image/png'};base64,${file.base64}`)
    } catch (err) { toast.error(cleanError(err)) }
  }

  const create = async () => {
    if (!frame || !prompt.trim()) return
    setCreating(true)
    try {
      const made: World = await api.oyster.createWorld({ prompt, image: frame.src, perspective, resolution })
      setWorlds((list) => [made, ...list.filter((w) => w.id !== made.id)])
      if (!busy) setSelectedId(made.id)
      if (made.status === 'failed') toast.error(made.error || 'Happy Oyster no pudo crear el mundo.')
      else { setPrompt(''); setFrame(null) }
    } catch (err) { toast.error(cleanError(err)) } finally { setCreating(false) }
  }

  const enter = async () => {
    if (!world || world.status !== 'ready' || busy) return
    setPhase('paying')
    setElapsed(0)
    setLog([])
    let paid = usableTicket
    try {
      await loadOysterSdk()
      if (!paid) {
        paid = await api.oyster.session(world.id, seconds) as OysterSession
        keepTicket(paid)
      }
    } catch (err) {
      setPhase('idle')
      toast.error(cleanError(err))
      return
    }
    if (!mounted.current || !videoRef.current) return
    const current: OysterSession = paid
    setSession(current)
    setPhase('entering')
    const client = new HappyOysterClient(current, videoRef.current, {
      onState: (state) => {
        if (clientRef.current !== client) return
        // Stopped before getting in: there was no travel to report
        setPhase(state === 'ended' && !client.travelId ? 'idle' : state)
        if (state === 'live') stageRef.current?.focus()
        if (state === 'ended') {
          clientRef.current = null
          if (client.travelId) void api.oyster.endTravel(client.travelId)
          void loadTravels()
        }
      },
      onEntered: (travelId) => {
        keepTicket(null)
        api.oyster.registerTravel({ id: travelId, worldId: current.worldId, seconds: current.seconds, resolution: current.resolution, costUsd: current.costUsd })
          .catch((err: any) => toast.error(`No se pudo anotar el viaje para recuperar su grabación: ${cleanError(err)}`))
      },
      onError: (message) => toast.error(message),
    })
    clientRef.current = client
    const result = await client.start()
    if (result.ok) return
    if (!result.ticketLeft) keepTicket(null)
    if (clientRef.current === client) {
      clientRef.current = null
      setPhase('idle')
    }
    if (client.travelId) { void api.oyster.endTravel(client.travelId); void loadTravels() }
    if (!result.cancelled) toast.error(result.ticketLeft ? `${result.message} El viaje ya está pagado: puedes reintentar sin costo.` : result.message)
  }

  const stop = async () => { await clientRef.current?.stop() }

  const togglePause = async () => {
    try {
      if (phase === 'paused') await clientRef.current?.resume()
      else await clientRef.current?.pause()
    } catch (err) { toast.error(cleanError(err)) }
  }

  const sendInstruction = async () => {
    const text = instruction.trim()
    const travelId = clientRef.current?.travelId
    if (!text || !travelId || sending) return
    setSending(true)
    try {
      if (!await api.oyster.instruct(travelId, text)) throw new Error('Happy Oyster no aceptó la instrucción.')
      setLog((l) => [...l.slice(-20), { id: Date.now(), text }])
      setInstruction('')
      stageRef.current?.focus()
    } catch (err) { toast.error(cleanError(err)) } finally { setSending(false) }
  }

  // Controls: the whole window listens, except while typing or with a button focused
  useEffect(() => {
    if (!canControl) return
    const ignored = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (!el?.closest) return false
      return !!el.closest('input, textarea, select, [contenteditable="true"]') || (e.code === 'Space' && !!el.closest('button'))
    }
    const down = (e: KeyboardEvent) => {
      if (!isControlKey(e.code) || ignored(e) || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      clientRef.current?.press(e.code)
    }
    const up = (e: KeyboardEvent) => clientRef.current?.release(e.code)
    const blur = () => { dragFrom.current = null; clientRef.current?.releaseAll() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [canControl])

  const onPointerMove = (e: React.PointerEvent) => {
    const from = dragFrom.current
    if (!from) return
    const dx = e.clientX - from.x
    const dy = from.y - e.clientY
    clientRef.current?.look(Math.abs(dx) > DRAG_DEAD_ZONE ? dx : 0, Math.abs(dy) > DRAG_DEAD_ZONE ? dy : 0)
  }
  const endDrag = () => { dragFrom.current = null; clientRef.current?.look(0, 0) }

  const total = session?.seconds || seconds
  const price = world ? seconds * SECOND_USD[world.resolution] : 0
  const onStage = phase === 'live' || phase === 'paused'

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-8 py-8">
        <div className="mb-6">
          <p className="eyebrow">Happy Oyster 1.5 · fal</p>
          <h1 className="text-title-lg text-ink mt-1">Worlds</h1>
          <p className="text-sm text-ink-muted mt-1">Crea un mundo desde una imagen y recórrelo en vivo. La grabación queda en la biblioteca.</p>
        </div>

        {!hasKey && (
          <div className="panel px-4 py-3 mb-6 flex items-center justify-between gap-4">
            <p className="text-sm text-ink-muted">Worlds usa tu cuenta de fal. Agrega la API key para empezar.</p>
            <button className="btn-secondary shrink-0" onClick={() => setPage('providers')}>Abrir Providers</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
          <div className="space-y-6">
            <div className="panel p-5 space-y-4">
              <h2 className="text-sm text-ink">Mundo nuevo</h2>
              <div>
                <div className="relative aspect-video rounded-xl overflow-hidden border border-dashed border-surface-700 bg-surface-900/50">
                  {frame ? (
                    <>
                      <img src={frame.src} alt="Imagen inicial del mundo" className="size-full object-cover" />
                      <button type="button" onClick={() => setFrame(null)} disabled={creating} aria-label="Quitar imagen" className="absolute top-2 right-2 size-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80">
                        <X size={13} />
                      </button>
                    </>
                  ) : (
                    <div className="size-full flex items-center justify-center gap-2">
                      <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost flex items-center gap-1.5 text-xs"><ImagePlus size={14} /> Subir</button>
                      <button type="button" onClick={() => setPicker(true)} className="btn-ghost flex items-center gap-1.5 text-xs"><Images size={14} /> Biblioteca</button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-ink-subtle mt-2">
                  {frame?.cropped ? 'Se recortó al centro en 16:9, la forma que pide el modelo.' : 'Primer cuadro del mundo, horizontal.'}
                </p>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) try { await loadFrame(await readFile(file)) } catch (err) { toast.error(cleanError(err)) }
                }} />
              </div>
              <div>
                <label htmlFor="world-prompt" className="eyebrow mb-2 block">Descripción</label>
                <textarea id="world-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={2000} rows={4} disabled={creating} className="input-field resize-none" placeholder="Ej.: Calle empedrada de un pueblo junto al río al atardecer, faroles que se encienden bajo una llovizna." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="world-view" className="eyebrow mb-2 block">Cámara</label>
                  <select id="world-view" value={perspective} onChange={(e) => setPerspective(e.target.value as Perspective)} disabled={creating} className="input-field">
                    <option value="first_person">1.ª persona</option>
                    <option value="third_person">3.ª persona</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="world-res" className="eyebrow mb-2 block">Resolución</label>
                  <select id="world-res" value={resolution} onChange={(e) => setResolution(e.target.value as Resolution)} disabled={creating} className="input-field">
                    <option value="480p">480p</option>
                    <option value="720p">720p</option>
                  </select>
                </div>
              </div>
              <button className="btn-secondary w-full flex items-center justify-center gap-2" onClick={create} disabled={!hasKey || creating || !frame || !prompt.trim()}>
                {creating ? <><Loader size={14} className="animate-spin" /> Creando el mundo…</> : `Crear mundo · $${WORLD_USD.toFixed(3)}`}
              </button>
            </div>

            {worlds.length > 0 && (
              <div className="space-y-2">
                <h2 className="eyebrow">Tus mundos</h2>
                {worlds.map((w) => (
                  <div key={w.id} className={`group panel flex items-center gap-3 p-2 ${w.id === selectedId ? 'ring-1 ring-accent-500' : ''}`}>
                    <button type="button" disabled={busy} onClick={() => setSelectedId(w.id)} aria-pressed={w.id === selectedId} className="flex flex-1 min-w-0 items-center gap-3 text-left disabled:cursor-not-allowed">
                      <img src={w.imageUrl} alt="" className="w-20 aspect-video rounded-lg object-cover bg-surface-900 shrink-0" />
                      <span className="min-w-0">
                        <span className="block text-sm text-ink truncate">{w.prompt}</span>
                        <span className="block text-xs text-ink-subtle truncate">
                          {w.status === 'generating' ? 'Creándose…' : w.status === 'failed' ? (w.error || 'Falló') : `${w.resolution} · ${w.perspective === 'first_person' ? '1.ª persona' : '3.ª persona'}`}
                        </span>
                      </span>
                    </button>
                    <button type="button" disabled={busy} onClick={() => setRemoving(w)} aria-label="Quitar mundo" className="btn-icon shrink-0 disabled:opacity-40"><Trash2 size={14} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div
              ref={stageRef}
              tabIndex={-1}
              onPointerDown={(e) => {
                if (!canControl || (e.target as HTMLElement).closest('button')) return
                e.currentTarget.setPointerCapture(e.pointerId)
                e.currentTarget.focus()
                dragFrom.current = { x: e.clientX, y: e.clientY }
              }}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className={`relative aspect-video rounded-2xl overflow-hidden bg-black border border-hairline outline-none select-none touch-none ${canControl ? 'cursor-grab active:cursor-grabbing' : ''}`}
            >
              {/* The first frame stays behind the video until the world is moving */}
              {!onStage && world && <img src={world.imageUrl} alt="" className="absolute inset-0 size-full object-contain opacity-40" />}
              <video ref={videoRef} autoPlay playsInline className={`relative size-full object-contain pointer-events-none ${onStage ? '' : 'opacity-0'}`} />
              {!onStage && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-8">
                  {busy ? <Loader size={22} className="animate-spin text-white/80" /> : <Globe size={22} className="text-white/60" />}
                  <p className="text-sm text-white/80 max-w-sm">
                    {phase === 'paying' ? 'Preparando el viaje…'
                      : phase === 'entering' ? 'Entrando al mundo…'
                      : phase === 'ended' ? `El viaje terminó a los ${clock(elapsed)}. La grabación llegará a la biblioteca cuando esté lista.`
                      : world ? 'Elige cuánto dura el viaje y entra.' : 'Crea un mundo para empezar.'}
                  </p>
                </div>
              )}
              {onStage && (
                <div className="absolute top-3 left-3 rounded-pill bg-black/60 px-3 py-1 text-xs text-white font-mono tabular-nums" aria-label="Tiempo restante">
                  {phase === 'paused' ? 'En pausa · ' : ''}{clock(Math.max(0, total - elapsed))}
                </div>
              )}
              {onStage && (
                <div className="absolute top-3 right-3 flex gap-2">
                  {(phase === 'paused' || clientRef.current?.canPause()) && (
                    <button onClick={togglePause} aria-label={phase === 'paused' ? 'Continuar' : 'Pausar'} className="size-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80">
                      {phase === 'paused' ? <Play size={15} /> : <Pause size={15} />}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="panel p-4 space-y-4">
              {busy ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {OYSTER_ACTIONS.map((a) => (
                      <button key={a.id} disabled={!canControl} onClick={() => { clientRef.current?.tap(a.id); stageRef.current?.focus() }} className="btn-ghost !px-3 !py-1.5 text-xs disabled:opacity-40">
                        {a.label}{a.key && <kbd className="ml-1.5 font-mono text-ink-subtle">{a.key}</kbd>}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-ink-subtle">Muévete con W A S D y mira con las flechas o arrastrando sobre el video. Algunas acciones dependen del personaje o vehículo del mundo.</p>
                  <div className="flex gap-2">
                    <input
                      value={instruction}
                      onChange={(e) => setInstruction(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') void sendInstruction(); if (e.key === 'Escape') stageRef.current?.focus() }}
                      maxLength={2000}
                      disabled={!onStage}
                      className="input-field"
                      placeholder="Cambia el mundo: que caiga la noche, que empiece a nevar…"
                      aria-label="Instrucción para el mundo"
                    />
                    <button className="btn-secondary shrink-0 flex items-center gap-1.5" onClick={sendInstruction} disabled={!onStage || sending || !instruction.trim()}>
                      {sending ? <Loader size={13} className="animate-spin" /> : <Send size={13} />} Enviar
                    </button>
                  </div>
                  {log.length > 0 && (
                    <ul className="max-h-24 overflow-y-auto space-y-1 text-xs text-ink-muted">
                      {log.map((l) => <li key={l.id}>{l.text}</li>)}
                    </ul>
                  )}
                  <div className="flex items-center justify-between gap-4 pt-3 border-t border-hairline">
                    <p className="text-xs text-ink-subtle">El viaje ya está pagado completo: terminar antes, o salir de esta página, no devuelve dinero.</p>
                    <button className="btn-danger shrink-0 flex items-center gap-2 !py-2" onClick={stop} disabled={phase === 'paying'}><Square size={13} /> Terminar</button>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <label htmlFor="travel-length" className="eyebrow mb-2 block">Duración del viaje</label>
                    <select id="travel-length" value={usableTicket ? usableTicket.seconds : seconds} onChange={(e) => setSeconds(Number(e.target.value))} disabled={!!usableTicket} className="input-field">
                      {LENGTHS.map((s) => <option key={s} value={s}>{s / 60} min</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="text-xs text-ink-subtle max-w-[240px]">
                      {usableTicket ? 'Este viaje ya está pagado y todavía no se usa.' : 'Se cobra completo al entrar, aunque termines antes.'}
                    </p>
                    <button className="btn-primary flex items-center gap-2" onClick={enter} disabled={!hasKey || world?.status !== 'ready'}>
                      <Play size={14} /> {usableTicket ? 'Reintentar sin costo' : world ? `Entrar · ${usd(price)}` : 'Entrar'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {travels.some((t) => !(busy && t.id === clientRef.current?.travelId)) && (
              <div className="panel p-4 space-y-3">
                <h2 className="eyebrow">Grabaciones pendientes</h2>
                {travels.filter((t) => !(busy && t.id === clientRef.current?.travelId)).map((t) => (
                  <div key={t.id} className="flex items-center gap-3">
                    <Film size={15} className="text-ink-subtle shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink truncate">{t.prompt || 'Viaje'}</p>
                      <p className="text-xs text-ink-subtle">{unavailable.has(t.id) ? 'fal no tiene grabación de este viaje.' : `Preparándose · ${new Date(t.startedAt).toLocaleString('es-CL')}`}</p>
                    </div>
                    <button className="btn-icon" aria-label="Buscar la grabación ahora" onClick={() => { setUnavailable((s) => { const n = new Set(s); n.delete(t.id); return n }); void collect(t.id, true) }}><RotateCcw size={14} /></button>
                    <button className="btn-icon" aria-label="Dejar de buscar esta grabación" onClick={() => { api.oyster.forgetTravel(t.id).then(loadTravels).catch((err: any) => toast.error(cleanError(err))) }}><X size={14} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {picker && <ImageLibraryPicker onSelect={onPick} onClose={() => setPicker(false)} allowVideo={false} multiple={false} />}
      {removing && (
        <ConfirmDialog
          title="¿Quitar este mundo?"
          description="Sale de tu lista y no podrás volver a entrar desde Openfield. Las grabaciones que ya están en la biblioteca no se tocan."
          confirmLabel="Quitar mundo"
          danger
          onConfirm={() => {
            const id = removing.id
            api.oyster.removeWorld(id).then(() => {
              setWorlds((list) => list.filter((w) => w.id !== id))
              setSelectedId((s) => (s === id ? null : s))
            }).catch((err: any) => toast.error(cleanError(err)))
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  )
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignLeft, AlignRight, AlignStartHorizontal,
  AlignStartVertical, ArrowDown, ArrowUp, Bold, BringToFront, Brush, Copy, Download, Eraser, Eye, EyeOff, FilePlus2, FlipHorizontal2, FlipVertical2,
  FolderOpen, ImagePlus, Layers as LayersIcon, Loader, Lock, LockOpen, Maximize, Minus, MoreHorizontal, Plus, Redo2, RefreshCw, Save, Scissors, SendToBack, Sparkles,
  SplitSquareVertical, Sun, Trash2, Type, Undo2, Upload, X,
} from 'lucide-react'
import { ImageLibraryPicker } from '../components/ImageLibraryPicker'
import { PromptComposer } from '../components/PromptComposer'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { useAppStore } from '../stores/app-store'
import { useWorkspaceStore } from '../stores/workspace-store'
import {
  TEXT_FONTS, bytesToCanvas, canvasToBase64, canvasToBytes, containInCanvas, contentBounds, drawLayer, exportPdf, exportPng, exportPsd,
  fitCanvasSize, flatten, genSize, hasAlpha, imageCost, layerAt, loadImage, makeCanvas, makeLayer, newId, rasterizeLayer, placeInCanvas, renderText, resizeFrame,
  toCanvasSize, undoPixels, upscaleCost, withNewPixels, IDEOGRAM_SPLIT_ESTIMATE, UPSCALE_TIERS,
  type CanvasDoc, type Frame, type Layer, type LayerProviderId, type ProviderCaps, type TextProps, type UpscaleTier,
} from '../lib/layers-doc'

const PROVIDER_NAMES: Record<LayerProviderId, string> = { fal: 'fal', replicate: 'Replicate', kie: 'KIE' }
const EXPORTS = [
  ['psd', 'PSD con capas', 'Photoshop, Affinity, Photopea, Krita'],
  ['pdf', 'PDF con capas', 'Illustrator, Affinity, Acrobat'],
  ['png', 'PNG aplanado', 'Una sola imagen con transparencia'],
  ['library', 'Guardar en la biblioteca', 'La imagen aplanada, como asset'],
] as const
type ExportFormat = (typeof EXPORTS)[number][0]
type Mode = 'gen' | 'layer' | 'edit' | 'extract' | 'decompose' | 'text'
const MODES: { id: Mode; label: string; title: string; icon: typeof Plus }[] = [
  { id: 'gen', label: 'Generar', title: 'Imagen nueva en su propio viewport', icon: Sparkles },
  { id: 'layer', label: 'Capa', title: 'Capa nueva en el viewport', icon: Plus },
  { id: 'edit', label: 'Editar', title: 'Editar con un prompt', icon: Brush },
  { id: 'extract', label: 'Extraer', title: 'Extraer objetos como capas', icon: Scissors },
  { id: 'decompose', label: 'Separar', title: 'Convertir en capas', icon: SplitSquareVertical },
  { id: 'text', label: 'Texto', title: 'Agregar una capa de texto', icon: Type },
]
type AlignEdge = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom'
const ALIGNS: { edge: AlignEdge; label: string; icon: typeof Plus }[] = [
  { edge: 'left', label: 'Alinear a la izquierda', icon: AlignStartVertical },
  { edge: 'hcenter', label: 'Centrar horizontalmente', icon: AlignCenterVertical },
  { edge: 'right', label: 'Alinear a la derecha', icon: AlignEndVertical },
  { edge: 'top', label: 'Alinear arriba', icon: AlignStartHorizontal },
  { edge: 'vcenter', label: 'Centrar verticalmente', icon: AlignCenterHorizontal },
  { edge: 'bottom', label: 'Alinear abajo', icon: AlignEndHorizontal },
]
// Lighting presets sent as an edit: only light and shadows may change, so the layer stays registered
const KEEP = 'Keep the subject, composition, position, size, shapes, materials and every detail exactly as they are; change only the lighting and shadows.'
const RELIGHTS: { label: string; prompt: string }[] = [
  { label: 'Luz izquierda', prompt: `Relight this image with the key light coming from the left side. ${KEEP}` },
  { label: 'Luz derecha', prompt: `Relight this image with the key light coming from the right side. ${KEEP}` },
  { label: 'Cálida', prompt: `Relight this image with warm, golden-hour light. ${KEEP}` },
  { label: 'Fría', prompt: `Relight this image with cool, overcast daylight. ${KEEP}` },
  { label: 'Dramática', prompt: `Relight this image with dramatic, high-contrast side lighting and deep shadows. ${KEEP}` },
  { label: 'Estudio', prompt: `Relight this image with soft, even studio lighting. ${KEEP}` },
]
const REMOVE_BG = 'Remove the background completely and keep only the main subject on a fully transparent background. Keep the subject at exactly the same position, size, perspective and appearance. Do not crop, move, rescale or redraw it.'
const MENU_W = 264
const PANEL_W = 256
const GAP = 96
const MIN_ZOOM = 0.03
const MAX_ZOOM = 8
const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k))

// Each workspace remembers its own last canvas
const lastKey = (workspaceId: string | null) => `canvas:lastProject:${workspaceId || 'none'}`
const PROVIDER_KEY = 'layers:provider'
const MODEL_KEY = 'canvas:model'
// Layer work always runs on Nano Banana 3; picking one of these in the composer also picks its provider
const MODEL_OF: Record<LayerProviderId, string> = { fal: 'Nano Banana 3 (Fal)', replicate: 'Nano Banana 3 (Replicate)', kie: 'Nano Banana 3' }
const anyModel = () => true
const providerOfModel = (name: string) => (Object.keys(MODEL_OF) as LayerProviderId[]).find((id) => MODEL_OF[id] === name)
type Reference = { base64: string; mime: string }
type Size = { width: number; height: number }
const CHECKER = 'bg-[repeating-conic-gradient(#8883_0_25%,transparent_0_50%)]'

const cleanError = (err: any) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
const usd = (n: number) => `≈ $${n.toFixed(n < 0.1 ? 3 : 2)}`
const splitList = (text: string) => text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean)
const splitLines = (text: string) => text.split('\n').map((s) => s.trim()).filter(Boolean)
const baseName = (name: string, fallback: string) => name.replace(/\.[a-z0-9]+$/i, '') || fallback
const blankDoc = (): CanvasDoc => ({ id: newId(), name: 'Sin título', frames: [] })
/** A background (opaque) layer stays put unless it is unlocked: a drag over it moves the viewport */
const layerLocked = (layer: Layer) => layer.locked ?? layer.opaque
const HISTORY_STEPS = 20
/** Changes closer together than this are one undo step (a drag, a burst of typing) */
const HISTORY_GAP = 600

// These outlive the page: the user can leave Canvas while a save or a generation is in flight
/** Saves run one after another, and a project is never read while one is being written */
let saveQueue: Promise<void> = Promise.resolve()
type TaskResult = { assetId?: string | null; error?: string }
/** Playground tasks whose picture belongs in a waiting viewport: task id → its canvas and placeholder */
const waitingTasks = new Map<string, { docId: string; frame: Frame }>()
/** Results that arrived before their task id was known, or while their canvas was not on screen */
const earlyResults = new Map<string, TaskResult>()
/** Generations started whose task id is not known yet */
let launching = 0
let deliver: ((taskId: string, result: TaskResult) => void) | null = null
let listening = false
function routeResult(taskId: string, result: TaskResult) {
  if (deliver) { deliver(taskId, result); return }
  if (waitingTasks.has(taskId) || launching > 0) earlyResults.set(taskId, result)
}
function listenForTasks(api: any) {
  if (listening || !api?.on) return
  listening = true
  // Every provider's queue is also announced on the openfield channel
  api.on('openfield:task:completed', (p: any) => { if (p?.taskId) routeResult(p.taskId, { assetId: p.assetId }) })
  api.on('openfield:task:failed', (p: any) => { if (p?.taskId) routeResult(p.taskId, { error: p.error || 'La generación falló.' }) })
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'))
    reader.readAsDataURL(file)
  })
}

/** The mask as a red overlay: painted (white) strokes turn red, kept (black) areas turn clear */
function tintMask(mask: HTMLCanvasElement): HTMLCanvasElement {
  const c = makeCanvas(mask.width, mask.height)
  const ctx = c.getContext('2d')!
  ctx.drawImage(mask, 0, 0)
  const data = ctx.getImageData(0, 0, c.width, c.height)
  const px = data.data
  for (let i = 0; i < px.length; i += 4) {
    const on = px[i] > 127
    px[i] = 255; px[i + 1] = 45; px[i + 2] = 85; px[i + 3] = on ? 255 : 0
  }
  ctx.putImageData(data, 0, 0)
  return c
}

function LayerThumb({ layer }: { layer: Layer }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    const k = Math.min(c.width / layer.canvas.width, c.height / layer.canvas.height)
    const w = layer.canvas.width * k
    const h = layer.canvas.height * k
    ctx.drawImage(layer.canvas, (c.width - w) / 2, (c.height - h) / 2, w, h)
  }, [layer.canvas])
  return <canvas ref={ref} width={72} height={72} className={`size-9 shrink-0 rounded-md border border-hairline ${CHECKER} bg-[length:10px_10px]`} />
}

/** One viewport's picture: its visible layers, the mask being painted and the selected layer's outline */
function FrameCanvas({ frame, outlineId, mask, maskRev, className, ...handlers }: {
  frame: Frame
  outlineId: string | null
  mask: HTMLCanvasElement | null
  maskRev: number
  className: string
} & React.CanvasHTMLAttributes<HTMLCanvasElement>) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (c.width !== frame.width || c.height !== frame.height) { c.width = frame.width; c.height = frame.height }
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, frame.width, frame.height)
    for (const layer of frame.layers) if (layer.visible) drawLayer(ctx, layer, frame)
    if (mask) {
      ctx.save()
      ctx.globalAlpha = 0.45
      ctx.drawImage(tintMask(mask), 0, 0)
      ctx.restore()
    }
    const outlined = !mask && outlineId ? frame.layers.find((l) => l.id === outlineId) : null
    if (outlined) {
      const box = contentBounds(outlined.canvas)
      const sx = (frame.width / outlined.canvas.width) * outlined.scale
      const sy = (frame.height / outlined.canvas.height) * outlined.scale
      ctx.save()
      ctx.strokeStyle = '#7c5cff'
      ctx.lineWidth = Math.max(2, frame.width / 500)
      ctx.setLineDash([frame.width / 90, frame.width / 140])
      ctx.strokeRect(frame.width / 2 + outlined.x + (box.x - outlined.canvas.width / 2) * sx, frame.height / 2 + outlined.y + (box.y - outlined.canvas.height / 2) * sy, box.w * sx, box.h * sy)
      ctx.restore()
    }
  }, [frame, outlineId, mask, maskRev])
  return <canvas ref={ref} {...handlers} className={className} style={{ width: frame.width, height: frame.height }} />
}

type Drag =
  | { kind: 'frame'; id: string; sx: number; sy: number; x: number; y: number }
  | { kind: 'layer'; frameId: string; id: string; el: HTMLCanvasElement; startX: number; startY: number; x: number; y: number }
  | { kind: 'paint'; el: HTMLCanvasElement; x: number; y: number }

export function CanvasPage() {
  const api = (window as any).electronAPI
  const setPage = useAppStore((s) => s.setPage)
  const layersAsset = useAppStore((s) => s.layersAsset)
  const workspaceId = useWorkspaceStore((s) => s.activeId)
  const wsRef = useRef(workspaceId)
  wsRef.current = workspaceId

  const [doc, setDoc] = useState<CanvasDoc>(blankDoc)
  const [frameId, setFrameId] = useState<string | null>(null)
  const [layerId, setLayerId] = useState<string | null>(null)
  /** Viewport whose layer list is unfolded */
  const [panelFor, setPanelFor] = useState<string | null>(null)
  const [caps, setCaps] = useState<ProviderCaps[]>([])
  const [provider, setProvider] = useState<LayerProviderId>(() => (localStorage.getItem(PROVIDER_KEY) as LayerProviderId) || 'fal')
  const [busy, setBusy] = useState('')
  const [projects, setProjects] = useState<any[]>([])
  const [menu, setMenu] = useState<null | 'projects' | 'export' | 'add'>(null)
  const [picker, setPicker] = useState<null | 'frame' | 'layer'>(null)
  const [ctxMenu, setCtxMenu] = useState<null | { frameId: string; layerId: string | null; x: number; y: number }>(null)
  const [saveState, setSaveState] = useState<'saved' | 'pending' | 'saving'>('saved')
  const [confirmDelete, setConfirmDelete] = useState<null | { id: string; name: string }>(null)
  /** Bumped when the undo stacks change, so the buttons follow them */
  const [, setHistoryRev] = useState(0)
  /** Bumped when waiting viewports were put back on a reopened canvas */
  const [restored, setRestored] = useState(0)

  // Composer
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<Mode>('gen')
  const [view, setView] = useState({ x: 0, y: 0, k: 0.5 })
  const [useSelection, setUseSelection] = useState(true)
  const [newTransparent, setNewTransparent] = useState(true)
  const [initialModel] = useState(() => localStorage.getItem(MODEL_KEY) || MODEL_OF[(localStorage.getItem(PROVIDER_KEY) as LayerProviderId) || 'fal'] || MODEL_OF.fal)
  const [decomposeCount, setDecomposeCount] = useState(4)
  const [ideogramSplit, setIdeogramSplit] = useState(false)
  const [maskMode, setMaskMode] = useState(false)
  const [brush, setBrush] = useState(80)
  const [maskRev, setMaskRev] = useState(0)

  const stageRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const pan = useRef<{ sx: number; sy: number; x: number; y: number; moved: boolean; deselect: boolean } | null>(null)
  const spaceDown = useRef(false)
  const maskRef = useRef<HTMLCanvasElement | null>(null)
  const fileFrameRef = useRef<HTMLInputElement>(null)
  const fileLayerRef = useRef<HTMLInputElement>(null)
  const drag = useRef<Drag | null>(null)
  const docRef = useRef(doc)
  docRef.current = doc
  const projectsRef = useRef(projects)
  projectsRef.current = projects
  const saveStateRef = useRef(saveState)
  saveStateRef.current = saveState
  const mounted = useRef(true)
  /** Earlier and undone states of the document. Bitmaps are never changed in place, so a state is only references */
  const past = useRef<CanvasDoc[]>([])
  const future = useRef<CanvasDoc[]>([])
  const lastRecord = useRef(0)
  /** A drag in progress is one undo step however long it takes: 'open' until its first change is recorded */
  const gesture = useRef<null | 'open' | 'recorded'>(null)

  const cap = caps.find((c) => c.id === provider)
  const withIdeogram = ideogramSplit && !!cap?.ideogramSplit
  const frame = doc.frames.find((f) => f.id === frameId) || null
  const pickedLayer = frame?.layers.find((l) => l.id === layerId) || null
  /** The layer a model operation works on: the picked one, or a single-layer viewport's only layer */
  const target = pickedLayer || (frame && frame.layers.length === 1 ? frame.layers[0] : null)
  const locked = !!busy
  const hasMask = maskRev > 0 && !!maskRef.current
  const noKey = caps.length > 0 && !cap?.configured
  const needsAlpha = !!target && !target.opaque && !cap?.transparent
  const frameOf = (id: string) => docRef.current.frames.find((f) => f.id === id) || null

  // ─── Providers and projects ────────────────────────────────────────────────

  useEffect(() => {
    api.layers.capabilities().then((list: ProviderCaps[]) => { setCaps(list) }).catch(() => {})
  }, [api])

  useEffect(() => { localStorage.setItem(PROVIDER_KEY, provider) }, [provider])
  const onModel = useCallback((name: string) => {
    const id = providerOfModel(name)
    if (id) setProvider(id)
  }, [])

  const refreshProjects = useCallback(async () => {
    try { setProjects(await api.layers.listProjects()) } catch {}
  }, [api])

  const clearMask = useCallback(() => {
    maskRef.current = null
    setMaskRev(0)
  }, [])

  const select = useCallback((nextFrame: string | null, nextLayer: string | null = null) => {
    setFrameId(nextFrame)
    setLayerId(nextLayer)
  }, [])

  // The mask belongs to one viewport: leaving it drops the mask
  useEffect(() => {
    clearMask()
    setMaskMode(false)
  }, [frameId, clearMask])

  const openProject = useCallback(async (id: string) => {
    setBusy('Abriendo proyecto…')
    try {
      await saveQueue
      const { project, pixels } = await api.layers.loadProject(id)
      // A document saved by the old Layers editor is one viewport the size of its canvas.
      // A Canvas document can have no viewports at all: it must not be read as an old one.
      const isCanvas = project.kind === 'canvas' || Array.isArray(project.frames)
      const storedFrames: any[] = isCanvas ? (project.frames || [])
        : project.width > 0 && project.height > 0 ? [{ id: newId(), name: project.name, x: 0, y: 0, width: project.width, height: project.height }] : []
      const frames: Frame[] = []
      for (const f of storedFrames) {
        const layers: Layer[] = []
        for (const stored of project.layers) {
          if (isCanvas && stored.frame !== f.id) continue
          const { frame: _frame, ...rest } = stored
          const canvas = await bytesToCanvas(pixels[stored.id], f.width, f.height)
          layers.push({ ...rest, opaque: !!stored.opaque, canvas, history: [], dirty: false })
        }
        frames.push({ id: f.id, name: f.name, x: f.x, y: f.y, width: f.width, height: f.height, prompt: f.prompt, layers })
      }
      setDoc({ id: project.id, name: project.name, workspaceId: project.workspaceId, frames })
      select(null)
      setPanelFor(null)
      setSaveState('saved')
      setMenu(null)
      setMode('gen')
      localStorage.setItem(lastKey(wsRef.current), project.id)
    } catch (err) {
      toast.error(`No se pudo abrir el proyecto: ${cleanError(err)}`)
      localStorage.removeItem(lastKey(wsRef.current))
    } finally {
      setBusy('')
    }
  }, [api, select])

  useEffect(() => {
    void refreshProjects()
    let cancelled = false
    void (async () => {
      // Changes made in the workspace being left are saved before its canvas is replaced
      if (saveStateRef.current === 'pending') await saveRef.current()
      if (cancelled) return
      const last = localStorage.getItem(lastKey(workspaceId))
      // An image sent from the library goes on a fresh canvas rather than into the last project
      if (last && !useAppStore.getState().layersAsset) { void openProject(last); return }
      // Another workspace's canvas does not follow the user here
      const open = docRef.current
      if (open.workspaceId && open.workspaceId !== workspaceId) { setDoc(blankDoc()); select(null); setPanelFor(null); setSaveState('saved') }
    })()
    return () => { cancelled = true }
  }, [refreshProjects, openProject, workspaceId, select])

  // ─── Document changes and autosave ─────────────────────────────────────────

  /** `record: false` keeps a change out of the undo history (a viewport waiting for its picture) */
  const change = useCallback((fn: (d: CanvasDoc) => CanvasDoc, record = true) => {
    if (record) {
      const now = Date.now()
      const held = drag.current ? gesture.current : null
      if (held ? held === 'open' : now - lastRecord.current > HISTORY_GAP) {
        if (held) gesture.current = 'recorded'
        past.current = [...past.current, docRef.current].slice(-HISTORY_STEPS)
        future.current = []
        setHistoryRev((v) => v + 1)
      }
      lastRecord.current = now
    }
    // A document belongs to the workspace it was first changed in
    setDoc((d) => {
      const next = fn(d)
      return next.workspaceId || !wsRef.current ? next : { ...next, workspaceId: wsRef.current }
    })
    setSaveState('pending')
  }, [])

  /** Steps the document back or forward. Viewports still waiting for their picture stay as they are. */
  const travel = useCallback((dir: 'undo' | 'redo') => {
    const from = dir === 'undo' ? past : future
    const to = dir === 'undo' ? future : past
    const snap = from.current[from.current.length - 1]
    if (!snap) return
    const cur = docRef.current
    from.current = from.current.slice(0, -1)
    to.current = [...to.current, cur].slice(-HISTORY_STEPS)
    // A layer whose bitmap is not the one on disk must be written again
    const live = new Map(cur.frames.flatMap((f) => f.layers).map((l) => [l.id, l]))
    const frames = snap.frames.filter((f) => !f.pending).map((f) => ({
      ...f,
      layers: f.layers.map((l) => { const now = live.get(l.id); return { ...l, dirty: !(now && now.canvas === l.canvas && !now.dirty) } }),
    }))
    const waitingNow = cur.frames.filter((f) => f.pending && !frames.some((x) => x.id === f.id))
    setDoc({ ...snap, id: cur.id, workspaceId: cur.workspaceId, frames: [...frames, ...waitingNow] })
    setSaveState('pending')
    lastRecord.current = 0
    setHistoryRev((v) => v + 1)
    clearMask()
    setMaskMode(false)
  }, [clearMask])

  // Another document starts with an empty history
  useEffect(() => {
    past.current = []
    future.current = []
    lastRecord.current = 0
    setHistoryRev((v) => v + 1)
  }, [doc.id])

  const patchFrame = useCallback((id: string, patch: Partial<Frame> | ((f: Frame) => Frame)) => {
    change((d) => ({ ...d, frames: d.frames.map((f) => (f.id === id ? (typeof patch === 'function' ? patch(f) : { ...f, ...patch }) : f)) }))
  }, [change])

  const patchLayer = useCallback((fid: string, id: string, patch: Partial<Layer> | ((l: Layer) => Layer)) => {
    patchFrame(fid, (f) => ({ ...f, layers: f.layers.map((l) => (l.id === id ? (typeof patch === 'function' ? patch(l) : { ...l, ...patch }) : l)) }))
  }, [patchFrame])

  const writeDoc = useCallback(async () => {
    const d = docRef.current
    // An untouched empty canvas is not worth a project on disk
    if (!d.frames.length && !projectsRef.current.some((p) => p.id === d.id)) { setSaveState('saved'); return }
    setSaveState('saving')
    try {
      const ws = d.workspaceId || wsRef.current
      const frames = d.frames.filter((f) => !f.pending)
      const pixels: Record<string, Uint8Array> = {}
      for (const f of frames) for (const layer of f.layers) if (layer.dirty) pixels[layer.id] = await canvasToBytes(layer.canvas)
      const stored = {
        id: d.id, name: d.name, kind: 'canvas', workspaceId: ws || undefined, width: frames[0]?.width || 0, height: frames[0]?.height || 0, provider,
        frames: frames.map(({ id, name, x, y, width, height, prompt }) => ({ id, name, x, y, width, height, prompt })),
        layers: frames.flatMap((f) => f.layers.map(({ id, name, visible, opacity, x, y, scale, opaque, locked, prompt, text }) => ({ id, name, visible, opacity, x, y, scale, opaque, locked, prompt, text, frame: f.id }))),
      }
      await api.layers.saveProject(stored, pixels)
      localStorage.setItem(lastKey(ws), d.id)
      // Clear the flag only on layers whose pixels did not change again while saving
      const savedCanvas = new Map(frames.flatMap((f) => f.layers).filter((l) => pixels[l.id]).map((l) => [l.id, l.canvas]))
      setDoc((cur) => (cur.id === d.id
        ? { ...cur, frames: cur.frames.map((f) => ({ ...f, layers: f.layers.map((l) => (savedCanvas.get(l.id) === l.canvas ? { ...l, dirty: false } : l)) })) }
        : cur))
      setSaveState((s) => (s === 'saving' ? 'saved' : s))
      void refreshProjects()
    } catch (err) {
      setSaveState('pending')
      toast.error(`No se pudo guardar el proyecto: ${cleanError(err)}`)
    }
  }, [api, provider, refreshProjects])

  const save = useCallback(() => {
    saveQueue = saveQueue.then(writeDoc)
    return saveQueue
  }, [writeDoc])
  const saveRef = useRef(save)
  saveRef.current = save

  // Leaving the page inside the autosave delay must not lose the last changes
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (saveStateRef.current === 'pending') void saveRef.current()
    }
  }, [])

  useEffect(() => {
    if (saveState !== 'pending') return
    const timer = setTimeout(() => { void save() }, 1500)
    return () => clearTimeout(timer)
  }, [saveState, doc, save])

  const travelRef = useRef(travel)
  travelRef.current = travel
  const busyRef = useRef(false)
  busyRef.current = !!busy

  // ─── Infinite canvas: pan and zoom ──────────────────────────────────────────

  const fitAll = useCallback(() => {
    const el = stageRef.current
    if (!el) return
    const frames = docRef.current.frames
    // Room left for the floating bars and the composer
    const left = 24, top = 148, right = 24, bottom = 200
    const w = Math.max(120, el.clientWidth - left - right)
    const h = Math.max(120, el.clientHeight - top - bottom)
    if (!frames.length) { setView({ k: 0.5, x: el.clientWidth / 2, y: el.clientHeight / 2 }); return }
    const x0 = Math.min(...frames.map((f) => f.x))
    const y0 = Math.min(...frames.map((f) => f.y))
    const bw = Math.max(...frames.map((f) => f.x + f.width)) - x0
    const bh = Math.max(...frames.map((f) => f.y + f.height)) - y0
    const k = clampZoom(Math.min(w / bw, h / bh, 1))
    setView({ k, x: left + (w - bw * k) / 2 - x0 * k, y: top + (h - bh * k) / 2 - y0 * k })
  }, [])

  // Refit when a project opens and whenever a viewport is added, so the new one is in sight
  const frameCount = doc.frames.length
  const lastCount = useRef({ id: '', count: -1 })
  useLayoutEffect(() => {
    const last = lastCount.current
    if (last.id !== doc.id || frameCount > last.count) fitAll()
    lastCount.current = { id: doc.id, count: frameCount }
  }, [doc.id, frameCount, fitAll])

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const el = stageRef.current
    if (!el) return
    const px = cx ?? el.clientWidth / 2
    const py = cy ?? el.clientHeight / 2
    setView((v) => {
      const k = clampZoom(v.k * factor)
      return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k }
    })
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect()
        zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - rect.left, e.clientY - rect.top)
      } else {
        setView((v) => ({ ...v, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX), y: v.y - (e.shiftKey ? 0 : e.deltaY) }))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !typing(e.target)) { spaceDown.current = true; e.preventDefault() }
      if (e.key === 'Escape') { setCtxMenu(null); setMenu(null) }
      // Text fields keep their own undo
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !typing(e.target) && !busyRef.current) {
        const key = e.key.toLowerCase()
        if (key === 'z') { e.preventDefault(); travelRef.current(e.shiftKey ? 'redo' : 'undo') }
        else if (key === 'y') { e.preventDefault(); travelRef.current('redo') }
      }
    }
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') spaceDown.current = false }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  const onStageDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    pan.current = { sx: e.clientX, sy: e.clientY, x: view.x, y: view.y, moved: false, deselect: e.button === 0 && !spaceDown.current && !maskMode }
  }
  const onStageMove = (e: React.PointerEvent) => {
    const start = pan.current
    if (!start) return
    if (!start.moved && Math.abs(e.clientX - start.sx) + Math.abs(e.clientY - start.sy) < 4) return
    start.moved = true
    setView((v) => ({ ...v, x: start.x + e.clientX - start.sx, y: start.y + e.clientY - start.sy }))
  }
  // A click on the empty canvas clears the selection; dragging it only moves the view
  const onStageUp = () => {
    const start = pan.current
    pan.current = null
    if (start?.deselect && !start.moved) select(null)
  }

  // ─── Pointer work on a viewport ────────────────────────────────────────────

  const pointIn = (el: HTMLCanvasElement, e: { clientX: number; clientY: number }) => {
    const rect = el.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * el.width, y: ((e.clientY - rect.top) / rect.height) * el.height }
  }

  const paint = (f: Frame, x: number, y: number, from?: { x: number; y: number }) => {
    if (!maskRef.current) {
      maskRef.current = makeCanvas(f.width, f.height)
      const c = maskRef.current.getContext('2d')!
      c.fillStyle = '#000'
      c.fillRect(0, 0, f.width, f.height)
    }
    const ctx = maskRef.current.getContext('2d')!
    ctx.strokeStyle = '#fff'
    ctx.fillStyle = '#fff'
    ctx.lineWidth = brush
    ctx.lineCap = 'round'
    ctx.beginPath()
    if (from) { ctx.moveTo(from.x, from.y); ctx.lineTo(x, y); ctx.stroke() } else { ctx.arc(x, y, brush / 2, 0, Math.PI * 2); ctx.fill() }
    setMaskRev((v) => v + 1)
  }

  const onFrameDown = (e: React.PointerEvent<HTMLCanvasElement>, f: Frame) => {
    // Middle button and space + drag belong to the stage (panning)
    if (e.button !== 0 || spaceDown.current) return
    e.stopPropagation()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const p = pointIn(el, e)
    if (maskMode && f.id === frameId) {
      if (locked) return
      drag.current = { kind: 'paint', el, x: p.x, y: p.y }
      paint(f, p.x, p.y)
      return
    }
    gesture.current = 'open'
    // In a layered viewport a drag moves the layer under the pointer. A locked layer (a background)
    // is only selected: the drag moves the viewport, as it does where there is no layer.
    const hit = f.layers.length > 1 ? layerAt(f, p.x, p.y) : null
    if (hit && !locked && !layerLocked(hit)) {
      select(f.id, hit.id)
      drag.current = { kind: 'layer', frameId: f.id, id: hit.id, el, startX: p.x, startY: p.y, x: hit.x, y: hit.y }
    } else {
      select(f.id, hit ? hit.id : null)
      drag.current = { kind: 'frame', id: f.id, sx: e.clientX, sy: e.clientY, x: f.x, y: f.y }
    }
  }

  const onHeaderDown = (e: React.PointerEvent, f: Frame) => {
    if (e.button !== 0) return
    e.stopPropagation()
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    if (f.id !== frameId) select(f.id)
    gesture.current = 'open'
    drag.current = { kind: 'frame', id: f.id, sx: e.clientX, sy: e.clientY, x: f.x, y: f.y }
  }

  const onDragMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (d.kind === 'frame') {
      patchFrame(d.id, { x: Math.round(d.x + (e.clientX - d.sx) / view.k), y: Math.round(d.y + (e.clientY - d.sy) / view.k) })
      return
    }
    const p = pointIn(d.el, e)
    if (d.kind === 'paint') {
      if (frame) paint(frame, p.x, p.y, { x: d.x, y: d.y })
      d.x = p.x
      d.y = p.y
      return
    }
    patchLayer(d.frameId, d.id, { x: Math.round(d.x + p.x - d.startX), y: Math.round(d.y + p.y - d.startY) })
  }
  const endDrag = () => { drag.current = null; gesture.current = null; lastRecord.current = 0 }

  // ─── Adding viewports and layers ───────────────────────────────────────────

  /** A free spot for a new viewport: right of everything, level with the selected one */
  const nextSpot = (near?: Frame | null) => {
    const frames = docRef.current.frames
    if (!frames.length) return { x: 0, y: 0 }
    return { x: Math.max(...frames.map((f) => f.x + f.width)) + GAP, y: near ? near.y : Math.min(...frames.map((f) => f.y)) }
  }

  const addImageFrame = useCallback(async (src: string, name: string) => {
    const img = await loadImage(src)
    const size = fitCanvasSize(img.naturalWidth, img.naturalHeight)
    const layer = makeLayer(toCanvasSize(img, size.width, size.height), 'Imagen', { opaque: true })
    const added: Frame = { id: newId(), name: baseName(name, 'Imagen'), ...nextSpot(), ...size, layers: [layer] }
    change((d) => ({ ...d, frames: [...d.frames, added] }))
    select(added.id)
    return added
  }, [change, select])

  const addImageLayer = useCallback(async (fid: string, src: string, name: string) => {
    const f = frameOf(fid)
    if (!f) return
    const img = await loadImage(src)
    const layer = makeLayer(containInCanvas(img, f.width, f.height), baseName(name, 'Imagen'))
    patchFrame(fid, (cur) => ({ ...cur, layers: [...cur.layers, layer] }))
    select(fid, layer.id)
    setPanelFor(fid)
  }, [patchFrame, select])

  // An image sent with «Separar en capas»: its own viewport, with the composer ready to split it
  useEffect(() => {
    const pending = useAppStore.getState().layersAsset
    if (!layersAsset || !pending) return
    useAppStore.getState().openInLayers(null)
    void (async () => {
      try {
        const [file] = await api.assets.readBase64([layersAsset.id])
        if (!file) throw new Error('La imagen no está disponible en este equipo.')
        await addImageFrame(`data:${file.mime || 'image/png'};base64,${file.base64}`, layersAsset.name)
        setMode('decompose')
      } catch (err) { toast.error(cleanError(err)) }
    })()
  }, [layersAsset, api, addImageFrame])

  const onFile = async (file: File | undefined, to: 'frame' | 'layer') => {
    if (!file) return
    try {
      const src = await readFile(file)
      if (to === 'layer' && frameId) await addImageLayer(frameId, src, file.name)
      else await addImageFrame(src, file.name)
    } catch (err) { toast.error(cleanError(err)) }
  }

  const onPick = async (picked: any | any[]) => {
    const to = picker
    setPicker(null)
    const asset = Array.isArray(picked) ? picked[0] : picked
    if (!asset || !to) return
    try {
      const [file] = await api.assets.readBase64([asset.id])
      if (!file) throw new Error('La imagen no está disponible en este equipo.')
      const src = `data:${file.mime || 'image/png'};base64,${file.base64}`
      const name = asset.fileName || asset.file_name || 'Imagen'
      if (to === 'layer' && frameId) await addImageLayer(frameId, src, name)
      else await addImageFrame(src, name)
    } catch (err) { toast.error(cleanError(err)) }
  }

  const addText = (f: Frame, content: string) => {
    const text: TextProps = { content: content || 'Texto', font: TEXT_FONTS[0], size: Math.max(16, Math.round(f.height * 0.08)), color: '#ffffff', bold: true, align: 'center' }
    const layer = makeLayer(renderText(text, f.width, f.height), text.content.split('\n')[0].slice(0, 30), { text })
    patchFrame(f.id, (cur) => ({ ...cur, layers: [...cur.layers, layer] }))
    select(f.id, layer.id)
    // Text makes the viewport layered: show its layers so the text can be edited right away
    setPanelFor(f.id)
  }

  const patchText = (f: Frame, layer: Layer, patch: Partial<TextProps>) => {
    if (!layer.text) return
    const text = { ...layer.text, ...patch }
    patchLayer(f.id, layer.id, (l) => ({ ...l, text, name: patch.content != null ? (text.content.split('\n')[0].slice(0, 30) || 'Texto') : l.name, canvas: renderText(text, f.width, f.height), dirty: true }))
  }

  // ─── Model operations ──────────────────────────────────────────────────────

  const run = useCallback(async (label: string, size: Size, req: Record<string, any>) => {
    setBusy(label)
    try {
      const result = await api.layers.run({ provider, width: size.width, height: size.height, ...req })
      const canvases: HTMLCanvasElement[] = []
      for (const [i, img] of result.images.entries()) {
        const picture = await loadImage(`data:${img.mime};base64,${img.base64}`)
        const at = result.placements?.[i]
        canvases.push(at ? placeInCanvas(picture, at, size.width, size.height) : toCanvasSize(picture, size.width, size.height))
      }
      return { canvases, labels: (result.labels || []) as string[], cost: result.estimatedCost as number }
    } catch (err) {
      toast.error(cleanError(err))
      return null
    } finally {
      setBusy('')
    }
  }, [api, provider])

  const layerImage = (layer: Layer, f: Frame) => ({ base64: canvasToBase64(rasterizeLayer(layer, f)), mime: 'image/png' })

  /** A finished (or failed) Playground task: its picture fills the viewport that was waiting for it */
  const settle = useCallback(async (taskId: string, result: TaskResult) => {
    const entry = waitingTasks.get(taskId)
    if (!entry) { if (launching > 0) earlyResults.set(taskId, result); return }
    const id = entry.frame.id
    // Its canvas is not on screen (page left, another project open): the result waits for it
    const here = mounted.current && docRef.current.id === entry.docId && docRef.current.frames.some((f) => f.id === id)
    if (!here) { earlyResults.set(taskId, result); return }
    waitingTasks.delete(taskId)
    earlyResults.delete(taskId)
    const drop = (why: string) => {
      change((d) => ({ ...d, frames: d.frames.filter((f) => f.id !== id) }), false)
      toast.error(why)
    }
    if (result.error || !result.assetId) { drop(result.error ? cleanError(result.error) : 'La generación terminó sin imagen.'); return }
    try {
      const [file] = await api.assets.readBase64([result.assetId])
      if (!file) throw new Error('La imagen generada no está disponible.')
      const img = await loadImage(`data:${file.mime || 'image/png'};base64,${file.base64}`)
      // The viewport takes the picture's real size: the placeholder was only an estimate
      const size = fitCanvasSize(img.naturalWidth, img.naturalHeight)
      const canvas = toCanvasSize(img, size.width, size.height)
      lastRecord.current = 0
      patchFrame(id, (f) => ({ ...f, ...size, pending: false, layers: [makeLayer(canvas, 'Imagen', { opaque: true, prompt: f.prompt })] }))
    } catch (err) { drop(cleanError(err)) }
  }, [api, change, patchFrame])

  useEffect(() => {
    listenForTasks(api)
    deliver = (taskId, result) => { void settle(taskId, result) }
    return () => { deliver = null }
  }, [api, settle])

  // A canvas reopened while its generations were still running gets their viewports back
  useEffect(() => {
    const back: Frame[] = []
    for (const [taskId, entry] of waitingTasks) {
      if (entry.docId !== doc.id || docRef.current.frames.some((f) => f.id === entry.frame.id)) continue
      const result = earlyResults.get(taskId)
      if (result && (result.error || !result.assetId)) {
        waitingTasks.delete(taskId)
        earlyResults.delete(taskId)
        toast.error(result.error ? cleanError(result.error) : 'La generación terminó sin imagen.')
        continue
      }
      back.push(entry.frame)
    }
    if (!back.length) return
    setDoc((d) => ({ ...d, frames: [...d.frames, ...back.filter((b) => !d.frames.some((f) => f.id === b.id))] }))
    setRestored((v) => v + 1)
  }, [doc.id])

  // Once they are back on the canvas, the pictures that arrived meanwhile are placed
  useEffect(() => {
    if (!restored) return
    for (const [taskId, entry] of waitingTasks) {
      const result = earlyResults.get(taskId)
      if (result && entry.docId === docRef.current.id) void settle(taskId, result)
    }
  }, [restored, settle])

  /** A new viewport from any Playground model: the task runs in that model's queue and lands in the library too */
  const generateFrame = useCallback(async (params: any) => {
    const text = String(params.prompt || '').trim()
    const id = newId()
    const tier = /4k/i.test(params.resolution || '') ? '4K' : /2k/i.test(params.resolution || '') ? '2K' : '1K'
    const size = genSize(/^\d+:\d+$/.test(params.aspectRatio || '') ? params.aspectRatio : '1:1', tier)
    const placeholder: Frame = { id, name: text.slice(0, 40) || 'Imagen', ...nextSpot(frameId ? frameOf(frameId) : null), ...size, layers: [], prompt: text, pending: true }
    const docId = docRef.current.id
    change((d) => ({ ...d, frames: [...d.frames, placeholder] }), false)
    select(id)
    launching++
    try {
      // Same routing as the Playground (ImageGenPage.handleGenerate)
      const model: string = params.model || ''
      const by = params.provider
      let taskId: any
      if (params.local) throw new Error('Los modelos locales aún no están disponibles en Canvas.')
      if (by === 'apimart' || model.startsWith('apimart/')) taskId = await api.apimart.generate(params)
      else if (by === 'higgsfield' || ((!by || by === 'kie') && (
        model.startsWith('higgsfield/') || model.startsWith('higgsfield-ai/') || model.startsWith('flux-pro/') || model.startsWith('xai/grok-imagine') ||
        model.startsWith('marketing-studio/') || (model.startsWith('ideogram/v4') && !model.startsWith('ideogram/v4.5')) || model.startsWith('recraft/v4') ||
        model.startsWith('alibaba/qwen-image') || model.startsWith('z-image/')))) taskId = await api.higgsfield.generate(params)
      else if (by === 'fal' || model.startsWith('fal-ai/') || model.startsWith('imagineart/')) taskId = await api.fal.generate(params)
      else if (by === 'machgen' || model.startsWith('machgen/') || model.includes('MachGen')) taskId = await api.machgen.generate(params)
      else if (by === 'replicate' || model.startsWith('black-forest-labs/') || model.startsWith('ideogram-ai/')) taskId = await api.replicate.generate(params)
      else taskId = await api.openfield.generateImage(params)
      if (typeof taskId !== 'string' || !taskId) throw new Error('El proveedor no devolvió una tarea.')
      waitingTasks.set(taskId, { docId, frame: placeholder })
      const arrived = earlyResults.get(taskId)
      if (arrived) void settle(taskId, arrived)
    } catch (err) {
      change((d) => ({ ...d, frames: d.frames.filter((f) => f.id !== id) }), false)
      toast.error(cleanError(err))
    } finally {
      launching--
      // Results kept only in case they were ours
      if (!launching) for (const key of [...earlyResults.keys()]) if (!waitingTasks.has(key)) earlyResults.delete(key)
    }
  }, [api, change, select, settle, frameId])

  const generateLayer = useCallback(async (f: Frame, text: string, references?: Reference[]) => {
    if (!text) { toast.error('Describe la capa que quieres generar.'); return }
    const transparent = newTransparent && !!cap?.transparent
    const out = await run('Generando capa…', f, { op: 'generate', prompt: text, references, transparent })
    if (!out) return
    const layer = makeLayer(out.canvases[0], text.slice(0, 40), { opaque: !transparent, prompt: text })
    patchFrame(f.id, (cur) => ({ ...cur, layers: transparent ? [...cur.layers, layer] : [layer, ...cur.layers] }))
    select(f.id, layer.id)
    setPanelFor(f.id)
    toast.success(`Capa generada (${usd(out.cost)})`)
  }, [run, patchFrame, select, newTransparent, cap])

  const editLayer = useCallback(async (f: Frame, layer: Layer, text: string, references?: Reference[]) => {
    if (!text) { toast.error('Escribe qué cambiar.'); return }
    const mask = maskMode && maskRef.current ? { base64: canvasToBase64(maskRef.current), mime: 'image/png' } : undefined
    const out = await run(mask ? 'Editando la zona pintada…' : `Editando «${layer.name}»…`, f, { op: 'edit', prompt: text, image: layerImage(layer, f), mask, references, transparent: !layer.opaque })
    if (!out) return
    // An edited text layer comes back as pixels: it stops being editable text
    patchLayer(f.id, layer.id, (l) => withNewPixels(l, out.canvases[0], { prompt: text, text: undefined }))
    toast.success(`Capa actualizada (${usd(out.cost)})`)
    if (mask) { clearMask(); setMaskMode(false) }
  }, [run, patchLayer, maskMode, clearMask])

  /** A preset edit (remove background, relight): the layer's own prompt is left alone */
  const presetEdit = useCallback(async (f: Frame, layer: Layer, label: string, text: string, transparent: boolean) => {
    const out = await run(label, f, { op: 'edit', prompt: text, image: layerImage(layer, f), transparent })
    if (!out) return
    patchLayer(f.id, layer.id, (l) => withNewPixels(l, out.canvases[0], { opaque: !transparent, text: undefined }))
    toast.success(`Capa actualizada (${usd(out.cost)})`)
  }, [run, patchLayer])

  const regenerate = useCallback(async (f: Frame, layer: Layer) => {
    if (!layer.prompt) return
    const out = await run(`Regenerando «${layer.name}»…`, f, { op: 'edit', prompt: layer.prompt, image: layerImage(layer, f), transparent: !layer.opaque })
    if (!out) return
    patchLayer(f.id, layer.id, (l) => withNewPixels(l, out.canvases[0], { text: undefined }))
    toast.success(`Capa regenerada (${usd(out.cost)})`)
  }, [run, patchLayer])

  const extract = useCallback(async (f: Frame, layer: Layer, text: string) => {
    const max = cap?.maxObjects || 10
    const all = splitList(text)
    if (!all.length) { toast.error('Escribe qué objetos extraer, separados por comas.'); return }
    if (all.length > max) toast.message(`${PROVIDER_NAMES[provider]} extrae hasta ${max} objetos por vez: se usan los primeros ${max}.`)
    const objects = all.slice(0, max)
    const out = await run('Extrayendo objetos…', f, { op: 'extract', image: layerImage(layer, f), objects })
    if (!out) return
    const added = out.canvases.map((c, i) => makeLayer(c, out.labels[i] || objects[i] || `Recorte ${i + 1}`))
    patchFrame(f.id, (cur) => {
      const at = cur.layers.findIndex((l) => l.id === layer.id)
      const layers = [...cur.layers]
      layers.splice(at + 1, 0, ...added)
      return { ...cur, layers }
    })
    select(f.id, added[added.length - 1].id)
    setPanelFor(f.id)
    setMode('edit')
    toast.success(`${added.length} ${added.length === 1 ? 'capa nueva' : 'capas nuevas'} (${usd(out.cost)})`)
  }, [run, patchFrame, select, cap, provider])

  /**
   * The same picture at a higher tier. 2K and 4K replace the layer and grow its viewport to the
   * result's size; 8K is larger than a viewport can be, so it goes to the library at full size.
   */
  const upscaleLayer = useCallback(async (f: Frame, layer: Layer, tier: UpscaleTier) => {
    setBusy(`Escalando «${layer.name}» a ${tier}…`)
    try {
      const result = await api.layers.run({ provider, op: 'upscale', resolution: tier, image: layerImage(layer, f), width: f.width, height: f.height })
      const file = result.images[0]
      const cost = usd(result.estimatedCost as number)
      if (tier === '8K') {
        await api.assets.importBase64(file.base64, file.mime || 'image/png', `${layer.name} 8K.png`, undefined, provider === 'kie' ? 'nano-banana-3-upscale' : 'google/nano-banana-3/upsample')
        toast.success(`Imagen 8K guardada en la biblioteca (${cost})`)
        return
      }
      const img = await loadImage(`data:${file.mime};base64,${file.base64}`)
      const fit = fitCanvasSize(img.naturalWidth, img.naturalHeight)
      const width = Math.max(f.width, fit.width)
      const height = Math.round(width * f.height / f.width)
      const canvas = toCanvasSize(img, width, height)
      // A cutout must stay a cutout: if the result came back opaque, the layer's own alpha is put back
      if (!layer.opaque && !hasAlpha(canvas)) {
        const ctx = canvas.getContext('2d')!
        ctx.globalCompositeOperation = 'destination-in'
        ctx.drawImage(rasterizeLayer(layer, f), 0, 0, width, height)
      }
      patchFrame(f.id, (cur) => {
        const grown = resizeFrame(cur, width, height)
        return { ...grown, layers: grown.layers.map((l) => (l.id === layer.id ? withNewPixels(l, canvas, { text: undefined }) : l)) }
      })
      clearMask()
      toast.success(`Capa escalada a ${width}×${height} (${cost})`)
    } catch (err) {
      toast.error(cleanError(err))
    } finally {
      setBusy('')
    }
  }, [api, provider, patchFrame, clearMask])

  const decompose = useCallback(async (f: Frame, layer: Layer, text: string) => {
    const descriptions = splitLines(text)
    const out = await run('Convirtiendo en capas…', f, {
      op: 'decompose', image: layerImage(layer, f),
      ...(withIdeogram ? { splitModel: 'ideogram', prompt: text } : { numLayers: decomposeCount, layerDescriptions: descriptions.length ? descriptions : undefined }),
    })
    if (!out) return
    const made = out.canvases.map((c, i) => makeLayer(c, out.labels[i] || (i === 0 ? 'Fondo' : `Capa ${i}`), { opaque: i === 0 }))
    patchFrame(f.id, (cur) => {
      const at = cur.layers.findIndex((l) => l.id === layer.id)
      const layers = [...cur.layers]
      // The source stays underneath, hidden, so nothing is lost if the split is not good
      layers.splice(at, 1, { ...layer, visible: false, name: `${layer.name} (original)` }, ...made)
      return { ...cur, layers }
    })
    select(f.id, made[made.length - 1].id)
    setPanelFor(f.id)
    setMode('edit')
    toast.success(`${made.length} capas (${usd(out.cost)})`)
  }, [run, patchFrame, select, decomposeCount, withIdeogram])

  // ─── Layer and viewport actions ────────────────────────────────────────────

  const moveLayer = (fid: string, id: string, dir: 1 | -1) => patchFrame(fid, (f) => {
    const i = f.layers.findIndex((l) => l.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= f.layers.length) return f
    const layers = [...f.layers]
    ;[layers[i], layers[j]] = [layers[j], layers[i]]
    return { ...f, layers }
  })

  const moveToEdge = (fid: string, id: string, where: 'top' | 'bottom') => patchFrame(fid, (f) => {
    const layer = f.layers.find((l) => l.id === id)
    if (!layer) return f
    const rest = f.layers.filter((l) => l.id !== id)
    return { ...f, layers: where === 'top' ? [...rest, layer] : [layer, ...rest] }
  })

  const copyLayer = (layer: Layer): Layer => {
    const canvas = makeCanvas(layer.canvas.width, layer.canvas.height)
    canvas.getContext('2d')!.drawImage(layer.canvas, 0, 0)
    return { ...layer, id: newId(), canvas, history: [], dirty: true }
  }

  const duplicateLayer = (f: Frame, layer: Layer) => {
    const copy = { ...copyLayer(layer), name: `${layer.name} copia` }
    patchFrame(f.id, (cur) => {
      const at = cur.layers.findIndex((l) => l.id === layer.id)
      const layers = [...cur.layers]
      layers.splice(at + 1, 0, copy)
      return { ...cur, layers }
    })
    select(f.id, copy.id)
  }

  const undoToast = (text: string) => toast(text, { action: { label: 'Deshacer', onClick: () => travelRef.current('undo') } })

  const removeLayer = (fid: string, id: string) => {
    lastRecord.current = 0
    patchFrame(fid, (f) => ({ ...f, layers: f.layers.filter((l) => l.id !== id) }))
    if (layerId === id) setLayerId(null)
    undoToast('Capa borrada')
  }

  const duplicateFrame = (f: Frame) => {
    const copy: Frame = { ...f, id: newId(), name: `${f.name} copia`, ...nextSpot(f), layers: f.layers.map(copyLayer) }
    change((d) => ({ ...d, frames: [...d.frames, copy] }))
    select(copy.id)
  }

  const removeFrame = (id: string) => {
    lastRecord.current = 0
    change((d) => ({ ...d, frames: d.frames.filter((f) => f.id !== id) }))
    if (frameId === id) select(null)
    if (panelFor === id) setPanelFor(null)
    // Nothing left to edit: the composer goes back to generating
    if (docRef.current.frames.every((f) => f.id === id)) setMode('gen')
    undoToast('Viewport borrado')
  }

  /** Moves the layer so its visible content touches (or centres on) an edge of its viewport */
  const alignLayer = (f: Frame, layer: Layer, edge: AlignEdge) => {
    const box = contentBounds(layer.canvas)
    const sx = (f.width / layer.canvas.width) * layer.scale
    const sy = (f.height / layer.canvas.height) * layer.scale
    const cx = layer.canvas.width / 2
    const cy = layer.canvas.height / 2
    const patch: Partial<Layer> = edge === 'left' ? { x: Math.round(-f.width / 2 - (box.x - cx) * sx) }
      : edge === 'hcenter' ? { x: Math.round(-(box.x + box.w / 2 - cx) * sx) }
        : edge === 'right' ? { x: Math.round(f.width / 2 - (box.x + box.w - cx) * sx) }
          : edge === 'top' ? { y: Math.round(-f.height / 2 - (box.y - cy) * sy) }
            : edge === 'vcenter' ? { y: Math.round(-(box.y + box.h / 2 - cy) * sy) }
              : { y: Math.round(f.height / 2 - (box.y + box.h - cy) * sy) }
    patchLayer(f.id, layer.id, patch)
  }

  /** Mirrors the layer's content around its own centre, so it stays where it is */
  const flipLayer = (f: Frame, layer: Layer, axis: 'h' | 'v') => {
    const box = contentBounds(layer.canvas)
    const canvas = makeCanvas(layer.canvas.width, layer.canvas.height)
    const ctx = canvas.getContext('2d')!
    if (axis === 'h') { ctx.translate(2 * (box.x + box.w / 2), 0); ctx.scale(-1, 1) } else { ctx.translate(0, 2 * (box.y + box.h / 2)); ctx.scale(1, -1) }
    ctx.drawImage(layer.canvas, 0, 0)
    // Not withNewPixels: the offset and scale are not baked here, so they must survive
    patchLayer(f.id, layer.id, (l) => ({ ...l, text: undefined, canvas, dirty: true, history: [...l.history, l.canvas].slice(-4) }))
  }

  const openCtx = (e: React.MouseEvent, f: Frame, layer: Layer | null) => {
    e.preventDefault()
    e.stopPropagation()
    select(f.id, layer && f.layers.length > 1 ? layer.id : null)
    setMenu(null)
    setCtxMenu({ frameId: f.id, layerId: layer?.id || null, x: Math.max(8, Math.min(e.clientX, window.innerWidth - MENU_W - 8)), y: e.clientY })
  }

  // The menu opens at the pointer, then moves up if it would run off the bottom of the window
  useLayoutEffect(() => {
    const el = menuRef.current
    if (!el || !ctxMenu) return
    el.style.top = `${Math.max(8, Math.min(ctxMenu.y, window.innerHeight - el.offsetHeight - 8))}px`
  }, [ctxMenu])

  // ─── Export and projects ───────────────────────────────────────────────────

  const exportAs = useCallback(async (fid: string, format: ExportFormat) => {
    const f = frameOf(fid)
    if (!f || !f.layers.length) return
    setMenu(null)
    setBusy(format === 'library' ? 'Guardando en la biblioteca…' : `Exportando ${format.toUpperCase()}…`)
    try {
      if (format === 'library') {
        await api.assets.importBase64(canvasToBase64(flatten(f)), 'image/png', `${f.name}.png`, undefined, 'google/nano-banana-3')
        toast.success('Imagen guardada en la biblioteca')
        return
      }
      const bytes = format === 'psd' ? await exportPsd(f) : format === 'pdf' ? await exportPdf(f) : await exportPng(f)
      const path = await api.layers.export(format, f.name, bytes)
      if (path) toast.success(`Exportado: ${path}`)
    } catch (err) {
      toast.error(`No se pudo exportar: ${cleanError(err)}`)
    } finally {
      setBusy('')
    }
  }, [api])

  const newCanvas = async () => {
    await save()
    setDoc(blankDoc())
    select(null)
    setPanelFor(null)
    setSaveState('saved')
    setMenu(null)
    setMode('gen')
    localStorage.removeItem(lastKey(wsRef.current))
  }

  const deleteProject = async (id: string) => {
    try {
      await api.layers.deleteProject(id)
      await refreshProjects()
    } catch (err) { toast.error(cleanError(err)) }
  }

  // ─── Composer ──────────────────────────────────────────────────────────────

  useEffect(() => { if (mode !== 'edit' && maskMode) setMaskMode(false) }, [mode, maskMode])

  const modeAllowed = (m: Mode) => m === 'gen' || (!!frame && !frame.pending && (m === 'layer' || m === 'text' || (!!target && (m === 'edit' || (m === 'extract' ? !!cap?.extract : !!cap?.decompose)))))
  // The mode is only ever what the user chose. When the selection does not allow it, the composer
  // waits and says what is missing instead of quietly running another (paid) operation.
  const activeMode: Mode = mode
  const modeReady = modeAllowed(mode)
  const missing = modeReady ? '' : !frame ? 'Selecciona un viewport' : frame.pending ? 'Espera a que termine la generación' : !target && mode !== 'layer' && mode !== 'text' ? 'Elige una capa del viewport' : `${PROVIDER_NAMES[provider]} no ofrece esta función`
  const composerOff = activeMode === 'gen' ? false : !modeReady || locked || (activeMode !== 'text' && noKey) || (activeMode === 'edit' && needsAlpha)
  const unit = frame ? imageCost(provider, frame.width, frame.height) : 0
  const extractCount = Math.max(1, Math.min(cap?.maxObjects || 10, splitList(prompt).length))
  const decomposeLines = splitLines(prompt).length
  const decomposeMin = cap?.decompose === 'native' ? 3 : 2
  const decomposeImages = decomposeLines >= decomposeMin ? decomposeLines : decomposeCount
  const cost = activeMode === 'text' ? 0 : activeMode === 'extract' ? unit * extractCount : activeMode === 'decompose' ? (withIdeogram ? IDEOGRAM_SPLIT_ESTIMATE : unit * decomposeImages) : unit
  const withSelection = activeMode === 'gen' && useSelection && !!frame && frame.layers.length > 0

  const onCompose = (params: any) => {
    const text = String(params.prompt || '').trim()
    const own: Reference[] = (params.imageRefs || []).filter((r: any) => r.base64).map(({ base64, mime }: Reference) => ({ base64, mime }))
    if (!modeReady) { toast.error(missing); return }
    if (activeMode !== 'gen' && (locked || !frame)) return
    setPrompt('')
    if (activeMode === 'gen') {
      // Generations run in the Playground's queues, so they do not wait for layer work
      if (!withSelection || !frame) { void generateFrame(params); return }
      const base64 = canvasToBase64(flatten(frame))
      const picked = { base64, mime: 'image/png', name: frame.name }
      void generateFrame({
        ...params,
        imageRefs: [picked, ...(params.imageRefs || [])],
        // Replicate models read the single input image instead of the reference list
        ...(params.provider === 'replicate' && !params.imageBase64 ? { imageBase64: base64, imageMime: 'image/png' } : {}),
      })
      return
    }
    if (locked || !frame) return
    const references = own.length ? own : undefined
    if (activeMode === 'text') { addText(frame, params.prompt.trim()); return }
    if (activeMode === 'layer') { void generateLayer(frame, text, references); return }
    if (!target) return
    if (activeMode === 'edit') void editLayer(frame, target, text, references)
    else if (activeMode === 'extract') void extract(frame, target, text)
    else if (cap?.decompose !== 'native' && splitLines(text).length < 2) toast.error('Escribe al menos dos capas, una por línea.')
    else void decompose(frame, target, text)
  }

  const placeholder = !modeReady ? `${MODES.find((m) => m.id === mode)?.label}: ${missing.toLowerCase()}`
    : activeMode === 'gen' ? (withSelection ? `Imagen nueva a partir de «${frame?.name}»: la misma escena de noche` : 'Describe la imagen: un globo aerostático rojo sobre un valle, al amanecer')
    : activeMode === 'layer' ? 'Describe la capa nueva: un logo circular dorado'
      : activeMode === 'text' ? 'Escribe el texto y presiona Enter (Shift+Enter para otra línea)'
        : activeMode === 'edit' ? (maskMode ? 'Pinta la zona en el viewport y describe el cambio' : `Qué cambiar en «${target?.name}»: cambia el color de la chaqueta a rojo`)
          : activeMode === 'extract' ? 'Objetos a extraer, separados por comas: la silla, el perro, la lámpara'
            : withIdeogram ? 'Opcional: qué separar. Vacío: Ideogram separa cada objeto que encuentre'
            : `${cap?.decompose === 'native' ? 'Opcional: una' : 'Una'} capa por línea (Shift+Enter), primero el fondo`
  const chip = (on: boolean) => `flex items-center gap-1.5 h-7 px-2.5 rounded-pill text-[11px] font-medium border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${on ? 'bg-accent-600 text-on-accent border-accent-600' : 'bg-surface-900/90 hover:bg-surface-800/90 text-surface-300 hover:text-surface-100 border-surface-700/80'}`
  const menuItem = 'w-full flex items-center gap-2 px-2.5 py-1 rounded-lg text-left text-ink-muted hover:bg-surface-800 hover:text-ink disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent'
  const mini = 'flex items-center justify-center gap-0.5 h-5 min-w-5 px-1 rounded-md text-surface-400 hover:text-surface-100 hover:bg-surface-800 disabled:opacity-35 disabled:cursor-not-allowed'
  const selectClass = 'input-field !w-auto !py-0.5 !text-[11px]'

  // ─── Render ────────────────────────────────────────────────────────────────

  const panelFrame = panelFor ? doc.frames.find((f) => f.id === panelFor) || null : null
  const panelLayer = panelFrame && panelFrame.id === frameId ? pickedLayer : null
  const panelTop = useMemo(() => (panelFrame ? [...panelFrame.layers].reverse() : []), [panelFrame])
  const menuFrame = ctxMenu ? doc.frames.find((f) => f.id === ctxMenu.frameId) || null : null
  const menuLayer = menuFrame && ctxMenu?.layerId ? menuFrame.layers.find((l) => l.id === ctxMenu.layerId) || null : null
  const menuIndex = menuFrame && menuLayer ? menuFrame.layers.indexOf(menuLayer) : -1
  const menuNeedsAlpha = !!menuLayer && !menuLayer.opaque && !cap?.transparent
  const menuDo = (fn: () => void) => { setCtxMenu(null); fn() }
  const stageW = stageRef.current?.clientWidth || 1200
  // Beside the viewport: on its right, on its left when the right has no room, else over its right edge
  const panelRight = panelFrame ? view.x + (panelFrame.x + panelFrame.width) * view.k + 12 : 0
  const panelLeftSide = panelFrame ? view.x + panelFrame.x * view.k - PANEL_W - 12 : 0
  const panelLeft = panelRight + PANEL_W <= stageW - 12 ? Math.max(12, panelRight) : panelLeftSide >= 12 ? panelLeftSide : stageW - PANEL_W - 12
  const panelY = panelFrame ? Math.max(64, Math.min(view.y + panelFrame.y * view.k, 260)) : 64
  const startMode = (f: Frame, m: Mode) => {
    if (f.id !== frameId) select(f.id)
    setMode(m)
    // These work on one layer: with several and none chosen, the list opens to pick one
    if (f.layers.length > 1 && !(f.id === frameId && pickedLayer)) setPanelFor(f.id)
  }

  return (
    <div className="h-full relative overflow-hidden bg-surface-950">
      <input ref={fileFrameRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0], 'frame'); e.target.value = '' }} />
      <input ref={fileLayerRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0], 'layer'); e.target.value = '' }} />
      {picker && <ImageLibraryPicker onSelect={onPick} onClose={() => setPicker(null)} allowVideo={false} multiple={false} />}
      {menu && <div className="fixed inset-0 z-30" onClick={() => setMenu(null)} aria-hidden="true" />}
      {confirmDelete && (
        <ConfirmDialog
          title={`¿Borrar «${confirmDelete.name}»?`}
          description="Se borran el proyecto y todas sus capas. No se puede deshacer. Las imágenes guardadas en la biblioteca no se tocan."
          confirmLabel="Borrar proyecto"
          danger
          onConfirm={() => { void deleteProject(confirmDelete.id) }}
          onClose={() => setConfirmDelete(null)}
        />
      )}

      {/* Infinite canvas */}
      <div
        ref={stageRef}
        onPointerDown={onStageDown}
        onPointerMove={onStageMove}
        onPointerUp={onStageUp}
        onPointerCancel={() => { pan.current = null }}
        onAuxClick={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        style={{
          backgroundImage: 'radial-gradient(circle, rgb(136 136 136 / 0.16) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          backgroundPosition: `${view.x % 24}px ${view.y % 24}px`,
        }}
      >
        <div className="absolute left-0 top-0" style={{ transformOrigin: '0 0', transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          {doc.frames.map((f) => {
            const on = f.id === frameId
            return (
              <div
                key={f.id}
                className={`absolute shadow-float ${CHECKER}`}
                style={{ left: f.x, top: f.y, width: f.width, height: f.height, backgroundSize: `${20 / view.k}px ${20 / view.k}px`, outline: on ? `${2 / view.k}px solid #7c5cff` : `${1 / view.k}px solid rgb(136 136 136 / 0.25)` }}
              >
                {f.pending ? (
                  <div className="absolute inset-0 bg-surface-900 flex flex-col items-center justify-center text-surface-300" style={{ gap: 10 / view.k, fontSize: 13 / view.k }}>
                    <div className="absolute inset-0 bg-accent-600/10 animate-pulse" />
                    <Loader size={26 / view.k} className="animate-spin" />
                    <span>Generando…</span>
                  </div>
                ) : (
                  <FrameCanvas
                    frame={f}
                    outlineId={on && f.layers.length > 1 ? layerId : null}
                    mask={on && maskMode ? maskRef.current : null}
                    maskRev={on ? maskRev : 0}
                    className={`block touch-none ${on && maskMode ? 'cursor-crosshair' : 'cursor-default'}`}
                    onPointerDown={(e) => onFrameDown(e, f)}
                    onPointerMove={onDragMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    onDoubleClick={() => setPanelFor(f.id)}
                    onContextMenu={(e) => { if (!maskMode) openCtx(e, f, f.layers.length > 1 ? layerAt(f, pointIn(e.currentTarget, e).x, pointIn(e.currentTarget, e).y) : f.layers[0] || null) }}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Viewport headers: name, size and mini actions, always at screen size */}
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
        {doc.frames.map((f) => {
          const on = f.id === frameId
          const single = f.layers.length === 1 ? f.layers[0] : null
          return (
            <div key={f.id} className="absolute flex items-center gap-1 h-6 pointer-events-auto whitespace-nowrap" style={{ left: view.x + f.x * view.k, top: view.y + f.y * view.k - 28 }}>
              <span
                onPointerDown={(e) => onHeaderDown(e, f)}
                onPointerMove={onDragMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                title="Arrastra para mover el viewport"
                className={`text-[11px] font-medium truncate max-w-[150px] cursor-move select-none touch-none ${on ? 'text-accent-400' : 'text-surface-400'}`}
              >
                {f.name}
              </span>
              <span className="text-[10px] font-mono text-surface-500 mr-1">{f.width}×{f.height}</span>
              {f.pending ? <Loader size={11} className="animate-spin text-surface-400" /> : (
                <>
                  <button className={`${mini} ${panelFor === f.id ? '!text-accent-400' : ''}`} title={panelFor === f.id ? 'Ocultar las capas' : 'Mostrar las capas'} aria-label="Capas del viewport" aria-expanded={panelFor === f.id} onClick={() => { if (!on) select(f.id); setPanelFor((p) => (p === f.id ? null : f.id)) }}>
                    <LayersIcon size={12} />{f.layers.length > 1 && <span className="text-[10px] font-mono leading-none">{f.layers.length}</span>}
                  </button>
                  <button className={mini} disabled={locked || !cap?.decompose} title={cap?.decompose ? 'Convertir en capas' : `${PROVIDER_NAMES[provider]} no separa en capas`} aria-label="Convertir en capas" onClick={() => startMode(f, 'decompose')}><SplitSquareVertical size={12} /></button>
                  <button className={mini} title="Agregar texto" aria-label="Agregar texto" onClick={() => addText(f, 'Texto')}><Type size={12} /></button>
                  <button className={mini} disabled={locked || !f.layers.length} title="Descargar PNG" aria-label="Descargar PNG" onClick={() => exportAs(f.id, 'png')}><Download size={12} /></button>
                  {on && (
                    <>
                      <span className="w-px h-3 bg-surface-700 mx-0.5" aria-hidden="true" />
                      <button className={mini} disabled={locked} title="Editar con un prompt" aria-label="Editar con un prompt" onClick={() => startMode(f, 'edit')}><Brush size={12} /></button>
                      <button className={mini} disabled={locked || !cap?.extract} title="Extraer objetos como capas" aria-label="Extraer objetos" onClick={() => startMode(f, 'extract')}><Scissors size={12} /></button>
                      <button className={mini} disabled={locked || noKey || !cap?.transparent || !single} title={single ? 'Quitar fondo' : 'Quitar fondo: elige una capa'} aria-label="Quitar fondo" onClick={() => { if (single) void presetEdit(f, single, 'Quitando el fondo…', REMOVE_BG, true) }}><Eraser size={12} /></button>
                      <button className={mini} title="Duplicar el viewport" aria-label="Duplicar el viewport" onClick={() => duplicateFrame(f)}><Copy size={12} /></button>
                      <button className={mini} title="Guardar en la biblioteca" aria-label="Guardar en la biblioteca" disabled={locked || !f.layers.length} onClick={() => exportAs(f.id, 'library')}><Save size={12} /></button>
                      <button className={mini} title="Más acciones" aria-label="Más acciones" onClick={(e) => openCtx(e, f, pickedLayer || single)}><MoreHorizontal size={12} /></button>
                      <button className={`${mini} hover:!text-red-400`} title="Borrar el viewport" aria-label="Borrar el viewport" onClick={() => removeFrame(f.id)}><Trash2 size={12} /></button>
                    </>
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>

      {/* Empty canvas */}
      {doc.frames.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center max-w-sm pointer-events-auto">
            <p className="eyebrow">Nano Banana 3</p>
            <h1 className="text-title-lg text-ink mt-1">Canvas</h1>
            <p className="text-sm text-ink-muted mt-2">Describe una imagen abajo y aparecerá aquí como un viewport. Luego puedes generar otras a partir de ella, convertirla en capas o ponerle texto.</p>
            <div className="flex justify-center gap-2 mt-4">
              <button className="btn-secondary flex items-center gap-1.5" onClick={() => fileFrameRef.current?.click()}><Upload size={14} /> Subir imagen</button>
              <button className="btn-secondary flex items-center gap-1.5" onClick={() => setPicker('frame')}><FolderOpen size={14} /> Biblioteca</button>
            </div>
          </div>
        </div>
      )}

      {/* Project bar */}
      <div className="absolute top-3 left-3 z-20 popover-surface rounded-2xl pl-3 pr-4 py-2 flex items-center gap-3 max-w-[calc(100%-36rem)]">
        <LayersIcon size={16} className="text-ink-muted shrink-0" />
        <input value={doc.name} onChange={(e) => change((d) => ({ ...d, name: e.target.value }))} aria-label="Nombre del proyecto" className="bg-transparent text-sm font-emphasis text-ink focus:outline-none border-b border-transparent focus:border-accent-500 min-w-0 w-44" />
        <span className="text-xs text-ink-subtle font-mono shrink-0">{doc.frames.length} {doc.frames.length === 1 ? 'viewport' : 'viewports'}</span>
        <span className="text-xs text-ink-subtle shrink-0 flex items-center gap-1">
          {saveState === 'saved' ? <><Save size={11} /> Guardado</> : saveState === 'saving' ? <><Loader size={11} className="animate-spin" /> Guardando…</> : 'Sin guardar'}
        </span>
        <span className="flex items-center shrink-0 -mr-2">
          <button className="btn-icon disabled:opacity-30" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={locked || !past.current.length} onClick={() => travel('undo')}><Undo2 size={13} /></button>
          <button className="btn-icon disabled:opacity-30" aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)" disabled={locked || !future.current.length} onClick={() => travel('redo')}><Redo2 size={13} /></button>
        </span>
      </div>

      {/* Add, projects and export */}
      <div className="absolute top-3 right-3 z-40 flex items-center gap-2">
        <div className="relative">
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => setMenu((m) => (m === 'add' ? null : 'add'))}><ImagePlus size={14} /> Imagen</button>
          {menu === 'add' && (
            <div className="popover-surface absolute right-0 top-full mt-2 w-60 rounded-xl p-1.5">
              <button className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink rounded-lg hover:bg-surface-800" onClick={() => { setMenu(null); fileFrameRef.current?.click() }}><Upload size={14} /> Subir archivo</button>
              <button className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink rounded-lg hover:bg-surface-800" onClick={() => { setMenu(null); setPicker('frame') }}><FolderOpen size={14} /> Desde la biblioteca</button>
            </div>
          )}
        </div>
        <div className="relative">
          <button className="btn-secondary flex items-center gap-1.5" onClick={() => setMenu((m) => (m === 'projects' ? null : 'projects'))}><FolderOpen size={14} /> Proyectos</button>
          {menu === 'projects' && (
            <div className="popover-surface absolute right-0 top-full mt-2 w-72 max-h-96 overflow-y-auto rounded-xl p-1.5">
              <button className="w-full flex items-center gap-2 px-3 py-2 text-sm text-ink rounded-lg hover:bg-surface-800" onClick={newCanvas}>
                <FilePlus2 size={14} /> Canvas nuevo
              </button>
              {projects.filter((p) => p.id !== doc.id && (!p.workspaceId || p.workspaceId === workspaceId)).map((p) => (
                <div key={p.id} className="flex items-center rounded-lg hover:bg-surface-800">
                  <button className="flex-1 min-w-0 text-left px-3 py-2 text-sm text-ink-muted hover:text-ink truncate" onClick={() => { void save().then(() => openProject(p.id)) }}>{p.name}</button>
                  <button className="btn-icon mr-1" aria-label={`Borrar ${p.name}`} title="Borrar proyecto" onClick={() => { setMenu(null); setConfirmDelete({ id: p.id, name: p.name || 'Sin título' }) }}><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="relative">
          <button className="btn-primary flex items-center gap-1.5" disabled={locked || !frame?.layers.length} title={frame ? `Exportar «${frame.name}»` : 'Selecciona un viewport para exportarlo'} onClick={() => setMenu((m) => (m === 'export' ? null : 'export'))}><Download size={14} /> Exportar</button>
          {menu === 'export' && frame && (
            <div className="popover-surface absolute right-0 top-full mt-2 w-72 rounded-xl p-1.5">
              {EXPORTS.map(([id, title, hint]) => (
                <button key={id} className="w-full text-left px-3 py-2 rounded-lg hover:bg-surface-800" onClick={() => exportAs(frame.id, id)}>
                  <span className="block text-sm text-ink">{title}</span>
                  <span className="block text-xs text-ink-subtle">{hint}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* A viewport's layers, unfolded beside it */}
      {panelFrame && (
        <aside
          className="absolute z-20 popover-surface rounded-2xl flex flex-col min-h-0"
          style={{
            width: PANEL_W,
            left: panelLeft,
            top: panelY,
            maxHeight: `calc(100% - ${panelY + 200}px)`,
            minHeight: 220,
          }}
        >
          <div className="flex items-center gap-1 pl-3 pr-2 py-2">
            <input value={panelFrame.name} onChange={(e) => patchFrame(panelFrame.id, { name: e.target.value })} aria-label="Nombre del viewport" className="flex-1 min-w-0 bg-transparent text-sm font-emphasis text-ink focus:outline-none border-b border-transparent focus:border-accent-500" />
            <button className="btn-icon" aria-label="Agregar texto" title="Agregar texto" onClick={() => addText(panelFrame, 'Texto')}><Type size={14} /></button>
            <button className="btn-icon" aria-label="Agregar imagen desde archivo" title="Agregar imagen desde archivo" onClick={() => { select(panelFrame.id, layerId); fileLayerRef.current?.click() }}><ImagePlus size={14} /></button>
            <button className="btn-icon" aria-label="Agregar imagen de la biblioteca" title="Agregar imagen de la biblioteca" onClick={() => { select(panelFrame.id, layerId); setPicker('layer') }}><FolderOpen size={14} /></button>
            <button className="btn-icon" aria-label="Cerrar las capas" title="Cerrar" onClick={() => setPanelFor(null)}><X size={14} /></button>
          </div>
          <ul className="flex-1 min-h-0 overflow-y-auto px-2 pb-2 space-y-1">
            {panelTop.length === 0 && <li className="px-2 py-5 text-sm text-ink-subtle text-center">Este viewport no tiene capas.</li>}
            {panelTop.map((layer) => {
              const on = panelFrame.id === frameId && layer.id === layerId
              return (
                <li key={layer.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => select(panelFrame.id, layer.id)}
                    onContextMenu={(e) => openCtx(e, panelFrame, layer)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) select(panelFrame.id, layer.id) }}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer border ${on ? 'border-accent-500 bg-surface-800' : 'border-transparent hover:bg-surface-800/60'}`}
                  >
                    <button className="text-ink-muted hover:text-ink shrink-0" aria-label={layer.visible ? 'Ocultar capa' : 'Mostrar capa'} onClick={(e) => { e.stopPropagation(); patchLayer(panelFrame.id, layer.id, { visible: !layer.visible }) }}>
                      {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <LayerThumb layer={layer} />
                    <input
                      value={layer.name}
                      onChange={(e) => patchLayer(panelFrame.id, layer.id, { name: e.target.value })}
                      aria-label="Nombre de la capa"
                      className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none ${layer.visible ? 'text-ink' : 'text-ink-subtle'}`}
                    />
                    {layer.text && <Type size={12} className="text-ink-subtle shrink-0" aria-label="Capa de texto" />}
                    <button
                      className={`shrink-0 hover:text-ink ${layerLocked(layer) ? 'text-ink-muted' : 'text-ink-subtle/50'}`}
                      aria-pressed={layerLocked(layer)}
                      aria-label={layerLocked(layer) ? 'Desbloquear capa' : 'Bloquear capa'}
                      title={layerLocked(layer) ? 'Bloqueada: arrastrar no la mueve. Clic para desbloquear.' : 'Bloquear para que arrastrar no la mueva'}
                      onClick={(e) => { e.stopPropagation(); patchLayer(panelFrame.id, layer.id, { locked: !layerLocked(layer) }) }}
                    >
                      {layerLocked(layer) ? <Lock size={12} /> : <LockOpen size={12} />}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
          {panelLayer && (
            <div className="border-t border-hairline p-3 space-y-3 overflow-y-auto">
              {panelLayer.text && (
                <div className="space-y-2">
                  <textarea value={panelLayer.text.content} onChange={(e) => patchText(panelFrame, panelLayer, { content: e.target.value })} aria-label="Texto" rows={2} className="input-field !text-sm w-full resize-none" />
                  <div className="flex items-center gap-1.5">
                    <select value={panelLayer.text.font} onChange={(e) => patchText(panelFrame, panelLayer, { font: e.target.value })} aria-label="Tipografía" className="input-field !py-1 !text-xs flex-1 min-w-0">
                      {TEXT_FONTS.map((font) => <option key={font} value={font}>{font.replace(' Variable', '')}</option>)}
                    </select>
                    <input type="number" min={8} max={2000} value={panelLayer.text.size} onChange={(e) => patchText(panelFrame, panelLayer, { size: Math.max(8, Math.min(2000, Number(e.target.value) || 8)) })} aria-label="Tamaño del texto en píxeles" title="Tamaño en píxeles" className="input-field !py-1 !text-xs !w-16" />
                    <input type="color" value={panelLayer.text.color} onChange={(e) => patchText(panelFrame, panelLayer, { color: e.target.value })} aria-label="Color del texto" title="Color" className="size-7 shrink-0 rounded-md border border-hairline bg-transparent cursor-pointer" />
                  </div>
                  <div className="flex gap-1">
                    <button className={`btn-icon ${panelLayer.text.bold ? '!text-accent-400' : ''}`} aria-pressed={panelLayer.text.bold} aria-label="Negrita" title="Negrita" onClick={() => patchText(panelFrame, panelLayer, { bold: !panelLayer.text!.bold })}><Bold size={13} /></button>
                    {([['left', 'Texto a la izquierda', AlignLeft], ['center', 'Texto centrado', AlignCenter], ['right', 'Texto a la derecha', AlignRight]] as const).map(([align, label, Icon]) => (
                      <button key={align} className={`btn-icon ${panelLayer.text!.align === align ? '!text-accent-400' : ''}`} aria-pressed={panelLayer.text!.align === align} aria-label={label} title={label} onClick={() => patchText(panelFrame, panelLayer, { align })}><Icon size={13} /></button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  <button className="btn-icon" title="Subir" aria-label="Subir capa" onClick={() => moveLayer(panelFrame.id, panelLayer.id, 1)}><ArrowUp size={13} /></button>
                  <button className="btn-icon" title="Bajar" aria-label="Bajar capa" onClick={() => moveLayer(panelFrame.id, panelLayer.id, -1)}><ArrowDown size={13} /></button>
                  <button className="btn-icon" title="Duplicar" aria-label="Duplicar capa" onClick={() => duplicateLayer(panelFrame, panelLayer)}><Copy size={13} /></button>
                  <button className="btn-icon disabled:opacity-30" title="Deshacer el último cambio de esta capa" aria-label="Deshacer cambio de la capa" disabled={!panelLayer.history.length} onClick={() => patchLayer(panelFrame.id, panelLayer.id, undoPixels)}><Undo2 size={13} /></button>
                </div>
                <button className="btn-icon" title="Borrar" aria-label="Borrar capa" onClick={() => removeLayer(panelFrame.id, panelLayer.id)}><Trash2 size={13} /></button>
              </div>
              <label className="block">
                <span className="flex justify-between text-xs text-ink-subtle mb-1"><span>Opacidad</span><span className="font-mono">{Math.round(panelLayer.opacity * 100)}%</span></span>
                <input type="range" min={0} max={1} step={0.01} value={panelLayer.opacity} onChange={(e) => patchLayer(panelFrame.id, panelLayer.id, { opacity: Number(e.target.value) })} className="w-full accent-accent-600" />
              </label>
              <label className="block">
                <span className="flex justify-between text-xs text-ink-subtle mb-1"><span>Tamaño</span><span className="font-mono">{Math.round(panelLayer.scale * 100)}%</span></span>
                <input type="range" min={0.1} max={2} step={0.01} value={panelLayer.scale} onChange={(e) => patchLayer(panelFrame.id, panelLayer.id, { scale: Number(e.target.value) })} className="w-full accent-accent-600" />
              </label>
            </div>
          )}
        </aside>
      )}

      {/* Zoom */}
      <div className="absolute top-16 left-3 z-20 popover-surface rounded-pill p-1 flex items-center gap-0.5">
        <button className="btn-icon" aria-label="Alejar" title="Alejar" onClick={() => zoomAt(1 / 1.25)}><Minus size={13} /></button>
        <span className="text-xs text-ink-muted font-mono w-11 text-center">{Math.round(view.k * 100)}%</span>
        <button className="btn-icon" aria-label="Acercar" title="Acercar" onClick={() => zoomAt(1.25)}><Plus size={13} /></button>
        <button className="btn-icon" aria-label="Ver todo" title="Ver todo" onClick={fitAll}><Maximize size={13} /></button>
      </div>

      {busy && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 popover-surface rounded-pill px-4 py-2 flex items-center gap-2 text-sm text-ink">
          <Loader size={14} className="animate-spin" /> {busy}
        </div>
      )}

      {/* Context menu: the layer under the pointer, then its viewport */}
      {ctxMenu && menuFrame && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setCtxMenu(null)} onContextMenu={(e) => { e.preventDefault(); setCtxMenu(null) }} aria-hidden="true" />
          <div ref={menuRef} role="menu" aria-label={`Acciones de ${menuLayer?.name || menuFrame.name}`} className="popover-surface fixed z-50 rounded-xl p-1.5 text-sm max-h-[calc(100vh-16px)] overflow-y-auto" style={{ left: ctxMenu.x, top: ctxMenu.y, width: MENU_W }}>
            {menuLayer && (
              <>
                <p className="px-2.5 pt-1 pb-1.5 text-xs text-ink-subtle truncate">{menuLayer.name}</p>
                <div className="flex items-center justify-between px-1.5 pb-1">
                  {ALIGNS.map(({ edge, label, icon: Icon }) => (
                    <button key={edge} role="menuitem" className="btn-icon" title={label} aria-label={label} onClick={() => alignLayer(menuFrame, menuLayer, edge)}><Icon size={15} /></button>
                  ))}
                  <span className="w-px h-4 bg-hairline" aria-hidden="true" />
                  <button role="menuitem" className="btn-icon" title="Voltear horizontalmente" aria-label="Voltear horizontalmente" onClick={() => flipLayer(menuFrame, menuLayer, 'h')}><FlipHorizontal2 size={15} /></button>
                  <button role="menuitem" className="btn-icon" title="Voltear verticalmente" aria-label="Voltear verticalmente" onClick={() => flipLayer(menuFrame, menuLayer, 'v')}><FlipVertical2 size={15} /></button>
                </div>
                {(menuLayer.x !== 0 || menuLayer.y !== 0 || menuLayer.scale !== 1) && (
                  <button role="menuitem" className={menuItem} onClick={() => menuDo(() => patchLayer(menuFrame.id, menuLayer.id, { x: 0, y: 0, scale: 1 }))}><Undo2 size={14} /> Volver a su posición original</button>
                )}
                {menuFrame.layers.length > 1 && (
                  <div className="flex items-center gap-1 px-1.5">
                    <span className="flex-1 px-1 text-ink-muted">Orden</span>
                    <button role="menuitem" className="btn-icon disabled:opacity-30" title="Traer al frente" aria-label="Traer al frente" disabled={menuIndex === menuFrame.layers.length - 1} onClick={() => moveToEdge(menuFrame.id, menuLayer.id, 'top')}><BringToFront size={15} /></button>
                    <button role="menuitem" className="btn-icon disabled:opacity-30" title="Subir" aria-label="Subir capa" disabled={menuIndex === menuFrame.layers.length - 1} onClick={() => moveLayer(menuFrame.id, menuLayer.id, 1)}><ArrowUp size={15} /></button>
                    <button role="menuitem" className="btn-icon disabled:opacity-30" title="Bajar" aria-label="Bajar capa" disabled={menuIndex === 0} onClick={() => moveLayer(menuFrame.id, menuLayer.id, -1)}><ArrowDown size={15} /></button>
                    <button role="menuitem" className="btn-icon disabled:opacity-30" title="Enviar al fondo" aria-label="Enviar al fondo" disabled={menuIndex === 0} onClick={() => moveToEdge(menuFrame.id, menuLayer.id, 'bottom')}><SendToBack size={15} /></button>
                  </div>
                )}
                <div className="my-1 border-t border-hairline" />
                <p className="px-2.5 pt-1 pb-1 flex justify-between text-xs text-ink-subtle"><span>Nano Banana 3 · {PROVIDER_NAMES[provider]}</span><span className="font-mono">{usd(imageCost(provider, menuFrame.width, menuFrame.height))}</span></p>
                <button role="menuitem" className={menuItem} disabled={locked || noKey || !cap?.transparent} title={cap?.transparent ? 'Deja solo el sujeto, con transparencia' : `${PROVIDER_NAMES[provider]} no devuelve transparencia`} onClick={() => menuDo(() => { void presetEdit(menuFrame, menuLayer, `Quitando el fondo de «${menuLayer.name}»…`, REMOVE_BG, true) })}>
                  <Eraser size={14} /> Quitar fondo
                </button>
                <p className="px-2.5 pt-1.5 pb-1 flex items-center gap-2 text-ink-muted"><Sun size={14} /> Reiluminar</p>
                <div className="grid grid-cols-3 gap-1 px-1.5 pb-1">
                  {RELIGHTS.map((r) => (
                    <button key={r.label} role="menuitem" className="h-7 rounded-lg text-[11px] text-ink-muted border border-hairline hover:bg-surface-800 hover:text-ink disabled:opacity-35 disabled:cursor-not-allowed" disabled={locked || noKey || menuNeedsAlpha} title={menuNeedsAlpha ? `${PROVIDER_NAMES[provider]} no devuelve transparencia` : undefined} onClick={() => menuDo(() => { void presetEdit(menuFrame, menuLayer, `Reiluminando «${menuLayer.name}»…`, r.prompt, !menuLayer.opaque) })}>
                      {r.label}
                    </button>
                  ))}
                </div>
                <button role="menuitem" className={menuItem} disabled={locked || noKey || menuNeedsAlpha || !menuLayer.prompt} title={menuLayer.prompt ? `Regenerar con: ${menuLayer.prompt}` : 'La capa aún no tiene un prompt'} onClick={() => menuDo(() => { void regenerate(menuFrame, menuLayer) })}><RefreshCw size={14} /> Regenerar</button>
                <button role="menuitem" className={menuItem} disabled={locked || !cap?.extract} onClick={() => menuDo(() => setMode('extract'))}><Scissors size={14} /> Extraer objetos…</button>
                <button role="menuitem" className={menuItem} disabled={locked || !cap?.decompose} onClick={() => menuDo(() => setMode('decompose'))}><SplitSquareVertical size={14} /> Convertir en capas…</button>
                <p className="px-2.5 pt-1.5 pb-1 flex items-center gap-2 text-ink-muted" title={cap?.upscale ? 'Misma imagen a más resolución. 2K y 4K agrandan el viewport; 8K se guarda en la biblioteca.' : `${PROVIDER_NAMES[provider]} no escala con Nano Banana 3: usa fal o KIE`}><Maximize size={14} /> Escalar</p>
                <div className="grid grid-cols-3 gap-1 px-1.5 pb-1">
                  {UPSCALE_TIERS.map((tier) => (
                    <button key={tier} role="menuitem" className="h-7 rounded-lg text-[11px] text-ink-muted border border-hairline hover:bg-surface-800 hover:text-ink disabled:opacity-35 disabled:cursor-not-allowed" disabled={locked || noKey || !cap?.upscale} title={tier === '8K' ? 'Se guarda en la biblioteca a tamaño completo' : `Escalar la capa a ${tier}`} aria-label={`Escalar a ${tier}, ${usd(upscaleCost(provider, tier))}`} onClick={() => menuDo(() => { void upscaleLayer(menuFrame, menuLayer, tier) })}>
                      {tier} <span className="font-mono text-ink-subtle">{usd(upscaleCost(provider, tier)).replace('≈ ', '')}</span>
                    </button>
                  ))}
                </div>
                <div className="my-1 border-t border-hairline" />
                {menuFrame.layers.length > 1 && (
                  <>
                    <button role="menuitem" className={menuItem} onClick={() => menuDo(() => duplicateLayer(menuFrame, menuLayer))}><Copy size={14} /> Duplicar capa</button>
                    <button role="menuitem" className={menuItem} onClick={() => patchLayer(menuFrame.id, menuLayer.id, { visible: !menuLayer.visible })}>{menuLayer.visible ? <><EyeOff size={14} /> Ocultar capa</> : <><Eye size={14} /> Mostrar capa</>}</button>
                  </>
                )}
                <button role="menuitem" className={menuItem} disabled={!menuLayer.history.length} onClick={() => patchLayer(menuFrame.id, menuLayer.id, undoPixels)}><Undo2 size={14} /> Deshacer el último cambio</button>
                {menuFrame.layers.length > 1 && <button role="menuitem" className={`${menuItem} !text-red-400`} onClick={() => menuDo(() => removeLayer(menuFrame.id, menuLayer.id))}><Trash2 size={14} /> Borrar capa</button>}
                <div className="my-1 border-t border-hairline" />
              </>
            )}
            <p className="px-2.5 pt-1 pb-1 text-xs text-ink-subtle truncate">Viewport · {menuFrame.name}</p>
            <button role="menuitem" className={menuItem} onClick={() => menuDo(() => addText(menuFrame, 'Texto'))}><Type size={14} /> Agregar texto</button>
            <button role="menuitem" className={menuItem} onClick={() => menuDo(() => setPanelFor(menuFrame.id))}><LayersIcon size={14} /> Mostrar las capas</button>
            <button role="menuitem" className={menuItem} onClick={() => menuDo(() => duplicateFrame(menuFrame))}><Copy size={14} /> Duplicar viewport</button>
            <button role="menuitem" className={`${menuItem} !text-red-400`} onClick={() => menuDo(() => removeFrame(menuFrame.id))}><Trash2 size={14} /> Borrar viewport</button>
          </div>
        </>
      )}

      {/* Prompt composer: the Playground's, hosted */}
      <PromptComposer
        floating
        mode="image"
        initialModel={initialModel}
        disabled={composerOff}
        onGenerate={onCompose}
        onPromptChange={setPrompt}
        host={{
          modelFilter: anyModel,
          showSize: activeMode === 'gen',
          modelStorageKey: MODEL_KEY,
          onModel,
          placeholder,
          // Generating shows the chosen model's own price; layer work is priced as Nano Banana 3
          cost: activeMode === 'gen' ? undefined : cost,
          allowEmpty: activeMode === 'decompose' && cap?.decompose === 'native',
          leading: (
            <div className="grid grid-cols-3 p-1 bg-sidebar/95 border border-surface-800 rounded-2xl shadow-float backdrop-blur-xl backdrop-saturate-150 gap-1 shrink-0 self-end mb-0.5">
              {MODES.map(({ id, label, title, icon: Icon }) => {
                const allowed = modeAllowed(id)
                const why = allowed ? title : !frame ? `${title}: selecciona un viewport primero` : !target && id !== 'layer' && id !== 'text' ? `${title}: elige una capa del viewport` : `${PROVIDER_NAMES[provider]} no ofrece esta función`
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!allowed || (locked && id !== 'gen')}
                    title={why}
                    aria-pressed={activeMode === id}
                    onClick={() => setMode(id)}
                    className={`group flex flex-col items-center justify-center w-[50px] h-[46px] rounded-lg transition-all duration-150 active:scale-95 select-none disabled:opacity-35 disabled:cursor-not-allowed ${
                      activeMode === id ? 'bg-accent-600 text-on-accent shadow-md shadow-accent-600/30 font-semibold' : 'text-surface-400 hover:text-surface-100 hover:bg-surface-800/80'
                    }`}
                  >
                    <Icon size={17} className="shrink-0" />
                    <span className="text-[10px] font-medium leading-none mt-1 tracking-tight">{label}</span>
                  </button>
                )
              })}
            </div>
          ),
          controls: (
            <>
              {activeMode === 'gen' && (
                <>
                  {frame && frame.layers.length > 0 && (
                    <button className={chip(useSelection)} disabled={locked} title="Envía el viewport seleccionado como referencia de la imagen nueva" onClick={() => setUseSelection((v) => !v)}>
                      A partir de «{frame.name.slice(0, 18)}»
                    </button>
                  )}
                </>
              )}
              {activeMode !== 'gen' && activeMode !== 'text' && <span className="text-[11px] text-surface-400 whitespace-nowrap" title="Las capas siempre se trabajan con Nano Banana 3. Para cambiar de proveedor, elige ese Nano Banana 3 en la lista de modelos.">{activeMode === 'decompose' && withIdeogram ? 'Ideogram 4.6' : 'Nano Banana 3'} · {PROVIDER_NAMES[provider]}</span>}
              {activeMode !== 'gen' && frame && <span className="text-[11px] text-surface-400 truncate max-w-[160px]" title={target?.name || frame.name}>en «{(activeMode === 'layer' || activeMode === 'text' ? frame.name : target?.name) || frame.name}»</span>}
              {activeMode === 'layer' && (
                <button className={chip(newTransparent && !!cap?.transparent)} disabled={!cap?.transparent || locked} title={cap?.transparent ? 'Elemento recortado, sin fondo. Apagado: imagen completa, se agrega como fondo.' : `${PROVIDER_NAMES[provider]} no genera transparencia`} onClick={() => setNewTransparent((v) => !v)}>
                  Fondo transparente
                </button>
              )}
              {activeMode === 'edit' && cap?.mask && (
                <>
                  <button className={chip(maskMode)} disabled={locked} title="Pinta en el viewport la zona que debe cambiar" onClick={() => setMaskMode((v) => !v)}>
                    <Brush size={12} /> {maskMode ? 'Pintando zona' : 'Pintar zona'}
                  </button>
                  {maskMode && (
                    <label className="flex items-center gap-2 text-[11px] text-surface-400">
                      Pincel
                      <input type="range" min={10} max={400} step={5} value={brush} onChange={(e) => setBrush(Number(e.target.value))} aria-label="Tamaño del pincel" className="w-24 accent-accent-600" />
                    </label>
                  )}
                  {hasMask && <button className={chip(false)} onClick={clearMask}><X size={12} /> Borrar zona</button>}
                </>
              )}
              {activeMode === 'decompose' && cap?.ideogramSplit && (
                <button className={chip(withIdeogram)} disabled={locked} title="Separa con Ideogram 4.6 Layerize: decide cuántas capas hay y rellena el fondo. Cuesta $0,04 más $0,03 por capa" onClick={() => setIdeogramSplit((v) => !v)}>
                  Ideogram Layerize
                </button>
              )}
              {activeMode === 'decompose' && cap?.decompose === 'native' && !withIdeogram && decomposeLines < 3 && (
                <label className="flex items-center gap-1.5 text-[11px] text-surface-400">
                  Capas
                  <select value={decomposeCount} onChange={(e) => setDecomposeCount(Number(e.target.value))} aria-label="Número de capas" className={selectClass}>
                    {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
              {!modeReady ? (
                <span className="text-[11px] text-amber-500 whitespace-nowrap">{missing}</span>
              ) : activeMode === 'text' ? (
                <span className="text-[11px] text-surface-400">Sin costo: es texto editable del canvas</span>
              ) : noKey ? (
                <button className="text-[11px] text-amber-500 hover:underline" onClick={() => setPage('providers')}>Falta la API key de {PROVIDER_NAMES[provider]}</button>
              ) : needsAlpha && activeMode === 'edit' ? (
                <span className="text-[11px] text-amber-500">{PROVIDER_NAMES[provider]} no devuelve transparencia: usa otro proveedor</span>
              ) : null}
            </>
          ),
        }}
      />
    </div>
  )
}

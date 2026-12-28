/**
 * Design preview only. When the renderer is opened in a plain browser (Vite dev server, no Electron
 * preload), there is no `window.electronAPI` and every screen is empty. This installs a stand-in that
 * answers with sample data so the interface can be looked at and screenshotted. It never runs inside
 * Electron (the preload defines the real API first) and never in a production build.
 *
 * The sample media lives in docs/brand/mock and is served by Vite from the repo root.
 */

const MEDIA = `${location.origin}/docs/brand/mock`
const DAY = 86_400_000
const now = Date.now()

const workspaces = [
  { id: 'ws-promo', name: 'Openfield Promo', color: '#d4351a', images: 6, videos: 4, still: 'still6.jpg', unseen: 2, age: 0.1 },
  { id: 'ws-chase', name: 'Megacity chase', color: '#3b82f6', images: 12, videos: 8, still: 'still4.jpg', unseen: 0, age: 1 },
  { id: 'ws-sheets', name: 'Character sheets', color: '#10b981', images: 9, videos: 0, still: 'still1.jpg', unseen: 0, age: 3 },
  { id: 'ws-tests', name: 'Model tests', color: '#f59e0b', images: 3, videos: 2, still: 'still9.jpg', unseen: 0, age: 9 },
].map((w) => ({
  id: w.id, name: w.name, color: w.color, config: {}, isArchived: false,
  createdAt: now - 30 * DAY, updatedAt: now - w.age * DAY, lastGeneratedAt: now - w.age * DAY,
  stats: { totalAssets: w.images + w.videos, images: w.images, videos: w.videos, audio: 0 },
  lastImageUrl: `${MEDIA}/${w.still}`, unseenCount: w.unseen,
}))

interface Sample {
  type: 'image' | 'video'
  file: string
  model: string
  provider: string
  prompt: string
  /** Dollars the provider reported; 0 = no recorded cost, the UI estimates it */
  dollars: number
  duration?: number
  resolution?: string
  archived?: boolean
  deleted?: boolean
}

const samples: Sample[] = [
  { type: 'video', file: 'clip1.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'Slow motion: the courier jumps the gap between two towers on the hover bike', dollars: 0.06, duration: 5, resolution: '720p' },
  { type: 'video', file: 'clip2.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'One continuous chase through the megacity, drone close behind', dollars: 0.18, duration: 15, resolution: '720p' },
  { type: 'image', file: 'still1.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'Close-up of the courier, eyes behind the visor, rooftop ledge at dusk', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still2.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'High angle over the ledge, the city falling away below', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still3.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'Hover bike threading the lower streets, neon signage', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still4.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'The chase from behind, laundry lines between the blocks', dollars: 0.04, resolution: '2K' },
  { type: 'video', file: 'clip1.mp4', model: 'bytedance/seedance-2-5', provider: 'kie', prompt: 'The mothership breaks through the cloud layer', dollars: 0, duration: 5, resolution: '720p' },
  { type: 'image', file: 'still5.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'Cloud bank with the mothership silhouette', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still6.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'The jump, frozen mid-air', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still7.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'Control panel, gloved hand reaching in', dollars: 0.03, resolution: '2K' },
  { type: 'image', file: 'still8.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'Drone claw closing on the tail of the bike', dollars: 0.03, resolution: '2K' },
  { type: 'image', file: 'still9.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'The mothership bay, seen from the bike', dollars: 0.03, resolution: '2K' },
  { type: 'image', file: 'still10.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'Courier facing the mothership', dollars: 0.03, resolution: '2K' },
  { type: 'video', file: 'clip2.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'Earlier take of the chase (archived)', dollars: 0.18, duration: 15, resolution: '720p', archived: true },
  { type: 'video', file: 'clip1.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'Failed framing test (deleted)', dollars: 0.12, duration: 10, resolution: '720p', deleted: true },
]

const CREDITS_PER_DOLLAR = 200
const assets = samples.map((s, i) => ({
  id: `asset-${i + 1}`,
  type: s.type,
  status: 'completed',
  workspaceId: 'ws-promo',
  filePath: `${MEDIA}/${s.file}`,
  localPath: `${MEDIA}/${s.file}`,
  thumbnailPath: s.type === 'video' ? `${MEDIA}/still${(i % 10) + 1}.jpg` : `${MEDIA}/${s.file}`,
  prompt: s.prompt,
  modelUsed: s.model,
  provider: s.provider,
  taskId: `task-${i + 1}`,
  width: 1280,
  height: 720,
  aspectRatio: '16:9',
  duration: s.duration ?? null,
  fileSize: s.type === 'video' ? 4_200_000 : 380_000,
  creditsUsed: Math.round(s.dollars * CREDITS_PER_DOLLAR),
  createdAt: now - i * 0.21 * DAY,
  seenAt: i < 2 ? null : now,
  isFavorite: i === 1 || i === 5,
  isArchived: !!s.archived,
  isDeleted: !!s.deleted,
  tags: i % 3 === 0 ? ['promo'] : [],
  parameters: { resolution: s.resolution, aspectRatio: '16:9', duration: s.duration },
}))

const visible = (q: any = {}) => assets.filter((a) =>
  !a.isDeleted
  && a.isArchived === !!q.isArchived
  && (!q.types?.length || q.types.includes(a.type))
  && (!q.type || q.type === a.type)
  && (!q.isFavorite || a.isFavorite)
  && (!q.search || a.prompt.toLowerCase().includes(String(q.search).toLowerCase())))

const costRows = (q: any = {}) => assets
  .filter((a) => (!q.types?.length || q.types.includes(a.type)) && (!q.isFavorite || a.isFavorite))
  .map((a) => ({
    id: a.id, type: a.type, modelUsed: a.modelUsed, provider: a.provider, taskId: a.taskId,
    creditsUsed: a.creditsUsed, costEstimate: null, isArchived: a.isArchived, isDeleted: a.isDeleted,
    params: {
      resolution: a.parameters.resolution, aspectRatio: '16:9', duration: a.parameters.duration,
      imageCount: 0, inputVideoSeconds: 0, audioRefSeconds: 0, wordCount: 0,
      unknownVideoSeconds: false, unknownAudioSeconds: false,
    },
  }))

const balances = [
  { provider: 'apimart', label: 'APIMart', kind: 'dollars', value: 18.42 },
  { provider: 'kie', label: 'KIE', kind: 'credits', value: 3400 },
  { provider: 'fal', label: 'fal', kind: 'dollars', value: 6.1 },
  { provider: 'machgen', label: 'MachGen', kind: 'account', value: 'OK' },
]

const sampleSettings = { apimartApiKey: 'sample-key', machgenApiKey: 'sample-key', openfieldApiKey: 'sample-key', falApiKey: 'sample-key' }

let activeId: string | null = null

const known: Record<string, Record<string, (...args: any[]) => any>> = {
  workspaces: {
    list: () => workspaces,
    get: (id: string) => workspaces.find((w) => w.id === id) ?? null,
    getActive: () => workspaces.find((w) => w.id === activeId) ?? null,
    getDefault: () => workspaces[0],
    setActive: (id: string) => { activeId = id; return workspaces.find((w) => w.id === id) ?? null },
    create: (name: string, color?: string) => {
      const ws = { ...workspaces[0], id: `ws-${Date.now()}`, name, color: color || '#d4351a', stats: { totalAssets: 0, images: 0, videos: 0, audio: 0 }, lastImageUrl: undefined as any, unseenCount: 0, createdAt: Date.now(), updatedAt: Date.now(), lastGeneratedAt: undefined as any }
      workspaces.unshift(ws)
      return ws
    },
  },
  assets: {
    list: (q: any = {}) => {
      const all = visible(q)
      const offset = q.offset || 0
      return { assets: all.slice(offset, offset + (q.limit || all.length)), total: all.length }
    },
    generationCosts: (q: any) => costRows(q),
    saveCostEstimates: () => 0,
    get: (id: string) => assets.find((a) => a.id === id) ?? null,
    recent: (limit = 12) => visible().slice(0, limit),
    tags: () => ['promo'],
    stats: () => ({ totalAssets: 13, images: 10, videos: 3, audio: 0 }),
    scanOrphans: () => ({ count: 0, files: [] }),
  },
  balances: { list: () => balances },
  // Not real keys: just enough for the app to treat these providers as configured
  settings: { get: (key: string) => (sampleSettings as any)[key] ?? null, getAll: () => sampleSettings, set: () => true },
  tasks: { list: () => [], reconcile: () => null },
}

const LIST_LIKE = /^(list|recent|tags|search|history|voices|models|all)/i

/** A namespace: known answers, and a harmless default for everything else */
const namespace = (name: string) => new Proxy((() => Promise.resolve(null)) as any, {
  get(_target, key) {
    if (typeof key !== 'string' || key === 'then') return undefined
    const fn = known[name]?.[key]
    return async (...args: any[]) => (fn ? fn(...args) : LIST_LIKE.test(key) ? [] : null)
  },
})

export function installMockElectronApi(): void {
  const w = window as any
  if (w.electronAPI) return
  const top: Record<string, any> = {
    on: () => () => {},
    off: () => {},
    once: () => () => {},
    removeAllListeners: () => {},
    platform: 'win32',
    isMock: true,
  }
  w.electronAPI = new Proxy(top, {
    get(target, key) {
      if (typeof key !== 'string') return undefined
      return key in target ? target[key] : (target[key] = namespace(key))
    },
  })
  console.info('[dev] No Electron API here: the interface is running on sample data (src/renderer/src/dev/mock-electron-api.ts)')
}

import { create } from 'zustand'

export interface WorkspaceStats {
  totalAssets: number
  images: number
  videos: number
  audio: number
}

export interface Workspace {
  id: string
  name: string
  color: string
  config: Record<string, any>
  isArchived: boolean
  createdAt: number
  updatedAt: number
  stats?: WorkspaceStats
  lastImageUrl?: string
  /** When the latest successful generation finished (ms) */
  lastGeneratedAt?: number
  /** Finished image/video generations never opened in the viewer */
  unseenCount?: number
}

/** Most recent successful generation first; workspaces without one follow by last edit. */
export function byLastGeneration(a: Workspace, b: Workspace): number {
  const ga = a.lastGeneratedAt || 0
  const gb = b.lastGeneratedAt || 0
  if (ga !== gb) return gb - ga
  return (b.updatedAt || 0) - (a.updatedAt || 0)
}

interface WorkspaceState {
  workspaces: Workspace[]
  activeId: string | null
  inWorkspace: boolean
  loaded: boolean

  load: () => Promise<void>
  create: (name: string, color?: string) => Promise<Workspace | null>
  rename: (id: string, name: string) => Promise<void>
  remove: (id: string) => Promise<{ ok: boolean; error?: string }>
  duplicate: (id: string) => Promise<void>
  setActive: (id: string) => Promise<void>
  enterWorkspace: (id: string) => Promise<void>
  exitWorkspace: () => void
  updateConfig: (id: string, config: Record<string, any>) => Promise<void>
}

function api() {
  return (window as any).electronAPI?.workspaces
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  activeId: null,
  inWorkspace: false,
  loaded: false,

  load: async () => {
    const a = api()
    if (!a) { set({ loaded: true }); return }
    try {
      const [list, active] = await Promise.all([a.list(), a.getActive()])
      set({
        workspaces: Array.isArray(list) ? list : [],
        activeId: typeof active === 'string' && active ? active : (list?.[0]?.id || null),
        loaded: true,
      })
    } catch (err) {
      console.error('[WorkspaceStore] Failed to load workspaces:', err)
      set({ loaded: true })
    }
  },

  create: async (name, color) => {
    const a = api()
    if (!a) return null
    try {
      const ws = await a.create(name, color)
      if (ws) {
        // Optimistic insert so every subscriber (sidebar selector, bulk bar)
        // sees the new project immediately, then resync from main.
        set((s) => ({
          workspaces: s.workspaces.some((w) => w.id === ws.id)
            ? s.workspaces
            : [...s.workspaces, ws],
        }))
      }
      get().load().catch(() => {})
      return ws
    } catch (err) {
      console.error('[WorkspaceStore] Failed to create workspace:', err)
      return null
    }
  },

  rename: async (id, name) => {
    await api()?.rename(id, name)
    await get().load()
  },

  remove: async (id) => {
    const a = api()
    if (!a) return { ok: false, error: 'No API' }
    try {
      const result = await a.delete(id)
      if (result?.ok) {
        const state = get()
        if (state.activeId === id) {
          const active = await a.getActive()
          set({ activeId: active })
        }
      }
      await get().load()
      return result || { ok: true }
    } catch (err: any) {
      return { ok: false, error: err?.message }
    }
  },

  duplicate: async (id) => {
    const ws = await api()?.duplicate(id)
    if (ws) {
      await get().load()
      if (ws.id) await get().setActive(ws.id)
    }
  },

  setActive: async (id) => {
    const a = api()
    if (!a) return
    await a.setActive(id)
    set({ activeId: id })
  },

  enterWorkspace: async (id) => {
    await get().setActive(id)
    set({ inWorkspace: true })
  },

  exitWorkspace: () => {
    set({ inWorkspace: false })
  },

  updateConfig: async (id, config) => {
    const ws = await api()?.updateConfig(id, config)
    if (ws) {
      set((s) => ({
        workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, config: ws.config } : w)),
      }))
    }
  },
}))

const SEEN_EXEMPT_MODELS = new Set(['upload', 'ref', 'import'])

/** A finished image/video generation that was never opened in the viewer. */
export function isAssetUnseen(asset: any): boolean {
  if (!asset || asset.seenAt !== null) return false // undefined: the DB has no seen_at column yet
  if (asset.type !== 'image' && asset.type !== 'video') return false
  if (SEEN_EXEMPT_MODELS.has(asset.modelUsed || '')) return false
  if (asset.isArchived) return false
  const fp = String(asset.filePath || '')
  return !!asset.localPath || (!!fp && !fp.startsWith('__error__') && !fp.startsWith('pending-'))
}

const markingSeen = new Set<string>()

/** Clears an asset's "new" mark once it is opened in the viewer. Grids update through the assets:updated broadcast. */
export async function markAssetSeen(asset: any): Promise<void> {
  if (!isAssetUnseen(asset) || markingSeen.has(asset.id)) return
  markingSeen.add(asset.id)
  try {
    const updated = await (window as any).electronAPI?.assets?.markSeen?.(asset.id)
    const wsId = updated?.workspaceId
    if (wsId) {
      useWorkspaceStore.setState((s) => ({
        workspaces: s.workspaces.map((w) =>
          w.id === wsId ? { ...w, unseenCount: Math.max(0, (w.unseenCount || 0) - 1) } : w,
        ),
      }))
    }
  } catch (err) {
    console.warn('[WorkspaceStore] Could not mark asset as seen:', err)
  } finally {
    markingSeen.delete(asset.id)
  }
}

export function activeWorkspaceConfig(): Record<string, any> {
  const { workspaces, activeId } = useWorkspaceStore.getState()
  return workspaces.find((w) => w.id === activeId)?.config || {}
}

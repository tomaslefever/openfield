import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronsUpDown, LayoutGrid, Search } from 'lucide-react'
import { useWorkspaceStore, byLastGeneration, type Workspace } from '../stores/workspace-store'
import { srcUrl } from '../services/file-url'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'

const SEARCH_THRESHOLD = 8

function timeAgo(ms?: number): string {
  if (!ms) return 'Sin generaciones'
  const diff = Math.max(0, Date.now() - ms)
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'Hace un momento'
  if (min < 60) return `Hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `Hace ${h} h`
  const d = Math.floor(h / 24)
  if (d < 7) return d === 1 ? 'Ayer' : `Hace ${d} días`
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function Thumb({ ws, size }: { ws: Workspace | null; size: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'size-9 text-[14px]' : size === 'md' ? 'size-8 text-[13px]' : 'size-7 text-[12px]'
  if (ws?.lastImageUrl) {
    return <img src={srcUrl(ws.lastImageUrl)} alt="" className={`${cls} shrink-0 rounded-lg object-cover ring-1 ring-ink/10`} />
  }
  return (
    <span
      className={`${cls} flex shrink-0 items-center justify-center rounded-lg font-semibold text-white shadow-sm`}
      style={{ backgroundColor: ws?.color || '#6366f1' }}
    >
      {(ws?.name || 'W').charAt(0).toUpperCase()}
    </span>
  )
}

/** Marks a workspace (or the trigger) that has finished generations nobody opened yet */
function UnseenDot({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`size-2 shrink-0 rounded-full bg-accent-500 ${className}`} />
}

export function WorkspaceSelector({ collapsed }: { collapsed: boolean }) {
  const { workspaces, activeId, load, enterWorkspace, exitWorkspace } = useWorkspaceStore()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const active = workspaces.find((w) => w.id === activeId) || null
  const sorted = useMemo(() => [...workspaces].sort(byLastGeneration), [workspaces])
  const showSearch = workspaces.length > SEARCH_THRESHOLD
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? sorted.filter((w) => w.name.toLowerCase().includes(q)) : sorted
  }, [sorted, query])
  // The trigger only flags news elsewhere: the active workspace shows its own in the grid
  const othersUnseen = workspaces.some((w) => w.id !== activeId && (w.unseenCount || 0) > 0)

  useEffect(() => {
    if (!useWorkspaceStore.getState().loaded) load()
  }, [load])

  // New generations change the order and the "new" marks: refresh, coalescing bursts
  useEffect(() => {
    const api = (window as any).electronAPI
    if (!api?.on) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const refresh = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => { load().catch(() => {}) }, 400)
    }
    const offs = ['openfield:task:completed', 'assets:changed'].map((ch) => api.on(ch, refresh))
    return () => {
      if (timer) clearTimeout(timer)
      for (const off of offs) { try { off?.() } catch {} }
    }
  }, [load])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (next) {
      setQuery('')
      load().catch(() => {})
    }
  }

  const pick = (id: string) => {
    setOpen(false)
    if (id !== activeId) void enterWorkspace(id)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {collapsed ? (
          <button
            title={active ? `${active.name}: cambiar workspace` : 'Cambiar workspace'}
            className="relative flex w-full items-center justify-center rounded-lg p-1 transition-colors hover:bg-sidebar-accent/70"
          >
            <Thumb ws={active} size="lg" />
            {othersUnseen && <UnseenDot className="absolute right-0.5 top-0.5 ring-2 ring-sidebar" />}
          </button>
        ) : (
          <button
            title="Cambiar workspace"
            className={`group flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-all ${
              open
                ? 'border-sidebar-border bg-sidebar-accent/80'
                : 'border-sidebar-border/80 bg-sidebar-accent/30 hover:border-sidebar-border hover:bg-sidebar-accent/80'
            }`}
          >
            <div className="relative">
              <Thumb ws={active} size="md" />
              {othersUnseen && <UnseenDot className="absolute -right-0.5 -top-0.5 ring-2 ring-sidebar" />}
            </div>
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-tight text-sidebar-foreground">
                {active?.name || 'Workspace'}
              </span>
              <span className="mt-0.5 block truncate text-[11px] leading-tight text-sidebar-foreground/50 transition-colors group-hover:text-sidebar-foreground/80">
                Cambiar workspace
              </span>
            </div>
            <ChevronsUpDown size={14} className="shrink-0 text-sidebar-foreground/40 transition-colors group-hover:text-sidebar-foreground" />
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        side={collapsed ? 'right' : 'bottom'}
        align="start"
        sideOffset={6}
        className="w-72 p-1.5"
      >
        {showSearch && (
          <label className="mb-1 flex h-8 items-center gap-2 rounded-lg bg-surface-soft px-2.5">
            <Search size={12} className="text-ink-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar workspace"
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none placeholder:text-ink-subtle"
            />
          </label>
        )}

        <div className="max-h-[min(380px,60vh)] overflow-y-auto">
          {visible.map((ws) => {
            const isActive = ws.id === activeId
            const unseen = ws.unseenCount || 0
            return (
              <button
                key={ws.id}
                onClick={() => pick(ws.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors ${
                  isActive ? 'bg-surface-soft' : 'hover:bg-surface-soft'
                }`}
              >
                <Thumb ws={ws} size="sm" />
                <div className="min-w-0 flex-1">
                  <span className={`block truncate text-[12.5px] leading-tight text-ink ${isActive ? 'font-medium' : ''}`}>
                    {ws.name}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] leading-tight text-ink-muted">
                    {timeAgo(ws.lastGeneratedAt)}
                  </span>
                </div>
                {unseen > 0 && (
                  <span
                    className="flex items-center gap-1 text-[10.5px] font-medium text-ink-muted"
                    title={unseen === 1 ? '1 generación sin ver' : `${unseen} generaciones sin ver`}
                  >
                    <UnseenDot />
                    {unseen}
                  </span>
                )}
                {isActive && <Check size={14} className="shrink-0 text-ink" />}
              </button>
            )
          })}
          {visible.length === 0 && (
            <p className="px-2 py-3 text-center text-[12px] text-ink-muted">Sin resultados</p>
          )}
        </div>

        <div className="mt-1 border-t border-hairline pt-1">
          <button
            onClick={() => { setOpen(false); exitWorkspace() }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
          >
            <LayoutGrid size={14} className="shrink-0" />
            Todos los workspaces
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

import { useEffect, useState } from 'react'
import { Image as ImageIcon, Video, FolderOpen, Pin, PinOff } from 'lucide-react'
import { Toaster } from 'sonner'
import { cn } from '@/lib/utils'
import { useAppStore, type Page } from '../stores/app-store'
import { useWorkspaceStore } from '../stores/workspace-store'
import { useElementsStore } from '../stores/elements-store'
import { usePromptLibraryStore } from '../stores/prompt-library-store'
import { useProvidersStore } from '../stores/providers-store'
import { useResolvedTheme } from '../lib/theme'
import { ImageGenPage } from '../pages/ImageGenPage'
import { VideoGenPage } from '../pages/VideoGenPage'
import { LibraryPage } from '../pages/LibraryPage'
import { TitleBar } from './TitleBar'

/*
 * Compact shell for the always-on-top mini window (`?mini=1`): the same composer and
 * asset grids as the main app, without sidebar or hub, sized to sit next to an editor
 * such as DaVinci Resolve. Asset cards drag out as real files (see lib/native-drag).
 */

type MiniPage = Extract<Page, 'image' | 'video' | 'library'>

const TABS: { page: MiniPage; label: string; icon: typeof ImageIcon; component: React.FC }[] = [
  { page: 'image', label: 'Image', icon: ImageIcon, component: ImageGenPage },
  { page: 'video', label: 'Video', icon: Video, component: VideoGenPage },
  { page: 'library', label: 'Library', icon: FolderOpen, component: LibraryPage },
]

const TOAST_STYLE = { background: 'rgb(var(--canvas))', color: 'rgb(var(--ink))', border: '1px solid rgb(var(--hairline))' }

export function MiniApp() {
  const currentPage = useAppStore((s) => s.currentPage)
  const setPage = useAppStore((s) => s.setPage)
  const workspaces = useWorkspaceStore((s) => s.workspaces)
  const activeId = useWorkspaceStore((s) => s.activeId)
  const loaded = useWorkspaceStore((s) => s.loaded)
  const theme = useResolvedTheme()
  const [pinned, setPinned] = useState(true)

  const tab = TABS.find((t) => t.page === currentPage) ?? TABS[0]
  const PageComponent = tab.component

  useEffect(() => {
    const api = (window as any).electronAPI
    useWorkspaceStore.getState().load()
    useProvidersStore.getState().load()
    api?.window?.isAlwaysOnTop?.().then((v: boolean) => setPinned(!!v)).catch(() => {})
    // Follows the main window when it (or the MCP bridge) switches workspace
    return api?.on?.('workspaces:changed', () => { useWorkspaceStore.getState().load().catch(() => {}) })
  }, [])

  useEffect(() => {
    if (!activeId) return
    useElementsStore.getState().loadElements()
    usePromptLibraryStore.getState().loadEntries()
  }, [activeId])

  const togglePin = async () => {
    const next = await (window as any).electronAPI?.window?.setAlwaysOnTop?.(!pinned)
    setPinned(!!next)
  }

  return (
    <div className="flex h-screen flex-col bg-surface-950">
      <TitleBar compact />
      <div className="flex shrink-0 items-center gap-1 border-b border-hairline px-2 py-1.5">
        {TABS.map(({ page, label, icon: Icon }) => (
          <button
            key={page}
            onClick={() => setPage(page)}
            className={cn(
              'flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-medium transition-colors',
              tab.page === page ? 'bg-surface-800 text-ink' : 'text-surface-400 hover:bg-surface-800/60 hover:text-ink',
            )}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
        <select
          value={activeId ?? ''}
          onChange={(e) => { void useWorkspaceStore.getState().setActive(e.target.value) }}
          title="Workspace"
          className="input-field ml-auto min-w-0 max-w-[40%] truncate py-1 text-xs"
        >
          {workspaces.filter((w) => !w.isArchived || w.id === activeId).map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
        <button
          onClick={togglePin}
          title={pinned ? 'Always on top: on' : 'Always on top: off'}
          className={cn(
            'rounded-full p-1.5 transition-colors',
            pinned ? 'text-accent-400 hover:bg-surface-800' : 'text-surface-500 hover:bg-surface-800 hover:text-ink',
          )}
        >
          {pinned ? <Pin size={13} /> : <PinOff size={13} />}
        </button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {loaded && activeId ? <PageComponent key={activeId} /> : null}
      </div>
      <div className="shrink-0 border-t border-hairline px-3 py-1 text-[10px] text-surface-500">
        Drag an asset into your editor to import it · Alt+drag to use it as a reference here
      </div>
      <Toaster theme={theme} position="bottom-right" richColors toastOptions={{ style: TOAST_STYLE }} />
    </div>
  )
}

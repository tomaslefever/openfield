import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { VoiceHistoryList } from './VoiceHistoryList'
import { POPUP, POPUP_TITLE } from './voice-ui'
import type { VoiceHistory } from './voice-history'

/** Switch row of the playback options */
function ToggleRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-start gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-ink/5 transition-colors"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-medium text-surface-100">{label}</span>
        <span className="block text-[11px] leading-snug text-surface-500 mt-0.5">{hint}</span>
      </span>
      <span className={`mt-0.5 w-9 h-5 rounded-full relative transition-colors flex-shrink-0 ${checked ? 'bg-accent-500' : 'bg-surface-700'}`}>
        <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-canvas shadow-sm transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

interface VoiceHistoryPanelProps {
  history: VoiceHistory
  loading: boolean
  hasMore: boolean
  loadingMore: boolean
  sentinelRef: React.RefObject<HTMLDivElement | null>
  resolveVoiceName: (asset: any) => string
  onRecreate: (asset: any) => void
  isGenerating?: boolean
  statusMessage?: string
  /** Chips that narrow the list, under the header */
  filters?: React.ReactNode
  emptyText?: string
  recreateTitle?: string
}

/**
 * Right column of the Voice Studio tabs: the generations, the playback options and, optionally,
 * filters. The rows play in the view's one player (the card above the composer).
 */
export function VoiceHistoryPanel({
  history, loading, hasMore, loadingMore, sentinelRef, resolveVoiceName, onRecreate, isGenerating, statusMessage,
  filters, emptyText, recreateTitle,
}: VoiceHistoryPanelProps) {
  const [playbackOpen, setPlaybackOpen] = useState(false)
  const { playback, setPlayback } = history
  const playbackOn = playback.autoplayNew || playback.continuous

  return (
    <aside className="w-[320px] xl:w-[360px] flex-shrink-0 border-l border-surface-800 flex flex-col min-h-0">
      <div className="flex-shrink-0 flex items-center gap-2 h-12 pl-4 pr-3">
        <span className="text-xs font-semibold text-surface-200">Historial</span>
        <span className="text-[10px] font-mono text-surface-500">{history.assets.length}{hasMore ? '+' : ''}</span>
        <div className="flex-1" />
        {/* Nothing plays by itself unless it is turned on here */}
        <Popover open={playbackOpen} onOpenChange={setPlaybackOpen}>
          <PopoverTrigger asChild>
            <button
              className={`h-7 pl-2.5 pr-3 rounded-pill flex items-center gap-1.5 border text-[11px] font-medium transition-colors ${
                playbackOn
                  ? 'border-surface-600 text-surface-100 bg-surface-800/60'
                  : 'border-surface-800 text-surface-500 hover:text-surface-100 hover:border-surface-600'
              }`}
              title="Reproducción automática"
            >
              <span className={`size-1.5 rounded-full ${playbackOn ? 'bg-emerald-500' : 'bg-surface-600'}`} />
              Autoplay
            </button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="end" sideOffset={6} className={`${POPUP} w-72 p-1.5`}>
            <div className={POPUP_TITLE}>Reproducción automática</div>
            <ToggleRow
              label="Al terminar de generar"
              hint="El audio nuevo empieza a sonar apenas está listo."
              checked={playback.autoplayNew}
              onChange={(v) => setPlayback({ autoplayNew: v })}
            />
            <ToggleRow
              label="Continuar con el siguiente"
              hint="Cuando termina un audio, sigue el siguiente del historial."
              checked={playback.continuous}
              onChange={(v) => setPlayback({ continuous: v })}
            />
          </PopoverContent>
        </Popover>
      </div>
      {filters && <div className="flex-shrink-0 px-3 pb-2">{filters}</div>}
      <VoiceHistoryList
        assets={history.assets}
        loading={loading}
        hasMore={hasMore}
        loadingMore={loadingMore}
        sentinelRef={sentinelRef}
        player={history.player}
        resolveVoiceName={resolveVoiceName}
        savingId={history.savingId}
        onRecreate={onRecreate}
        onFavorite={history.onFavorite}
        onSaveAs={history.onSaveAs}
        onDelete={history.onDelete}
        isGenerating={isGenerating}
        statusMessage={statusMessage}
        emptyText={emptyText}
        recreateTitle={recreateTitle}
      />
    </aside>
  )
}

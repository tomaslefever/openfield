import { memo, useMemo } from 'react'
import { Play, Pause, Download, RotateCcw, Star, Loader, ListMusic } from 'lucide-react'
import { parseAssetParams } from './voice-constants'
import { usePlayerTime, type VoicePlayer } from './voice-player'
import { VOICE_ACTION, VoiceDeleteButton, VoiceIdChip } from './VoiceRowBits'

interface VoiceHistoryListProps {
  assets: any[]
  loading: boolean
  hasMore: boolean
  loadingMore: boolean
  sentinelRef: React.RefObject<HTMLDivElement | null>
  player: VoicePlayer
  resolveVoiceName: (asset: any) => string
  savingId: string | null
  onRecreate: (asset: any) => void
  onFavorite: (asset: any) => void
  onSaveAs: (asset: any) => void
  onDelete: (asset: any) => void
  isGenerating?: boolean
  statusMessage?: string
  emptyText?: string
  /** Tooltip of the reuse action */
  recreateTitle?: string
}

const tsOf = (value: any) => (value ? new Date(value).getTime() : 0)

function dayLabel(ts: number): string {
  const d = new Date(ts)
  const today = new Date()
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((startOf(today) - startOf(d)) / 86400000)
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Ayer'
  if (diff < 7) return d.toLocaleDateString(undefined, { weekday: 'long' })
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}

const timeLabel = (ts: number) => new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

/** Progress of the row in the player, as a hairline under it */
function RowProgress({ player }: { player: VoicePlayer }) {
  const time = usePlayerTime(player)
  const frac = player.duration ? Math.min(1, time / player.duration) : 0
  return (
    <span className="absolute left-2.5 right-2.5 bottom-0.5 h-0.5 rounded-full bg-surface-800 overflow-hidden" aria-hidden>
      <span className="block h-full bg-accent-400" style={{ width: `${frac * 100}%` }} />
    </span>
  )
}

interface RowProps {
  asset: any
  active: boolean
  playing: boolean
  voiceName: string
  saving: boolean
  recreateTitle: string
  player: VoicePlayer
  onToggle: (asset: any) => void
  onRecreate: (asset: any) => void
  onFavorite: (asset: any) => void
  onSaveAs: (asset: any) => void
  onDelete: (asset: any) => void
}

const HistoryRow = memo(function HistoryRow({
  asset, active, playing, voiceName, saving, recreateTitle, player, onToggle, onRecreate, onFavorite, onSaveAs, onDelete,
}: RowProps) {
  const p = parseAssetParams(asset)
  const isVc = p.mode === 'voicechanger' || (asset.modelUsed || '').startsWith('elevenlabs:vc:')
  const created = tsOf(asset.createdAt)

  return (
    <div
      role="button"
      tabIndex={0}
      // A generation can be dragged into the composer as a reference audio, like any library asset
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-openfield-asset', JSON.stringify(asset))
        e.dataTransfer.setData('application/x-openfield-assets', JSON.stringify([asset]))
        e.dataTransfer.setData('text/plain', String(asset.id))
        e.dataTransfer.effectAllowed = 'copy'
      }}
      onClick={() => onToggle(asset)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(asset) }
      }}
      title={playing ? 'Pausar' : 'Reproducir'}
      className={`group relative flex items-start gap-2.5 px-2.5 pt-2.5 pb-3 rounded-xl cursor-pointer transition-colors outline-none focus-visible:ring-1 focus-visible:ring-accent-500/50 ${
        active ? 'bg-ink/[0.07]' : 'hover:bg-surface-800/50'
      }`}
    >
      <span
        className={`mt-0.5 size-8 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
          playing
            ? 'bg-accent-500 text-on-accent'
            : 'bg-surface-800 text-surface-300 group-hover:bg-accent-500 group-hover:text-on-accent'
        }`}
      >
        {playing ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" className="ml-0.5" />}
      </span>

      <div className="flex-1 min-w-0">
        <p className={`text-[12.5px] leading-snug line-clamp-2 break-words ${active ? 'text-surface-100' : 'text-surface-200'}`}>
          {asset.prompt || <span className="text-surface-500">{isVc ? 'Cambio de voz' : 'Sin texto'}</span>}
        </p>
        <div className="flex items-center gap-1.5 mt-1.5 min-w-0 text-[10px] text-surface-500">
          <span className="truncate">{voiceName}</span>
          {created > 0 && <span className="flex-shrink-0 text-surface-600">· {timeLabel(created)}</span>}
          {asset.isFavorite && <Star size={10} className="flex-shrink-0 text-amber-500 dark:text-amber-400" fill="currentColor" />}
          <VoiceIdChip id={String(asset.id)} className="ml-auto" />
        </div>
      </div>

      {/* Actions float over the corner of the row while it is hovered or focused */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute right-1.5 top-1.5 flex items-center gap-0.5 p-0.5 rounded-pill border border-surface-700 bg-surface-900 shadow-float opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity"
      >
        <button onClick={() => onRecreate(asset)} title={recreateTitle} aria-label="Reutilizar" className={VOICE_ACTION}>
          <RotateCcw size={13} />
        </button>
        <button onClick={() => onSaveAs(asset)} disabled={saving} title="Guardar como…" aria-label="Guardar como" className={VOICE_ACTION}>
          {saving ? <Loader size={13} className="animate-spin" /> : <Download size={13} />}
        </button>
        <button
          onClick={() => onFavorite(asset)}
          title={asset.isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          aria-label={asset.isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
          className={`${VOICE_ACTION} ${asset.isFavorite ? '!text-amber-500 dark:!text-amber-400' : 'hover:!text-amber-500 dark:hover:!text-amber-400'}`}
        >
          <Star size={13} fill={asset.isFavorite ? 'currentColor' : 'none'} />
        </button>
        <VoiceDeleteButton onDelete={() => onDelete(asset)} />
      </div>

      {active && <RowProgress player={player} />}
    </div>
  )
})

/**
 * History tab of the Voice Studio panel: generations grouped by day. A row plays in the view's
 * player; its asset id is one click away and its actions show on hover.
 */
export function VoiceHistoryList({
  assets, loading, hasMore, loadingMore, sentinelRef, player, resolveVoiceName, savingId,
  onRecreate, onFavorite, onSaveAs, onDelete, isGenerating, statusMessage, emptyText, recreateTitle = 'Reutilizar texto, voz y ajustes',
}: VoiceHistoryListProps) {
  const groups = useMemo(() => {
    const out: { label: string; items: any[] }[] = []
    for (const a of assets) {
      const ts = tsOf(a.createdAt)
      const label = ts ? dayLabel(ts) : 'Anteriores'
      const last = out[out.length - 1]
      if (last && last.label === label) last.items.push(a)
      else out.push({ label, items: [a] })
    }
    return out
  }, [assets])

  const empty = assets.length === 0 && !isGenerating

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3">
      {isGenerating && (
        <div className="mx-0.5 mt-1 mb-1 flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl border border-ink/15 bg-ink/[0.04]">
          <span className="size-8 rounded-full bg-surface-800 flex items-center justify-center flex-shrink-0">
            <Loader size={13} className="animate-spin text-accent-400" />
          </span>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-surface-100">Generando…</p>
            <p className="text-[10px] text-surface-500 truncate">{statusMessage || 'En cola'}</p>
          </div>
        </div>
      )}

      {empty && loading && (
        <div className="flex items-center justify-center py-16">
          <Loader size={16} className="animate-spin text-surface-500" />
        </div>
      )}

      {empty && !loading && (
        <div className="flex flex-col items-center justify-center gap-2.5 py-16 px-8 text-center">
          <ListMusic size={24} className="text-surface-600" />
          <p className="text-[11px] leading-relaxed text-surface-500">
            {emptyText || 'Lo que generes queda aquí, listo para escuchar, descargar o reutilizar.'}
          </p>
        </div>
      )}

      {groups.map((g) => (
        // The first id keeps the key unique even if a day shows up twice in an unsorted list
        <section key={`${g.label}-${g.items[0]?.id}`}>
          <h3 className="eyebrow px-2.5 pt-3 pb-1 first-letter:uppercase">{g.label}</h3>
          {g.items.map((asset) => {
            const active = player.loadedId === asset.id
            return (
              <HistoryRow
                key={asset.id}
                asset={asset}
                active={active}
                playing={active && player.isPlaying}
                voiceName={resolveVoiceName(asset)}
                saving={savingId === asset.id}
                recreateTitle={recreateTitle}
                player={player}
                onToggle={player.toggle}
                onRecreate={onRecreate}
                onFavorite={onFavorite}
                onSaveAs={onSaveAs}
                onDelete={onDelete}
              />
            )
          })}
        </section>
      ))}

      {hasMore && (
        <div ref={sentinelRef} className="flex items-center justify-center py-4">
          {loadingMore && <Loader size={14} className="animate-spin text-surface-500" />}
        </div>
      )}
    </div>
  )
}

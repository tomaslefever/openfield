import { useMemo, useState, type ReactNode } from 'react'
import { Box, ChevronDown, RefreshCw, Search, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { formatUsd, type CostSummary, type ModelCost } from '../../lib/generation-cost'

function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 text-xs ${strong ? 'text-ink font-emphasis' : 'text-ink-muted'}`}>
      <span className="min-w-0 truncate">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  )
}

const generations = (n: number) => `${n.toLocaleString('es-CL')} ${n === 1 ? 'generación' : 'generaciones'}`

/** Total generation cost of the current filters, with its breakdown on click */
export function GenerationCostPill({ summary, failed, archived, deleted, showArchived, scope, recalculating, onRecalculate }: {
  /** null while loading */
  summary: CostSummary | null
  failed: boolean
  /** Same filters, other side of the archive switch */
  archived: CostSummary | null
  deleted: CostSummary | null
  showArchived: boolean
  /** What is being added up, e.g. "Videos · Seedance 2.5" */
  scope: string
  recalculating: boolean
  onRecalculate: () => void
}) {
  if (!summary) {
    return (
      <span className="flex-shrink-0 rounded-pill border border-surface-800 px-3 py-1.5 text-xs text-surface-500">
        {failed ? 'Coste no disponible' : 'Calculando coste…'}
      </span>
    )
  }
  const approx = summary.estimated > 0 ? '≈ ' : ''
  const outside = (archived?.dollars || 0) + (deleted?.dollars || 0)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          title="Coste de todas las generaciones de este filtro, no solo las cargadas"
          className="flex-shrink-0 flex items-center gap-1.5 rounded-pill border border-surface-800 px-3 py-1.5 text-xs text-surface-500 hover:border-surface-600 hover:text-surface-100 transition-colors"
        >
          <span>Coste</span>
          <span className="font-semibold tabular-nums text-surface-100">{approx}{formatUsd(summary.dollars)}</span>
          <ChevronDown size={12} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3">
        <div>
          <p className="text-meta text-ink-muted truncate" title={scope}>{scope}</p>
          <p className="text-title text-ink tabular-nums">{approx}{formatUsd(summary.dollars)}</p>
          <p className="text-meta text-ink-muted">{generations(summary.count)}</p>
        </div>
        <div className="space-y-1.5 border-t border-hairline pt-3">
          {summary.byType.image.count > 0 && (
            <Row label={`Imágenes (${summary.byType.image.count.toLocaleString('es-CL')})`} value={formatUsd(summary.byType.image.dollars)} />
          )}
          {summary.byType.video.count > 0 && (
            <Row label={`Videos (${summary.byType.video.count.toLocaleString('es-CL')})`} value={formatUsd(summary.byType.video.dollars)} />
          )}
        </div>
        <div className="space-y-1.5 border-t border-hairline pt-3">
          <Row label="Coste registrado" value={formatUsd(summary.recorded)} />
          <Row label="Estimado por tarifa" value={formatUsd(summary.estimated)} />
        </div>
        {outside > 0 && (
          <div className="space-y-1.5 border-t border-hairline pt-3">
            {!!archived?.count && <Row label={`${showArchived ? 'Activas' : 'Archivadas'} (${archived.count})`} value={formatUsd(archived.dollars)} />}
            {!!deleted?.count && <Row label={`Eliminadas (${deleted.count})`} value={formatUsd(deleted.dollars)} />}
            <Row strong label="Total con las que no se ven" value={`${approx}${formatUsd(summary.dollars + outside)}`} />
          </div>
        )}
        {(summary.unknownCount > 0 || summary.partialCount > 0) && (
          <div className="space-y-1 border-t border-hairline pt-3 text-meta text-ink-muted">
            {summary.unknownCount > 0 && <p>{generations(summary.unknownCount)} sin precio conocido, fuera del total.</p>}
            {summary.partialCount > 0 && <p>{generations(summary.partialCount)} con una referencia de duración desconocida: su coste estimado puede variar.</p>}
          </div>
        )}
        <div className="space-y-1.5 border-t border-hairline pt-3">
          <button
            onClick={onRecalculate}
            disabled={recalculating}
            className="flex items-center gap-1.5 text-xs text-ink hover:underline disabled:opacity-50 disabled:no-underline"
          >
            <RefreshCw size={12} className={recalculating ? 'animate-spin' : ''} />
            {recalculating ? 'Recalculando…' : 'Recalcular estimados'}
          </button>
          <p className="text-meta text-ink-muted">Todo el proyecto, con las tarifas de hoy. El coste registrado no cambia.</p>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Filter by the models used in the workspace, most expensive first */
export function ModelFilter({ models, value, onChange }: {
  models: ModelCost[]
  value: { key: string; name: string } | null
  onChange: (model: { key: string; name: string } | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? models.filter((m) => m.name.toLowerCase().includes(q) || m.ids.some((id) => id.toLowerCase().includes(q))) : models
  }, [models, query])

  const pick = (model: ModelCost | null) => {
    onChange(model && { key: model.key, name: model.name })
    setOpen(false)
  }

  return (
    <div className={`flex-shrink-0 flex items-center rounded-pill border text-xs transition-colors ${value ? 'border-accent-500/50 bg-accent-500/10 text-surface-100' : 'border-surface-800 text-surface-500 hover:text-surface-100 hover:border-surface-600'}`}>
      <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery('') }}>
        <PopoverTrigger asChild>
          <button title="Filtrar por modelo" className={`flex items-center gap-1.5 py-1.5 pl-3 ${value ? 'pr-1' : 'pr-3'}`}>
            <Box size={13} />
            <span className="max-w-[130px] truncate">{value?.name || 'Modelo'}</span>
            {!value && <ChevronDown size={12} />}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-1.5">
          <div className="relative mb-1">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar modelo..."
              className="input-field w-full pl-8 text-xs"
            />
          </div>
          <ul className="max-h-[320px] overflow-y-auto space-y-0.5">
            {!query && (
              <li>
                <button onClick={() => pick(null)} className={`w-full rounded-lg px-2.5 py-2 text-left text-xs text-ink hover:bg-surface-soft ${value ? '' : 'bg-surface-soft'}`}>
                  Todos los modelos
                </button>
              </li>
            )}
            {visible.map((m) => (
              <li key={m.key}>
                <button
                  onClick={() => pick(m)}
                  title={m.ids.join('\n')}
                  className={`w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-surface-soft ${value?.key === m.key ? 'bg-surface-soft' : ''}`}
                >
                  <span className="min-w-0 flex-1 truncate text-xs text-ink">{m.name}</span>
                  <span className="shrink-0 text-meta text-ink-muted tabular-nums">{m.count.toLocaleString('es-CL')}</span>
                  <span className="shrink-0 w-16 text-right text-xs text-ink tabular-nums">{m.dollars > 0 ? formatUsd(m.dollars) : '—'}</span>
                </button>
              </li>
            ))}
            {visible.length === 0 && <li className="px-2.5 py-3 text-xs text-ink-muted">Ningún modelo coincide.</li>}
          </ul>
        </PopoverContent>
      </Popover>
      {value && (
        <button onClick={() => onChange(null)} title="Quitar filtro de modelo" aria-label="Quitar filtro de modelo" className="py-1.5 pl-1 pr-2.5 text-surface-500 hover:text-surface-100">
          <X size={12} />
        </button>
      )}
    </div>
  )
}

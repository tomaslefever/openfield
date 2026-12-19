import { useCallback, useEffect, useState } from 'react'
import { Check, ExternalLink, Loader, Sparkles } from 'lucide-react'
import { VIDEO_MODELS, calcVideoCost, findModelById } from '../../lib/models'

function parseParams(asset: any): any {
  try { return typeof asset?.parameters === 'string' ? JSON.parse(asset.parameters || '{}') : (asset?.parameters || {}) } catch { return {} }
}

/** Provider that made a draft: MachGen (Seedance 2.5, Kling 4.5 Preview) or APIMart (Seedance 2.5) */
function draftProvider(params: any, asset?: any): 'machgen' | 'apimart' | null {
  const model = String(params?.model || asset?.modelUsed || '')
  if (model.startsWith('apimart/seedance-2-5')) return 'apimart'
  if (model.includes('Seedance-2.5') || model.includes('Kling-v4.5-preview')) return 'machgen'
  return null
}

/** Estimated cost of the final: same duration and video refs as the draft, at the final's rate */
function finalCost(params: any, provider: 'machgen' | 'apimart', resolution: string) {
  const model = provider === 'apimart'
    ? findModelById(VIDEO_MODELS, 'apimart/seedance-2-5', { provider: 'apimart' })
    : findModelById(VIDEO_MODELS, String(params?.model || '').includes('Kling-v4.5-preview') ? 'machgen/Kling-v4.5-preview/t2v' : 'machgen/Seedance-2.5/t2v', { provider: 'machgen' })
  if (!model) return null
  const videoRefs: any[] = Array.isArray(params?.videoRefs) ? params.videoRefs : []
  return calcVideoCost(model, {
    resolution,
    requestedSeconds: Number(params?.duration) || 5,
    inputVideoSeconds: videoRefs.reduce((s, v) => s + (Number(v?.duration) || 0), 0),
  })
}

/** True for a completed Seedance 2.5 (MachGen or APIMart) 480p draft sample. */
export function isSeedanceDraft(asset: any, params: any): boolean {
  return params?.draft === true &&
    !!draftProvider(params, asset) &&
    !!(asset?.localPath || (asset?.filePath && !String(asset.filePath).startsWith('__error__')))
}

/**
 * Starts the final of a Seedance 2.5 draft: a new task (and a separate asset) that reuses the
 * sample's prompt, references, duration, aspect ratio, seed and audio. MachGen finals are 1080p;
 * APIMart offers 1080p or 4K (its drafts expire after 3 days). A draft gets a single final. The
 * state comes from flags on the draft asset itself — draftFinalTaskId (final requested),
 * draftFinalAssetId (final generated), draftFinalError (last final failed) — so the button is
 * never blocked by a missing status: no flag means it can be generated.
 */
export function DraftFinalizeButton({ asset, onOpenFinal, onQueued, className = '' }: {
  asset: any
  /** Opens the final asset (when it exists) */
  onOpenFinal?: (finalAssetId: string) => void
  /** The final was queued: the page reloads its grid so the new request shows up */
  onQueued?: () => void
  className?: string
}) {
  const [flags, setFlags] = useState<any>(() => parseParams(asset))
  // Locks the buttons as soon as one is clicked (before the flags round-trip); cleared on error
  const [requested, setRequested] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { setFlags(parseParams(asset)) }, [asset])

  // Re-read the draft asset: its flags change when the final is queued, completes or fails
  const refresh = useCallback(async () => {
    try {
      const fresh = await (window as any).electronAPI?.assets?.get?.(asset.id)
      if (fresh) setFlags(parseParams(fresh))
    } catch {}
  }, [asset.id])

  const provider = draftProvider(flags, asset) || 'machgen'

  useEffect(() => {
    const api = (window as any).electronAPI
    const offDone = api?.on?.(`${provider}:task:completed`, refresh)
    const offFail = api?.on?.(`${provider}:task:failed`, refresh)
    return () => { offDone?.(); offFail?.() }
  }, [refresh, provider])

  const handleClick = async (resolution: '1080p' | '4k') => {
    if (requested) return
    setRequested(resolution)
    setSending(true)
    setError(null)
    try {
      const api = (window as any).electronAPI
      if (provider === 'apimart') await api?.apimart?.finalizeDraft(asset.id, resolution)
      else await api?.machgen?.finalizeDraft(asset.id)
      onQueued?.()
    } catch (err: any) {
      setRequested(null)
      setError(String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
    } finally {
      await refresh()
      setSending(false)
    }
  }

  const finalAssetId: string | null = flags.draftFinalAssetId || null
  const finalLabel = String(flags.draftFinalResolution || requested || '1080p').toUpperCase().replace('P', 'p')
  const status: 'none' | 'pending' | 'completed' = finalAssetId ? 'completed' : (flags.draftFinalTaskId || requested) ? 'pending' : 'none'
  if (status === 'completed') {
    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        <span className="flex-1 flex items-center justify-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 py-1.5">
          <Check size={12} /> Final {finalLabel} generado
        </span>
        {onOpenFinal && (
          <button onClick={() => onOpenFinal(finalAssetId!)} className="btn-ghost text-xs flex items-center gap-1.5">
            <ExternalLink size={12} /> Ver final
          </button>
        )}
      </div>
    )
  }

  const pending = status === 'pending'
  const failedBefore = status === 'none' && !!flags.draftFinalError
  const resolutions: Array<'1080p' | '4k'> = provider === 'apimart' ? ['1080p', '4k'] : ['1080p']
  return (
    <div className={className}>
      {pending ? (
        <button disabled className="btn-ghost text-xs w-full justify-center flex items-center gap-1.5 text-amber-600 dark:text-amber-300 disabled:opacity-60">
          <Loader size={12} className="animate-spin" /> Generando final {finalLabel}…
        </button>
      ) : (
        <div className="flex gap-1.5">
          {resolutions.map((res) => {
            const label = res === '4k' ? '4K' : '1080p'
            const cost = finalCost(flags, provider, res)
            return (
              <button
                key={res}
                onClick={() => handleClick(res)}
                disabled={sending}
                title={`Genera el video final en ${label} a partir de este draft (se cobra como un video normal de ${label})${provider === 'apimart' ? '. APIMart guarda el draft 3 días.' : String(flags?.model || '').includes('Kling-v4.5-preview') ? '. MachGen guarda el draft 14 días.' : ''}`}
                className="btn-ghost text-xs flex-1 justify-center flex items-center gap-1.5 text-amber-600 hover:text-amber-700 dark:text-amber-300 dark:hover:text-amber-200 disabled:opacity-60"
              >
                {sending ? <Loader size={12} className="animate-spin" /> : <Sparkles size={12} />}
                {failedBefore ? 'Reintentar' : 'Generar'} final {label}
                {cost && cost.totalCredits > 0 && (
                  <span className="tabular-nums opacity-80">· {cost.totalCredits.toLocaleString()} créditos (${cost.totalDollars.toFixed(2)})</span>
                )}
              </button>
            )
          })}
        </div>
      )}
      {failedBefore && !error && <p className="mt-1 text-[10px] text-red-600 dark:text-red-400 text-center">El final anterior falló: {String(flags.draftFinalError)}</p>}
      {error && <p className="mt-1 text-[10px] text-red-600 dark:text-red-400 text-center">{error}</p>}
    </div>
  )
}

import { useState, useCallback, useEffect, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { X, ChevronLeft, ChevronRight, ChevronDown, Star, Copy, Check, AlertCircle, RotateCcw, Download, FolderOpen, Trash2, Loader, MoreHorizontal, Info, TextQuote, Tag } from 'lucide-react'
import { srcUrl, thumbUrl, posterUrl } from '../../services/file-url'
import { copyText, copyImage, copyImageFromUrl } from '../../lib/clipboard'
import { getAssetProvider } from '../../lib/models'
import { Button } from '../ui/button'
import { TagEditor } from '../ui/TagEditor'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { RetryGenerationButton } from '../ui/RetryGenerationButton'
import { ImageGeneration } from '../agents/image-generation'
import { ProviderLogo } from '../icons/ProviderLogos'
import { DraftFinalizeButton, isSeedanceDraft } from '../models/DraftFinalizeButton'
import { UpscaleVideoButton } from './UpscaleVideoButton'
import { AssetReferences, type ResolvedRef } from './AssetReferences'
import { LightboxVideo } from './LightboxVideo'
import { markAssetSeen } from '../../stores/workspace-store'

export interface AssetDetailAction {
  icon: LucideIcon
  label: string
  onClick: () => void
}

const TYPE_LABEL: Record<string, string> = { image: 'Imagen', video: 'Video', audio: 'Audio' }

function clampPan(containerRef: React.RefObject<HTMLDivElement | null>, imgRef: React.RefObject<HTMLImageElement | null>, px: number, py: number, z: number) {
  const c = containerRef.current
  const img = imgRef.current
  if (!c || !img) return { x: px, y: py }
  const sw = img.offsetWidth * z
  const sh = img.offsetHeight * z
  let cx = px, cy = py
  if (sw > c.clientWidth) {
    const lim = (sw - c.clientWidth) / 2
    cx = Math.max(-lim, Math.min(lim, px))
  }
  if (sh > c.clientHeight) {
    const lim = (sh - c.clientHeight) / 2
    cy = Math.max(-lim, Math.min(lim, py))
  }
  return { x: cx, y: cy }
}

/** xs circular copy button with a short check confirmation */
export function CopyButton({ value, title = 'Copiar' }: { value: string; title?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      title={copied ? 'Copiado' : title}
      aria-label={title}
      disabled={!value}
      onClick={async (e) => {
        e.stopPropagation()
        if (await copyText(value)) {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }
      }}
      className="shrink-0 text-ink-subtle hover:text-ink"
    >
      {copied ? <Check className="size-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="size-3" />}
    </Button>
  )
}

/** Labelled pill variant ("Copiar") for card headers */
function CopyLabelButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(value)) {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-pill bg-canvas border border-hairline px-2.5 py-1 text-meta font-emphasis text-ink hover:bg-surface-800 transition-colors"
    >
      {copied ? <Check size={12} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={12} />}
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  )
}

function formatSize(bytes?: number) {
  if (!bytes) return null
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 min-w-0 min-h-6">
      <dt className="text-meta text-ink-muted shrink-0">{label}</dt>
      <dd className="text-meta text-ink font-emphasis min-w-0 flex items-center justify-end gap-1">{children}</dd>
    </div>
  )
}

/** Overlay control on the black media stage (keeps white-on-black, per DESIGN.md media rule) */
const STAGE_BTN = 'size-9 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/75 hover:text-white hover:bg-black/70 transition-colors z-10'
/** Section card of the info panel */
const CARD = 'rounded-xl bg-surface-soft border border-hairline'
/** Square companion of a text-xs btn-secondary in the action rows */
const ICON_ACTION = 'shrink-0 size-[34px] rounded-pill bg-surface-900 hover:bg-surface-800 border border-hairline inline-flex items-center justify-center text-ink-muted hover:text-ink transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
const MENU_ITEM = 'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-ink hover:bg-surface-soft transition-colors'

/**
 * Lightbox for a generated asset (image / video / audio). Full-window black stage with the media
 * (zoom & pan for images, transport under the clip for videos) and a floating info panel on the
 * right: prompt + references, details, tags and the actions. Shared by Library, Image and Video pages.
 * Keys: ← → previous / next asset, Esc close (or reset zoom / leave a reference), Ctrl+C copy image;
 * on videos Space play/pause, M mute, F fullscreen.
 */
export function AssetDetailModal({
  asset, src, params, modelLabel, onClose, onPrev, onNext, onAssetChange, onToggleFavorite, onDelete,
  onRecreate, onCopyImage, copiedImage, actions = [], onDraftFinalQueued, onUpscaleQueued,
}: {
  asset: any
  /** Local path or URL of the media (not yet an asset:// URL) */
  src: string
  params: any
  modelLabel: string
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onAssetChange: (asset: any) => void
  onToggleFavorite: () => void
  onDelete: () => void
  onRecreate: () => void
  onCopyImage?: () => void
  copiedImage?: boolean
  /** Page-specific actions (Reference, Animar…) shown between the primary row and Delete */
  actions?: AssetDetailAction[]
  /** A draft's 1080p final was queued */
  onDraftFinalQueued?: () => void
  /** A video upscale was confirmed and queued; the modal closes right after (shows the Upscale dropdown on ready videos) */
  onUpscaleQueued?: () => void
}) {
  const [promptExpanded, setPromptExpanded] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'done'>('idle')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 })
  const zoomRef = useRef(1)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [refPreview, setRefPreview] = useState<ResolvedRef | null>(null)
  const refPreviewRef = useRef<ResolvedRef | null>(null)
  const [copiedRef, setCopiedRef] = useState(false)
  const canCopyRef = useRef(false)
  const onCopyImageRef = useRef(onCopyImage)
  const provider = getAssetProvider(asset)

  useEffect(() => { zoomRef.current = zoom }, [zoom])
  useEffect(() => { refPreviewRef.current = refPreview }, [refPreview])
  useEffect(() => {
    setZoom(1); setPan({ x: 0, y: 0 }); setPromptExpanded(false); setConfirmDelete(false); setRefPreview(null); setMenuOpen(false)
  }, [asset.id, src])

  // Opening a finished generation here is what counts as having seen it (also when it
  // finishes while open). Clears its "new" mark in the grids and the workspace selector.
  useEffect(() => {
    void markAssetSeen(asset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id, asset.localPath, asset.filePath, asset.seenAt])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'ArrowLeft' && onPrev) onPrev()
      if (e.key === 'ArrowRight' && onNext) onNext()
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C') && canCopyRef.current && !window.getSelection()?.toString()) {
        e.preventDefault()
        onCopyImageRef.current?.()
      }
      if (e.key === 'Escape') {
        // An open menu / dropdown takes the Escape for itself
        if (document.querySelector('[data-radix-popper-content-wrapper]')) return
        if (zoomRef.current > 1) { setZoom(1); setPan({ x: 0, y: 0 }); return }
        if (refPreviewRef.current) { setRefPreview(null); return }
        onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onPrev, onNext, onClose])

  const handleSaveAs = async () => {
    setSaveState('saving')
    try {
      const res = await (window as any).electronAPI?.assets.saveAs(asset.id)
      if (res?.ok) {
        setSaveState('done')
        setTimeout(() => setSaveState('idle'), 1500)
      } else {
        setSaveState('idle')
      }
    } catch (err) {
      console.error('Save as failed:', err)
      setSaveState('idle')
    }
  }

  const handleCopyRef = async () => {
    const ref = refPreview
    if (!ref?.src) return
    let ok = false
    // Library-backed refs go through IPC like "Copiar imagen" (asset:// fetches are cross-origin)
    if (ref.assetId) {
      try {
        const results = await (window as any).electronAPI?.assets.readBase64([ref.assetId])
        if (results?.[0]?.base64) ok = await copyImage(results[0].base64, results[0].mime || 'image/png')
      } catch (err) {
        console.warn('Copy reference via asset failed:', err)
      }
    }
    if (!ok) ok = await copyImageFromUrl(srcUrl(ref.src) || '')
    if (ok) {
      setCopiedRef(true)
      setTimeout(() => setCopiedRef(false), 1500)
    }
  }

  const handleWheel = useCallback((e: React.WheelEvent) => {
    const c = containerRef.current
    if (!c) return
    const rect = c.getBoundingClientRect()
    const relX = e.clientX - rect.left - rect.width / 2
    const relY = e.clientY - rect.top - rect.height / 2
    const delta = e.deltaY < 0 ? 0.1 : -0.1
    setZoom(prev => {
      const next = Math.min(4, Math.max(1, prev * (1 + delta)))
      if (next === prev) return prev
      if (next === 1) { setPan({ x: 0, y: 0 }); return next }
      const scale = next / prev
      setPan(p => clampPan(containerRef, imgRef, relX * (1 - scale) + p.x * scale, relY * (1 - scale) + p.y * scale, next))
      return next
    })
  }, [])

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoomRef.current <= 1) return
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY }
    setIsDragging(true)
  }, [])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.lastX
    const dy = e.clientY - dragRef.current.lastY
    dragRef.current.lastX = e.clientX
    dragRef.current.lastY = e.clientY
    if (dx === 0 && dy === 0) return
    setPan(prev => clampPan(containerRef, imgRef, prev.x + dx, prev.y + dy, zoomRef.current))
  }, [])

  const handleMouseUp = useCallback(() => {
    dragRef.current.active = false
    setIsDragging(false)
  }, [])

  const isImage = asset.type === 'image'
  const isVideo = asset.type === 'video'
  const isError = !!asset.filePath?.startsWith('__error__')
  const isLoading = !isError && (!src || (!asset.localPath && asset.modelUsed && asset.modelUsed !== 'import'))
  const isReady = !isError && !isLoading
  const canZoom = isImage && isReady && !refPreview
  const hasLocalFile = !!(asset.localPath || (asset.filePath && !asset.filePath.startsWith('__error__') && !asset.filePath.startsWith('http')))
  const prompt = asset.prompt || params.prompt || ''

  const genTime = params.generationTime || (params.generationTimeSeconds ? `${params.generationTimeSeconds}s` : (params.costTime ? `${params.costTime}s` : null))
  const specs: [string, React.ReactNode][] = ([
    ['Resolución', params.resolution || params.size],
    ['Aspect ratio', params.aspectRatio || params.aspect_ratio],
    ['Dimensiones', asset.width && asset.height ? `${asset.width}×${asset.height}` : null],
    ['Duración', params.duration != null ? `${params.duration}s` : null],
    ['FPS', params.fps],
    ['Tamaño', formatSize(asset.fileSize)],
    ['Tiempo gen.', genTime],
    ['Créditos', asset.creditsUsed > 0 ? Math.round(asset.creditsUsed).toLocaleString() : null],
  ] as [string, React.ReactNode][]).filter(([, v]) => v != null && v !== '')

  const refAction = actions.find(a => a.label === 'Referencia')
  const extraActions = actions.filter(a => a !== refAction)
  const promptIsLong = prompt.length > 240 || prompt.split('\n').length > 6
  const canCopyImage = isReady && isImage && !!onCopyImage
  canCopyRef.current = canCopyImage && !refPreview
  onCopyImageRef.current = onCopyImage
  // Soft blurred copy of the media behind the stage
  const backdrop = refPreview || !isReady ? undefined
    : isImage ? thumbUrl(src)
    : isVideo && !/^(https?:|data:)/.test(src) ? posterUrl(src)
    : undefined

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle de ${TYPE_LABEL[asset.type]?.toLowerCase() || 'asset'}`}
      // Opens under the window title bar, which stays visible and usable
      className="fixed inset-x-0 bottom-0 top-[--titlebar-height] z-50 flex bg-black overflow-hidden"
    >
      {backdrop && (
        <img src={backdrop} alt="" aria-hidden="true" draggable={false}
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-30 pointer-events-none select-none" />
      )}

      {/* Media stage */}
      <div
        ref={containerRef}
        className="group/stage flex-1 min-w-0 flex items-center justify-center relative overflow-hidden"
        onClick={(e) => { if (e.target === e.currentTarget && zoomRef.current <= 1) onClose() }}
        onWheel={canZoom ? handleWheel : undefined}
        onMouseDown={canZoom ? handleMouseDown : undefined}
        onMouseMove={canZoom ? handleMouseMove : undefined}
        onMouseUp={canZoom ? handleMouseUp : undefined}
        onMouseLeave={canZoom ? handleMouseUp : undefined}
      >
        {refPreview?.src ? (
          refPreview.kind === 'image' ? (
            <img src={srcUrl(refPreview.src)} alt={refPreview.label} className="max-w-full max-h-full object-contain select-none p-3" draggable={false} />
          ) : refPreview.kind === 'video' ? (
            <LightboxVideo key={refPreview.key} src={srcUrl(refPreview.src)} />
          ) : (
            <audio key={refPreview.key} controls src={srcUrl(refPreview.src)} className="w-full max-w-md px-4" autoPlay />
          )
        ) : isError ? (
          <div className="flex flex-col items-center gap-4 p-8 text-center max-w-lg">
            <span className="size-12 rounded-full bg-red-500/15 flex items-center justify-center text-red-400">
              <AlertCircle size={22} />
            </span>
            <div className="space-y-2">
              <p className="text-title text-white">Error en la generación</p>
              <p className="text-meta text-red-300/90 leading-relaxed font-mono bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 max-w-md">
                {asset.filePath.replace('__error__:', '') || 'No se pudo completar la generación'}
              </p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <RetryGenerationButton assetId={asset.id} variant="full" onRetried={onClose} />
              <button type="button" onClick={onRecreate}
                className="text-meta text-white/60 hover:text-white underline-offset-2 hover:underline">
                Editar y recrear en el composer
              </button>
            </div>
          </div>
        ) : isLoading ? (
          <div className="absolute inset-0">
            <ImageGeneration status="generating" size="fill" showStatus={false} className="w-full h-full" />
          </div>
        ) : isImage ? (
          <img
            ref={imgRef}
            src={srcUrl(src)}
            alt={prompt}
            className="max-w-full max-h-full object-contain select-none p-3"
            draggable={false}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
              cursor: zoom > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-in',
            }}
          />
        ) : isVideo ? (
          <LightboxVideo key={asset.id} src={srcUrl(src)} />
        ) : (
          <audio controls src={srcUrl(src)} className="w-full max-w-md px-4" autoPlay />
        )}

        {/* Previous / next: revealed on hover, arrows always work */}
        {onPrev && (
          <button onClick={(e) => { e.stopPropagation(); onPrev() }} title="Anterior (←)" aria-label="Anterior"
            className={`${STAGE_BTN} absolute left-4 top-1/2 -translate-y-1/2 opacity-0 group-hover/stage:opacity-100 focus-visible:opacity-100`}>
            <ChevronLeft size={18} />
          </button>
        )}
        {onNext && (
          <button onClick={(e) => { e.stopPropagation(); onNext() }} title="Siguiente (→)" aria-label="Siguiente"
            className={`${STAGE_BTN} absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover/stage:opacity-100 focus-visible:opacity-100`}>
            <ChevronRight size={18} />
          </button>
        )}

        {refPreview && (
          <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
            <div className="flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-pill pl-3 pr-1 py-1">
              <span className="text-meta font-emphasis text-white/80">Referencia · {refPreview.label}</span>
              <button onClick={(e) => { e.stopPropagation(); setRefPreview(null) }}
                className="text-meta text-white/70 hover:text-white hover:bg-white/10 rounded-pill px-2 py-0.5 transition-colors">
                Volver al resultado
              </button>
            </div>
            {refPreview.src && refPreview.kind === 'image' && (
              <button onClick={(e) => { e.stopPropagation(); handleCopyRef() }} title="Copiar referencia" aria-label="Copiar referencia"
                className={`${STAGE_BTN} !size-8 ${copiedRef ? '!text-emerald-400' : ''}`}>
                {copiedRef ? <Check size={14} /> : <Copy size={14} />}
              </button>
            )}
          </div>
        )}

        {zoom > 1 && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-pill pl-3 pr-1 py-1 z-10">
            <span className="text-meta font-emphasis text-white/80 tabular-nums">{Math.round(zoom * 100)}%</span>
            <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }) }}
              className="text-meta text-white/70 hover:text-white hover:bg-white/10 rounded-pill px-2 py-0.5 transition-colors">
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Info panel */}
      <aside className="relative w-[380px] flex-shrink-0 my-3 mr-3 rounded-2xl bg-canvas border border-hairline shadow-float flex flex-col min-h-0 overflow-hidden">
        {/* Header: model + type */}
        <header className="pl-4 pr-3 pt-3 pb-3 flex-shrink-0 flex items-center gap-3">
          <span className="size-10 shrink-0 rounded-full bg-surface-soft border border-hairline flex items-center justify-center" title={provider || undefined}>
            {provider ? <ProviderLogo provider={provider} size={18} /> : <Info size={16} className="text-ink-subtle" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-title text-ink truncate" title={modelLabel}>{modelLabel || '—'}</h2>
            <p className="text-meta text-ink-muted truncate">{TYPE_LABEL[asset.type] || 'Asset'}{provider ? ` · ${provider}` : ''}</p>
          </div>
          <button onClick={onClose} title="Cerrar (Esc)" aria-label="Cerrar" className="btn-icon shrink-0">
            <X size={15} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
          {/* Prompt + references */}
          <section className={`${CARD} p-3`}>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="eyebrow flex items-center gap-1.5"><TextQuote size={12} /> Prompt</p>
              {prompt && <CopyLabelButton value={prompt} />}
            </div>
            <div className="empty:hidden mb-2.5">
              <AssetReferences
                variant="strip"
                params={params}
                assetId={asset.id}
                activeKey={refPreview?.key}
                onSelect={(ref) => { setZoom(1); setPan({ x: 0, y: 0 }); setRefPreview(prev => prev?.key === ref.key ? null : ref) }}
              />
            </div>
            <p className={`text-body text-ink font-book leading-relaxed whitespace-pre-wrap break-words select-text ${promptExpanded || !promptIsLong ? '' : 'line-clamp-6'}`}>
              {prompt || '—'}
            </p>
            {promptIsLong && (
              <button type="button" onClick={() => setPromptExpanded(v => !v)} aria-expanded={promptExpanded}
                className="mt-2 inline-flex items-center gap-1 text-meta text-ink-muted hover:text-ink transition-colors">
                {promptExpanded ? 'Ver menos' : 'Ver todo'}
                <ChevronDown size={12} className={`transition-transform ${promptExpanded ? 'rotate-180' : ''}`} />
              </button>
            )}
          </section>

          {/* Details */}
          <section className={CARD}>
            <button type="button" onClick={() => setDetailsOpen(v => !v)} aria-expanded={detailsOpen}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-ink-subtle hover:text-ink transition-colors">
              <span className="eyebrow flex items-center gap-1.5"><Info size={12} /> Detalles</span>
              <ChevronDown size={13} className={`transition-transform ${detailsOpen ? 'rotate-180' : ''}`} />
            </button>
            {detailsOpen && (
              <dl className="px-3 pb-3 space-y-1">
                <Row label="Modelo"><span className="truncate" title={modelLabel}>{modelLabel || '—'}</span></Row>
                {specs.map(([label, value]) => <Row key={label} label={label}><span className="truncate tabular-nums">{value}</span></Row>)}
                <Row label="Creado"><span className="truncate">{asset.createdAt ? new Date(asset.createdAt).toLocaleString() : '—'}</span></Row>
                <Row label="ID">
                  <span className="font-mono font-normal text-ink-muted truncate select-all" title={asset.id}>{asset.id}</span>
                  <CopyButton value={asset.id} title="Copiar ID del asset" />
                </Row>
                <Row label="Task ID">
                  <span className="font-mono font-normal text-ink-muted truncate select-all" title={asset.taskId || undefined}>{asset.taskId || '—'}</span>
                  {asset.taskId && <CopyButton value={asset.taskId} title="Copiar Task ID" />}
                </Row>
              </dl>
            )}
          </section>

          {/* Tags */}
          <section className={`${CARD} p-3`}>
            <p className="eyebrow flex items-center gap-1.5 mb-2"><Tag size={12} /> Tags</p>
            <TagEditor
              tags={(asset.tags ? asset.tags.split(',').filter(Boolean) : []).map((t: string) => t.trim())}
              onChange={async (newTags) => {
                const api = (window as any).electronAPI
                if (!api?.assets?.updateTags) return
                const updated = await api.assets.updateTags(asset.id, newTags)
                if (updated) onAssetChange(updated)
              }}
            />
          </section>

          {isSeedanceDraft(asset, params) && (
            <section className={`${CARD} p-3`}>
              <p className="text-meta text-ink-muted mb-2">Draft 480p — revisa escena y movimiento, luego genera el final.</p>
              <DraftFinalizeButton
                key={asset.id}
                asset={asset}
                onOpenFinal={async (id) => { const a = await (window as any).electronAPI?.assets.get(id); if (a) onAssetChange(a) }}
                onQueued={onDraftFinalQueued}
              />
            </section>
          )}
        </div>

        {/* Actions */}
        <footer className="px-3 pt-3 pb-3 border-t border-hairline flex-shrink-0 space-y-2">
          <div className="flex gap-2">
            <button onClick={onRecreate} className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 text-xs">
              <RotateCcw size={13} /> Recrear
            </button>
            {refAction && (
              <button onClick={refAction.onClick} className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 text-xs">
                <refAction.icon size={13} /> {refAction.label}
              </button>
            )}
          </div>
          {extraActions.length > 0 && (
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(extraActions.length, 3)}, minmax(0, 1fr))` }}>
              {extraActions.map(({ icon: Icon, label, onClick }) => (
                <button key={label} onClick={onClick} title={label} className="btn-secondary !px-2 text-xs inline-flex items-center justify-center gap-1.5 min-w-0">
                  <Icon size={13} className="shrink-0" /> <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          )}
          {isVideo && isReady && onUpscaleQueued && (
            <UpscaleVideoButton asset={asset} src={src} params={params} onQueued={() => { onUpscaleQueued(); onClose() }} />
          )}
          {confirmDelete ? (
            <div className="flex items-center justify-between gap-2 h-[34px]">
              <span className="text-meta text-ink-muted pl-1">¿Eliminar este asset?</span>
              <div className="flex items-center gap-1">
                <button onClick={() => setConfirmDelete(false)} className="btn-ghost text-xs">Cancelar</button>
                <button autoFocus onClick={() => { onDelete(); setConfirmDelete(false) }}
                  className="px-3 py-1.5 rounded-pill bg-red-600 hover:bg-red-500 text-white text-xs font-emphasis transition-colors">
                  Eliminar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button onClick={handleSaveAs} disabled={saveState === 'saving' || !isReady} className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 text-xs">
                {saveState === 'done' ? <Check size={13} className="text-emerald-600 dark:text-emerald-400" /> : saveState === 'saving' ? <Loader size={13} className="animate-spin" /> : <Download size={13} />}
                {saveState === 'done' ? 'Guardado' : 'Guardar como'}
              </button>
              <button onClick={onToggleFavorite}
                title={asset.isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                aria-label={asset.isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                aria-pressed={!!asset.isFavorite}
                className={`${ICON_ACTION} ${asset.isFavorite ? '!text-amber-500' : 'hover:!text-amber-500'}`}>
                <Star size={14} fill={asset.isFavorite ? 'currentColor' : 'none'} />
              </button>
              {hasLocalFile && (
                <button onClick={() => (window as any).electronAPI?.assets.showInFolder(asset.id)}
                  title="Mostrar en carpeta" aria-label="Mostrar en carpeta" className={ICON_ACTION}>
                  <FolderOpen size={14} />
                </button>
              )}
              <Popover open={menuOpen} onOpenChange={setMenuOpen}>
                <PopoverTrigger asChild>
                  <button title="Más acciones" aria-label="Más acciones" className={ICON_ACTION}>
                    <MoreHorizontal size={15} />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="top" align="end" className="w-52 p-1.5">
                  <ul role="menu" className="space-y-0.5">
                    {canCopyImage && (
                      <li>
                        <button role="menuitem" className={MENU_ITEM} onClick={() => { onCopyImage?.(); setMenuOpen(false) }}>
                          {copiedImage ? <Check size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Copy size={13} className="shrink-0 text-ink-muted" />}
                          <span className="flex-1">Copiar imagen</span>
                          <kbd className="font-mono text-[10px] text-ink-subtle">Ctrl C</kbd>
                        </button>
                      </li>
                    )}
                    <li>
                      <button role="menuitem" className={MENU_ITEM} onClick={() => { void copyText(asset.id); setMenuOpen(false) }}>
                        <Copy size={13} className="shrink-0 text-ink-muted" /> Copiar ID
                      </button>
                    </li>
                    <li className="pt-1 mt-1 border-t border-hairline-soft">
                      <button role="menuitem" onClick={() => { setMenuOpen(false); setConfirmDelete(true) }}
                        className={`${MENU_ITEM} !text-red-600 dark:!text-red-400 hover:!bg-red-600/10`}>
                        <Trash2 size={13} className="shrink-0" /> Eliminar
                      </button>
                    </li>
                  </ul>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </footer>
      </aside>
    </div>
  )
}

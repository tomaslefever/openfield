import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'

/**
 * GPT Image 2.6 (KIE) options. Flare / Sunburst take every field; Economy only background and,
 * without references, PNG or GIF (docs.kie.ai/market/gpt/gpt-image-2-6-*). Defaults match KIE's.
 * Mask / markup are a role on one attached image (its refType), set from the "More" panel.
 * "apimart": GPT Image 2.6 Flare / Sunburst on APIMart, whose builder (apimart-queue.ts) maps only
 * quality (low…max, default high), complexity and moderation.
 */

export type Gpt26Variant = 'full' | 'economy' | 'apimart'

export interface Gpt26Opts {
  quality: string
  outputFormat: string
  background: string
  complexity: string
  moderation: string
  /** '' = not sent */
  outputCompression: string
  /** '' = KIE default (9 / auto) */
  frameCount: string
  /** '' = KIE default (200 ms / auto) */
  frameDurationMs: string
  svgModel: string
}

export const DEFAULT_GPT26_OPTS: Gpt26Opts = {
  quality: 'medium',
  outputFormat: 'png',
  background: 'auto',
  complexity: 'high',
  moderation: 'low',
  outputCompression: '',
  frameCount: '',
  frameDurationMs: '',
  svgModel: 'gpt-5.6-luna',
}

/** APIMart defaults: high quality (what it always sent before), APIMart's own complexity / moderation */
export const DEFAULT_GPT26_APIMART_OPTS: Gpt26Opts = { ...DEFAULT_GPT26_OPTS, quality: 'high' }

export type Gpt26RefRole = 'mask' | 'markup'

const QUALITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'XHigh' },
  { value: 'max', label: 'Max' },
  { value: 'auto', label: 'Auto' },
]
/** APIMart without "auto": it reserves funds at max and quality varies run to run */
const APIMART_QUALITIES = QUALITIES.filter(q => q.value !== 'auto')
const SVG_MODELS = ['gpt-5.6-luna', 'gpt-5.6-terra', 'gpt-6-sol']
const FULL_FRAME_COUNTS = Array.from({ length: 15 }, (_, i) => String(i + 2))
const ECONOMY_FRAME_COUNTS = ['4', '9', '16', '25', '36', '64']

/** Output formats a variant accepts */
export function gpt26Formats(variant: Gpt26Variant, hasImageRefs: boolean): string[] {
  if (variant === 'economy') return hasImageRefs ? ['png'] : ['png', 'gif']
  return ['png', 'jpeg', 'webp', 'gif', 'svg']
}

/** Formats that keep a transparent background (image-to-image pages add GIF) */
function transparentFormats(hasImageRefs: boolean): string[] {
  return hasImageRefs ? ['png', 'webp', 'gif'] : ['png', 'webp']
}

/** Payload fields for the chosen options: only those the variant and format accept */
export function gpt26Payload(opts: Gpt26Opts, variant: Gpt26Variant, hasImageRefs: boolean): Record<string, any> {
  if (variant === 'apimart') {
    const out: Record<string, any> = {
      quality: APIMART_QUALITIES.some(q => q.value === opts.quality) ? opts.quality : 'high',
      complexity: ['low', 'medium', 'high'].includes(opts.complexity) ? opts.complexity : 'high',
    }
    if (opts.moderation !== DEFAULT_GPT26_OPTS.moderation) out.moderation = opts.moderation
    return out
  }
  const formats = gpt26Formats(variant, hasImageRefs)
  const format = formats.includes(opts.outputFormat) ? opts.outputFormat : 'png'
  const background = opts.background === 'transparent' && !transparentFormats(hasImageRefs).includes(format) ? 'auto' : opts.background
  const out: Record<string, any> = { outputFormat: format, background }
  if (variant === 'full') {
    out.quality = opts.quality
    if (opts.complexity !== DEFAULT_GPT26_OPTS.complexity) out.complexity = opts.complexity
    if (opts.moderation !== DEFAULT_GPT26_OPTS.moderation) out.moderation = opts.moderation
    if ((format === 'jpeg' || format === 'webp') && opts.outputCompression !== '') out.outputCompression = Number(opts.outputCompression)
    if (format === 'svg') out.svgModel = opts.svgModel
  }
  if (format === 'gif') {
    if (opts.frameCount) out.frameCount = variant === 'economy' ? opts.frameCount : Number(opts.frameCount)
    if (opts.frameDurationMs) out.frameDurationMs = Number(opts.frameDurationMs)
  }
  return out
}

/** Options restored from a stored payload (Recreate) */
export function gpt26OptsFromParams(p: Record<string, any>): Partial<Gpt26Opts> {
  const out: Partial<Gpt26Opts> = {}
  if (QUALITIES.some(q => q.value === p.quality)) out.quality = p.quality
  if (typeof p.outputFormat === 'string') out.outputFormat = p.outputFormat === 'jpg' ? 'jpeg' : p.outputFormat
  if (['auto', 'opaque', 'transparent'].includes(p.background)) out.background = p.background
  if (['low', 'medium', 'high'].includes(p.complexity)) out.complexity = p.complexity
  if (['auto', 'low'].includes(p.moderation)) out.moderation = p.moderation
  if (p.outputCompression != null && p.outputCompression !== '') out.outputCompression = String(p.outputCompression)
  if (p.frameCount != null && p.frameCount !== '') out.frameCount = String(p.frameCount)
  if (p.frameDurationMs != null && p.frameDurationMs !== '') out.frameDurationMs = String(p.frameDurationMs)
  if (SVG_MODELS.includes(p.svgModel)) out.svgModel = p.svgModel
  return out
}

const PILL = 'flex items-center gap-1.5 h-7 pl-2.5 pr-1.5 rounded-pill text-[11px] border bg-surface-900/90 border-surface-700/80 text-surface-300 shadow-sm'
const SELECT = 'bg-transparent text-surface-100 outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50'
const OPTION = 'bg-surface-900'

interface Props {
  variant: Gpt26Variant
  value: Gpt26Opts
  onChange: (next: Gpt26Opts) => void
  /** Image references attached (the edit variant runs) */
  imageRefCount: number
  /** Current mask / markup: 1-based image ordinal and role */
  refRole: { image: number; role: Gpt26RefRole } | null
  onRefRoleChange: (next: { image: number; role: Gpt26RefRole } | null) => void
}

export function Gpt26Controls({ variant, value, onChange, imageRefCount, refRole, onRefRoleChange }: Props) {
  const hasImageRefs = imageRefCount > 0
  const formats = gpt26Formats(variant, hasImageRefs)
  const format = formats.includes(value.outputFormat) ? value.outputFormat : 'png'
  const transparentOk = transparentFormats(hasImageRefs).includes(format)
  const background = value.background === 'transparent' && !transparentOk ? 'auto' : value.background
  const set = (patch: Partial<Gpt26Opts>) => onChange({ ...value, ...patch })

  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!moreOpen) return
    const close = (e: MouseEvent) => { if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [moreOpen])

  // APIMart: only quality and complexity (its builder maps nothing else)
  if (variant === 'apimart') {
    return (
      <>
        <label
          className={PILL}
          title="Calidad (APIMart). Cobra por tokens: el precio mostrado es un estimado que sube con la calidad (Max ≈ 4× High)"
        >
          <span className="text-surface-500">Calidad</span>
          <select value={value.quality} onChange={(e) => set({ quality: e.target.value })} className={SELECT}>
            {APIMART_QUALITIES.map(q => <option key={q.value} value={q.value} className={OPTION}>{q.label}</option>)}
          </select>
        </label>
        <label className={PILL} title="Complejidad (esfuerzo): cuánto planifica el modelo antes de dibujar. No cobra extra">
          <span className="text-surface-500">Complejidad</span>
          <select value={value.complexity} onChange={(e) => set({ complexity: e.target.value })} className={SELECT}>
            <option value="high" className={OPTION}>High</option>
            <option value="medium" className={OPTION}>Medium</option>
            <option value="low" className={OPTION}>Low</option>
          </select>
        </label>
      </>
    )
  }

  // Mask / markup need a base image (Image 1) plus the tagged one; not with GIF / SVG for the mask
  const canRole = variant === 'full' && imageRefCount >= 2
  const roleChoices: { key: string; label: string }[] = []
  if (canRole) {
    for (let n = 2; n <= imageRefCount; n++) {
      if (format !== 'gif' && format !== 'svg') roleChoices.push({ key: `mask:${n}`, label: `Image ${n} como máscara` })
      roleChoices.push({ key: `markup:${n}`, label: `Image ${n} como markup` })
    }
  }
  const roleKey = refRole ? `${refRole.role}:${refRole.image}` : ''
  const hasMore = variant === 'full'
  const moreActive = value.complexity !== DEFAULT_GPT26_OPTS.complexity || value.moderation !== DEFAULT_GPT26_OPTS.moderation || !!refRole

  return (
    <>
      {variant === 'full' && (
        <label
          className={PILL}
          title="Calidad. Cobra por tokens: el precio mostrado es un estimado que sube con la calidad (Max ≈ 4× High)"
        >
          <span className="text-surface-500">Calidad</span>
          <select value={value.quality} onChange={(e) => set({ quality: e.target.value })} className={SELECT}>
            {QUALITIES.map(q => <option key={q.value} value={q.value} className={OPTION}>{q.label}</option>)}
          </select>
        </label>
      )}

      <label
        className={PILL}
        title={formats.length === 1
          ? 'Economy con imágenes de referencia solo genera PNG'
          : 'Formato de salida. GIF = animación por fotogramas; SVG = vector escrito por un modelo de texto (cobra también sus tokens)'}
      >
        <span className="text-surface-500">Formato</span>
        <select
          value={format}
          disabled={formats.length === 1}
          onChange={(e) => {
            const next = e.target.value
            // Transparency only survives on some formats
            const keepBg = value.background !== 'transparent' || transparentFormats(hasImageRefs).includes(next)
            set({ outputFormat: next, ...(keepBg ? {} : { background: 'auto' }) })
            if ((next === 'gif' || next === 'svg') && refRole?.role === 'mask') onRefRoleChange(null)
          }}
          className={SELECT}
        >
          {formats.map(f => <option key={f} value={f} className={OPTION}>{f.toUpperCase()}</option>)}
        </select>
      </label>

      <label className={PILL} title={`Fondo. Transparente solo con ${transparentFormats(hasImageRefs).map(f => f.toUpperCase()).join(', ')}`}>
        <span className="text-surface-500">Fondo</span>
        <select value={background} onChange={(e) => set({ background: e.target.value })} className={SELECT}>
          <option value="auto" className={OPTION}>Auto</option>
          <option value="opaque" className={OPTION}>Opaco</option>
          <option value="transparent" disabled={!transparentOk} className={OPTION}>Transparente</option>
        </select>
      </label>

      {format === 'gif' && (
        <>
          <label className={PILL} title={variant === 'economy' ? 'Fotogramas del GIF (por defecto: auto)' : 'Fotogramas del GIF, 2–16 (por defecto 9)'}>
            <span className="text-surface-500">Frames</span>
            <select value={value.frameCount} onChange={(e) => set({ frameCount: e.target.value })} className={SELECT}>
              <option value="" className={OPTION}>{variant === 'economy' ? 'Auto' : '9'}</option>
              {(variant === 'economy' ? ECONOMY_FRAME_COUNTS : FULL_FRAME_COUNTS.filter(n => n !== '9')).map(n => (
                <option key={n} value={n} className={OPTION}>{n}</option>
              ))}
            </select>
          </label>
          <label className={PILL} title="Duración de cada fotograma en ms (20–2000, se redondea a 10). Vacío = por defecto">
            <span className="text-surface-500">ms</span>
            <input
              type="number"
              min={20}
              max={2000}
              step={10}
              value={value.frameDurationMs}
              placeholder={variant === 'economy' ? 'auto' : '200'}
              onChange={(e) => set({ frameDurationMs: e.target.value })}
              onBlur={(e) => {
                if (e.target.value === '') return
                const n = Math.min(2000, Math.max(20, Math.round(Number(e.target.value) / 10) * 10))
                set({ frameDurationMs: Number.isFinite(n) ? String(n) : '' })
              }}
              className="w-12 bg-transparent text-surface-100 outline-none placeholder:text-surface-600"
            />
          </label>
        </>
      )}

      {variant === 'full' && format === 'svg' && (
        <label className={PILL} title="Modelo de texto que escribe el SVG (se cobra aparte por tokens)">
          <span className="text-surface-500">SVG</span>
          <select value={value.svgModel} onChange={(e) => set({ svgModel: e.target.value })} className={SELECT}>
            {SVG_MODELS.map(m => <option key={m} value={m} className={OPTION}>{m}</option>)}
          </select>
        </label>
      )}

      {variant === 'full' && (format === 'jpeg' || format === 'webp') && (
        <label className={PILL} title="Compresión 0–100. Vacío = la del modelo">
          <span className="text-surface-500">Compresión</span>
          <input
            type="number"
            min={0}
            max={100}
            value={value.outputCompression}
            placeholder="auto"
            onChange={(e) => set({ outputCompression: e.target.value })}
            onBlur={(e) => {
              if (e.target.value === '') return
              const n = Math.min(100, Math.max(0, Math.round(Number(e.target.value))))
              set({ outputCompression: Number.isFinite(n) ? String(n) : '' })
            }}
            className="w-10 bg-transparent text-surface-100 outline-none placeholder:text-surface-600"
          />
        </label>
      )}

      {hasMore && (
        <div className="relative" ref={moreRef}>
          <button
            type="button"
            onClick={() => setMoreOpen(o => !o)}
            title="Más opciones de GPT Image 2.6: complejidad, moderación, máscara o markup"
            className={`flex items-center gap-1 h-7 px-2.5 py-1 rounded-pill text-[11px] font-medium border transition-all shadow-sm ${
              moreActive
                ? 'bg-accent-600 text-on-accent border-accent-500'
                : 'bg-surface-900/90 hover:bg-surface-800/90 border-surface-700/80 hover:border-surface-600 text-surface-300 hover:text-surface-100'
            }`}
          >
            <SlidersHorizontal size={11} /> Más
          </button>
          {moreOpen && (
            <div className="absolute bottom-full mb-2 left-0 z-50 w-64 popover-surface rounded-xl p-3 flex flex-col gap-2.5 text-[11px] text-surface-300">
              <label className="flex items-center justify-between gap-2" title="Cuánto planifica el modelo antes de dibujar">
                <span>Complejidad</span>
                <select value={value.complexity} onChange={(e) => set({ complexity: e.target.value })} className="bg-surface-900 border border-surface-700 rounded-md px-1.5 py-1 text-surface-100 outline-none">
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
              <label className="flex items-center justify-between gap-2" title="Nivel de moderación de contenido">
                <span>Moderación</span>
                <select value={value.moderation} onChange={(e) => set({ moderation: e.target.value })} className="bg-surface-900 border border-surface-700 rounded-md px-1.5 py-1 text-surface-100 outline-none">
                  <option value="low">Low</option>
                  <option value="auto">Auto</option>
                </select>
              </label>
              <div className="h-px bg-surface-700/60" />
              <label className="flex flex-col gap-1" title="La máscara (PNG con transparencia) marca la zona a editar de la Image 1; el markup es un PNG transparente con indicaciones dibujadas encima de la Image 1">
                <span>Máscara / markup</span>
                <select
                  value={roleKey}
                  disabled={!canRole}
                  onChange={(e) => {
                    if (!e.target.value) return onRefRoleChange(null)
                    const [role, n] = e.target.value.split(':')
                    onRefRoleChange({ role: role as Gpt26RefRole, image: Number(n) })
                  }}
                  className="bg-surface-900 border border-surface-700 rounded-md px-1.5 py-1 text-surface-100 outline-none disabled:opacity-50"
                >
                  <option value="">Ninguno</option>
                  {roleChoices.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
                {!canRole && (
                  <span className="text-surface-500 leading-snug">Adjunta la imagen a editar (Image 1) y luego la máscara o el markup.</span>
                )}
              </label>
            </div>
          )}
        </div>
      )}
    </>
  )
}

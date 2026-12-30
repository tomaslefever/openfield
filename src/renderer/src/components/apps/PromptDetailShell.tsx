import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ChevronDown, Copy, Check } from 'lucide-react'
import { copyText } from '../../lib/clipboard'

/** Overlay control on the black media stage (white on black, like the asset lightbox) */
export const STAGE_BTN = 'size-9 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/75 hover:text-white hover:bg-black/70 transition-colors z-10'
/** Section card of the info panel */
export const CARD = 'rounded-xl bg-surface-soft border border-hairline'
/** Square companion of a text-xs button in the action rows */
export const ICON_ACTION = 'shrink-0 size-[34px] rounded-pill bg-surface-900 hover:bg-surface-800 border border-hairline inline-flex items-center justify-center text-ink-muted hover:text-ink transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

/** "Copiar" pill for card headers */
export function CopyPill({ value, label = 'Copiar' }: { value: string; label?: string }) {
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
      {copied ? 'Copiado' : label}
    </button>
  )
}

/** A card of the panel that opens and closes from its header */
export function CollapsibleCard({ icon, title, count, defaultOpen = false, children }: {
  icon: ReactNode
  title: string
  count?: number
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={CARD}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-ink-subtle hover:text-ink transition-colors">
        <span className="eyebrow flex items-center gap-1.5">{icon} {title}{count != null ? ` · ${count}` : ''}</span>
        <ChevronDown size={13} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>
  )
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 min-w-0 min-h-6">
      <dt className="text-meta text-ink-muted shrink-0">{label}</dt>
      <dd className="text-meta text-ink font-emphasis min-w-0 text-right">{children}</dd>
    </div>
  )
}

/** The image or clip on the stage */
export function StageMedia({ src, type, alt }: { src: string; type: 'image' | 'video'; alt: string }) {
  return type === 'video' ? (
    <video key={src} src={src} controls autoPlay loop muted playsInline className="max-w-full max-h-full object-contain p-3" />
  ) : (
    <img key={src} src={src} alt={alt} referrerPolicy="no-referrer" draggable={false} className="max-w-full max-h-full object-contain select-none p-3" />
  )
}

/**
 * Frame of a prompt's detail view, the same one the Playground uses for a generated asset: a black
 * stage with the media over a blurred copy of itself, and a floating panel on the right.
 * Keys: ← → previous / next prompt, Esc close.
 */
export function PromptDetailShell({ label, backdrop, stage, overlay, onClose, onPrev, onNext, stageProps, children }: {
  /** Accessible name of the dialog */
  label: string
  /** Image blurred behind the stage */
  backdrop?: string
  stage: ReactNode
  /** Extra controls placed over the stage (credit, counters) */
  overlay?: ReactNode
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  /** Drag and drop handlers for views that accept files */
  stageProps?: React.HTMLAttributes<HTMLDivElement>
  children: ReactNode
}) {
  const handlers = useRef({ onClose, onPrev, onNext })
  handlers.current = { onClose, onPrev, onNext }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
      if (e.key === 'Escape') {
        // An open menu, dropdown or picker takes the Escape for itself
        if (document.querySelector('[data-radix-popper-content-wrapper], [data-prompt-picker]')) return
        if (typing) { t?.blur(); return }
        handlers.current.onClose()
      } else if (!typing && e.key === 'ArrowLeft') handlers.current.onPrev?.()
      else if (!typing && e.key === 'ArrowRight') handlers.current.onNext?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      // Opens under the window title bar, which stays visible and usable
      className="fixed inset-x-0 bottom-0 top-[--titlebar-height] z-50 flex bg-black overflow-hidden"
    >
      {backdrop && (
        <img src={backdrop} alt="" aria-hidden="true" draggable={false} referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-30 pointer-events-none select-none" />
      )}

      <div
        {...stageProps}
        className="group/stage flex-1 min-w-0 flex items-center justify-center relative overflow-hidden"
        onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      >
        {stage}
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
        {overlay}
      </div>

      <aside className="relative w-[380px] flex-shrink-0 my-3 mr-3 rounded-2xl bg-canvas border border-hairline shadow-float flex flex-col min-h-0 overflow-hidden">
        {children}
      </aside>
    </div>
  )
}

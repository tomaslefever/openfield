import { useEffect, useMemo, useState } from 'react'
import { X, Image as ImageIcon, Video, Sparkles, Copy, Check, Library, TextQuote, Braces, ListChecks, Info, ExternalLink } from 'lucide-react'
import type { BuiltinTemplate, PromptTaxonomy } from '../../stores/prompt-library-store'
import { builtinViewerImages } from '../../lib/prompt-references'
import { copyText } from '../../lib/clipboard'
import { PromptDetailShell, StageMedia, CopyPill, CollapsibleCard, DetailRow, CARD } from './PromptDetailShell'

const VARIABLE_RE = /(\{\{\s*[a-zA-Z][a-zA-Z0-9_]*\s*\}\})/g

/** The template with its {{variables}} set apart from the fixed wording */
export function TemplateText({ text }: { text: string }) {
  return (
    <>
      {text.split(VARIABLE_RE).map((part, i) =>
        part.startsWith('{{')
          ? <span key={i} className="font-mono text-[12px] text-ink bg-ink/[0.08] rounded px-1 py-px">{part}</span>
          : <span key={i}>{part}</span>
      )}
    </>
  )
}

/**
 * Detail of one of Openfield's templates: its reference on the stage and, in the panel, the
 * description, the whole prompt, its variables and guidance, and the Use / Copy / Save actions.
 */
export function TemplateDetailModal({ template, taxonomy, categoryLabel, onClose, onPrev, onNext, onUse, onSave }: {
  template: BuiltinTemplate
  taxonomy: PromptTaxonomy | null
  categoryLabel: string
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onUse: () => void
  /** Saves an editable copy in the user's own prompts */
  onSave: () => void
}) {
  const images = useMemo(() => builtinViewerImages(template.references), [template.references])
  const [index, setIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  useEffect(() => { setIndex(0); setCopied(false) }, [template.id])
  const current = images[Math.min(index, images.length - 1)]
  const kindLabel = template.kind === 'video' ? 'Video' : 'Imagen'
  const KindIcon = template.kind === 'video' ? Video : ImageIcon
  // Third-party references keep their credit and license next to the image
  const credited = current && current.credit && current.credit !== 'Openfield' ? current : null

  const modelLabels = template.models.map((m) => taxonomy?.models[m]?.label || m)
  const typeLabels = template.types.map((t) => taxonomy?.types[t] || t)
  // "2026-12-28" → "diciembre de 2026"
  const added = template.addedAt && /^\d{4}-\d{2}/.test(template.addedAt)
    ? new Date(`${template.addedAt.slice(0, 7)}-15T12:00:00`).toLocaleDateString('es', { month: 'long', year: 'numeric' })
    : null

  return (
    <PromptDetailShell
      label={`Plantilla ${template.name}`}
      backdrop={current?.type === 'image' ? current.src : undefined}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      stage={current
        ? <StageMedia src={current.src} type={current.type} alt={current.caption || template.name} />
        : <KindIcon size={40} strokeWidth={1.25} className="text-white/30" />}
      overlay={credited && (
        <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded-pill pl-3 pr-1.5 py-1 text-meta text-white/80">
          <span>{credited.credit}{credited.license ? ` · ${credited.license}` : ''}</span>
          {credited.sourceUrl && (
            <a href={credited.sourceUrl} target="_blank" rel="noreferrer" title="Ver la fuente"
              className="inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-white/70 hover:text-white hover:bg-white/10 transition-colors">
              <ExternalLink size={11} /> Fuente
            </a>
          )}
        </div>
      )}
    >
      <header className="pl-4 pr-3 pt-3 pb-3 flex-shrink-0 flex items-start gap-3">
        <span className="size-10 shrink-0 rounded-full bg-surface-soft border border-hairline flex items-center justify-center text-ink-muted">
          <KindIcon size={17} />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-title text-ink text-balance line-clamp-3">{template.name}</h2>
          <p className="text-meta text-ink-muted truncate mt-0.5">{kindLabel} · {categoryLabel}</p>
        </div>
        <button onClick={onClose} title="Cerrar (Esc)" aria-label="Cerrar" className="btn-icon shrink-0">
          <X size={15} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        {template.description && (
          <p className="px-1 text-body text-ink-muted font-book leading-relaxed">{template.description}</p>
        )}

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto px-1 pb-0.5" role="tablist" aria-label="Referencias">
            {images.map((img, i) => (
              <button key={img.src} role="tab" aria-selected={i === index} onClick={() => setIndex(i)} title={img.caption}
                className={`shrink-0 size-14 rounded-lg overflow-hidden border transition-colors ${i === index ? 'border-ink' : 'border-hairline hover:border-ink-subtle'}`}>
                {img.type === 'video'
                  ? <video src={img.src} muted playsInline preload="metadata" className="size-full object-cover" />
                  : <img src={img.src} alt="" referrerPolicy="no-referrer" loading="lazy" className="size-full object-cover" />}
              </button>
            ))}
          </div>
        )}

        <section className={`${CARD} p-3`}>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <p className="eyebrow flex items-center gap-1.5"><TextQuote size={12} /> Prompt</p>
            <CopyPill value={template.prompt} />
          </div>
          <p className="text-body text-ink font-book leading-relaxed whitespace-pre-wrap break-words select-text">
            <TemplateText text={template.prompt} />
          </p>
        </section>

        {template.variables.length > 0 && (
          <CollapsibleCard icon={<Braces size={12} />} title="Variables" count={template.variables.length}>
            <dl className="space-y-2.5">
              {template.variables.map((v) => (
                <div key={v.name}>
                  <dt className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[12px] text-ink bg-ink/[0.08] rounded px-1 py-px">{`{{${v.name}}}`}</span>
                    {v.optional && <span className="text-meta text-ink-subtle">opcional</span>}
                  </dt>
                  {v.description && <dd className="mt-1 text-meta text-ink-muted leading-relaxed">{v.description}</dd>}
                  {v.example && <dd className="mt-0.5 text-meta text-ink leading-relaxed break-words">Ej.: {v.example}</dd>}
                </div>
              ))}
            </dl>
          </CollapsibleCard>
        )}

        {template.guidance.length > 0 && (
          <CollapsibleCard icon={<ListChecks size={12} />} title="Cómo usarlo" count={template.guidance.length}>
            <ul className="list-disc pl-4 space-y-1.5 text-meta text-ink-muted leading-relaxed marker:text-ink-subtle">
              {template.guidance.map((g, i) => <li key={i}>{g}</li>)}
            </ul>
          </CollapsibleCard>
        )}

        <CollapsibleCard icon={<Info size={12} />} title="Detalles" defaultOpen>
          <dl className="space-y-1">
            <DetailRow label="Tipo">{kindLabel}</DetailRow>
            <DetailRow label="Categoría">{categoryLabel}</DetailRow>
            {template.aspectRatios.length > 0 && <DetailRow label="Formatos"><span className="tabular-nums">{template.aspectRatios.join(' · ')}</span></DetailRow>}
            {template.durationSeconds ? <DetailRow label="Duración"><span className="tabular-nums">{template.durationSeconds} s</span></DetailRow> : null}
            {modelLabels.length > 0 && <DetailRow label="Modelos">{modelLabels.join(' · ')}</DetailRow>}
            {typeLabels.length > 0 && <DetailRow label="Sirve para">{typeLabels.join(' · ')}</DetailRow>}
            {added && <DetailRow label="Agregada">{added}</DetailRow>}
          </dl>
        </CollapsibleCard>
      </div>

      <footer className="px-3 pt-3 pb-3 border-t border-hairline flex-shrink-0 space-y-2">
        <div className="flex gap-2">
          <button onClick={onUse} className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 text-xs">
            <Sparkles size={13} /> Usar
          </button>
          <button
            onClick={async () => {
              if (await copyText(template.prompt)) {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }
            }}
            className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 text-xs"
          >
            {copied ? <Check size={13} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={13} />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        <button onClick={onSave} title="Guarda una copia editable en Mis prompts"
          className="btn-secondary w-full inline-flex items-center justify-center gap-1.5 text-xs">
          <Library size={13} /> Guardar en mis prompts
        </button>
      </footer>
    </PromptDetailShell>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { X, Image as ImageIcon, Video, Sparkles, Save, Trash2, Upload, Library, TextQuote, Tag, Info, Images } from 'lucide-react'
import type { PromptEntry, PromptReference } from '../../stores/prompt-library-store'
import { ImageLibraryPicker } from '../ImageLibraryPicker'
import { PromptDetailShell, StageMedia, CopyPill, CARD, ICON_ACTION } from './PromptDetailShell'

const refSrc = (r: PromptReference) => `data:${r.mime};base64,${r.base64}`

function readFileAsReference(file: File): Promise<PromptReference> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({
      id: crypto.randomUUID(),
      base64: String(reader.result).split(',')[1],
      mime: file.type,
      type: file.type.startsWith('video/') ? 'video' : 'image',
      name: file.name,
    })
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

const isMedia = (file: File) => file.type.startsWith('image/') || file.type.startsWith('video/')

/**
 * One of the user's own prompts, in the same frame as a template: the reference on the stage and
 * the editable prompt in the panel. Files can be dropped on the stage or pasted with Ctrl+V.
 */
export function PromptEntryModal({ entry, onClose, onPrev, onNext, onUpdate, onDelete, onUse }: {
  entry: PromptEntry
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onUpdate: (id: string, updates: Partial<PromptEntry>) => void
  onDelete: (id: string) => void
  /** Sends the prompt, as edited, to the composer */
  onUse: (draft: { prompt: string; kind: 'image' | 'video'; references: PromptReference[] }) => void
}) {
  const [name, setName] = useState(entry.name)
  const [prompt, setPrompt] = useState(entry.prompt)
  const [kind, setKind] = useState(entry.kind)
  const [tags, setTags] = useState(entry.tags.join(', '))
  const [description, setDescription] = useState(entry.description || '')
  const [refs, setRefs] = useState<PromptReference[]>(entry.references)
  const [index, setIndex] = useState(0)
  const [dragOver, setDragOver] = useState(false)
  const [showPicker, setShowPicker] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // Another prompt was opened with the arrows: start from what is saved
  useEffect(() => {
    setName(entry.name); setPrompt(entry.prompt); setKind(entry.kind); setTags(entry.tags.join(', '))
    setDescription(entry.description || ''); setRefs(entry.references); setIndex(0); setConfirmDelete(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id])

  const addFiles = useCallback(async (files: File[]) => {
    const added = await Promise.all(files.filter(isMedia).map(readFileAsReference))
    if (added.length) setRefs((prev) => [...prev, ...added])
  }, [])

  // Paste an image from the clipboard (outside the text fields)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable="true"]')) return
      const file = Array.from(e.clipboardData?.items || []).find((it) => it.type.startsWith('image/'))?.getAsFile()
      if (!file) return
      e.preventDefault()
      void addFiles([file])
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [addFiles])

  const dirty =
    prompt.trim() !== entry.prompt ||
    name.trim() !== entry.name ||
    kind !== entry.kind ||
    tags.trim() !== entry.tags.join(', ') ||
    description.trim() !== (entry.description || '') ||
    refs.length !== entry.references.length ||
    refs.some((r, i) => r.id !== entry.references[i].id)

  const save = () => onUpdate(entry.id, {
    name: name.trim() || entry.name,
    prompt: prompt.trim(),
    kind,
    tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
    description: description.trim(),
    references: refs,
  })

  const handleLibrarySelect = async (assetOrAssets: any | any[]) => {
    setShowPicker(false)
    const assets = Array.isArray(assetOrAssets) ? assetOrAssets : [assetOrAssets]
    if (!assets.length) return
    const res = await (window as any).electronAPI?.assets.readBase64(assets.map((a: any) => a.id))
    if (!Array.isArray(res)) return
    const added: PromptReference[] = []
    res.forEach((r: any, i: number) => {
      if (!r?.base64) return
      const a = assets[i]
      added.push({
        id: crypto.randomUUID(),
        base64: r.base64,
        mime: r.mime || (a?.type === 'video' ? 'video/mp4' : 'image/png'),
        type: a?.type === 'video' ? 'video' : 'image',
        name: a?.fileName || a?.file_name || a?.prompt || 'library asset',
      })
    })
    if (added.length) setRefs((prev) => [...prev, ...added])
  }

  const current = refs[Math.min(index, refs.length - 1)]
  const KindIcon = kind === 'video' ? Video : ImageIcon
  const FIELD = 'w-full bg-canvas border border-hairline rounded-lg px-2.5 py-2 text-body text-ink placeholder-ink-subtle focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/40 transition-colors'

  return (
    <PromptDetailShell
      label={`Prompt ${entry.name}`}
      backdrop={current?.type === 'image' ? refSrc(current) : undefined}
      onClose={onClose}
      onPrev={onPrev}
      onNext={onNext}
      stageProps={{
        onDragOver: (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setDragOver(true) } },
        onDragLeave: () => setDragOver(false),
        onDrop: (e) => { e.preventDefault(); setDragOver(false); void addFiles(Array.from(e.dataTransfer?.files || [])) },
      }}
      stage={current ? (
        <StageMedia src={refSrc(current)} type={current.type} alt={current.name} />
      ) : (
        <div className="flex flex-col items-center gap-3 text-center px-8">
          <KindIcon size={40} strokeWidth={1.25} className="text-white/30" />
          <p className="text-body text-white/60 max-w-xs">Este prompt aún no tiene una imagen de referencia. Arrastra una aquí o pégala con Ctrl+V.</p>
          <button onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-pill bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 text-xs font-emphasis transition-colors">
            <Upload size={13} /> Subir una referencia
          </button>
        </div>
      )}
      overlay={dragOver && (
        <div className="absolute inset-3 z-10 rounded-2xl border-2 border-dashed border-white/50 bg-white/5 flex items-center justify-center pointer-events-none">
          <span className="text-body font-emphasis text-white bg-black/70 px-3 py-1.5 rounded-pill">Suelta para agregarla como referencia</span>
        </div>
      )}
    >
      <header className="pl-4 pr-3 pt-3 pb-3 flex-shrink-0 flex items-center gap-3">
        <span className="size-10 shrink-0 rounded-full bg-surface-soft border border-hairline flex items-center justify-center text-ink-muted">
          <KindIcon size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre del prompt"
            aria-label="Nombre del prompt"
            className="w-full bg-transparent text-title text-ink placeholder-ink-subtle rounded-md -mx-1.5 px-1.5 py-0.5 focus:outline-none focus:bg-surface-soft focus:ring-1 focus:ring-brand/40"
          />
          <p className="text-meta text-ink-muted truncate">Mis prompts</p>
        </div>
        <button onClick={onClose} title="Cerrar (Esc)" aria-label="Cerrar" className="btn-icon shrink-0">
          <X size={15} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
        <section className={`${CARD} p-3`}>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <label htmlFor="prompt-entry-text" className="eyebrow flex items-center gap-1.5"><TextQuote size={12} /> Prompt</label>
            {prompt && <CopyPill value={prompt} />}
          </div>
          <textarea
            id="prompt-entry-text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            spellCheck={false}
            placeholder="Escribe el prompt"
            className={`${FIELD} font-book leading-relaxed resize-y min-h-[168px]`}
          />
        </section>

        <section className={`${CARD} p-3`}>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <p className="eyebrow flex items-center gap-1.5"><Images size={12} /> Referencias{refs.length ? ` · ${refs.length}` : ''}</p>
            <div className="flex items-center gap-1">
              <button onClick={() => fileRef.current?.click()} title="Subir un archivo" aria-label="Subir un archivo" className="btn-icon !size-7 !bg-canvas border border-hairline">
                <Upload size={12} />
              </button>
              <button onClick={() => setShowPicker(true)} title="Elegir de la biblioteca" aria-label="Elegir de la biblioteca" className="btn-icon !size-7 !bg-canvas border border-hairline">
                <Library size={12} />
              </button>
            </div>
          </div>
          {refs.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {refs.map((r, i) => (
                <div key={r.id} className="group/ref relative">
                  <button onClick={() => setIndex(i)} title={r.name} aria-label={`Ver ${r.name}`} aria-pressed={i === index}
                    className={`block size-14 rounded-lg overflow-hidden border transition-colors ${i === Math.min(index, refs.length - 1) ? 'border-ink' : 'border-hairline hover:border-ink-subtle'}`}>
                    {r.type === 'video'
                      ? <video src={refSrc(r)} muted playsInline preload="metadata" className="size-full object-cover" />
                      : <img src={refSrc(r)} alt="" className="size-full object-cover" />}
                  </button>
                  <button
                    onClick={() => { setRefs((prev) => prev.filter((x) => x.id !== r.id)); setIndex(0) }}
                    title="Quitar referencia" aria-label={`Quitar ${r.name}`}
                    className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-ink text-canvas flex items-center justify-center opacity-0 group-hover/ref:opacity-100 focus-visible:opacity-100 transition-opacity">
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-meta text-ink-muted leading-relaxed">Sin referencias. Las que agregues se envían al composer junto con el prompt.</p>
          )}
        </section>

        <section className={`${CARD} p-3 space-y-3`}>
          <p className="eyebrow flex items-center gap-1.5"><Info size={12} /> Detalles</p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-meta text-ink-muted">Tipo</span>
            <div className="flex gap-1 bg-canvas rounded-pill p-0.5 border border-hairline" role="radiogroup" aria-label="Tipo de prompt">
              {(['image', 'video'] as const).map((k) => (
                <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-pill text-meta font-emphasis transition-colors ${kind === k ? 'bg-surface-800 text-ink' : 'text-ink-muted hover:text-ink'}`}>
                  {k === 'image' ? <ImageIcon size={11} /> : <Video size={11} />} {k === 'image' ? 'Imagen' : 'Video'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="prompt-entry-when" className="block text-meta text-ink-muted mb-1.5">Cuándo usarlo</label>
            <input id="prompt-entry-when" value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej.: anuncio de producto premium para Instagram" className={FIELD} />
          </div>
          <div>
            <label htmlFor="prompt-entry-tags" className="flex items-center gap-1.5 text-meta text-ink-muted mb-1.5"><Tag size={11} /> Tags, separados por comas</label>
            <input id="prompt-entry-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="producto, packshot" className={FIELD} />
          </div>
        </section>
      </div>

      <footer className="px-3 pt-3 pb-3 border-t border-hairline flex-shrink-0 space-y-2">
        {confirmDelete ? (
          <div className="flex items-center justify-between gap-2 h-[34px]">
            <span className="text-meta text-ink-muted pl-1">¿Eliminar este prompt?</span>
            <div className="flex items-center gap-1">
              <button onClick={() => setConfirmDelete(false)} className="btn-ghost text-xs">Cancelar</button>
              <button autoFocus onClick={() => { onDelete(entry.id); onClose() }}
                className="px-3 py-1.5 rounded-pill bg-red-600 hover:bg-red-500 text-white text-xs font-emphasis transition-colors">
                Eliminar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button onClick={() => onUse({ prompt: prompt.trim(), kind, references: refs })} disabled={!prompt.trim()}
              className="btn-primary flex-1 inline-flex items-center justify-center gap-1.5 text-xs">
              <Sparkles size={13} /> Usar
            </button>
            <button onClick={save} disabled={!dirty} className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 text-xs">
              <Save size={13} /> {dirty ? 'Guardar cambios' : 'Guardado'}
            </button>
            <button onClick={() => setConfirmDelete(true)} title="Eliminar prompt" aria-label="Eliminar prompt" className={`${ICON_ACTION} hover:!text-red-600 dark:hover:!text-red-400`}>
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </footer>

      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => { void addFiles(Array.from(e.target.files || [])); e.target.value = '' }}
      />
      {showPicker && (
        <div data-prompt-picker>
          <ImageLibraryPicker onSelect={handleLibrarySelect} onClose={() => setShowPicker(false)} />
        </div>
      )}
    </PromptDetailShell>
  )
}

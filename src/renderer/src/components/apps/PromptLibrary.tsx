import { useState, useMemo, useEffect, useCallback } from 'react'
import { Plus, X, Search } from 'lucide-react'
import { usePromptLibraryStore, type PromptEntry, type PromptReference, type BuiltinTemplate } from '../../stores/prompt-library-store'
import { useAppStore } from '../../stores/app-store'
import { PromptLibraryReview } from './PromptLibraryReview'
import { fileUrl } from '../../services/file-url'
import { PromptGallery, type GalleryItem } from './PromptGallery'
import { TemplateDetailModal } from './TemplateDetailModal'
import { PromptEntryModal } from './PromptEntryModal'

const CATEGORY_LABELS: Record<string, string> = {
  advertising: 'Publicidad',
  product: 'Producto',
  ugc: 'UGC',
  social: 'Redes',
  food: 'Gastronomía',
  beauty: 'Belleza',
  fashion: 'Moda',
  'real-estate': 'Inmobiliaria',
  brand: 'Marca',
  character: 'Personajes',
  storyboard: 'Storyboard',
  editing: 'Edición',
  style: 'Estilo',
}

type Tab = 'openfield' | 'mine' | 'review'
type KindFilter = 'all' | 'image' | 'video'

const TABS: Array<[Tab, string]> = [['openfield', 'Openfield'], ['mine', 'Mis prompts'], ['review', 'Revisión']]
const KINDS: Array<[KindFilter, string]> = [['all', 'Todo'], ['image', 'Imagen'], ['video', 'Video']]

/** Segmented control, the same one the Playground and the voice page use */
function Segmented<T extends string>({ options, value, onChange, label }: {
  options: Array<[T, string]>
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="flex-shrink-0 flex gap-1 bg-surface-900/40 rounded-pill p-1 border border-surface-800/60" role="tablist" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`px-3 py-1.5 rounded-pill text-xs font-medium whitespace-nowrap transition-colors ${value === id ? 'bg-surface-800 text-surface-100' : 'text-surface-500 hover:text-surface-100'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

function templateItem(t: BuiltinTemplate): GalleryItem {
  const ref = t.references.find((r) => r.type === 'image' && (r.path || r.url))
  const format = t.aspectRatios[0]
  return {
    id: t.id,
    name: t.name,
    kind: t.kind,
    meta: [t.kind === 'video' ? 'Video' : 'Imagen', format].filter(Boolean).join(' · '),
    cover: ref ? { src: ref.path ? fileUrl(ref.path, { thumb: true, scale: '0.5' }) : ref.url!, type: 'image' } : undefined,
    aspect: ref?.width && ref?.height ? ref.width / ref.height : undefined,
  }
}

function entryItem(e: PromptEntry): GalleryItem {
  const ref = e.references[0]
  return {
    id: e.id,
    name: e.name,
    kind: e.kind,
    meta: e.kind === 'video' ? 'Video' : 'Imagen',
    cover: ref ? { src: `data:${ref.mime};base64,${ref.base64}`, type: ref.type } : undefined,
  }
}

/** Previous and next of an open item inside the list on screen */
function neighbours<T extends { id: string }>(list: T[], id: string | null, open: (id: string) => void) {
  const i = id ? list.findIndex((x) => x.id === id) : -1
  return {
    current: i >= 0 ? list[i] : null,
    onPrev: i > 0 ? () => open(list[i - 1].id) : undefined,
    onNext: i >= 0 && i < list.length - 1 ? () => open(list[i + 1].id) : undefined,
  }
}

/**
 * Prompt Library: Openfield's templates and the user's own prompts as a gallery of covers. A cover
 * shows its title and Use on hover and opens the detail view; Revisión is where prompts are
 * approved or discarded for the agents.
 */
export function PromptLibrary() {
  const { entries, builtins, taxonomy, loadBuiltins, addEntry, updateEntry, removeEntry } = usePromptLibraryStore()
  const setPage = useAppStore((s) => s.setPage)
  const setComposerPayload = useAppStore((s) => s.setComposerPayload)

  const [tab, setTab] = useState<Tab>('openfield')
  useEffect(() => { loadBuiltins() }, [loadBuiltins])

  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [showAdd, setShowAdd] = useState(false)
  const [openTemplate, setOpenTemplate] = useState<string | null>(null)
  const [openEntry, setOpenEntry] = useState<string | null>(null)

  const [newName, setNewName] = useState('')
  const [newPrompt, setNewPrompt] = useState('')
  const [newKind, setNewKind] = useState<'image' | 'video'>('image')

  const categoryLabel = useCallback(
    (category: string) => CATEGORY_LABELS[category] || taxonomy?.categories[category] || category,
    [taxonomy],
  )

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((e) =>
      (kindFilter === 'all' || e.kind === kindFilter) &&
      (!q || e.name.toLowerCase().includes(q) || e.prompt.toLowerCase().includes(q) || e.tags.some((t) => t.toLowerCase().includes(q)))
    )
  }, [entries, search, kindFilter])

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return builtins.filter((t) =>
      (kindFilter === 'all' || t.kind === kindFilter) &&
      (!q ||
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        categoryLabel(t.category).toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        t.types.some((tag) => tag.toLowerCase().includes(q)) ||
        t.models.some((tag) => tag.toLowerCase().includes(q)))
    )
  }, [builtins, search, kindFilter, categoryLabel])

  const templateItems = useMemo(() => filteredTemplates.map(templateItem), [filteredTemplates])
  const entryItems = useMemo(() => filteredEntries.map(entryItem), [filteredEntries])

  const applyTemplate = useCallback((t: BuiltinTemplate) => {
    setComposerPayload({ prompt: t.prompt, mode: t.kind, aspectRatio: t.aspectRatios[0] || '3:4', resolution: '1K' })
    setPage(t.kind === 'video' ? 'video' : 'image')
  }, [setComposerPayload, setPage])

  const applyEntry = useCallback((draft: { prompt: string; kind: 'image' | 'video'; references: PromptReference[] }) => {
    const refs = draft.references.map((r) => ({ base64: r.base64, mime: r.mime, name: r.name, refType: 'prompt_library' as const }))
    setComposerPayload({
      prompt: draft.prompt,
      mode: draft.kind,
      aspectRatio: refs.length > 0 ? 'auto' : '3:4',
      resolution: '1K',
      imageRefs: refs.length > 0 ? refs : undefined,
    })
    setPage(draft.kind === 'video' ? 'video' : 'image')
  }, [setComposerPayload, setPage])

  const saveTemplate = async (t: BuiltinTemplate) => {
    const saved = await addEntry({
      name: t.name,
      prompt: t.prompt,
      kind: t.kind,
      references: [],
      tags: t.tags,
      category: t.category,
      description: t.description,
      models: t.models,
      types: t.types,
    })
    setOpenTemplate(null)
    setTab('mine')
    if (saved) setOpenEntry(saved.id)
  }

  const submitAdd = async () => {
    if (!newPrompt.trim()) return
    const created = await addEntry({
      name: newName.trim() || 'Prompt sin nombre',
      prompt: newPrompt.trim(),
      kind: newKind,
      references: [],
      tags: [],
    })
    setNewName(''); setNewPrompt(''); setNewKind('image'); setShowAdd(false)
    setTab('mine')
    if (created) setOpenEntry(created.id)
  }

  const template = neighbours(filteredTemplates, openTemplate, setOpenTemplate)
  const entry = neighbours(filteredEntries, openEntry, setOpenEntry)
  const count = tab === 'mine' ? filteredEntries.length : tab === 'openfield' ? filteredTemplates.length : entries.length + builtins.length
  const filtering = !!search.trim() || kindFilter !== 'all'

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center flex-wrap gap-x-3 gap-y-2 px-4 pt-4 pb-3 flex-shrink-0">
        <h1 className="text-title text-ink whitespace-nowrap">Prompt Library</h1>
        <span className="text-meta text-ink-subtle whitespace-nowrap tabular-nums mr-1">{count} {count === 1 ? 'prompt' : 'prompts'}</span>

        <Segmented options={TABS} value={tab} onChange={setTab} label="Sección" />
        <Segmented options={KINDS} value={kindFilter} onChange={setKindFilter} label="Tipo" />

        <div className="relative ml-auto">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar"
            aria-label="Buscar prompts"
            className="input-field !rounded-pill pl-8 pr-8 text-xs w-[220px]"
          />
          {search && (
            <button onClick={() => setSearch('')} title="Borrar la búsqueda" aria-label="Borrar la búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink">
              <X size={13} />
            </button>
          )}
        </div>
        <button onClick={() => setShowAdd((v) => !v)} aria-expanded={showAdd} className="btn-secondary text-xs inline-flex items-center gap-1.5 whitespace-nowrap">
          <Plus size={13} /> Nuevo prompt
        </button>
      </div>

      {showAdd && (
        <div className="mx-4 mb-3 rounded-2xl bg-surface-soft border border-hairline p-3 flex-shrink-0">
          <div className="flex items-center gap-2 mb-2">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre"
              aria-label="Nombre del prompt"
              className="input-field text-sm flex-1"
            />
            <Segmented options={[['image', 'Imagen'], ['video', 'Video']]} value={newKind} onChange={setNewKind} label="Tipo de prompt" />
            <button onClick={() => setShowAdd(false)} title="Cerrar" aria-label="Cerrar" className="btn-icon shrink-0">
              <X size={14} />
            </button>
          </div>
          <textarea
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            placeholder="Escribe el prompt. Usa {{variable}} para las partes que cambian."
            aria-label="Prompt"
            className="input-field h-24 resize-none text-sm"
          />
          <div className="flex justify-end mt-2">
            <button onClick={submitAdd} disabled={!newPrompt.trim()} className="btn-primary text-xs">Guardar prompt</button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {tab === 'review' ? (
          <PromptLibraryReview search={search} kindFilter={kindFilter} />
        ) : tab === 'openfield' ? (
          templateItems.length > 0 ? (
            <PromptGallery items={templateItems} onOpen={setOpenTemplate} onUse={(id) => { const t = builtins.find((b) => b.id === id); if (t) applyTemplate(t) }} />
          ) : (
            <p className="text-body text-ink-muted text-center py-24">
              {builtins.length === 0 ? 'Cargando las plantillas…' : 'Ninguna plantilla coincide con la búsqueda.'}
            </p>
          )
        ) : entryItems.length > 0 ? (
          <PromptGallery
            items={entryItems}
            onOpen={setOpenEntry}
            onUse={(id) => { const e = entries.find((x) => x.id === id); if (e) applyEntry({ prompt: e.prompt, kind: e.kind, references: e.references }) }}
          />
        ) : (
          <div className="flex flex-col items-center text-center py-24 gap-3">
            <p className="text-body text-ink-muted max-w-sm">
              {filtering
                ? 'Ninguno de tus prompts coincide con la búsqueda.'
                : 'Aquí quedan los prompts que escribas y las copias editables de las plantillas de Openfield.'}
            </p>
            {!filtering && (
              <div className="flex items-center gap-2">
                <button onClick={() => setShowAdd(true)} className="btn-primary text-xs inline-flex items-center gap-1.5"><Plus size={13} /> Nuevo prompt</button>
                <button onClick={() => setTab('openfield')} className="btn-secondary text-xs">Ver las {builtins.length} plantillas</button>
              </div>
            )}
          </div>
        )}
      </div>

      {template.current && (
        <TemplateDetailModal
          template={template.current}
          taxonomy={taxonomy}
          categoryLabel={categoryLabel(template.current.category)}
          onClose={() => setOpenTemplate(null)}
          onPrev={template.onPrev}
          onNext={template.onNext}
          onUse={() => { const t = template.current!; setOpenTemplate(null); applyTemplate(t) }}
          onSave={() => saveTemplate(template.current!)}
        />
      )}

      {entry.current && (
        <PromptEntryModal
          entry={entry.current}
          onClose={() => setOpenEntry(null)}
          onPrev={entry.onPrev}
          onNext={entry.onNext}
          onUpdate={updateEntry}
          onDelete={removeEntry}
          onUse={(draft) => { setOpenEntry(null); applyEntry(draft) }}
        />
      )}
    </div>
  )
}

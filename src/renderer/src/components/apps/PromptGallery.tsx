import { useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Image as ImageIcon, Video, Sparkles } from 'lucide-react'

/** One prompt as the gallery shows it: its cover and, on hover, its title and the Use button */
export interface GalleryItem {
  id: string
  name: string
  kind: 'image' | 'video'
  /** Short line under the title, e.g. "Video · 9:16" */
  meta?: string
  cover?: { src: string; type: 'image' | 'video' }
  /** width / height of the cover when it is known before it loads */
  aspect?: number
}

const GAP = 12
/** Tile shape while the cover's size is unknown, and for prompts with no cover */
const FALLBACK_ASPECT = 4 / 5
const clampAspect = (a: number) => Math.min(2.4, Math.max(0.5, a))

function useColumnCount(ref: React.RefObject<HTMLDivElement | null>) {
  const [count, setCount] = useState(4)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setCount(Math.max(2, Math.min(6, Math.round(el.clientWidth / 270))))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return count
}

function Tile({ item, aspect, onOpen, onUse, onMeasure }: {
  item: GalleryItem
  aspect: number
  onOpen: () => void
  onUse: () => void
  onMeasure: (id: string, aspect: number) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const cover = item.cover
  // Covers stay white-on-black under the scrim; a prompt with no cover keeps its title readable at rest
  const onMedia = !!cover

  return (
    <div
      className={`group relative overflow-hidden rounded-xl ${onMedia ? 'bg-surface-soft' : 'bg-surface-soft border border-hairline'}`}
      style={{ aspectRatio: String(aspect) }}
      onMouseEnter={() => { void videoRef.current?.play().catch(() => {}) }}
      onMouseLeave={() => videoRef.current?.pause()}
    >
      {cover?.type === 'image' && (
        <img
          src={cover.src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            const img = e.currentTarget
            if (!item.aspect && img.naturalWidth && img.naturalHeight) onMeasure(item.id, img.naturalWidth / img.naturalHeight)
          }}
          className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      )}
      {cover?.type === 'video' && (
        <video
          ref={videoRef}
          src={cover.src}
          muted
          loop
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            if (!item.aspect && v.videoWidth && v.videoHeight) onMeasure(item.id, v.videoWidth / v.videoHeight)
          }}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {!cover && (
        <div className="absolute inset-0 flex items-center justify-center text-ink-subtle">
          {item.kind === 'video' ? <Video size={26} strokeWidth={1.5} /> : <ImageIcon size={26} strokeWidth={1.5} />}
        </div>
      )}

      {/* The whole tile opens the prompt */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Abrir ${item.name}`}
        className="absolute inset-0 z-[1] rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
      />

      {onMedia && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-black/85 via-black/25 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
        />
      )}

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-[3] flex items-end gap-2 p-3 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
          onMedia ? 'translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100' : ''
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className={`text-body font-emphasis leading-snug line-clamp-2 ${onMedia ? 'text-white' : 'text-ink'}`}>{item.name}</p>
          {item.meta && <p className={`mt-0.5 text-meta truncate ${onMedia ? 'text-white/65' : 'text-ink-muted'}`}>{item.meta}</p>}
        </div>
        <button
          type="button"
          onClick={onUse}
          title={item.kind === 'video' ? 'Usar en Video' : 'Usar en Imagen'}
          className={`pointer-events-auto shrink-0 inline-flex items-center gap-1 rounded-pill bg-brand hover:bg-brand-hover text-on-brand px-3 py-1.5 text-xs font-emphasis transition-colors ${
            onMedia ? '' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
          }`}
        >
          <Sparkles size={12} /> Usar
        </button>
      </div>
    </div>
  )
}

/**
 * Gallery of prompts as covers only. Each cover keeps its own shape (16:9 stills next to 9:16
 * ones), laid out in columns of equal width with every new item going to the shortest column, so
 * the first prompts stay in the first rows. Title and the Use button appear on hover or focus.
 */
export function PromptGallery({ items, onOpen, onUse }: {
  items: GalleryItem[]
  onOpen: (id: string) => void
  onUse: (id: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const count = useColumnCount(ref)
  // Covers whose size was not known up front report it when they load
  const [measured, setMeasured] = useState<Record<string, number>>({})
  const onMeasure = useCallback((id: string, aspect: number) => {
    setMeasured((prev) => (Math.abs((prev[id] || 0) - aspect) < 0.01 ? prev : { ...prev, [id]: aspect }))
  }, [])

  const columns = useMemo(() => {
    const cols: Array<Array<{ item: GalleryItem; aspect: number }>> = Array.from({ length: count }, () => [])
    const heights = new Array<number>(count).fill(0)
    for (const item of items) {
      const aspect = item.cover ? clampAspect(item.aspect || measured[item.id] || FALLBACK_ASPECT) : FALLBACK_ASPECT
      let target = 0
      for (let i = 1; i < count; i++) if (heights[i] < heights[target] - 0.001) target = i
      cols[target].push({ item, aspect })
      heights[target] += 1 / aspect + 0.045
    }
    return cols
  }, [items, count, measured])

  return (
    <div ref={ref} className="flex items-start" style={{ gap: GAP }}>
      {columns.map((col, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col" style={{ gap: GAP }}>
          {col.map(({ item, aspect }) => (
            <Tile key={item.id} item={item} aspect={aspect} onOpen={() => onOpen(item.id)} onUse={() => onUse(item.id)} onMeasure={onMeasure} />
          ))}
        </div>
      ))}
    </div>
  )
}

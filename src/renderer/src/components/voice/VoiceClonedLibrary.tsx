import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ArrowRight, AudioLines, Copy, Loader, Pause, Play, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { VoiceCloneModal } from './VoiceCloneModal'
import { VoiceHistoryList } from './VoiceHistoryList'
import { VoicePlayerCard } from './VoiceMiniPlayer'
import { WaveformBars } from './VoiceWaveform'
import { useWaveform } from './voice-waveform'
import { useVoiceHistory } from './voice-history'
import { ProviderLogo } from '../icons/ProviderLogos'
import { formatTime } from '../../lib/wav'
import { useWorkspaceStore } from '../../stores/workspace-store'
import {
  BYTEPLUS_ENGINE, ELEVEN_ENGINE, PROVIDER_LABELS, cloneApi, cloneModelLabel, cloneProviderOf, cloneStorageNote, errMsg,
  langLabel, lineInfo, useClonedVoices, type ClonedVoice, type UseClonedVoiceRequest,
} from './voice-clone'

const TOP_ACTION = 'h-8 pl-2.5 pr-3 rounded-pill flex items-center gap-1.5 border border-surface-800 text-xs font-medium text-surface-300 hover:text-surface-100 hover:border-surface-600 transition-colors'
const ACTION = 'h-8 pl-2.5 pr-3 rounded-pill flex items-center gap-1.5 border border-surface-700 text-xs font-medium text-surface-200 hover:text-surface-100 hover:border-surface-500 hover:bg-surface-800/60 transition-colors'

/** The clip a voice was cloned from: play, and a waveform to seek on */
function ReferencePlayer({ src, seconds, silenced, onPlay }: {
  src: string
  seconds?: number | null
  /** Something else started playing: this one stops */
  silenced: boolean
  onPlay: () => void
}) {
  const el = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(0)
  const { data, failed } = useWaveform(src || undefined, 72, !!src)

  useEffect(() => { if (silenced) el.current?.pause() }, [silenced])

  const total = dur || data?.duration || seconds || 0
  const toggle = () => {
    const a = el.current
    if (!a || !src) return
    if (!a.paused) { a.pause(); return }
    onPlay()
    a.play().catch(() => {})
  }

  return (
    <div className="flex items-center gap-3 pl-2 pr-3.5 py-2 rounded-2xl border border-surface-800 bg-sidebar/90">
      <button
        onClick={toggle}
        disabled={!src}
        title={playing ? 'Pausar' : 'Escuchar la referencia'}
        aria-label={playing ? 'Pausar la referencia' : 'Escuchar la referencia'}
        className="size-8 rounded-full flex items-center justify-center flex-shrink-0 bg-accent-500 hover:bg-accent-400 text-on-accent disabled:opacity-50 transition-all active:scale-95"
      >
        {!src ? <Loader size={12} className="animate-spin" /> : playing ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" className="ml-0.5" />}
      </button>
      <div className="flex-1 min-w-0">
        <WaveformBars
          data={data}
          failed={failed}
          bars={72}
          progress={total ? Math.min(1, time / total) : 0}
          onSeek={(f) => { const a = el.current; if (a && a.duration && isFinite(a.duration)) { a.currentTime = f * a.duration; setTime(a.currentTime) } }}
          className="h-7 w-full"
        />
      </div>
      <span className="flex-shrink-0 text-[10px] font-mono tabular-nums text-surface-500">
        {formatTime(time)} / {total ? formatTime(total) : '--:--'}
      </span>
      <audio
        ref={el}
        src={src || undefined}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setTime(0) }}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d) }}
        className="hidden"
      />
    </div>
  )
}

/**
 * Cloned voices: the library. Every cloned voice on the left; the selected one shows its reference
 * clip, what it was cloned with, where it lives and the lines spoken with it. A cloned voice is
 * not edited: it is used (the Generate tab opens with it selected), cloned again with another
 * model, or deleted. New voices are cloned in a dialog.
 */
export function VoiceClonedLibrary({ header, onUse }: { header?: React.ReactNode; onUse: (req: UseClonedVoiceRequest) => void }) {
  const { voices, loaded, reload } = useClonedVoices()
  const [selectedId, setSelectedId] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<{ from: ClonedVoice | null } | null>(null)
  const [referenceSrc, setReferenceSrc] = useState('')
  const [recloning, setRecloning] = useState(false)

  // Lines spoken with cloned voices, in the active workspace
  const [generations, setGenerations] = useState<any[]>([])
  const [generationsLoaded, setGenerationsLoaded] = useState(false)
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeId)
  const noSentinelRef = useRef<HTMLDivElement | null>(null)

  const loadGenerations = useCallback(async () => {
    try {
      const list = await cloneApi()?.generations?.()
      setGenerations(Array.isArray(list) ? list : [])
    } catch (err) {
      console.error('[VoiceClonedLibrary] Could not load the generations:', err)
    } finally {
      setGenerationsLoaded(true)
    }
  }, [])

  useEffect(() => { loadGenerations() }, [loadGenerations, activeWorkspaceId])

  // Lines can also arrive from the MCP, be deleted or starred
  useEffect(() => {
    const electron = (window as any).electronAPI
    if (!electron?.on) return
    const unsubChanged = electron.on('assets:changed', () => { loadGenerations() })
    const unsubUpdated = electron.on('assets:updated', (asset: any) => {
      if (asset?.id) setGenerations((prev) => prev.map((a) => (a.id === asset.id ? asset : a)))
    })
    return () => {
      try { unsubChanged?.() } catch { /* already gone */ }
      try { unsubUpdated?.() } catch { /* already gone */ }
    }
  }, [loadGenerations])

  // Keep a voice selected while there is one
  useEffect(() => {
    setSelectedId((cur) => (cur && voices.some((v) => v.id === cur) ? cur : voices[0]?.id || ''))
  }, [voices])

  const selected = voices.find((v) => v.id === selectedId) || null

  useEffect(() => {
    setReferenceSrc('')
    if (!selectedId) return
    let cancelled = false
    cloneApi()?.reference(selectedId).then((r: any) => {
      if (!cancelled && r?.base64) setReferenceSrc(`data:${r.mime};base64,${r.base64}`)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [selectedId])

  const countByVoice = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of generations) {
      const id = lineInfo(a).voiceId
      map.set(id, (map.get(id) || 0) + 1)
    }
    return map
  }, [generations])

  // One player for every line; the list on screen is the selected voice's
  const history = useVoiceHistory({ assets: generations, loading: !generationsLoaded })
  const player = history.player
  const voiceLines = useMemo(() => history.assets.filter((a) => lineInfo(a).voiceId === selectedId), [history.assets, selectedId])
  const lineLabel = useCallback((asset: any) => lineInfo(asset).model, [])

  /** "Usar de nuevo" on a line: the Generate tab opens with the voice and the text */
  const reuseRef = useRef<(asset: any) => void>(() => {})
  reuseRef.current = (asset: any) => {
    const info = lineInfo(asset)
    if (!voices.some((v) => v.id === info.voiceId)) { toast.error('La voz de esta generación ya no existe.'); return }
    onUse({
      voiceId: info.voiceId,
      text: asset.prompt || '',
      instructions: typeof info.params.instructions === 'string' ? info.params.instructions : '',
      model: info.params.model ? String(info.params.model) : undefined,
    })
  }
  const onRecreate = useCallback((asset: any) => reuseRef.current(asset), [])

  const remove = async (voice: ClonedVoice) => {
    const remote = voice.engine === ELEVEN_ENGINE ? ' También se borra de tu cuenta de ElevenLabs y libera su espacio de voz.'
      : voice.engine === BYTEPLUS_ENGINE ? ' La voz sigue registrada en tu cuenta de BytePlus (se gestiona en su consola).'
      : ''
    if (!window.confirm(`¿Borrar la voz “${voice.name}”? Los audios ya generados se quedan en la biblioteca.${remote}`)) return
    try {
      await cloneApi()?.delete(voice.id)
      await reload()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const reclone = async (voice: ClonedVoice) => {
    setRecloning(true)
    try {
      await cloneApi()?.reclone(voice.id)
      toast.success('Voz clonada de nuevo')
      await reload()
    } catch (err) {
      toast.error(errMsg(err))
    } finally {
      setRecloning(false)
    }
  }

  const q = search.trim().toLowerCase()
  const visibleVoices = q ? voices.filter((v) => v.name.toLowerCase().includes(q)) : voices
  const provider = selected ? cloneProviderOf(selected) : 'fal'
  const lineCount = selected ? countByVoice.get(selected.id) || 0 : 0

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* ── Top bar: the same one as the Generate tab ── */}
      <div className="flex-shrink-0 flex flex-wrap items-center gap-2 px-4 pt-4 pb-3">
        <span className="text-sm font-semibold text-surface-200 mr-1">Voz</span>
        {header}
        <button onClick={() => setModal({ from: null })} className={`${TOP_ACTION} ml-auto flex-shrink-0`} title="Clonar una voz nueva desde un audio">
          <Plus size={13} /> Clonar voz
        </button>
      </div>

      <div className="flex-1 flex min-h-0 border-t border-surface-800">
        {!loaded ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader size={16} className="animate-spin text-surface-500" />
          </div>
        ) : voices.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <AudioLines size={24} className="text-surface-600" />
            <p className="text-sm text-surface-200">Todavía no hay voces clonadas</p>
            <p className="text-[11px] leading-relaxed text-surface-500 max-w-sm">
              Clona una voz desde unos segundos de audio y úsala después en Generar, como cualquier otra voz.
            </p>
            <button onClick={() => setModal({ from: null })} className="mt-1 h-9 pl-3 pr-4 rounded-pill flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-on-brand text-sm font-medium transition-colors active:scale-[0.98]">
              <Plus size={14} /> Clonar voz
            </button>
          </div>
        ) : (
          <>
            {/* ── Voices ── */}
            <aside className="w-[260px] xl:w-[300px] flex-shrink-0 border-r border-surface-800 flex flex-col min-h-0">
              <div className="flex-shrink-0 flex items-center gap-2 h-12 pl-4 pr-3">
                <span className="text-xs font-semibold text-surface-200">Voces clonadas</span>
                <span className="text-[10px] font-mono text-surface-500">{voices.length}</span>
              </div>
              {voices.length > 6 && (
                <div className="relative flex items-center mx-3 mb-2 flex-shrink-0">
                  <Search size={12} className="absolute left-2.5 text-surface-500" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar voz…"
                    className="w-full bg-surface-900/60 text-xs text-surface-200 pl-7 pr-2 py-1.5 rounded-lg border border-surface-800 outline-none focus:border-surface-600 placeholder:text-surface-500 transition-colors"
                  />
                </div>
              )}
              <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 space-y-0.5">
                {visibleVoices.length === 0 ? (
                  <p className="px-3 py-6 text-center text-[11px] text-surface-500">Ninguna voz coincide.</p>
                ) : visibleVoices.map((v) => {
                  const active = v.id === selectedId
                  const n = countByVoice.get(v.id) || 0
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedId(v.id)}
                      aria-pressed={active}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-left transition-colors outline-none focus-visible:ring-1 focus-visible:ring-accent-500/50 ${active ? 'bg-ink/[0.07]' : 'hover:bg-surface-800/50'}`}
                    >
                      <span className="size-8 rounded-full bg-surface-800 flex items-center justify-center flex-shrink-0">
                        <ProviderLogo provider={cloneProviderOf(v) as any} size={14} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className={`block text-[12.5px] font-medium truncate ${active ? 'text-surface-100' : 'text-surface-200'}`}>{v.name}</span>
                        <span className="block text-[10px] text-surface-500 truncate mt-0.5">{cloneModelLabel(v)} · {langLabel(v.language)}</span>
                      </span>
                      {n > 0 && <span className="font-mono text-[10px] text-surface-500 flex-shrink-0" title={`${n} ${n === 1 ? 'generación' : 'generaciones'}`}>{n}</span>}
                    </button>
                  )
                })}
              </div>
            </aside>

            {/* ── The selected voice ── */}
            {selected && (
              <div className="flex-1 min-w-0 flex flex-col min-h-0">
                <div className="flex-shrink-0 px-8 pt-7 pb-2 space-y-4">
                  <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                    <div className="flex-1 min-w-[200px]">
                      <h2 className="text-xl font-semibold text-surface-100 truncate" title={selected.name}>{selected.name}</h2>
                      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-surface-500">
                        <ProviderLogo provider={provider as any} size={11} />
                        <span className="text-surface-300">{cloneModelLabel(selected)}</span>
                        <span>· {selected.providerLabel || PROVIDER_LABELS[provider] || provider}</span>
                        <span>· {langLabel(selected.language)}</span>
                        {selected.createdAt ? <span>· clonada el {new Date(selected.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span> : null}
                      </p>
                    </div>
                    <button
                      onClick={() => onUse({ voiceId: selected.id })}
                      title="Abre Generar con esta voz seleccionada"
                      className="flex-shrink-0 h-9 pl-3.5 pr-3 rounded-pill flex items-center gap-1.5 bg-brand hover:bg-brand-hover text-on-brand text-sm font-medium transition-colors active:scale-[0.98]"
                    >
                      Usar <ArrowRight size={14} />
                    </button>
                  </div>

                  <section>
                    <p className="eyebrow mb-2">
                      Audio de referencia
                      {selected.referenceSeconds ? <span className="normal-case text-surface-600"> · {selected.referenceSeconds.toFixed(1)} s</span> : null}
                    </p>
                    <ReferencePlayer
                      key={selected.id}
                      src={referenceSrc}
                      seconds={selected.referenceSeconds}
                      silenced={player.isPlaying}
                      onPlay={() => { if (player.isPlaying && player.current) player.toggle(player.current) }}
                    />
                    {selected.referenceText && (
                      <p className="mt-2 text-[11px] leading-relaxed text-surface-400 line-clamp-3" title={selected.referenceText}>“{selected.referenceText}”</p>
                    )}
                  </section>

                  <p className="text-[11px] leading-relaxed text-surface-500">
                    {cloneStorageNote(selected.engine)}
                    {selected.usdPer1kChars ? ` Generar con ella cuesta $${selected.usdPer1kChars.toFixed(2)} por 1.000 caracteres.` : ''}
                    {' '}Una voz clonada no se edita: para cambiarla, clónala de nuevo.
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button onClick={() => setModal({ from: selected })} className={ACTION} title="Abre el formulario con la misma referencia, para clonarla con otro modelo">
                      <Copy size={13} /> Clonar con otro modelo
                    </button>
                    {selected.canReclone !== false && (
                      <button onClick={() => reclone(selected)} disabled={recloning} className={`${ACTION} disabled:opacity-50`} title="Vuelve a clonar desde la referencia guardada, por si la huella caducó en el proveedor">
                        {recloning ? <Loader size={13} className="animate-spin" /> : <RefreshCw size={13} />} Volver a clonar
                      </button>
                    )}
                    <button onClick={() => remove(selected)} className={`${ACTION} hover:!text-red-600 dark:hover:!text-red-300`}>
                      <Trash2 size={13} /> Borrar
                    </button>
                  </div>
                </div>

                {/* Lines spoken with this voice */}
                <div className="flex-shrink-0 flex items-center gap-2 h-10 px-8 mt-2 border-t border-surface-800">
                  <span className="text-xs font-semibold text-surface-200">Generaciones con esta voz</span>
                  <span className="text-[10px] font-mono text-surface-500">{lineCount}</span>
                </div>
                <div className="flex-1 min-h-0 flex flex-col px-5">
                  <VoiceHistoryList
                    assets={voiceLines}
                    loading={!generationsLoaded}
                    hasMore={false}
                    loadingMore={false}
                    sentinelRef={noSentinelRef}
                    player={player}
                    resolveVoiceName={lineLabel}
                    savingId={history.savingId}
                    onRecreate={onRecreate}
                    onFavorite={history.onFavorite}
                    onSaveAs={history.onSaveAs}
                    onDelete={history.onDelete}
                    recreateTitle="Usar de nuevo en Generar: texto y voz"
                    emptyText="Todavía no hay líneas con esta voz. Pulsa Usar para generar la primera."
                  />
                </div>
                <VoicePlayerCard player={player} label={selected.name} className="mx-4 mt-2 mb-4" />
              </div>
            )}
          </>
        )}
      </div>

      <audio {...player.audioProps} className="hidden" />

      {modal && (
        <VoiceCloneModal
          from={modal.from}
          onClose={() => setModal(null)}
          onCreated={async (voice) => {
            setModal(null)
            await reload()
            setSelectedId(voice.id)
          }}
        />
      )}
    </div>
  )
}

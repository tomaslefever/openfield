import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AudioLines, FolderOpen, Loader, Mic, MonitorSpeaker, Plus, RefreshCw, Sparkles, Trash2, Upload, Wand2, X } from 'lucide-react'
import { AudioLibraryPicker } from './AudioLibraryPicker'
import { RecorderModal } from './RecorderModal'
import { AudioTrimEditor } from './AudioTrimEditor'
import { parseAssetParams } from './voice-constants'
import { srcUrl } from '../../services/file-url'
import { audioBufferToBase64, decodeBase64Audio, sliceAudioBuffer } from '../../lib/wav'

interface ClonedVoice {
  id: string
  name: string
  engine?: string
  engineLabel?: string
  providerLabel?: string
  usdPer1kChars?: number
  canReclone?: boolean
  /** Seed TTS 3.0: reads [audio tags] in the text and takes style instructions */
  audioTags?: boolean
  language: string
  referenceText: string
  referenceSeconds: number | null
  hasEmbedding: boolean
  createdAt: number
}

/** A model that can clone voices (main: voice-clone-service listCloneEngines) */
interface CloneEngine {
  id: string
  label: string
  providerLabel: string
  cloneUsd: number
  usdPer1kChars: number
  priceLabel: string
  needsTranscript: boolean
  maxSeconds: number
  minSeconds?: number
  /** Length that clones best, e.g. "5–20 s" */
  idealLength?: string
  audioTags?: boolean
  note: string
  available: boolean
  reason?: string
}

const BYTEPLUS_ENGINE = 'byteplus-seedtts3'
/**
 * Seed TTS 3.0 audio tags (BytePlus docs, 82 in all): emotion and delivery go before the words they
 * colour, sounds go where they happen. They are English and count as characters.
 */
const AUDIO_TAGS: { group: string; tags: string[] }[] = [
  { group: 'Emoción', tags: ['[happy]', '[excited]', '[sad]', '[angry]', '[nervous]', '[sarcastic]', '[crying]'] },
  { group: 'Forma de hablar', tags: ['[whispering]', '[shouting]', '[slow]', '[fast]', '[tired]', '[low pitch]', '[stammering]'] },
  { group: 'Sonidos', tags: ['[laughs]', '[sighs]', '[gasps]', '[clears throat]', '[coughs]', '[inhales deeply]'] },
]

interface RefAudio { base64: string; mime: string; fileName: string; duration?: number }

const MAX_REFERENCE_SECONDS = 30
const MIN_CHARS_PER_SECOND = 7
/** Shown until voiceClone:info answers (it checks balances and plans over the network) */
const FALLBACK_ENGINE: CloneEngine = {
  id: 'fal-qwen3', label: 'Qwen3-TTS 1.7B', providerLabel: 'fal.ai', cloneUsd: 0.001, usdPer1kChars: 0.09,
  priceLabel: 'clonar < $0.01 · $0.09 / 1.000 car.', needsTranscript: true, maxSeconds: MAX_REFERENCE_SECONDS, minSeconds: 0,
  idealLength: '5–20 s', note: '', available: true,
}
const DEFAULT_LANGUAGES =['Auto', 'Spanish', 'English', 'Portuguese', 'French', 'German', 'Italian', 'Japanese', 'Korean', 'Chinese', 'Russian']
const LANGUAGE_LABELS: Record<string, string> = {
  Auto: 'Automático', Spanish: 'Español', English: 'Inglés', Portuguese: 'Portugués', French: 'Francés', German: 'Alemán',
  Italian: 'Italiano', Japanese: 'Japonés', Korean: 'Coreano', Chinese: 'Chino', Russian: 'Ruso',
}

function api() {
  return (window as any).electronAPI?.voiceClone
}

const errMsg = (err: any) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

function readFile(file: File): Promise<RefAudio> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const url = String(reader.result || '')
      resolve({ base64: url.slice(url.indexOf(',') + 1), mime: file.type || 'audio/wav', fileName: file.name })
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/**
 * Voice cloning: clone a voice from a short clip (and its transcript, for Qwen3-TTS) with one of the
 * models the configured providers offer (fal Qwen3-TTS, Replicate Qwen3-TTS, ElevenLabs instant
 * cloning, BytePlus Seed TTS 3.0), then speak any text with it. Lines land in the library as voices,
 * like ElevenLabs ones. Seed TTS voices also take [audio tags] in the text and a style instruction.
 */
export function VoiceClonePanel({ voiceAssets, onGenerated }: { voiceAssets: any[]; onGenerated?: () => void }) {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [languages, setLanguages] = useState<string[]>(DEFAULT_LANGUAGES)
  const [usdPer1k, setUsdPer1k] = useState(0.09)
  const [engines, setEngines] = useState<CloneEngine[]>([])
  const [engineId, setEngineId] = useState<string>('')
  const [voices, setVoices] = useState<ClonedVoice[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [creating, setCreating] = useState(false)

  // New voice form
  const [name, setName] = useState('')
  const [language, setLanguage] = useState('Spanish')
  const [refAudio, setRefAudio] = useState<RefAudio | null>(null)
  const [refText, setRefText] = useState('')
  const [refSeconds, setRefSeconds] = useState<number | null>(null)
  const [refBuffer, setRefBuffer] = useState<AudioBuffer | null>(null)
  const [refDecoding, setRefDecoding] = useState(false)
  const [refTrim, setRefTrim] = useState<{ start: number; end: number } | null>(null)
  /** The trim the current transcript was made for, to flag it when the selection changes */
  const [transcribedTrim, setTranscribedTrim] = useState<string>('')
  const [transcribing, setTranscribing] = useState(false)
  /** BytePlus: a voice id bought in its console (S_…), instead of a new $2 post-paid voice */
  const [speakerSlot, setSpeakerSlot] = useState('')
  const [cloning, setCloning] = useState(false)
  const [showPicker, setShowPicker] = useState(false)
  /** Which recorder is open: the microphone or what is playing through the speakers */
  const [recorder, setRecorder] = useState<'mic' | 'system' | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Generation
  const [text, setText] = useState('')
  const textRef = useRef<HTMLTextAreaElement>(null)
  const [genLanguage, setGenLanguage] = useState('')
  /** Seed TTS 3.0: overall style of the line (voice_settings.instructions) */
  const [instructions, setInstructions] = useState('')
  const [generating, setGenerating] = useState(false)
  const [referenceSrc, setReferenceSrc] = useState<string>('')

  const load = useCallback(async () => {
    // The voice list is local and instant; the models' availability checks balances and plans online
    const loadInfo = (async () => {
      const info = await api()?.info()
      setConfigured(!!info?.configured)
      if (Array.isArray(info?.languages) && info.languages.length) setLanguages(info.languages)
      if (info?.usdPer1kChars) setUsdPer1k(info.usdPer1kChars)
      const es: CloneEngine[] = Array.isArray(info?.engines) ? info.engines : []
      setEngines(es)
      // Keep the user's pick while it still works; otherwise the first model that can clone now
      setEngineId((cur) => (es.some((e) => e.id === cur && e.available) ? cur : es.find((e) => e.available)?.id || es[0]?.id || ''))
    })()
    const loadList = (async () => {
      const list = await api()?.list()
      const vs: ClonedVoice[] = Array.isArray(list) ? list : []
      setVoices(vs)
      setSelectedId((cur) => (cur && vs.some((v) => v.id === cur) ? cur : vs[0]?.id || ''))
      if (vs.length === 0) setCreating(true)
    })()
    const results = await Promise.allSettled([loadInfo, loadList])
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failed) toast.error(errMsg(failed.reason))
  }, [])

  useEffect(() => { load() }, [load])

  const selected = voices.find((v) => v.id === selectedId) || null
  const engine = engines.find((e) => e.id === engineId) || engines[0] || FALLBACK_ENGINE
  const maxSeconds = engine.maxSeconds || MAX_REFERENCE_SECONDS

  useEffect(() => {
    setReferenceSrc('')
    setGenLanguage('')
    if (!selectedId) return
    let cancelled = false
    api()?.reference(selectedId).then((r: any) => {
      if (!cancelled && r?.base64) setReferenceSrc(`data:${r.mime};base64,${r.base64}`)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [selectedId])

  const lines = useMemo(
    () => voiceAssets.filter((a) => parseAssetParams(a).clonedVoiceId === selectedId),
    [voiceAssets, selectedId],
  )

  const resetForm = () => {
    setName('')
    setRefAudio(null)
    setRefText('')
    setSpeakerSlot('')
  }

  const setReference = (audio: RefAudio | null) => {
    setRefAudio(audio)
    setRefText('')
    setTranscribedTrim('')
    setRefSeconds(audio?.duration && Number.isFinite(audio.duration) ? audio.duration : null)
  }

  // Decode the reference so it can be trimmed in place (same editor as the voice changer)
  useEffect(() => {
    setRefBuffer(null)
    setRefTrim(null)
    if (!refAudio) return
    let cancelled = false
    setRefDecoding(true)
    decodeBase64Audio(refAudio.base64)
      .then((buf) => {
        if (cancelled) return
        setRefBuffer(buf)
        setRefSeconds(buf.duration)
        setRefTrim({ start: 0, end: buf.duration })
      })
      .catch(() => { if (!cancelled) setRefBuffer(null) })
      .finally(() => { if (!cancelled) setRefDecoding(false) })
    return () => { cancelled = true }
  }, [refAudio])

  const isTrimmed = !!(refBuffer && refTrim && (refTrim.start > 0.01 || refTrim.end < refBuffer.duration - 0.01))
  const trimKey = refTrim ? `${refTrim.start.toFixed(2)}-${refTrim.end.toFixed(2)}` : ''
  /** Length of what will be cloned: the selection when trimmed, else the whole clip */
  const selectedSeconds = isTrimmed && refTrim ? refTrim.end - refTrim.start : refSeconds

  /** "Recortar a la selección": the selected region becomes the reference (the transcript is kept) */
  const applyTrim = (start: number, end: number) => {
    if (!refAudio || !refBuffer) return
    const { base64, mime } = audioBufferToBase64(sliceAudioBuffer(refBuffer, start, end))
    const base = refAudio.fileName.replace(/\.[^.]+$/, '').replace(/_recorte$/, '')
    setRefAudio({ base64, mime, fileName: `${base}_recorte.wav`, duration: end - start })
    setRefSeconds(end - start)
    setTranscribedTrim('')
  }

  /** The reference as it will be sent: the selected region as WAV when trimmed, else the original file */
  const effectiveReference = (): RefAudio | null => {
    if (!refAudio) return null
    if (!isTrimmed || !refBuffer || !refTrim) return refAudio
    const { base64, mime } = audioBufferToBase64(sliceAudioBuffer(refBuffer, refTrim.start, refTrim.end))
    return { base64, mime, fileName: refAudio.fileName.replace(/\.[^.]+$/, '') + '_recorte.wav', duration: refTrim.end - refTrim.start }
  }

  const onFile = async (file?: File | null) => {
    if (!file) return
    if (!file.type.startsWith('audio/') && !/\.(wav|mp3|m4a|ogg|flac|aac|webm|opus)$/i.test(file.name)) {
      toast.error('Elige un archivo de audio')
      return
    }
    try { setReference(await readFile(file)) } catch (err) { toast.error(errMsg(err)) }
  }

  const transcribe = async () => {
    const audio = effectiveReference()
    if (!audio) return
    setTranscribing(true)
    try {
      const res = await api()?.transcribe({ ...audio, language: language === 'Auto' ? undefined : language })
      setRefText(res?.text || '')
      setTranscribedTrim(trimKey)
    } catch (err) {
      toast.error(`No se pudo transcribir: ${errMsg(err)}`)
    } finally {
      setTranscribing(false)
    }
  }

  const clone = async () => {
    const audio = effectiveReference()
    if (!audio || !name.trim() || (engine.needsTranscript && !refText.trim())) return
    setCloning(true)
    try {
      const voice: ClonedVoice = await api()?.create({
        ...audio,
        name: name.trim(),
        referenceText: refText.trim(),
        language,
        engine: engine.id,
        ...(engine.id === BYTEPLUS_ENGINE && speakerSlot.trim() ? { speakerSlot: speakerSlot.trim() } : {}),
      })
      toast.success(`Voz “${voice.name}” clonada con ${engine.label} (${engine.providerLabel})`)
      resetForm()
      setCreating(false)
      await load()
      setSelectedId(voice.id)
    } catch (err) {
      toast.error(`No se pudo clonar: ${errMsg(err)}`)
    } finally {
      setCloning(false)
    }
  }

  const remove = async (voice: ClonedVoice) => {
    const remote = voice.engine === 'elevenlabs-ivc' ? ' También se borra de tu cuenta de ElevenLabs y libera su espacio de voz.'
      : voice.engine === BYTEPLUS_ENGINE ? ' La voz sigue registrada en tu cuenta de BytePlus (se gestiona en su consola).'
      : ''
    if (!window.confirm(`¿Borrar la voz “${voice.name}”? Los audios ya generados se quedan en la biblioteca.${remote}`)) return
    try {
      await api()?.delete(voice.id)
      await load()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const reclone = async (voice: ClonedVoice) => {
    try {
      await api()?.reclone(voice.id)
      toast.success('Voz clonada de nuevo')
      await load()
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const generate = async () => {
    if (!selected || !text.trim()) return
    setGenerating(true)
    try {
      await api()?.generate({
        voiceId: selected.id,
        text: text.trim(),
        language: genLanguage || undefined,
        ...(selected.audioTags && instructions.trim() ? { instructions: instructions.trim() } : {}),
      })
      onGenerated?.()
    } catch (err) {
      toast.error(`No se pudo generar: ${errMsg(err)}`)
    } finally {
      setGenerating(false)
    }
  }

  /** Puts an audio tag at the cursor (or over the selection) in the line's text */
  const insertTag = (tag: string) => {
    const el = textRef.current
    const start = el?.selectionStart ?? text.length
    const end = el?.selectionEnd ?? text.length
    const before = text.slice(0, start)
    const after = text.slice(end)
    const insert = `${before && !/\s$/.test(before) ? ' ' : ''}${tag}${after && !/^\s/.test(after) ? ' ' : ''}`
    const next = before + insert + after
    setText(next)
    requestAnimationFrame(() => {
      const pos = before.length + insert.length
      el?.focus()
      el?.setSelectionRange(pos, pos)
    })
  }

  const cost = (text.trim().length / 1000) * (selected?.usdPer1kChars ?? usdPer1k)
  // Same limits as the main process (voice-clone-service checkReference): a transcript that leaves
  // part of the clip out, or a long clip, makes Qwen3-TTS babble instead of speaking
  const refLen = refText.trim().replace(/\s+/g, ' ').length
  const secs = selectedSeconds
  const idealLength = engine.idealLength || (engine.needsTranscript ? '5–20 s' : '30 s a 2 min')
  const minSeconds = engine.minSeconds || 0
  const refWarning = !secs ? ''
    : secs > maxSeconds ? `${isTrimmed ? 'La selección' : 'El audio'} dura ${secs.toFixed(1)} s: ${refBuffer ? 'arrastra los marcadores para quedarte con' : 'recórtalo a'} ${idealLength} de voz limpia (máximo ${maxSeconds} s).`
    : minSeconds && secs < minSeconds ? `${isTrimmed ? 'La selección' : 'El audio'} dura ${secs.toFixed(1)} s: ${engine.label} necesita al menos ${minSeconds} s de voz (ideal ${idealLength}).`
    : engine.needsTranscript && refLen > 0 && refLen / secs < MIN_CHARS_PER_SECOND ? `La transcripción parece incompleta para ${secs.toFixed(1)} s de audio: escribe todo lo que se dice o usa “Transcribir automáticamente”.`
    : ''
  const transcriptStale = !!refText.trim() && !!transcribedTrim && transcribedTrim !== trimKey
  // Seed TTS registers the voice in the clip's language: "Automático" is not a language it takes
  const needsLanguage = engine.id === BYTEPLUS_ENGINE && language === 'Auto'
  const canClone = !!refAudio && !!name.trim() && (!engine.needsTranscript || !!refText.trim()) && engine.available && !refWarning && !needsLanguage && !cloning && !transcribing

  if (configured === false) {
    return (
      <div className="flex-1 flex items-center justify-center px-6">
        <p className="text-meta text-ink-subtle">Configura una API key de fal.ai, Replicate, ElevenLabs o BytePlus en Providers para clonar voces.</p>
      </div>
    )
  }

  const shownEngine = !creating && selected ? `${selected.providerLabel || 'fal.ai'} · ${selected.engineLabel || 'Qwen3-TTS 1.7B'}` : `${engine.providerLabel} · ${engine.label}`

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
        <div>
          <p className="eyebrow">{shownEngine}</p>
          <h2 className="text-title-lg text-ink mt-1">Clonar voz</h2>
          <p className="text-meta text-ink-subtle mt-1">
            Clona una voz con unos segundos de audio limpio y genera cualquier texto con ella.
            Usa solo voces propias o de personas que te hayan dado permiso.
          </p>
        </div>

        {/* Saved voices */}
        <div className="flex flex-wrap items-center gap-2">
          {voices.map((v) => (
            <button
              key={v.id}
              onClick={() => { setSelectedId(v.id); setCreating(false) }}
              className={`flex items-center gap-1.5 h-8 px-3 rounded-pill text-xs font-medium border transition-colors ${!creating && v.id === selectedId ? 'border-accent-500 bg-accent-500/10 text-ink' : 'border-hairline text-ink-muted hover:text-ink hover:bg-surface-800/60'}`}
            >
              <AudioLines size={13} /> {v.name}
            </button>
          ))}
          <button
            onClick={() => setCreating(true)}
            className={`flex items-center gap-1.5 h-8 px-3 rounded-pill text-xs font-medium border border-dashed transition-colors ${creating ? 'border-accent-500 text-ink' : 'border-hairline text-ink-muted hover:text-ink'}`}
          >
            <Plus size={13} /> Nueva voz
          </button>
        </div>

        {creating ? (
          <div className="space-y-5 p-5 rounded-xl border border-hairline">
            <div>
              <label htmlFor="vc-engine" className="eyebrow mb-2 block">Modelo de clonación</label>
              <select id="vc-engine" value={engine.id} onChange={(e) => setEngineId(e.target.value)} className="input-field" disabled={engines.length === 0}>
                {(engines.length ? engines : [FALLBACK_ENGINE]).map((e) => (
                  <option key={e.id} value={e.id} disabled={!e.available}>
                    {e.label} · {e.providerLabel} — {e.priceLabel}{e.available ? '' : ' (no disponible)'}
                  </option>
                ))}
              </select>
              {engines.length === 0 ? (
                <p className="text-meta text-ink-subtle mt-2 flex items-center gap-1.5"><Loader size={12} className="animate-spin" /> Revisando qué proveedores pueden clonar…</p>
              ) : !engine.available ? (
                <p className="text-meta text-amber-400 mt-2">{engine.reason || 'Este modelo no está disponible ahora.'}</p>
              ) : (
                <p className="text-meta text-ink-subtle mt-2">{engine.note}</p>
              )}
              {engines.some((e) => !e.available) && engine.available && (
                <p className="text-meta text-ink-subtle mt-1">
                  No disponibles: {engines.filter((e) => !e.available).map((e) => `${e.label} (${e.providerLabel}): ${e.reason}`).join(' · ')}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="vc-name" className="eyebrow mb-2 block">Nombre</label>
                <input id="vc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Baloo" className="input-field" />
              </div>
              <div>
                <label htmlFor="vc-lang" className="eyebrow mb-2 block">Idioma</label>
                <select id="vc-lang" value={language} onChange={(e) => setLanguage(e.target.value)} className="input-field">
                  {languages.map((l) => <option key={l} value={l}>{LANGUAGE_LABELS[l] || l}</option>)}
                </select>
                {needsLanguage && <p className="text-meta text-amber-400 mt-2">Seed TTS necesita el idioma en que habla el audio.</p>}
              </div>
            </div>

            {engine.id === BYTEPLUS_ENGINE && (
              <div>
                <label htmlFor="vc-slot" className="eyebrow mb-2 block">ID de voz de la consola de BytePlus (opcional)</label>
                <input
                  id="vc-slot"
                  value={speakerSlot}
                  onChange={(e) => setSpeakerSlot(e.target.value)}
                  placeholder="S_… — vacío crea una voz nueva de pago por uso ($2 al generar la primera línea)"
                  className="input-field font-mono"
                  spellCheck={false}
                />
                <p className="text-meta text-ink-subtle mt-2">Usa un ID si compraste espacios de voz o tienes las voces de prueba en la consola; cada ID admite hasta 15 entrenamientos.</p>
              </div>
            )}

            <div>
              <p className="eyebrow mb-2">Audio de referencia</p>
              {refAudio ? (
                <div className="space-y-3 p-3 rounded-xl border border-hairline bg-surface-soft">
                  <div className="flex items-center gap-3">
                    <span className="flex-1 text-meta text-ink-subtle truncate" title={refAudio.fileName}>{refAudio.fileName}</span>
                    {refSeconds ? (
                      <span className="font-mono text-meta text-ink-muted shrink-0">
                        {isTrimmed && selectedSeconds ? `${selectedSeconds.toFixed(1)} s de ${refSeconds.toFixed(1)} s` : `${refSeconds.toFixed(1)} s`}
                      </span>
                    ) : null}
                    <button onClick={() => setReference(null)} className="btn-secondary shrink-0" aria-label="Quitar audio"><X size={13} /></button>
                  </div>
                  {refDecoding ? (
                    <div className="flex items-center gap-2 text-meta text-ink-subtle"><Loader size={13} className="animate-spin" /> Cargando forma de onda…</div>
                  ) : refBuffer ? (
                    <>
                      <AudioTrimEditor
                        key={refAudio.base64.length + refAudio.fileName}
                        buffer={refBuffer}
                        onChange={(s, e) => setRefTrim({ start: s, end: e })}
                        onApply={applyTrim}
                      />
                      <p className="text-meta text-ink-subtle">Arrastra los marcadores para quedarte con {idealLength} de voz limpia, sin música ni ruido. Solo se clona la parte seleccionada.</p>
                    </>
                  ) : (
                    <audio
                      controls
                      src={`data:${refAudio.mime};base64,${refAudio.base64}`}
                      onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setRefSeconds(d) }}
                      className="w-full h-9"
                    />
                  )}
                </div>
              ) : (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]) }}
                  className="flex flex-wrap items-center justify-center gap-2 p-6 rounded-xl border border-dashed border-hairline text-meta text-ink-subtle"
                >
                  <span className="w-full text-center mb-1">Arrastra un audio aquí o</span>
                  <button onClick={() => fileRef.current?.click()} className="btn-secondary flex items-center gap-1.5"><Upload size={13} /> Subir archivo</button>
                  <button onClick={() => setShowPicker(true)} className="btn-secondary flex items-center gap-1.5"><FolderOpen size={13} /> Biblioteca</button>
                  <button onClick={() => setRecorder('mic')} className="btn-secondary flex items-center gap-1.5"><Mic size={13} /> Grabar</button>
                  <button
                    onClick={() => setRecorder('system')}
                    className="btn-secondary flex items-center gap-1.5"
                    title="Graba lo que está sonando en el computador, por ejemplo un video de YouTube"
                  >
                    <MonitorSpeaker size={13} /> Grabar sistema
                  </button>
                  <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
                </div>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-2">
                <label htmlFor="vc-ref-text" className="eyebrow">
                  {engine.needsTranscript ? 'Transcripción exacta del audio' : 'Transcripción del audio (opcional)'}
                </label>
                <button onClick={transcribe} disabled={!refAudio || transcribing} className="text-meta text-accent-400 hover:text-accent-300 disabled:opacity-40 flex items-center gap-1">
                  {transcribing ? <Loader size={12} className="animate-spin" /> : <Wand2 size={12} />}
                  {transcribing ? 'Transcribiendo…' : 'Transcribir automáticamente'}
                </button>
              </div>
              <textarea
                id="vc-ref-text"
                value={refText}
                onChange={(e) => setRefText(e.target.value)}
                placeholder="Lo que se dice en el audio, palabra por palabra"
                className="input-field resize-y min-h-[80px] leading-relaxed"
              />
              {refWarning && <p className="text-meta text-red-400 mt-2">{refWarning}</p>}
              {!refWarning && transcriptStale && (
                <p className="text-meta text-amber-400 mt-2">Cambiaste el recorte después de transcribir: revisa que el texto siga coincidiendo o vuelve a transcribir.</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              {voices.length > 0 && <button onClick={() => { resetForm(); setCreating(false) }} className="btn-secondary">Cancelar</button>}
              <button onClick={clone} disabled={!canClone} className="btn-primary flex items-center gap-1.5">
                {cloning ? <Loader size={13} className="animate-spin" /> : <AudioLines size={13} />}
                {cloning ? 'Clonando…' : 'Clonar voz'}
              </button>
            </div>
          </div>
        ) : selected && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl border border-hairline bg-surface-soft space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-body text-ink font-emphasis truncate">{selected.name}</p>
                  <p className="text-meta text-ink-subtle">
                    {LANGUAGE_LABELS[selected.language] || selected.language}
                    {selected.referenceSeconds ? ` · referencia de ${selected.referenceSeconds.toFixed(1)} s` : ''}
                    {` · ${selected.engineLabel || 'Qwen3-TTS 1.7B'} (${selected.providerLabel || 'fal.ai'})`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {selected.canReclone !== false && (
                    <button onClick={() => reclone(selected)} className="btn-secondary flex items-center gap-1.5" title="Volver a clonar desde la referencia guardada">
                      <RefreshCw size={13} /> Reclonar
                    </button>
                  )}
                  <button onClick={() => remove(selected)} className="btn-secondary" aria-label="Borrar voz" title="Borrar voz"><Trash2 size={13} /></button>
                </div>
              </div>
              {referenceSrc && <audio controls src={referenceSrc} className="w-full h-9" />}
              {selected.referenceText && <p className="text-meta text-ink-subtle">“{selected.referenceText}”</p>}
            </div>

            <div>
              <div className="flex items-baseline justify-between mb-2">
                <label htmlFor="vc-text" className="eyebrow">Texto</label>
                <span className="font-mono text-eyebrow text-ink-subtle">{text.trim().length} car. · ~${cost.toFixed(3)}</span>
              </div>
              <textarea
                id="vc-text"
                ref={textRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) generate() }}
                placeholder={selected.audioTags ? `Escribe lo que dirá ${selected.name}… Ej.: [whispering] No le digas a nadie. [laughs]` : `Escribe lo que dirá ${selected.name}…`}
                className="input-field resize-y min-h-[110px] leading-relaxed"
              />
              {selected.audioTags && (
                <div className="mt-2 space-y-1.5">
                  {AUDIO_TAGS.map((g) => (
                    <div key={g.group} className="flex flex-wrap items-center gap-1.5">
                      <span className="text-meta text-ink-subtle w-28 shrink-0">{g.group}</span>
                      {g.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => insertTag(t)}
                          className="h-6 px-2 rounded-pill border border-hairline font-mono text-[11px] text-ink-muted hover:text-ink hover:bg-surface-800/60"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  ))}
                  <p className="text-meta text-ink-subtle">
                    Emoción y forma de hablar van antes de las palabras; los sonidos, donde ocurren. Las etiquetas van en inglés y cuentan como caracteres.
                    {lines.length === 0 ? ' La primera línea activa la voz en BytePlus ($2 una vez, salvo que uses un ID de la consola).' : ''}
                  </p>
                </div>
              )}
            </div>

            {selected.audioTags && (
              <div>
                <label htmlFor="vc-style" className="eyebrow mb-2 block">Estilo (opcional, en inglés)</label>
                <input
                  id="vc-style"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Ej.: Warm and natural · Tired, speaking quietly · Excited sports commentator"
                  className="input-field"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <select value={genLanguage} onChange={(e) => setGenLanguage(e.target.value)} className="input-field max-w-[220px]" aria-label="Idioma">
                <option value="">Idioma de la voz ({LANGUAGE_LABELS[selected.language] || selected.language})</option>
                {languages.map((l) => <option key={l} value={l}>{LANGUAGE_LABELS[l] || l}</option>)}
              </select>
              <button onClick={generate} disabled={generating || !text.trim()} className="btn-primary flex items-center gap-1.5">
                {generating ? <Loader size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {generating ? 'Generando…' : 'Generar'}
              </button>
            </div>

            {lines.length > 0 && (
              <div className="space-y-2">
                <p className="eyebrow">Últimos audios con esta voz</p>
                {lines.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl border border-hairline">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="text-meta text-ink truncate" title={a.prompt}>{a.prompt}</p>
                      <audio controls preload="none" src={srcUrl(a.localPath || a.filePath)} className="w-full h-8" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {showPicker && <AudioLibraryPicker onClose={() => setShowPicker(false)} onSelect={(a) => { setReference(a); setShowPicker(false) }} />}
      {recorder && <RecorderModal key={recorder} source={recorder} onClose={() => setRecorder(null)} onConfirm={(a) => { setReference(a); setRecorder(null) }} />}
    </div>
  )
}

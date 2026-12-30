import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle, AudioLines, ChevronDown, FolderOpen, Globe, Info, Loader, Mic, MonitorSpeaker, Upload, Wand2, X } from 'lucide-react'
import { AudioLibraryPicker } from './AudioLibraryPicker'
import { RecorderModal } from './RecorderModal'
import { AudioTrimEditor } from './AudioTrimEditor'
import { CHIP, POPUP, POPUP_TITLE } from './voice-ui'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SelectorOption } from '../ui/SelectorOption'
import { ProviderLogo } from '../icons/ProviderLogos'
import { audioBufferToBase64, decodeBase64Audio, sliceAudioBuffer } from '../../lib/wav'
import {
  BYTEPLUS_ENGINE, ENGINE_PROVIDER, FALLBACK_ENGINE, MAX_REFERENCE_SECONDS, MIN_CHARS_PER_SECOND,
  cloneApi, cloneStorageNote, errMsg, langLabel, useCloneInfo, type ClonedVoice, type RefAudio,
} from './voice-clone'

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

const chevron = (open: boolean) => `text-surface-400 flex-shrink-0 transition-transform duration-150 ${open ? 'rotate-180 text-surface-200' : ''}`

/**
 * "Clonar voz": everything a new cloned voice needs, in one dialog. A reference clip (from the
 * library, a file, the microphone or what the computer is playing), trimmed in place, its
 * transcript when the model asks for it, the model that clones and the language of the clip.
 * A cloned voice is not edited afterwards: to change it, clone again.
 */
export function VoiceCloneModal({ from, onClose, onCreated }: {
  /** Start from this voice's reference, to clone it with another model */
  from?: ClonedVoice | null
  onClose: () => void
  onCreated: (voice: ClonedVoice) => void
}) {
  const { configured, languages, engines } = useCloneInfo()
  const [engineId, setEngineId] = useState('')
  const [name, setName] = useState('')
  const [language, setLanguage] = useState('Spanish')
  const [refAudio, setRefAudio] = useState<RefAudio | null>(null)
  const [refText, setRefText] = useState('')
  const [refSeconds, setRefSeconds] = useState<number | null>(null)
  const [refBuffer, setRefBuffer] = useState<AudioBuffer | null>(null)
  const [refDecoding, setRefDecoding] = useState(false)
  const [refTrim, setRefTrim] = useState<{ start: number; end: number } | null>(null)
  /** The trim the current transcript was made for, to flag it when the selection changes */
  const [transcribedTrim, setTranscribedTrim] = useState('')
  const [transcribing, setTranscribing] = useState(false)
  /** BytePlus: a voice id bought in its console (S_…), instead of a new $2 post-paid voice */
  const [speakerSlot, setSpeakerSlot] = useState('')
  const [cloning, setCloning] = useState(false)
  const [showPicker, setShowPicker] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  /** Which recorder is open: the microphone or what is playing through the speakers */
  const [recorder, setRecorder] = useState<'mic' | 'system' | null>(null)
  const [modelOpen, setModelOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // First model that can clone now; when cloning an existing voice again, one it does not have yet
  useEffect(() => {
    if (!engines.length) return
    setEngineId((cur) => {
      if (engines.some((e) => e.id === cur && e.available)) return cur
      const other = from ? engines.find((e) => e.available && e.id !== from.engine) : null
      return (other || engines.find((e) => e.available) || engines[0]).id
    })
  }, [engines, from])

  const setReference = (audio: RefAudio | null) => {
    setRefAudio(audio)
    setRefText('')
    setTranscribedTrim('')
    setRefSeconds(audio?.duration && Number.isFinite(audio.duration) ? audio.duration : null)
  }

  // "Clonar con otro modelo": the form opens with that voice's reference, transcript and name
  useEffect(() => {
    if (!from) return
    let cancelled = false
    cloneApi()?.reference(from.id).then((r: any) => {
      if (cancelled) return
      if (!r?.base64) { toast.error('No se encontró el audio de referencia de esta voz'); return }
      const ext = /mpeg|mp3/.test(r.mime) ? 'mp3' : /webm/.test(r.mime) ? 'webm' : /ogg/.test(r.mime) ? 'ogg' : /mp4|m4a/.test(r.mime) ? 'm4a' : 'wav'
      setReference({ base64: r.base64, mime: r.mime || 'audio/wav', fileName: `${from.name}.${ext}` })
      setRefText(from.referenceText || '')
    }).catch((err: any) => toast.error(errMsg(err)))
    setName(from.name)
    setLanguage(from.language || 'Spanish')
    return () => { cancelled = true }
  }, [from])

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

  // Escape closes the dialog, unless a recorder or the library is open on top of it
  const busy = cloning || !!recorder || showPicker
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const engine = engines.find((e) => e.id === engineId) || engines[0] || FALLBACK_ENGINE
  const engineList = engines.length ? engines : [FALLBACK_ENGINE]
  const maxSeconds = engine.maxSeconds || MAX_REFERENCE_SECONDS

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
      const res = await cloneApi()?.transcribe({ ...audio, language: language === 'Auto' ? undefined : language })
      setRefText(res?.text || '')
      setTranscribedTrim(trimKey)
    } catch (err) {
      toast.error(`No se pudo transcribir: ${errMsg(err)}`)
    } finally {
      setTranscribing(false)
    }
  }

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
  /** What is missing to clone, in the order the form asks for it */
  const blocker: string | null = cloning || transcribing ? null
    : configured === false ? 'Falta un proveedor: configura fal.ai, Replicate, ElevenLabs, BytePlus o APIMart en Providers'
    : !engine.available ? (engine.reason || 'Este modelo no está disponible ahora')
    : !name.trim() ? 'Ponle un nombre a la voz'
    : !refAudio ? 'Agrega un audio de referencia'
    : refWarning ? 'Ajusta el audio de referencia'
    : engine.needsTranscript && !refText.trim() ? 'Falta la transcripción del audio'
    : needsLanguage ? 'Elige el idioma del audio'
    : null
  const canClone = !blocker && !cloning && !transcribing

  const clone = async () => {
    const audio = effectiveReference()
    if (!audio || !canClone) return
    setCloning(true)
    try {
      const voice: ClonedVoice = await cloneApi()?.create({
        ...audio,
        name: name.trim(),
        referenceText: refText.trim(),
        language,
        engine: engine.id,
        ...(engine.id === BYTEPLUS_ENGINE && speakerSlot.trim() ? { speakerSlot: speakerSlot.trim() } : {}),
      })
      toast.success(`Voz “${voice.name}” clonada con ${engine.label} (${engine.providerLabel})`)
      onCreated(voice)
    } catch (err) {
      toast.error(`No se pudo clonar: ${errMsg(err)}`)
    } finally {
      setCloning(false)
    }
  }

  return (
    <>
      <div className="modal-scrim z-50 flex items-center justify-center" onClick={() => { if (!cloning) onClose() }}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clonar voz"
          className={`modal-surface relative w-[640px] max-w-[94vw] max-h-[88vh] flex flex-col overflow-hidden transition-shadow ${dragOver ? 'ring-2 ring-accent-400' : ''}`}
          onClick={(e) => e.stopPropagation()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false) }}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); onFile(e.dataTransfer.files?.[0]) }}
        >
          {/* Header */}
          <div className="flex-shrink-0 flex items-start gap-3 pl-6 pr-4 pt-5 pb-3">
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-surface-100">{from ? 'Clonar la voz con otro modelo' : 'Clonar voz'}</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-surface-500">
                Unos segundos de voz limpia bastan. Usa solo voces propias o de personas que te hayan dado permiso.
              </p>
            </div>
            <button onClick={onClose} disabled={cloning} title="Cerrar" aria-label="Cerrar" className="size-7 rounded-full flex items-center justify-center flex-shrink-0 text-surface-500 hover:text-surface-100 hover:bg-surface-800 disabled:opacity-40 transition-colors">
              <X size={14} />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-4 space-y-5">
            {/* Name */}
            <section>
              <label htmlFor="vc-name" className="eyebrow mb-2 block">Nombre</label>
              <input
                id="vc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Cómo se va a llamar la voz"
                autoFocus
                className="input-field"
              />
            </section>

            {/* Reference */}
            <section>
              <p className="eyebrow mb-2">Audio de referencia <span className="normal-case text-surface-600">· ideal {idealLength}</span></p>
              {refAudio ? (
                <div className="space-y-3 p-3 rounded-2xl border border-surface-800 bg-surface-900/50">
                  <div className="flex items-center gap-2.5">
                    <AudioLines size={14} className="text-surface-400 flex-shrink-0" />
                    <span className="flex-1 min-w-0 text-xs text-surface-200 truncate" title={refAudio.fileName}>{refAudio.fileName}</span>
                    {refSeconds ? (
                      <span className="font-mono text-[11px] text-surface-400 flex-shrink-0">
                        {isTrimmed && selectedSeconds ? `${selectedSeconds.toFixed(1)} s de ${refSeconds.toFixed(1)} s` : `${refSeconds.toFixed(1)} s`}
                      </span>
                    ) : null}
                    <button
                      onClick={() => setReference(null)}
                      title="Quitar audio"
                      aria-label="Quitar audio"
                      className="size-6 rounded-full flex items-center justify-center flex-shrink-0 text-surface-500 hover:text-surface-100 hover:bg-surface-800 transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  {refDecoding ? (
                    <div className="flex items-center gap-2 text-[11px] text-surface-500"><Loader size={13} className="animate-spin text-accent-400" /> Cargando forma de onda…</div>
                  ) : refBuffer ? (
                    <>
                      <AudioTrimEditor
                        key={refAudio.base64.length + refAudio.fileName}
                        buffer={refBuffer}
                        onChange={(s, e) => setRefTrim({ start: s, end: e })}
                        onApply={applyTrim}
                      />
                      <p className="text-[10px] text-surface-600">Arrastra los marcadores para quedarte con {idealLength} de voz limpia, sin música ni ruido. Solo se clona la parte seleccionada.</p>
                    </>
                  ) : (
                    <audio
                      controls
                      src={`data:${refAudio.mime};base64,${refAudio.base64}`}
                      onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setRefSeconds(d) }}
                      className="w-full h-9"
                    />
                  )}
                  {refWarning && (
                    <p className="flex items-start gap-1.5 text-[11px] text-red-600 dark:text-red-300"><AlertCircle size={12} className="flex-shrink-0 mt-0.5" /> {refWarning}</p>
                  )}
                </div>
              ) : (
                <div className={`flex flex-col items-center justify-center gap-3 py-7 rounded-2xl border border-dashed transition-colors ${dragOver ? 'border-accent-500/60 bg-accent-500/5' : 'border-surface-700'}`}>
                  <AudioLines size={22} className="text-surface-600" />
                  <div className="text-center">
                    <p className="text-sm text-surface-200">Suelta un audio con la voz que quieres clonar</p>
                    <p className="text-[11px] text-surface-500 mt-0.5">o elige de dónde sale</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button onClick={() => setShowPicker(true)} className={CHIP}><FolderOpen size={12} /> Biblioteca</button>
                    <button onClick={() => fileRef.current?.click()} className={CHIP}><Upload size={12} /> Subir</button>
                    <button onClick={() => setRecorder('mic')} className={CHIP}><Mic size={12} /> Grabar micrófono</button>
                    <button onClick={() => setRecorder('system')} className={CHIP} title="Graba lo que está sonando en el computador, por ejemplo un video de YouTube">
                      <MonitorSpeaker size={12} /> Grabar sistema
                    </button>
                  </div>
                </div>
              )}
              <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
            </section>

            {/* Transcript */}
            <section>
              <div className="flex items-baseline justify-between mb-2">
                <label htmlFor="vc-ref-text" className="eyebrow">
                  {engine.needsTranscript ? 'Transcripción exacta del audio' : 'Transcripción del audio'}
                  {!engine.needsTranscript && <span className="normal-case text-surface-600"> · opcional</span>}
                </label>
                <button onClick={transcribe} disabled={!refAudio || transcribing} className="text-[11px] text-surface-300 hover:text-surface-100 disabled:opacity-40 flex items-center gap-1 transition-colors">
                  {transcribing ? <Loader size={12} className="animate-spin" /> : <Wand2 size={12} />}
                  {transcribing ? 'Transcribiendo…' : 'Transcribir automáticamente'}
                </button>
              </div>
              <textarea
                id="vc-ref-text"
                value={refText}
                onChange={(e) => setRefText(e.target.value)}
                placeholder="Lo que se dice en el audio, palabra por palabra"
                className="input-field resize-y min-h-[64px] leading-relaxed"
              />
              {transcriptStale && !refWarning && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-2">Cambiaste el recorte después de transcribir: revisa que el texto siga coincidiendo o vuelve a transcribir.</p>
              )}
            </section>

            {engine.id === BYTEPLUS_ENGINE && (
              <section>
                <label htmlFor="vc-slot" className="eyebrow mb-2 block">ID de voz de la consola de BytePlus <span className="normal-case text-surface-600">· opcional</span></label>
                <input
                  id="vc-slot"
                  value={speakerSlot}
                  onChange={(e) => setSpeakerSlot(e.target.value)}
                  placeholder="S_… — vacío crea una voz nueva de pago por uso ($2 al generar la primera línea)"
                  className="input-field font-mono"
                  spellCheck={false}
                />
                <p className="text-[10px] text-surface-600 mt-1.5">Usa un ID si compraste espacios de voz o tienes las voces de prueba en la consola; cada ID admite hasta 15 entrenamientos.</p>
              </section>
            )}

            {/* What the chosen model does, costs, and where the voice will live */}
            <p className={`flex items-start gap-2 text-[11px] leading-relaxed ${engine.available ? 'text-surface-500' : 'text-amber-700 dark:text-amber-300'}`}>
              {engines.length === 0 && configured !== false ? <Loader size={12} className="animate-spin flex-shrink-0 mt-0.5" /> : engine.available ? <Info size={12} className="flex-shrink-0 mt-0.5" /> : <AlertCircle size={12} className="flex-shrink-0 mt-0.5" />}
              <span>
                {configured === false ? 'Ningún proveedor configurado puede clonar voces.'
                  : engines.length === 0 ? 'Revisando qué proveedores pueden clonar…'
                  : !engine.available ? `${engine.label} (${engine.providerLabel}): ${engine.reason || 'no está disponible ahora'}. Elige otro modelo abajo.`
                  : <><span className="text-surface-300">{engine.label} · {engine.providerLabel}</span> — {engine.priceLabel.replace(/\.$/, '')}. {cloneStorageNote(engine.id)}</>}
              </span>
            </p>
          </div>

          {/* Footer: model and language of the clone, and the Clone button */}
          <div className="flex-shrink-0 flex items-center gap-2 pl-6 pr-4 py-3 border-t border-surface-800">
            <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
              <Popover open={modelOpen} onOpenChange={setModelOpen}>
                <PopoverTrigger asChild>
                  <button className={`${CHIP} max-w-[240px] ${!engine.available ? '!border-amber-500/50' : ''}`} title="Modelo de clonación" disabled={engines.length === 0}>
                    <span className="flex size-3.5 shrink-0 items-center justify-center">
                      <ProviderLogo provider={(engine.provider || ENGINE_PROVIDER[engine.id] || 'fal') as any} size={13} />
                    </span>
                    <span className="text-surface-100 truncate">{engine.label}</span>
                    <ChevronDown size={11} className={chevron(modelOpen)} />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-[340px]`}>
                  <div className={POPUP_TITLE}>Modelo de clonación</div>
                  <div className="space-y-0.5">
                    {engineList.map((e) => (
                      <SelectorOption
                        key={e.id}
                        icon={<ProviderLogo provider={(e.provider || ENGINE_PROVIDER[e.id] || 'fal') as any} size={16} />}
                        label={<>{e.label} <span className="font-normal text-surface-500">· {e.providerLabel}</span></>}
                        description={e.available ? e.priceLabel : (e.reason || 'No disponible')}
                        size="sm"
                        selected={e.id === engine.id}
                        disabled={!e.available}
                        onClick={() => { setEngineId(e.id); setModelOpen(false) }}
                      />
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              <Popover open={langOpen} onOpenChange={setLangOpen}>
                <PopoverTrigger asChild>
                  <button className={`${CHIP} ${needsLanguage ? '!border-amber-500/50' : ''}`} title="Idioma en que habla el audio">
                    <Globe size={12} className="text-surface-400" />
                    <span>{langLabel(language)}</span>
                    <ChevronDown size={11} className={chevron(langOpen)} />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-52`}>
                  <div className={POPUP_TITLE}>Idioma del audio</div>
                  <div className="max-h-[280px] overflow-y-auto space-y-0.5">
                    {languages.map((l) => (
                      <SelectorOption key={l} label={langLabel(l)} size="sm" selected={l === language} onClick={() => { setLanguage(l); setLangOpen(false) }} />
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              <span className="min-w-0 truncate pl-1 text-[11px] text-surface-500" title={blocker || ''}>
                {cloning ? <span className="text-accent-300">Clonando con {engine.label}…</span> : blocker}
              </span>
            </div>

            <button
              onClick={clone}
              disabled={!canClone}
              title={blocker || 'Clonar voz'}
              className="flex-shrink-0 h-10 pl-3.5 pr-4 flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover disabled:bg-brand/50 disabled:cursor-not-allowed text-on-brand rounded-pill text-sm font-medium transition-colors active:scale-[0.98]"
            >
              {cloning ? <Loader size={15} className="animate-spin" /> : <AudioLines size={15} />}
              <span className="leading-none">{cloning ? 'Clonando' : 'Clonar'}</span>
              {!cloning && engine.cloneUsd > 0 && (
                <span className="ml-0.5 border-l border-on-brand/30 pl-2 font-mono text-xs leading-none tabular-nums opacity-90" title={engine.priceLabel}>
                  {engine.cloneUsd < 0.01 ? '<$0.01' : `$${engine.cloneUsd.toFixed(2)}`}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {showPicker && <AudioLibraryPicker onClose={() => setShowPicker(false)} onSelect={(a) => { setReference(a); setShowPicker(false) }} />}
      {recorder && <RecorderModal key={recorder} source={recorder} onClose={() => setRecorder(null)} onConfirm={(a) => { setReference(a); setRecorder(null) }} />}
    </>
  )
}

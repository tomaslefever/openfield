import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertCircle, AudioLines, ChevronDown, Copy, FolderOpen, Globe, Info, Loader, Mic, MonitorSpeaker, Plus,
  RefreshCw, Search, Sparkles, Tags, Trash2, Upload, Wand2, X,
} from 'lucide-react'
import { AudioLibraryPicker } from './AudioLibraryPicker'
import { RecorderModal } from './RecorderModal'
import { AudioTrimEditor } from './AudioTrimEditor'
import { VoiceAvatar } from './VoiceAvatar'
import { VoiceHistorySidebar } from './VoiceHistorySidebar'
import { ELEVENLABS_MODELS, parseAssetParams, prettifyElevenModelId } from './voice-constants'
import { CHIP, POPUP, POPUP_TITLE } from './voice-ui'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SelectorOption } from '../ui/SelectorOption'
import { ProviderLogo } from '../icons/ProviderLogos'
import { getAudioProvider } from '../../lib/audio'
import { audioBufferToBase64, decodeBase64Audio, sliceAudioBuffer } from '../../lib/wav'
import { useWorkspaceStore } from '../../stores/workspace-store'

interface ClonedVoice {
  id: string
  name: string
  provider?: string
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
  provider?: string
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
const ELEVEN_ENGINE = 'elevenlabs-ivc'
const APIMART_ENGINE = 'apimart-seedaudio'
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
  id: 'fal-qwen3', label: 'Qwen3-TTS 1.7B', provider: 'fal', providerLabel: 'fal.ai', cloneUsd: 0.001, usdPer1kChars: 0.09,
  priceLabel: 'clonar < $0.01 · $0.09 / 1.000 car.', needsTranscript: true, maxSeconds: MAX_REFERENCE_SECONDS, minSeconds: 0,
  idealLength: '5–20 s', note: '', available: true,
}
const DEFAULT_LANGUAGES = ['Auto', 'Spanish', 'English', 'Portuguese', 'French', 'German', 'Italian', 'Japanese', 'Korean', 'Chinese', 'Russian']
const LANGUAGE_LABELS: Record<string, string> = {
  Auto: 'Automático', Spanish: 'Español', English: 'Inglés', Portuguese: 'Portugués', French: 'Francés', German: 'Alemán',
  Italian: 'Italiano', Japanese: 'Japonés', Korean: 'Coreano', Chinese: 'Chino', Russian: 'Ruso',
}
const langLabel = (l: string) => LANGUAGE_LABELS[l] || l

const PROVIDER_LABELS: Record<string, string> = { fal: 'fal.ai', replicate: 'Replicate', elevenlabs: 'ElevenLabs', byteplus: 'BytePlus', apimart: 'APIMart' }
const ENGINE_PROVIDER: Record<string, string> = {
  'fal-qwen3': 'fal', 'replicate-qwen3': 'replicate', [ELEVEN_ENGINE]: 'elevenlabs', [BYTEPLUS_ENGINE]: 'byteplus', [APIMART_ENGINE]: 'apimart',
}
/** Model family of an engine: the same model on two providers is one entry of the model filter */
const ENGINE_MODEL: Record<string, string> = {
  'fal-qwen3': 'Qwen3-TTS', 'replicate-qwen3': 'Qwen3-TTS', [BYTEPLUS_ENGINE]: 'Seed TTS 3.0', [APIMART_ENGINE]: 'Seed Audio 1.5',
}

const elevenModelLabel = (id: string) => ELEVENLABS_MODELS.find((m) => m.value === id)?.label || prettifyElevenModelId(id)

/** Voice, model and provider of a line generated with a cloned voice */
function lineInfo(asset: any) {
  const p = parseAssetParams(asset)
  const engine: string = p.cloneEngine || ''
  const provider: string = ENGINE_PROVIDER[engine] || getAudioProvider(asset) || p.provider || ''
  const model = engine === ELEVEN_ENGINE || (!engine && provider === 'elevenlabs')
    ? `ElevenLabs ${p.model ? elevenModelLabel(String(p.model)) : 'TTS'}`
    : ENGINE_MODEL[engine] || (provider === 'apimart' ? 'Seed Audio 1.5' : 'Qwen3-TTS')
  return { voiceId: String(p.clonedVoiceId || ''), voiceName: String(p.clonedVoiceName || p.voiceName || ''), provider, model, params: p }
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

const chevron = (open: boolean) => `text-surface-400 flex-shrink-0 transition-transform duration-150 ${open ? 'rotate-180 text-surface-200' : ''}`

/** One filter of the generations list: "all" plus the values that exist, with how many lines each has */
function FilterChip({ label, allLabel, value, options, onChange }: {
  label: string
  allLabel: string
  value: string
  options: { value: string; label: string; count: number; icon?: React.ReactNode }[]
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)
  const pick = (v: string) => { onChange(v); setOpen(false) }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={`${CHIP} min-w-0 max-w-[132px] !h-6 !px-2 ${current ? '!border-accent-500/40 !text-ink' : ''}`}
          title={current ? `${label}: ${current.label}` : `Filtrar por ${label.toLowerCase()}`}
        >
          <span className="truncate">{current ? current.label : label}</span>
          <ChevronDown size={10} className={chevron(open)} />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" sideOffset={6} className={`${POPUP} w-60`}>
        <div className={POPUP_TITLE}>{label}</div>
        <div className="max-h-[280px] overflow-y-auto space-y-0.5">
          <SelectorOption label={allLabel} size="sm" selected={!value} onClick={() => pick('')} />
          {options.map((o) => (
            <SelectorOption
              key={o.value}
              icon={o.icon}
              label={o.label}
              size="sm"
              selected={o.value === value}
              endContent={<span className="font-mono text-[10px] text-surface-500">{o.count}</span>}
              onClick={() => pick(o.value)}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Voice cloning: clone a voice from a short clip (and its transcript, for Qwen3-TTS) with one of the
 * models the configured providers offer (fal Qwen3-TTS, Replicate Qwen3-TTS, ElevenLabs instant
 * cloning, BytePlus Seed TTS 3.0), then speak any text with it. Lines land in the library as voices,
 * like ElevenLabs ones. Seed TTS voices also take [audio tags] in the text and a style instruction.
 *
 * Layout, same as "Generar voz": cloned voices on the left, the composer in the middle and every
 * line generated with a cloned voice on the right, filtered by voice, model or provider.
 */
export function VoiceClonePanel({ onGenerated }: { voiceAssets?: any[]; onGenerated?: () => void }) {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [languages, setLanguages] = useState<string[]>(DEFAULT_LANGUAGES)
  const [usdPer1k, setUsdPer1k] = useState(0.09)
  const [engines, setEngines] = useState<CloneEngine[]>([])
  const [engineId, setEngineId] = useState<string>('')
  const [voices, setVoices] = useState<ClonedVoice[]>([])
  const [selectedId, setSelectedId] = useState<string>('')
  const [creating, setCreating] = useState(false)
  const [voiceSearch, setVoiceSearch] = useState('')

  // Generations made with cloned voices, and their filters ('' = all)
  const [generations, setGenerations] = useState<any[]>([])
  const [fVoice, setFVoice] = useState('')
  const [fModel, setFModel] = useState('')
  const [fProvider, setFProvider] = useState('')
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeId)
  const noSentinelRef = useRef<HTMLDivElement | null>(null)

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
  const [dragOver, setDragOver] = useState(false)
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
  /** ElevenLabs voices: the TTS model that speaks the line ('' = the app's default) */
  const [elevenModel, setElevenModel] = useState('')
  const [elevenDefaultModel, setElevenDefaultModel] = useState('eleven_v4')
  const [elevenModels, setElevenModels] = useState<{ id: string; name: string; detail?: string }[]>([])

  const [modelOpen, setModelOpen] = useState(false)
  const [langOpen, setLangOpen] = useState(false)

  const loadGenerations = useCallback(async () => {
    try {
      const list = await api()?.generations?.()
      setGenerations(Array.isArray(list) ? list : [])
    } catch (err) {
      console.error('[VoiceClonePanel] Could not load the generations:', err)
    }
  }, [])

  const loadVoices = useCallback(async () => {
    const list = await api()?.list()
    const vs: ClonedVoice[] = Array.isArray(list) ? list : []
    setVoices(vs)
    setSelectedId((cur) => (cur && vs.some((v) => v.id === cur) ? cur : vs[0]?.id || ''))
    return vs
  }, [])

  const load = useCallback(async () => {
    // The voice list is local and instant; the models' availability checks balances and plans online
    const loadInfo = (async () => {
      const info = await api()?.info()
      setConfigured(!!info?.configured)
      if (Array.isArray(info?.languages) && info.languages.length) setLanguages(info.languages)
      if (info?.usdPer1kChars) setUsdPer1k(info.usdPer1kChars)
      if (info?.elevenDefaultModel) setElevenDefaultModel(info.elevenDefaultModel)
      const es: CloneEngine[] = Array.isArray(info?.engines) ? info.engines : []
      setEngines(es)
      // Keep the user's pick while it still works; otherwise the first model that can clone now
      setEngineId((cur) => (es.some((e) => e.id === cur && e.available) ? cur : es.find((e) => e.available)?.id || es[0]?.id || ''))
    })()
    const loadList = (async () => {
      const vs = await loadVoices()
      if (vs.length === 0) setCreating(true)
    })()
    const results = await Promise.allSettled([loadInfo, loadList])
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failed) toast.error(errMsg(failed.reason))
  }, [loadVoices])

  useEffect(() => { load() }, [load])
  useEffect(() => { loadGenerations() }, [loadGenerations, activeWorkspaceId])

  // Lines can also arrive from the MCP, be deleted or starred in the player; the MCP can clone and
  // delete voices too, and announces it the same way
  useEffect(() => {
    const electron = (window as any).electronAPI
    if (!electron?.on) return
    const unsubChanged = electron.on('assets:changed', () => { loadGenerations(); loadVoices().catch(() => {}) })
    const unsubUpdated = electron.on('assets:updated', (asset: any) => {
      if (asset?.id) setGenerations((prev) => prev.map((a) => (a.id === asset.id ? asset : a)))
    })
    return () => {
      try { unsubChanged?.() } catch {}
      try { unsubUpdated?.() } catch {}
    }
  }, [loadGenerations, loadVoices])

  const selected = voices.find((v) => v.id === selectedId) || null
  const engine = engines.find((e) => e.id === engineId) || engines[0] || FALLBACK_ENGINE
  const maxSeconds = engine.maxSeconds || MAX_REFERENCE_SECONDS
  const isElevenVoice = selected?.engine === ELEVEN_ENGINE
  /** Seed TTS 3.0 and Seed Audio 1.5 take a style instruction for the line */
  const takesStyle = !!selected && (!!selected.audioTags || selected.engine === APIMART_ENGINE)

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

  // The ElevenLabs model list, the first time a voice cloned there is opened
  useEffect(() => {
    if (!isElevenVoice || elevenModels.length) return
    let cancelled = false
    ;(window as any).electronAPI?.elevenlabs?.models?.().then((raw: { id: string; label?: string; name?: string; detail?: string }[]) => {
      if (cancelled) return
      setElevenModels((raw || []).filter((m) => m?.id).map((m) => ({ id: m.id, name: m.label || m.name || prettifyElevenModelId(m.id), detail: m.detail })))
    }).catch(() => {})
    return () => { cancelled = true }
  }, [isElevenVoice, elevenModels.length])

  // ── Generations: info, counts and filters ──
  const lines = useMemo(() => generations.map((asset) => ({ asset, ...lineInfo(asset) })), [generations])

  const countByVoice = useMemo(() => {
    const map = new Map<string, number>()
    for (const l of lines) map.set(l.voiceId, (map.get(l.voiceId) || 0) + 1)
    return map
  }, [lines])

  const voiceOptions = useMemo(() => {
    const out = voices.filter((v) => countByVoice.has(v.id)).map((v) => ({
      value: v.id, label: v.name, count: countByVoice.get(v.id) || 0, icon: <VoiceAvatar seed={v.id} name={v.name} size={16} />,
    }))
    // Lines of voices that were deleted keep the name they were generated with
    const known = new Set(voices.map((v) => v.id))
    const gone = new Map<string, { label: string; count: number }>()
    for (const l of lines) {
      if (!l.voiceId || known.has(l.voiceId)) continue
      const g = gone.get(l.voiceId) || { label: `${l.voiceName || 'Voz'} (borrada)`, count: 0 }
      g.count++
      gone.set(l.voiceId, g)
    }
    for (const [value, g] of gone) out.push({ value, label: g.label, count: g.count, icon: <VoiceAvatar seed={value} name={g.label} size={16} /> })
    return out
  }, [voices, lines, countByVoice])

  const modelOptions = useMemo(() => {
    const map = new Map<string, number>()
    for (const l of lines) map.set(l.model, (map.get(l.model) || 0) + 1)
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, label: value, count }))
  }, [lines])

  const providerOptions = useMemo(() => {
    const map = new Map<string, number>()
    for (const l of lines) if (l.provider) map.set(l.provider, (map.get(l.provider) || 0) + 1)
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({
      value, label: PROVIDER_LABELS[value] || value, count, icon: <ProviderLogo provider={value as any} size={14} />,
    }))
  }, [lines])

  // A filter whose value no longer exists (its last line was deleted) would hide everything
  useEffect(() => {
    if (fVoice && !voiceOptions.some((o) => o.value === fVoice)) setFVoice('')
    if (fModel && !modelOptions.some((o) => o.value === fModel)) setFModel('')
    if (fProvider && !providerOptions.some((o) => o.value === fProvider)) setFProvider('')
  }, [fVoice, fModel, fProvider, voiceOptions, modelOptions, providerOptions])

  const filteredAssets = useMemo(
    () => lines.filter((l) => (!fVoice || l.voiceId === fVoice) && (!fModel || l.model === fModel) && (!fProvider || l.provider === fProvider)).map((l) => l.asset),
    [lines, fVoice, fModel, fProvider],
  )
  const hasFilters = !!(fVoice || fModel || fProvider)

  const voiceNameOfAsset = useCallback((asset: any) => {
    const info = lineInfo(asset)
    return voices.find((v) => v.id === info.voiceId)?.name || info.voiceName || null
  }, [voices])

  const modelLabelOfId = useCallback((id: string) => {
    if (id.startsWith('eleven_')) return `ElevenLabs ${elevenModels.find((m) => m.id === id)?.name || elevenModelLabel(id)}`
    if (/seed-tts/i.test(id)) return 'Seed TTS 3.0'
    if (/seed-audio/i.test(id)) return 'Seed Audio 1.5'
    if (/qwen/i.test(id)) return 'Qwen3-TTS'
    return id
  }, [elevenModels])

  // ── New voice form ──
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

  const startNewVoice = () => {
    resetForm()
    setCreating(true)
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

  /** Opens the new-voice form with this voice's reference, to clone it with another model */
  const cloneWithAnotherModel = async (voice: ClonedVoice) => {
    setModelOpen(false)
    try {
      const r = await api()?.reference(voice.id)
      if (!r?.base64) throw new Error('No se encontró el audio de referencia de esta voz')
      const ext = /mpeg|mp3/.test(r.mime) ? 'mp3' : /webm/.test(r.mime) ? 'webm' : /ogg/.test(r.mime) ? 'ogg' : /mp4|m4a/.test(r.mime) ? 'm4a' : 'wav'
      setReference({ base64: r.base64, mime: r.mime || 'audio/wav', fileName: `${voice.name}.${ext}` })
      setRefText(voice.referenceText || '')
      setName(voice.name)
      setLanguage(voice.language || 'Spanish')
      setSpeakerSlot('')
      // Start on a model other than the one the voice already has
      setEngineId((cur) => (cur !== voice.engine ? cur : engines.find((e) => e.available && e.id !== voice.engine)?.id || cur))
      setCreating(true)
    } catch (err) {
      toast.error(errMsg(err))
    }
  }

  const remove = async (voice: ClonedVoice) => {
    const remote = voice.engine === ELEVEN_ENGINE ? ' También se borra de tu cuenta de ElevenLabs y libera su espacio de voz.'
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

  // ── Generation ──
  const generate = async () => {
    if (!selected || !text.trim() || generating) return
    setGenerating(true)
    try {
      await api()?.generate({
        voiceId: selected.id,
        text: text.trim(),
        language: genLanguage || undefined,
        ...(takesStyle && instructions.trim() ? { instructions: instructions.trim() } : {}),
        ...(isElevenVoice && elevenModel ? { model: elevenModel } : {}),
      })
      await loadGenerations()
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

  /** "Usar de nuevo" in the player: the line goes back to the composer with its voice */
  const reuseLine = (asset: any) => {
    const info = lineInfo(asset)
    const voice = voices.find((v) => v.id === info.voiceId)
    if (!voice) {
      toast.error('La voz de esta generación ya no existe: se copió solo el texto.')
    } else {
      setSelectedId(voice.id)
      if (voice.engine === ELEVEN_ENGINE && info.params.model) setElevenModel(String(info.params.model))
    }
    setCreating(false)
    setText(asset.prompt || '')
    setInstructions(typeof info.params.instructions === 'string' ? info.params.instructions : '')
    requestAnimationFrame(() => textRef.current?.focus())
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
  /** What is missing to clone, in the order the form asks for it */
  const cloneBlocker: string | null = cloning || transcribing ? null
    : !engine.available ? (engine.reason || 'Este modelo no está disponible ahora')
    : !refAudio ? 'Agrega un audio de referencia'
    : refWarning ? 'Ajusta el audio de referencia'
    : engine.needsTranscript && !refText.trim() ? 'Falta la transcripción del audio'
    : needsLanguage ? 'Elige el idioma del audio'
    : !name.trim() ? 'Ponle un nombre a la voz'
    : null
  const canClone = !cloneBlocker && !cloning && !transcribing

  const visibleVoices = voiceSearch.trim()
    ? voices.filter((v) => v.name.toLowerCase().includes(voiceSearch.trim().toLowerCase()))
    : voices

  if (configured === false) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="w-14 h-14 rounded-full bg-surface-800/80 border border-surface-700 flex items-center justify-center">
          <AudioLines size={24} className="text-surface-400" />
        </div>
        <p className="text-sm text-surface-200">Falta un proveedor para clonar voces</p>
        <p className="text-[11px] text-surface-500 max-w-sm">Configura una API key de fal.ai, Replicate, ElevenLabs, BytePlus o APIMart en Providers.</p>
      </div>
    )
  }

  const engineList = engines.length ? engines : [FALLBACK_ENGINE]
  const currentElevenModel = elevenModel || elevenDefaultModel
  const elevenOptions = [
    ...elevenModels,
    ...ELEVENLABS_MODELS.filter((s) => !elevenModels.some((m) => m.id === s.value)).map((s) => ({ id: s.value, name: s.label, detail: undefined as string | undefined })),
  ]
  const genModelLabel = !selected ? ''
    : isElevenVoice ? (elevenOptions.find((m) => m.id === currentElevenModel)?.name || elevenModelLabel(currentElevenModel))
    : (selected.engineLabel || 'Qwen3-TTS 1.7B')
  const selectedProvider = selected ? (ENGINE_PROVIDER[selected.engine || ''] || selected.provider || 'fal') : 'fal'

  const filters = lines.length > 0 ? (
    <div className="flex flex-wrap items-center gap-1.5">
      <FilterChip label="Voz" allLabel="Todas las voces" value={fVoice} options={voiceOptions} onChange={setFVoice} />
      <FilterChip label="Modelo" allLabel="Todos los modelos" value={fModel} options={modelOptions} onChange={setFModel} />
      <FilterChip label="Proveedor" allLabel="Todos los proveedores" value={fProvider} options={providerOptions} onChange={setFProvider} />
      {hasFilters && (
        <button
          onClick={() => { setFVoice(''); setFModel(''); setFProvider('') }}
          title="Quitar filtros"
          className="ml-auto w-6 h-6 rounded-full flex items-center justify-center text-surface-500 hover:text-surface-100 hover:bg-surface-800/80 transition-colors"
        >
          <X size={12} />
        </button>
      )}
    </div>
  ) : undefined

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* ── Cloned voices ── */}
      <aside className="w-60 flex-shrink-0 border-r border-surface-800 bg-surface-950/80 flex flex-col min-h-0">
        <div className="flex items-center gap-2 h-12 px-3 border-b border-surface-800 flex-shrink-0">
          <AudioLines size={14} className="text-surface-500" />
          <span className="text-xs font-semibold text-surface-200">Voces clonadas</span>
          <span className="text-[10px] text-surface-500 font-mono">{voices.length}</span>
        </div>

        <div className="p-2 flex-shrink-0 space-y-2">
          <button
            onClick={startNewVoice}
            className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-xl border border-dashed transition-colors ${
              creating ? 'border-accent-500/50 bg-accent-500/[0.07] text-ink' : 'border-surface-700 text-surface-300 hover:text-ink hover:border-surface-600 hover:bg-surface-800/50'
            }`}
          >
            <span className="w-8 h-8 rounded-full bg-surface-800 flex items-center justify-center flex-shrink-0"><Plus size={14} /></span>
            <span className="text-xs font-medium">Nueva voz</span>
          </button>
          {voices.length > 6 && (
            <div className="relative flex items-center">
              <Search size={12} className="absolute left-2.5 text-surface-500" />
              <input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Buscar voz…"
                className="w-full bg-surface-800/90 text-xs text-surface-200 pl-7 pr-2 py-1.5 rounded-lg border border-surface-700/80 outline-none focus:border-accent-500 placeholder:text-surface-500 transition-colors"
              />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 px-2 pb-2 space-y-0.5">
          {voices.length === 0 ? (
            <p className="px-3 py-8 text-center text-[11px] leading-relaxed text-surface-600">
              Tus voces clonadas aparecerán aquí. Empieza con un audio de unos segundos.
            </p>
          ) : visibleVoices.length === 0 ? (
            <p className="px-3 py-6 text-center text-[11px] text-surface-600">Ninguna voz coincide.</p>
          ) : visibleVoices.map((v) => {
            const active = !creating && v.id === selectedId
            const n = countByVoice.get(v.id) || 0
            return (
              <button
                key={v.id}
                onClick={() => { setSelectedId(v.id); setCreating(false) }}
                aria-pressed={active}
                className={`group w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-xl border transition-colors outline-none focus-visible:ring-1 focus-visible:ring-accent-500/50 ${
                  active ? 'bg-accent-500/[0.08] border-accent-500/20' : 'border-transparent hover:bg-surface-800/50'
                }`}
              >
                <VoiceAvatar seed={v.id} name={v.name} size={32} />
                <span className="flex-1 min-w-0">
                  <span className={`block text-xs font-medium truncate ${active ? 'text-ink' : 'text-surface-200 group-hover:text-ink'}`}>{v.name}</span>
                  <span className="flex items-center gap-1.5 mt-0.5 min-w-0">
                    <ProviderLogo provider={(ENGINE_PROVIDER[v.engine || ''] || 'fal') as any} size={10} />
                    <span className="text-[10px] text-surface-500 truncate">{v.engineLabel || 'Qwen3-TTS 1.7B'}</span>
                  </span>
                </span>
                {n > 0 && <span className="font-mono text-[10px] text-surface-500 flex-shrink-0" title={`${n} ${n === 1 ? 'generación' : 'generaciones'}`}>{n}</span>}
              </button>
            )
          })}
        </div>

        <p className="px-3 py-2.5 border-t border-surface-800 text-[10px] leading-relaxed text-surface-600 flex-shrink-0">
          Usa solo voces propias o de personas que te hayan dado permiso.
        </p>
      </aside>

      {/* ── Composer ── */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0 px-4 pb-4">
        {creating ? (
          <>
            <div className="flex items-center gap-3 h-14 flex-shrink-0">
              <span className="text-sm font-semibold text-surface-200">Nueva voz clonada</span>
              <span className="text-[11px] text-surface-500 truncate hidden md:inline">Unos segundos de voz limpia bastan</span>
              {voices.length > 0 && (
                <button onClick={() => { resetForm(); setCreating(false) }} className={`${CHIP} ml-auto`}>
                  <X size={12} /> Cancelar
                </button>
              )}
            </div>

            <div
              className={`flex-1 min-h-0 flex flex-col relative overflow-hidden bg-sidebar/90 border rounded-2xl shadow-soft backdrop-blur-xl backdrop-saturate-150 transition-all duration-300 ${
                dragOver ? 'border-accent-400/80 ring-2 ring-accent-400' : 'border-ink/20 focus-within:border-ink/30'
              }`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false) }}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); onFile(e.dataTransfer.files?.[0]) }}
            >
              {cloning && (
                <div className="absolute top-0 inset-x-0 h-0.5 bg-surface-800/60 z-10">
                  <div className="h-full w-1/3 bg-accent-500 animate-pulse" />
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-5 pb-3 space-y-5">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre de la voz"
                  aria-label="Nombre de la voz"
                  className="w-full bg-transparent text-lg font-semibold text-surface-100 placeholder:text-surface-600 outline-none"
                />

                {/* Reference */}
                <section>
                  <p className="eyebrow mb-2">1 · Audio de referencia <span className="normal-case text-surface-600">· ideal {idealLength}</span></p>
                  {refAudio ? (
                    <div className="space-y-3 p-3 rounded-xl border border-surface-800 bg-surface-900/50">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-surface-800 border border-surface-700 flex items-center justify-center flex-shrink-0">
                          <AudioLines size={15} className="text-accent-400" />
                        </div>
                        <span className="flex-1 min-w-0 text-xs text-surface-200 truncate" title={refAudio.fileName}>{refAudio.fileName}</span>
                        {refSeconds ? (
                          <span className="font-mono text-[11px] text-surface-400 flex-shrink-0">
                            {isTrimmed && selectedSeconds ? `${selectedSeconds.toFixed(1)} s de ${refSeconds.toFixed(1)} s` : `${refSeconds.toFixed(1)} s`}
                          </span>
                        ) : null}
                        <button onClick={() => setReference(null)} title="Quitar audio" className={`${CHIP} w-7 justify-center !px-0 hover:!text-red-600 dark:hover:!text-red-300`}>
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
                    <div className={`flex flex-col items-center justify-center gap-3 py-8 rounded-xl border-2 border-dashed transition-colors ${dragOver ? 'border-accent-500/60 bg-accent-500/5' : 'border-surface-700/70'}`}>
                      <div className="w-12 h-12 rounded-full bg-surface-800/80 border border-surface-700 flex items-center justify-center">
                        <AudioLines size={20} className="text-surface-400" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-surface-200">Suelta un audio con la voz que quieres clonar</p>
                        <p className="text-[11px] text-surface-500 mt-0.5">o elige una fuente</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <button onClick={() => setShowPicker(true)} className={CHIP}><FolderOpen size={12} className="text-accent-400" /> Biblioteca</button>
                        <button onClick={() => fileRef.current?.click()} className={CHIP}><Upload size={12} className="text-blue-600 dark:text-blue-400" /> Subir</button>
                        <button onClick={() => setRecorder('system')} className={CHIP} title="Graba lo que está sonando en el computador, por ejemplo un video de YouTube">
                          <MonitorSpeaker size={12} /> Grabar sistema
                        </button>
                        <button onClick={() => setRecorder('mic')} className={`${CHIP} !bg-accent-600 hover:!bg-accent-500 !border-accent-500 !text-on-accent`}>
                          <Mic size={12} /> Grabar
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
                      2 · {engine.needsTranscript ? 'Transcripción exacta del audio' : 'Transcripción del audio'}
                      {!engine.needsTranscript && <span className="normal-case text-surface-600"> · opcional</span>}
                    </label>
                    <button onClick={transcribe} disabled={!refAudio || transcribing} className="text-[11px] text-accent-400 hover:text-accent-300 disabled:opacity-40 flex items-center gap-1">
                      {transcribing ? <Loader size={12} className="animate-spin" /> : <Wand2 size={12} />}
                      {transcribing ? 'Transcribiendo…' : 'Transcribir automáticamente'}
                    </button>
                  </div>
                  <textarea
                    id="vc-ref-text"
                    value={refText}
                    onChange={(e) => setRefText(e.target.value)}
                    placeholder="Lo que se dice en el audio, palabra por palabra"
                    className="input-field resize-y min-h-[72px] leading-relaxed"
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

                {/* What the chosen model does and costs */}
                <div className={`flex items-start gap-2 px-3 py-2 rounded-xl border text-[11px] leading-relaxed ${
                  engine.available ? 'border-surface-800 bg-surface-900/50 text-surface-400' : 'border-amber-500/30 bg-amber-500/[0.06] text-amber-700 dark:text-amber-300'
                }`}>
                  {engines.length === 0 ? <Loader size={12} className="animate-spin flex-shrink-0 mt-0.5" /> : engine.available ? <Info size={12} className="flex-shrink-0 mt-0.5" /> : <AlertCircle size={12} className="flex-shrink-0 mt-0.5" />}
                  <span>
                    {engines.length === 0 ? 'Revisando qué proveedores pueden clonar…'
                      : !engine.available ? `${engine.label} (${engine.providerLabel}): ${engine.reason || 'no está disponible ahora'}. Elige otro modelo abajo.`
                      : <><span className="text-surface-200">{engine.label} · {engine.providerLabel}</span> — {engine.priceLabel}. {engine.note}</>}
                  </span>
                </div>
              </div>

              {/* Bottom bar */}
              <div className="flex items-end gap-2 p-2 flex-shrink-0">
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 pl-1 pb-0.5">
                  <Popover open={modelOpen} onOpenChange={setModelOpen}>
                    <PopoverTrigger asChild>
                      <button className={`${CHIP} max-w-[260px] ${!engine.available ? '!border-amber-500/50' : ''}`} title="Modelo de clonación" disabled={engines.length === 0}>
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

                  <div className="flex-1" />
                  <span className="pr-1 text-[10px] text-surface-400 truncate max-w-[280px]" title={cloneBlocker || ''}>
                    {cloning ? <span className="text-accent-300">Clonando con {engine.label}…</span> : cloneBlocker}
                  </span>
                </div>

                <button
                  onClick={clone}
                  disabled={!canClone}
                  title={cloneBlocker || 'Clonar voz'}
                  className="flex-shrink-0 aspect-square w-16 h-16 p-1 flex flex-col items-center justify-center gap-1 bg-accent-600 hover:bg-accent-500 disabled:bg-accent-600/50 disabled:cursor-not-allowed text-on-accent rounded-xl font-medium transition-all active:scale-[0.97]"
                >
                  {cloning ? <Loader size={16} className="animate-spin" /> : <AudioLines size={16} />}
                  <span className="text-[10px] leading-none opacity-90">{cloning ? 'Clonando' : 'Clonar'}</span>
                </button>
              </div>
            </div>
          </>
        ) : selected ? (
          <>
            <div className="flex items-center gap-3 h-14 flex-shrink-0">
              <VoiceAvatar seed={selected.id} name={selected.name} size={30} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-surface-100 truncate leading-tight">{selected.name}</p>
                <p className="text-[11px] text-surface-500 truncate leading-tight mt-0.5">
                  {langLabel(selected.language)}
                  {selected.referenceSeconds ? ` · referencia de ${selected.referenceSeconds.toFixed(1)} s` : ''}
                  {` · ${countByVoice.get(selected.id) || 0} generaciones`}
                </p>
              </div>
              <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
                <Popover>
                  <PopoverTrigger asChild>
                    <button className={CHIP} title="Escuchar el audio con que se clonó"><AudioLines size={12} className="text-surface-400" /> Referencia</button>
                  </PopoverTrigger>
                  <PopoverContent side="bottom" align="end" sideOffset={6} className={`${POPUP} w-80 p-3`}>
                    <p className="eyebrow mb-2">Audio de referencia</p>
                    {referenceSrc
                      ? <audio controls src={referenceSrc} className="w-full h-9" />
                      : <p className="text-[11px] text-surface-500 flex items-center gap-1.5"><Loader size={12} className="animate-spin" /> Cargando…</p>}
                    {selected.referenceText && <p className="mt-2 text-[11px] leading-relaxed text-surface-400 max-h-40 overflow-y-auto">“{selected.referenceText}”</p>}
                  </PopoverContent>
                </Popover>
                {selected.canReclone !== false && (
                  <button onClick={() => reclone(selected)} className={`${CHIP} w-7 justify-center !px-0`} title="Volver a clonar desde la referencia guardada">
                    <RefreshCw size={12} />
                  </button>
                )}
                <button onClick={() => remove(selected)} className={`${CHIP} w-7 justify-center !px-0 hover:!text-red-600 dark:hover:!text-red-300`} title="Borrar voz" aria-label="Borrar voz">
                  <Trash2 size={12} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden bg-sidebar/90 border border-ink/20 focus-within:border-ink/30 rounded-2xl shadow-soft backdrop-blur-xl backdrop-saturate-150 transition-all duration-300">
              {generating && (
                <div className="absolute top-0 inset-x-0 h-0.5 bg-surface-800/60 z-10">
                  <div className="h-full w-1/3 bg-accent-500 animate-pulse" />
                </div>
              )}

              <textarea
                ref={textRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    generate()
                  }
                }}
                placeholder={selected.audioTags
                  ? `Escribe lo que dirá ${selected.name}…\n\nEj.: [whispering] No le digas a nadie. [laughs]`
                  : `Escribe lo que dirá ${selected.name}…\n\nGuiones, artículos, diálogos: textos largos funcionan perfecto.`}
                className="flex-1 h-full w-full min-h-0 bg-transparent px-6 pt-6 pb-3 text-[15px] leading-7 text-surface-100 placeholder:text-surface-500 resize-none outline-none"
              />

              {takesStyle && (
                <div className="mx-3 mb-1.5 flex items-center gap-2 px-2.5 h-8 rounded-lg bg-surface-900/60 border border-surface-800">
                  <span className="eyebrow flex-shrink-0">Estilo</span>
                  <input
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Opcional, en inglés: Warm and natural · Tired, speaking quietly"
                    aria-label="Estilo de la línea"
                    className="flex-1 min-w-0 bg-transparent text-xs text-surface-200 placeholder:text-surface-600 outline-none"
                  />
                </div>
              )}

              {/* Bottom bar */}
              <div className="flex items-end gap-2 p-2 flex-shrink-0">
                <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 pl-1 pb-0.5">
                  {/* Model */}
                  <Popover open={modelOpen} onOpenChange={setModelOpen}>
                    <PopoverTrigger asChild>
                      <button className={`${CHIP} max-w-[240px]`} title="Modelo">
                        <span className="flex size-3.5 shrink-0 items-center justify-center"><ProviderLogo provider={selectedProvider as any} size={13} /></span>
                        <span className="text-surface-100 truncate">{genModelLabel}</span>
                        <ChevronDown size={11} className={chevron(modelOpen)} />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-[320px]`}>
                      <div className={POPUP_TITLE}>Modelo</div>
                      <div className="max-h-[300px] overflow-y-auto space-y-0.5">
                        {isElevenVoice ? elevenOptions.map((m) => (
                          <SelectorOption
                            key={m.id}
                            icon={<ProviderLogo provider="elevenlabs" size={15} />}
                            label={m.name}
                            description={m.detail}
                            size="sm"
                            selected={m.id === currentElevenModel}
                            onClick={() => { setElevenModel(m.id); setModelOpen(false) }}
                          />
                        )) : (
                          <SelectorOption
                            icon={<ProviderLogo provider={selectedProvider as any} size={15} />}
                            label={<>{selected.engineLabel || 'Qwen3-TTS 1.7B'} <span className="font-normal text-surface-500">· {selected.providerLabel || 'fal.ai'}</span></>}
                            description={`$${(selected.usdPer1kChars ?? usdPer1k).toFixed(2)} / 1.000 car. · la voz vive en este modelo`}
                            size="sm"
                            selected
                          />
                        )}
                      </div>
                      <div className="mt-1 pt-1 border-t border-surface-800">
                        <SelectorOption
                          icon={Copy}
                          label="Clonar esta voz con otro modelo"
                          description="Abre una voz nueva con la misma referencia"
                          size="sm"
                          onClick={() => cloneWithAnotherModel(selected)}
                        />
                      </div>
                    </PopoverContent>
                  </Popover>

                  {/* Language */}
                  <Popover open={langOpen} onOpenChange={setLangOpen}>
                    <PopoverTrigger asChild>
                      <button className={CHIP} title="Idioma de la línea">
                        <Globe size={12} className="text-surface-400" />
                        <span>{langLabel(genLanguage || selected.language)}</span>
                        <ChevronDown size={11} className={chevron(langOpen)} />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-56`}>
                      <div className={POPUP_TITLE}>Idioma de la línea</div>
                      <div className="max-h-[280px] overflow-y-auto space-y-0.5">
                        <SelectorOption
                          label={`Idioma de la voz (${langLabel(selected.language)})`}
                          size="sm"
                          selected={!genLanguage}
                          onClick={() => { setGenLanguage(''); setLangOpen(false) }}
                        />
                        {languages.map((l) => (
                          <SelectorOption key={l} label={langLabel(l)} size="sm" selected={l === genLanguage} onClick={() => { setGenLanguage(l); setLangOpen(false) }} />
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>

                  {/* Audio tags */}
                  {selected.audioTags && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className={CHIP} title="Insertar etiquetas de audio en el texto"><Tags size={12} className="text-surface-400" /> Etiquetas</button>
                      </PopoverTrigger>
                      <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-[340px] p-3`}>
                        <div className="space-y-2.5">
                          {AUDIO_TAGS.map((g) => (
                            <div key={g.group}>
                              <p className="eyebrow mb-1.5">{g.group}</p>
                              <div className="flex flex-wrap gap-1">
                                {g.tags.map((t) => (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() => insertTag(t)}
                                    className="h-6 px-2 rounded-md border border-surface-700 font-mono text-[10px] text-surface-300 hover:text-ink hover:border-surface-600 hover:bg-surface-800/60 transition-colors"
                                  >
                                    {t}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                          <p className="text-[10px] leading-relaxed text-surface-500">
                            Emoción y forma de hablar van antes de las palabras; los sonidos, donde ocurren. Van en inglés y cuentan como caracteres.
                            {(countByVoice.get(selected.id) || 0) === 0 ? ' La primera línea activa la voz en BytePlus ($2 una vez, salvo que uses un ID de la consola).' : ''}
                          </p>
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}

                  <div className="flex-1" />

                  <span className="flex items-center gap-2 pr-1 text-[10px] text-surface-500 tabular-nums">
                    {generating && <span className="text-accent-300 truncate max-w-[220px]">Generando con {selected.name}…</span>}
                    <span>{text.trim().length.toLocaleString()} car.{cost > 0 && <> · ≈${cost.toFixed(3)}</>}</span>
                  </span>
                </div>

                <button
                  onClick={generate}
                  disabled={generating || !text.trim()}
                  title={!text.trim() ? 'Escribe un texto' : 'Generar (Ctrl + Enter)'}
                  className="flex-shrink-0 aspect-square w-16 h-16 p-1 flex flex-col items-center justify-center gap-1 bg-accent-600 hover:bg-accent-500 disabled:bg-accent-600/50 disabled:cursor-not-allowed text-on-accent rounded-xl font-medium transition-all active:scale-[0.97]"
                >
                  {generating ? <Loader size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  <span className="text-[10px] leading-none opacity-90">{generating ? 'Generando' : 'Generar'}</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <Loader size={16} className="animate-spin text-surface-500" />
          </div>
        )}
      </div>

      {/* ── Generations ── */}
      <VoiceHistorySidebar
        title="Generaciones"
        assets={filteredAssets}
        hasMore={false}
        loadingMore={false}
        loadMore={() => {}}
        sentinelRef={noSentinelRef}
        resolveVoiceName={voiceNameOfAsset}
        resolveModelLabel={modelLabelOfId}
        avatarSeed={(asset) => lineInfo(asset).voiceId}
        onRecreate={reuseLine}
        recreateLabel="Usar de nuevo"
        isGenerating={generating}
        statusMessage={selected ? `Con la voz de ${selected.name}` : ''}
        filters={filters}
        emptyText={hasFilters
          ? 'Ninguna generación coincide con los filtros.'
          : 'Lo que generes con tus voces clonadas aparecerá aquí, listo para reproducir y filtrar por voz, modelo o proveedor.'}
      />

      {showPicker && <AudioLibraryPicker onClose={() => setShowPicker(false)} onSelect={(a) => { setReference(a); setShowPicker(false) }} />}
      {recorder && <RecorderModal key={recorder} source={recorder} onClose={() => setRecorder(null)} onConfirm={(a) => { setReference(a); setRecorder(null) }} />}
    </div>
  )
}

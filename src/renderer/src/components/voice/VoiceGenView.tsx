import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import {
  Mic, Play, Pause, Loader, X, AlertCircle, Check, Sparkles,
  ChevronDown, RefreshCw, Search, Star, RotateCcw,
  Upload, Library, AudioLines, SlidersHorizontal, Type, Wand2, Plus, Globe, ChevronRight, ArrowLeft,
} from 'lucide-react'
import { toast } from 'sonner'
import { RecorderModal } from './RecorderModal'
import { AudioLibraryPicker } from './AudioLibraryPicker'
import { AudioTrimEditor } from './AudioTrimEditor'
import { VoiceHistoryPanel } from './VoiceHistoryPanel'
import { VoicePlayerCard } from './VoiceMiniPlayer'
import { useVoiceHistory } from './voice-history'
import { VoiceAvatar } from './VoiceAvatar'
import {
  PRESET_VOICES_BY_MODEL, VOICE_LANGUAGES, VOICE_ACCENTS_BY_LANG, VOICE_GENDERS, ELEVENLABS_MODELS,
  parseAssetParams, voiceIdOf, findPresetVoice, prettifyElevenModelId,
} from './voice-constants'
import { decodeBase64Audio, sliceAudioBuffer, audioBufferToBase64, formatTime } from '../../lib/wav'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SelectorOption } from '../ui/SelectorOption'

import { ProviderLogo } from '../icons/ProviderLogos'
import { useProvidersStore } from '../../stores/providers-store'
import { AUDIO_MODELS } from '../../lib/models'
import { getAudioProvider, formatAudioModelLabel } from '../../lib/audio'
import { CHIP, POPUP, POPUP_TITLE } from './voice-ui'
import { VoiceTagPicker } from './VoiceTagPicker'
import { insertVoiceTag, voiceTagDialect, type VoiceTag } from './voice-tags'
import { VoiceCloneModal } from './VoiceCloneModal'
import {
  CLONE_PROVIDER_ENGINE, DEFAULT_LANGUAGES, ELEVEN_ENGINE, PROVIDER_LABELS, cloneApi, cloneModelLabel, cloneProviderOf,
  cloneTakesStyle, langLabel, useClonedVoices, type ClonedVoice, type UseClonedVoiceRequest,
} from './voice-clone'

const ANY = '__any__'

interface VoiceFilters { search: string; language: string; accent: string; gender: string }
const NO_VOICE_FILTERS: VoiceFilters = { search: '', language: '', accent: '', gender: '' }

// Voice names are not stored on the asset, so remember the ones we generate
// with: the history can then label voices that are not in the loaded page.
const VOICE_NAME_CACHE_KEY = 'openfield-voice-names'
function readVoiceNameCache(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(VOICE_NAME_CACHE_KEY) || '{}') || {} } catch { return {} }
}

function SearchableSelect({ value, onChange, options, placeholder, disabled }: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  placeholder: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = options.find(o => o.value === value)
  const filtered = query
    ? options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()) || o.value.toLowerCase().includes(query.toLowerCase()))
    : options

  const handleOpenChange = (o: boolean) => {
    setOpen(o)
    if (!o) setQuery('')
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          disabled={disabled}
          title={selected?.label || placeholder}
          className={`flex items-center justify-between gap-1 h-6 rounded-md px-1.5 text-[10px] w-full transition-colors border ${
            open ? 'border-accent-500/40 text-surface-300' : value ? 'border-accent-500/30 text-accent-300' : 'border-surface-700 text-surface-300'
          } bg-surface-800/80 disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <span className="truncate">{selected?.label || placeholder}</span>
          <ChevronDown size={10} className="opacity-50 flex-shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" side="bottom" sideOffset={4} className="p-0 w-56 text-surface-200" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="flex items-center gap-1.5 border-b border-surface-800 px-2">
          <Search size={11} className="text-surface-500 flex-shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar..."
            className="h-7 bg-transparent text-xs text-surface-200 outline-none placeholder:text-surface-600 w-full"
          />
        </div>
        <div className="max-h-48 overflow-y-auto p-1">
          <button
            onClick={() => { onChange(''); handleOpenChange(false) }}
            className={`w-full text-left px-2 py-1 text-[11px] rounded flex items-center justify-between ${!value ? 'text-accent-400 bg-accent-500/10' : 'text-surface-400 hover:bg-surface-800'}`}
          >
            <span>Cualquiera</span>
            {!value && <Check size={11} className="flex-shrink-0" />}
          </button>
          {filtered.length === 0 ? (
            <p className="px-2 py-2 text-[10px] text-surface-500">Sin opciones</p>
          ) : filtered.map((o) => (
            <button
              key={o.value}
              onClick={() => { onChange(o.value); handleOpenChange(false) }}
              className={`w-full text-left px-2 py-1 text-[11px] rounded flex items-center justify-between ${o.value === value ? 'text-accent-400 bg-accent-500/10' : 'text-surface-300 hover:bg-surface-800'}`}
            >
              <span className="truncate">{o.label}</span>
              {o.value === value && <Check size={11} className="flex-shrink-0" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

interface Engine {
  id: string
  name: string
  local: boolean
  provider: string
  keyName?: string
}

interface VoiceGenViewProps {
  onGenerate: (params: any) => void
  voiceAssets: any[]
  /** First page of the list on its way (also after each refresh) */
  loading: boolean
  hasMore: boolean
  loadingMore: boolean
  loadMore: () => void
  sentinelRef: React.RefObject<HTMLDivElement | null>
  isGenerating: boolean
  statusMessage: string
  statusPct: number
  errorMessage: string
  onClearError: () => void
  /** Section tabs of the Voice Studio, shown in the top bar */
  header?: React.ReactNode
  /** "Usar" on a cloned voice of the library: open with that voice (and text, when a line is reused) */
  useRequest?: (UseClonedVoiceRequest & { nonce: number }) | null
  onUseRequestHandled?: () => void
}

/** A setting of the panel: its name, the value, and what each end of the slider means */
function SliderSetting({ label, value, onChange, min, max, step, fmt, lo, hi }: {
  label: string
  value: number
  onChange: (v: number) => void
  min: number
  max: number
  step: number
  fmt?: (v: number) => string
  lo: string
  hi: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-surface-200">{label}</span>
        <span className="text-[11px] text-surface-400 font-mono tabular-nums">{fmt ? fmt(value) : value.toFixed(2)}</span>
      </div>
      <div className="flex items-center justify-between mt-1 mb-1.5 text-[10px] text-surface-500">
        <span>{lo}</span>
        <span>{hi}</span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="block w-full h-1.5 bg-surface-700 rounded-full appearance-none cursor-pointer accent-accent-500 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent-500 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-canvas"
      />
    </div>
  )
}

const SEGMENT = 'flex gap-1 bg-surface-900/40 rounded-pill p-1 border border-surface-800/60'
const SEGMENT_ITEM = (on: boolean) => `px-3 py-1.5 rounded-pill text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${on ? 'bg-surface-800 text-surface-100' : 'text-surface-500 hover:text-surface-100'}`

const ALL_ENGINES: Engine[] = [
  { id: 'elevenlabs', name: 'ElevenLabs', provider: 'ElevenLabs', local: false, keyName: 'elevenlabsApiKey' },
  { id: 'kie', name: 'KIE.ai', provider: 'KIE.ai', local: false, keyName: 'openfieldApiKey' },
  { id: 'fal', name: 'fal.ai', provider: 'fal.ai', local: false, keyName: 'falApiKey' },
  { id: 'replicate', name: 'Replicate', provider: 'Replicate', local: false, keyName: 'replicateApiKey' },
  { id: 'machgen', name: 'MachGen', provider: 'MachGen', local: false, keyName: 'machgenApiKey' },
  { id: 'apimart', name: 'APIMart', provider: 'APIMart', local: false, keyName: 'apimartApiKey' },
  { id: 'byteplusark', name: 'BytePlus ModelArk', provider: 'BytePlus', local: false, keyName: 'byteplusArkApiKey' },
]

/** Seed Audio 1.5: up to 6 reference audios of 2–30 s (voices to clone or sounds to follow) */
const SEED_AUDIO_MAX_REFS = 6

/** The file name of a path on disk; nothing for a data URL or a remote address */
function fileNameOfPath(path: unknown): string {
  const p = typeof path === 'string' ? path : ''
  if (!p || /^(data|blob|https?):/.test(p)) return ''
  return p.split(/[\\/]/).pop() || ''
}
type SeedAudioRef = { base64: string; mime: string; fileName: string; duration?: number }

export function VoiceGenView({
  onGenerate, voiceAssets, loading, hasMore, loadingMore: historyLoadingMore, sentinelRef,
  isGenerating, statusMessage, statusPct, errorMessage, onClearError, header, useRequest, onUseRequestHandled,
}: VoiceGenViewProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [selectedEngine, setSelectedEngine] = useState('elevenlabs')
  const [selectedVoice, setSelectedVoice] = useState('')
  const [speed, setSpeed] = useState(1.0)
  const [ttsModel, setTtsModel] = useState('eleven_multilingual_v3')
  const [stability, setStability] = useState(0.5)
  const [similarityBoost, setSimilarityBoost] = useState(0.75)
  const [style, setStyle] = useState(0)
  const [useSpeakerBoost, setUseSpeakerBoost] = useState(true)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [text, setText] = useState('')
  const [elevenlabsVoices, setElevenLabsVoices] = useState<any[]>([])
  const [elevenlabsModels, setElevenLabsModels] = useState<{ id: string; name: string; detail?: string }[]>([])
  const [elevenlabsConfigured, setElevenLabsConfigured] = useState(false)
  const [elevenlabsLoading, setElevenLabsLoading] = useState(false)
  const [elevenlabsHasMore, setElevenLabsHasMore] = useState(false)
  const [elevenlabsNextToken, setElevenLabsNextToken] = useState<string | undefined>(undefined)
  const [loadingMore, setLoadingMore] = useState(false)
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false)
  const [voiceNameCache, setVoiceNameCache] = useState<Record<string, string>>(readVoiceNameCache)
  const voicesScrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const pendingVoiceRef = useRef('')
  const [voiceError, setVoiceError] = useState('')
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)
  const [previewingId, setPreviewingId] = useState<string | null>(null)
  const [voiceSearch, setVoiceSearch] = useState('')
  const [debouncedVoiceSearch, setDebouncedVoiceSearch] = useState('')
  const [voiceDirectory, setVoiceDirectory] = useState<Record<string, { label?: string; detail?: string }>>({})
  const [voiceLang, setVoiceLang] = useState('')
  const [voiceAccent, setVoiceAccent] = useState('')
  const [voiceGender, setVoiceGender] = useState('')
  const [genMode, setGenMode] = useState<'tts' | 'vc'>('tts')
  const [vcAudio, setVcAudio] = useState<{ base64: string; mime: string; fileName: string; duration?: number } | null>(null)
  const [vcBuffer, setVcBuffer] = useState<AudioBuffer | null>(null)
  const [vcDecoding, setVcDecoding] = useState(false)
  const [vcTrim, setVcTrim] = useState<{ start: number; end: number } | null>(null)
  const [showAudioPicker, setShowAudioPicker] = useState(false)
  const [seedRefs, setSeedRefs] = useState<SeedAudioRef[]>([])
  const [showSeedRefPicker, setShowSeedRefPicker] = useState(false)
  const [seedRefError, setSeedRefError] = useState('')
  const [refDragOver, setRefDragOver] = useState(false)
  const refDragDepth = useRef(0)
  const [seedFormat, setSeedFormat] = useState<'mp3' | 'wav'>('mp3')
  const [showRecorder, setShowRecorder] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const vcAudioRef = useRef<HTMLAudioElement | null>(null)
  const [vcPlaying, setVcPlaying] = useState(false)
  const uploadAudioRef = useRef<HTMLInputElement>(null)

  // A cloned voice is one more voice of the selector: with one chosen, the line is spoken through voiceClone
  const { voices: clonedVoices, loaded: clonesLoaded, reload: reloadClones } = useClonedVoices()
  const [clonedId, setClonedId] = useState('')
  const [cloneLanguage, setCloneLanguage] = useState('Auto')
  /** Seed TTS 3.0 and Seed Audio 1.5: how the line is said */
  const [cloneStyle, setCloneStyle] = useState('')
  const [cloneRefSrc, setCloneRefSrc] = useState('')
  const [showCloneModal, setShowCloneModal] = useState(false)
  const [langOpen, setLangOpen] = useState(false)
  /** Right side of the voice selector: the chosen provider's voices, or every cloned voice */
  const [pickerPane, setPickerPane] = useState<'engine' | 'cloned'>('engine')
  const [modelListOpen, setModelListOpen] = useState(false)
  const cloned = clonedVoices.find((v) => v.id === clonedId) || null
  const isCloneMode = !!cloned

  const isVcMode = genMode === 'vc' && selectedEngine === 'elevenlabs' && !isCloneMode

  // Decode the selected audio for the trim editor (waveform + start/end markers)
  useEffect(() => {
    if (!vcAudio) {
      setVcBuffer(null)
      setVcTrim(null)
      return
    }
    let cancelled = false
    setVcDecoding(true)
    decodeBase64Audio(vcAudio.base64)
      .then((buf) => {
        if (cancelled) return
        setVcBuffer(buf)
        setVcTrim({ start: 0, end: buf.duration })
      })
      .catch(() => { if (!cancelled) setVcBuffer(null) })
      .finally(() => { if (!cancelled) setVcDecoding(false) })
    return () => { cancelled = true }
  }, [vcAudio])

  const vcAudioUrl = useMemo(() => {
    if (!vcAudio) return null
    const binary = atob(vcAudio.base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return URL.createObjectURL(new Blob([bytes], { type: vcAudio.mime }))
  }, [vcAudio])

  const toggleVcPlay = () => {
    const el = vcAudioRef.current
    if (!el) return
    if (vcPlaying) {
      el.pause()
      setVcPlaying(false)
      return
    }
    el.play().then(() => setVcPlaying(true)).catch(() => {})
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem('openfield-elevenlabs-favorites')
      setFavorites(new Set(raw ? JSON.parse(raw) : []))
    } catch {}
  }, [])

  // Filters are applied by the API (account voices + public Voice Library), so a
  // filter change refetches from page one; the ref carries them into pagination.
  const voiceFiltersRef = useRef<VoiceFilters>(NO_VOICE_FILTERS)
  // Each first-page load opens a new generation: responses from an older one are
  // dropped, and paging waits until the first page of the current one lands.
  const voiceGenRef = useRef(0)
  const firstPagePendingRef = useRef(false)

  const loadElevenLabsPage = useCallback(async (token?: string, filters: VoiceFilters = voiceFiltersRef.current) => {
    const api = (window as any).electronAPI
    const replace = !token
    if (!replace && firstPagePendingRef.current) return
    const gen = replace ? ++voiceGenRef.current : voiceGenRef.current
    if (replace) firstPagePendingRef.current = true
    setLoadingMore(true)
    setVoiceError('')
    try {
      const page = await api?.elevenlabs?.voices?.({
        pageSize: 50,
        ...(token ? { nextPageToken: token } : {}),
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.language ? { language: filters.language } : {}),
        ...(filters.accent ? { accent: filters.accent } : {}),
        ...(filters.gender ? { gender: filters.gender } : {}),
      })
      if (gen !== voiceGenRef.current) return
      const incoming: any[] = page?.voices || []
      setElevenLabsVoices(prev => {
        if (replace) return incoming
        const seen = new Set(prev.map((v: any) => v.id))
        return [...prev, ...incoming.filter((v: any) => !seen.has(v.id))]
      })
      setVoiceDirectory(prev => {
        const next = { ...prev }
        for (const v of incoming) if (v?.id) next[v.id] = { label: v.label, detail: v.detail }
        return next
      })
      setElevenLabsNextToken(page?.nextPageToken)
      setElevenLabsHasMore(!!page?.hasMore)
      setElevenLabsConfigured(true)
    } catch (err: any) {
      if (gen !== voiceGenRef.current) return
      setVoiceError(err?.message?.includes('Unauthorized') || err?.message?.includes('not configured')
        ? 'ElevenLabs no configurado. Agregá tu API key en Settings → Providers.'
        : err?.message || 'No se pudieron cargar las voces de ElevenLabs.')
      setElevenLabsConfigured(false)
    } finally {
      if (gen === voiceGenRef.current) {
        if (replace) firstPagePendingRef.current = false
        setLoadingMore(false)
      }
    }
  }, [])

  const toggleVoiceFavorite = (id: string) => {
    setFavorites(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      try { localStorage.setItem('openfield-elevenlabs-favorites', JSON.stringify([...next])) } catch {}
      return next
    })
  }

  const handleVoicesScroll = () => {
    const el = voicesScrollRef.current
    if (!el || !elevenlabsHasMore || loadingMore || elevenlabsLoading) return
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 100) {
      loadElevenLabsPage(elevenlabsNextToken)
    }
  }

  // Load voices when ElevenLabs is selected
  useEffect(() => {
    const api = (window as any).electronAPI
    if (selectedEngine === 'elevenlabs') {
      let cancelled = false
      setElevenLabsVoices([])
      setElevenLabsNextToken(undefined)
      setElevenLabsHasMore(false)
      setElevenLabsLoading(true)
      setVoiceError('')
      api?.elevenlabs?.models?.().then((raw: { id: string; label?: string; name?: string; detail?: string }[]) => {
        if (cancelled) return
        // The API list carries `label`, the offline fallback carries `name`
        const models = (raw || []).filter((m) => m?.id).map((m) => ({
          id: m.id,
          name: m.label || m.name || prettifyElevenModelId(m.id),
          detail: m.detail,
        }))
        setElevenLabsModels(models)
        setTtsModel(prev => {
          const list = models || []
          if (list.some((m) => m.id === prev)) return prev
          return list.find((m) => m.id === 'eleven_multilingual_v3')?.id || list.find((m) => m.id.includes('v3'))?.id || list[0]?.id || 'eleven_multilingual_v3'
        })
      }).catch(() => {})
      voiceFiltersRef.current = NO_VOICE_FILTERS
      loadElevenLabsPage(undefined, NO_VOICE_FILTERS).finally(() => { if (!cancelled) setElevenLabsLoading(false) })
      return () => { cancelled = true }
    }
  }, [selectedEngine])

  // Reset voice selection when engine changes (a "reuse settings" can queue the voice to keep)
  useEffect(() => {
    setSelectedVoice(pendingVoiceRef.current)
    pendingVoiceRef.current = ''
    setVoiceSearch('')
    setVoiceLang('')
    setVoiceAccent('')
    setVoiceGender('')
    setVcAudio(null)
    previewAudioRef.current?.pause()
    setPreviewingId(null)
    if (selectedEngine === 'elevenlabs') setSpeed(s => Math.max(0.7, Math.min(1.2, s)))
  }, [selectedEngine])

  // Stop a voice preview when the picker closes
  useEffect(() => {
    if (!voiceOpen) previewAudioRef.current?.pause()
  }, [voiceOpen])

  const readAudioFile = (file: File) => {
    setVoiceError('')
    if (!file.type.startsWith('audio/')) {
      setVoiceError('Solo se aceptan archivos de audio (wav, mp3, ogg, m4a...)')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setVoiceError('El audio supera el límite de 25MB')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1]
      setVcAudio({ base64, mime: file.type, fileName: file.name })
    }
    reader.onerror = () => setVoiceError('No se pudo leer el archivo de audio')
    reader.readAsDataURL(file)
  }

  const configuredProviders = useProvidersStore((s) => s.configuredProviders)
  const availableEngines = useMemo(() => {
    const list = ALL_ENGINES.filter(e => Boolean(configuredProviders[e.id]))
    return list.length > 0 ? list : ALL_ENGINES
  }, [configuredProviders])

  useEffect(() => {
    if (!availableEngines.find(e => e.id === selectedEngine)) {
      setSelectedEngine(availableEngines[0]?.id || 'elevenlabs')
    }
  }, [selectedEngine, availableEngines])

  /** Choose a cloned voice; the provider follows it, so the selector and the chip tell the same story */
  const pickCloned = (voice: ClonedVoice) => {
    setClonedId(voice.id)
    setCloneLanguage(voice.language || 'Auto')
    setGenMode('tts')
    const engine = CLONE_PROVIDER_ENGINE[cloneProviderOf(voice)]
    if (engine && engine !== selectedEngine && availableEngines.some((e) => e.id === engine)) setSelectedEngine(engine)
  }
  const pickClonedRef = useRef(pickCloned)
  pickClonedRef.current = pickCloned

  // The clip the chosen voice was cloned from, to listen to it from the composer
  useEffect(() => {
    setCloneRefSrc('')
    if (!clonedId) return
    let cancelled = false
    cloneApi()?.reference(clonedId).then((r: any) => {
      if (!cancelled && r?.base64) setCloneRefSrc(`data:${r.mime};base64,${r.base64}`)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [clonedId])

  // A voice deleted elsewhere (the Voices tab, the MCP) stops being the chosen one
  useEffect(() => {
    if (clonesLoaded && clonedId && !clonedVoices.some((v) => v.id === clonedId)) setClonedId('')
  }, [clonesLoaded, clonedId, clonedVoices])

  // "Usar" in the Voices tab: arrive with that voice chosen
  const handledUseRef = useRef(0)
  useEffect(() => {
    if (!useRequest || !clonesLoaded || handledUseRef.current === useRequest.nonce) return
    handledUseRef.current = useRequest.nonce
    const voice = clonedVoices.find((v) => v.id === useRequest.voiceId)
    if (voice) {
      pickClonedRef.current(voice)
      if (useRequest.text != null) setText(useRequest.text)
      setCloneStyle(useRequest.instructions || '')
      if (useRequest.model && voice.engine === ELEVEN_ENGINE) setTtsModel(useRequest.model)
      requestAnimationFrame(() => textareaRef.current?.focus())
    }
    onUseRequestHandled?.()
  }, [useRequest, clonesLoaded, clonedVoices, onUseRequestHandled])

  const providerModels = useMemo(() => {
    if (selectedEngine === 'elevenlabs') return []
    return AUDIO_MODELS.filter(m => m.kind === 'voice' && m.provider === selectedEngine)
  }, [selectedEngine])

  useEffect(() => {
    if (selectedEngine !== 'elevenlabs') {
      const models = AUDIO_MODELS.filter(m => m.kind === 'voice' && m.provider === selectedEngine)
      if (models.length > 0 && !models.some(m => (m.t2aId || m.name) === ttsModel)) {
        setTtsModel(models[0].t2aId || models[0].name)
      }
    }
  }, [selectedEngine, ttsModel])

  const presetVoices = useMemo(() => {
    if (selectedEngine === 'elevenlabs') return []
    return PRESET_VOICES_BY_MODEL[ttsModel] || []
  }, [selectedEngine, ttsModel])

  const modelOptions = useMemo(() => {
    const apiOptions = elevenlabsModels.map((m) => ({ value: m.id, label: m.name, description: m.detail }))
    return [...apiOptions, ...ELEVENLABS_MODELS.filter((s) => !elevenlabsModels.some((m) => m.id === s.value)).map((s) => ({ ...s, description: undefined as string | undefined }))]
  }, [elevenlabsModels])

  const resolveModelLabel = useCallback((id: string): string => {
    if (!id) return ''
    return elevenlabsModels.find((m) => m.id === id)?.name
      || ELEVENLABS_MODELS.find((m) => m.value === id)?.label
      || AUDIO_MODELS.find((m) => m.t2aId === id || m.name === id)?.name
      || (id.startsWith('eleven_') ? prettifyElevenModelId(id) : id)
  }, [elevenlabsModels])

  const languageOptions = useMemo(() => {
    const map = new Map(VOICE_LANGUAGES.map(l => [l.code, l.name]))
    for (const v of elevenlabsVoices) if (v.language && !map.has(v.language)) map.set(v.language, v.language)
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([code, name]) => ({ value: code, label: `${name} (${code})` }))
  }, [elevenlabsVoices])

  const accentOptions = useMemo(() => {
    const set = new Set<string>(voiceLang ? (VOICE_ACCENTS_BY_LANG[voiceLang] || []) : [])
    for (const v of elevenlabsVoices) {
      if (v.accent && (!voiceLang || (v.language || '').toLowerCase() === voiceLang.toLowerCase())) set.add(v.accent)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [elevenlabsVoices, voiceLang])

  useEffect(() => {
    setVoiceAccent('')
  }, [voiceLang])

  const genderOptions = useMemo(() => {
    const set = new Set<string>(VOICE_GENDERS)
    for (const v of elevenlabsVoices) if (v.gender) set.add(String(v.gender).toLowerCase())
    return [...set].sort()
  }, [elevenlabsVoices])

  const filteredElevenLabsVoices = showFavoritesOnly
    ? elevenlabsVoices.filter((v: any) => favorites.has(v.id))
    : elevenlabsVoices
  const hasVoiceFilters = !!(voiceSearch || voiceLang || voiceAccent || voiceGender)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedVoiceSearch(voiceSearch.trim()), 350)
    return () => clearTimeout(t)
  }, [voiceSearch])

  // Refetch from the API whenever the filters change
  useEffect(() => {
    if (selectedEngine !== 'elevenlabs' || !elevenlabsConfigured) return
    const filters: VoiceFilters = { search: debouncedVoiceSearch, language: voiceLang, accent: voiceAccent, gender: voiceGender }
    const prev = voiceFiltersRef.current
    if (prev.search === filters.search && prev.language === filters.language && prev.accent === filters.accent && prev.gender === filters.gender) return
    voiceFiltersRef.current = filters
    setElevenLabsNextToken(undefined)
    setElevenLabsHasMore(false)
    voicesScrollRef.current?.scrollTo({ top: 0 })
    loadElevenLabsPage(undefined, filters)
  }, [debouncedVoiceSearch, voiceLang, voiceAccent, voiceGender, selectedEngine, elevenlabsConfigured, loadElevenLabsPage])

  const voicesRefreshing = loadingMore && !elevenlabsNextToken && !elevenlabsLoading
  const searchPending = voiceSearch.trim() !== debouncedVoiceSearch

  // A short result page cannot be scrolled, so pull the next one right away
  useEffect(() => {
    const el = voicesScrollRef.current
    if (!voiceOpen || !el || !elevenlabsHasMore || loadingMore || elevenlabsLoading) return
    if (el.scrollHeight <= el.clientHeight + 40) loadElevenLabsPage(elevenlabsNextToken)
  }, [voiceOpen, filteredElevenLabsVoices.length, elevenlabsHasMore, loadingMore, elevenlabsLoading, elevenlabsNextToken, loadElevenLabsPage])

  const filteredPresetVoices = presetVoices.filter((v) => {
    const q = voiceSearch.trim().toLowerCase()
    return !q || v.label.toLowerCase().includes(q) || (v.detail || '').toLowerCase().includes(q)
  })

  // Lazy load fix: with a filter active the visible list can be too short to ever
  // reach the scroll trigger, so keep fetching pages until we have enough matches.
  useEffect(() => {
    if (!hasVoiceFilters || !elevenlabsHasMore || loadingMore || elevenlabsLoading) return
    if (filteredElevenLabsVoices.length < 60) {
      loadElevenLabsPage(elevenlabsNextToken)
    }
  }, [hasVoiceFilters, filteredElevenLabsVoices.length, elevenlabsHasMore, loadingMore, elevenlabsLoading, elevenlabsNextToken, loadElevenLabsPage])

  // ── Voice naming (composer chip + history) ──
  const elevenlabsVoiceMap = useMemo(() => new Map(elevenlabsVoices.map((v: any) => [v.id, v])), [elevenlabsVoices])

  const voiceNameOf = useCallback((id: string): string | null => {
    if (!id) return null
    return elevenlabsVoiceMap.get(id)?.label || voiceDirectory[id]?.label || voiceNameCache[id] || findPresetVoice(id)?.label || null
  }, [elevenlabsVoiceMap, voiceDirectory, voiceNameCache])

  const resolveAssetVoiceName = useCallback((asset: any) => voiceNameOf(voiceIdOf(asset)), [voiceNameOf])

  const rememberVoiceName = (id: string) => {
    const name = voiceNameOf(id)
    if (!id || !name || voiceNameCache[id] === name) return
    const next = { ...voiceNameCache, [id]: name }
    setVoiceNameCache(next)
    try { localStorage.setItem(VOICE_NAME_CACHE_KEY, JSON.stringify(next)) } catch {}
  }

  const selectedVoiceName = voiceNameOf(selectedVoice)
  const selectedVoiceDetail = elevenlabsVoiceMap.get(selectedVoice)?.detail || voiceDirectory[selectedVoice]?.detail || presetVoices.find(v => v.id === selectedVoice)?.detail

  const currentEngine = availableEngines.find(e => e.id === selectedEngine) || availableEngines[0]
  const currentModelLabel = selectedEngine === 'elevenlabs'
    ? resolveModelLabel(ttsModel)
    : (providerModels.find(m => (m.t2aId || m.name) === ttsModel)?.name || ttsModel)

  // ── Generate ──
  const needsVoice = selectedEngine === 'elevenlabs' && !isCloneMode
  // A voice cloned on ElevenLabs speaks with any of its models; the others live in one model
  const cloneModel = cloned?.engine === ELEVEN_ENGINE && selectedEngine === 'elevenlabs' ? ttsModel : undefined
  const charCount = text.length
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0
  const estSeconds = wordCount ? (wordCount / 2.5) / (speed || 1) : 0
  // Models billed per second of output (Seed Audio 1.5) show an estimated cost
  const currentModel = providerModels.find(m => (m.t2aId || m.name) === ttsModel)
  const isSeedAudio = selectedEngine !== 'elevenlabs' && /seed-audio/.test(ttsModel)
  const perSecond = currentModel?.unit === 's' ? currentModel.prices[0]?.cost || 0 : 0
  // Inline expression tags, only for the models whose docs list them
  const tagDialect = isVcMode ? null
    : cloned ? voiceTagDialect({ engine: cloned.engine, model: cloneModel })
    : voiceTagDialect({ model: ttsModel })
  const insertTag = (tag: VoiceTag) => {
    const el = textareaRef.current
    const next = insertVoiceTag(text, el?.selectionStart ?? text.length, el?.selectionEnd ?? text.length, tag)
    setText(next.text)
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(next.cursor, next.cursor)
    })
  }
  // Cloned voices are billed by the length of the text
  const cloneRate = cloned?.usdPer1kChars || 0
  const estCost = cloned ? (text.trim().length / 1000) * cloneRate : perSecond * estSeconds

  const blocker: string | null = isGenerating ? null
    : needsVoice && !elevenlabsConfigured && !elevenlabsLoading ? 'Configurá ElevenLabs en Providers'
    : needsVoice && !selectedVoice ? 'Elegí una voz'
    : isVcMode && !vcAudio ? 'Agregá un audio de origen'
    : !isVcMode && !text.trim() ? 'Escribí un texto'
    : null
  const canGenerate = !isGenerating && !blocker

  const handleGenerate = () => {
    if (!canGenerate) return
    if (cloned) {
      if (!text.trim()) return
      onGenerate({
        cloned: true,
        voiceId: cloned.id,
        prompt: text.trim(),
        language: cloneLanguage || undefined,
        ...(cloneTakesStyle(cloned) && cloneStyle.trim() ? { instructions: cloneStyle.trim() } : {}),
        ...(cloneModel ? { model: cloneModel } : {}),
      })
      return
    }
    rememberVoiceName(selectedVoice)
    if (isVcMode) {
      if (!vcAudio || !selectedVoice) return
      let audio = vcAudio
      if (vcBuffer && vcTrim && (vcTrim.start > 0 || vcTrim.end < vcBuffer.duration)) {
        const trimmed = sliceAudioBuffer(vcBuffer, vcTrim.start, vcTrim.end)
        const { base64, mime } = audioBufferToBase64(trimmed)
        audio = { ...vcAudio, base64, mime, fileName: vcAudio.fileName.replace(/\.[^.]+$/, '.wav') }
      }
      onGenerate({
        engine: 'elevenlabs',
        mode: 'voicechanger',
        voiceId: selectedVoice,
        audioBase64: audio.base64,
        audioMime: audio.mime,
        fileName: audio.fileName,
      })
      return
    }
    if (!text.trim()) return
    const params: any = { prompt: text.trim(), kind: 'voice' }

    if (selectedEngine === 'elevenlabs') {
      params.engine = 'elevenlabs'
      params.provider = 'elevenlabs'
      params.voiceId = selectedVoice
      params.model = ttsModel
      params.speed = speed
      params.stability = stability
      params.similarityBoost = similarityBoost
      params.style = style
      params.useSpeakerBoost = useSpeakerBoost
    } else {
      params.engine = selectedEngine
      params.provider = selectedEngine
      params.model = ttsModel
      params.speed = speed
      if (selectedVoice) {
        params.voiceId = selectedVoice
        params.voice = selectedVoice
      }
      if (isSeedAudio) {
        params.seedAudioTask = 'generate'
        params.outputFormat = seedFormat
        if (seedRefs.length) params.audioRefs = seedRefs.map(r => ({ base64: r.base64, mime: r.mime, name: r.fileName, ...(r.duration ? { duration: r.duration } : {}) }))
      }
    }

    onGenerate(params)
  }

  // ── Reference audios (Seed Audio 1.5) ──
  const takesRefs = isSeedAudio && !isVcMode && !isCloneMode

  const addSeedRef = async (audio: SeedAudioRef) => {
    let duration = audio.duration
    if (!duration) {
      try { duration = (await decodeBase64Audio(audio.base64)).duration } catch { /* length unknown: let the provider decide */ }
    }
    if (duration && (duration < 2 || duration > 30)) {
      setSeedRefError(`«${audio.fileName}» dura ${formatTime(duration)}: las referencias van de 2 a 30 segundos.`)
      return
    }
    setSeedRefError('')
    setSeedRefs(list => list.length >= SEED_AUDIO_MAX_REFS ? list : [...list, { ...audio, duration }])
  }

  /** Library assets (dragged from a list, or by id) become references */
  const addAssetsAsSeedRefs = async (items: any[]) => {
    const wanted = items.filter((a) => a?.id)
    if (!wanted.length) return
    const res = await (window as any).electronAPI?.assets.readBase64(wanted.map((a) => a.id)).catch(() => null)
    for (const a of wanted) {
      const entry = Array.isArray(res) ? res.find((r: any) => r.id === a.id) : null
      const mime: string = entry?.mime || 'audio/mpeg'
      if ((a.type && a.type !== 'audio') || !mime.startsWith('audio/')) {
        setSeedRefError('Solo se aceptan audios como referencia.')
        continue
      }
      if (!entry?.base64) {
        setSeedRefError('No se pudo leer ese audio de la biblioteca.')
        continue
      }
      await addSeedRef({
        base64: entry.base64,
        mime,
        fileName: a.fileName || fileNameOfPath(a.filePath || a.localPath) || `audio-${String(a.id).slice(0, 8)}`,
        duration: Number(a.duration) || undefined,
      })
    }
  }

  const refDragAccepts = (e: React.DragEvent) => {
    const types = Array.from(e.dataTransfer.types)
    return takesRefs && (types.includes('Files') || types.includes('application/x-openfield-asset') || types.includes('application/x-openfield-assets'))
  }

  const handleRefDrop = async (e: React.DragEvent) => {
    if (!refDragAccepts(e)) return
    e.preventDefault()
    e.stopPropagation()
    refDragDepth.current = 0
    setRefDragOver(false)
    const assetsJson = e.dataTransfer.getData('application/x-openfield-assets')
    const assetJson = e.dataTransfer.getData('application/x-openfield-asset')
    const files = Array.from(e.dataTransfer.files || [])
    if (assetsJson || assetJson) {
      try {
        const parsed = assetsJson ? JSON.parse(assetsJson) : [JSON.parse(assetJson)]
        await addAssetsAsSeedRefs(Array.isArray(parsed) ? parsed : [parsed])
        return
      } catch (err) {
        console.error('Failed to read the dropped asset:', err)
      }
    }
    for (const file of files) {
      if (!file.type.startsWith('audio/')) {
        setSeedRefError('Solo se aceptan audios como referencia.')
        continue
      }
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
        reader.onerror = () => resolve('')
        reader.readAsDataURL(file)
      })
      if (base64) await addSeedRef({ base64, mime: file.type, fileName: file.name })
      else setSeedRefError('No se pudo leer el archivo de audio.')
    }
  }

  /** The references a generation was made with, back in the composer */
  const loadStoredRefs = async (refs: any[]) => {
    setSeedRefError('')
    if (!refs.length) { setSeedRefs([]); return }
    const ids = refs.map((r) => r?.assetId).filter(Boolean)
    const res = ids.length ? await (window as any).electronAPI?.assets.readBase64(ids).catch(() => null) : null
    const byId = new Map<string, any>((Array.isArray(res) ? res : []).map((r: any) => [r.id, r]))
    const out: SeedAudioRef[] = []
    refs.forEach((r, i) => {
      const hit = r?.assetId ? byId.get(r.assetId) : null
      const base64: string = hit?.base64 || (typeof r?.base64 === 'string' && r.base64.length > 50 ? r.base64 : '')
      if (!base64) return
      out.push({ base64, mime: hit?.mime || r.mime || 'audio/mpeg', fileName: r.name || `Audio ${i + 1}`, duration: Number(r.duration) || undefined })
    })
    setSeedRefs(out.slice(0, SEED_AUDIO_MAX_REFS))
    if (out.length < refs.length) setSeedRefError('No se pudo recuperar alguna referencia de audio de esa generación.')
  }

  const togglePreview = (voice: any) => {
    const el = previewAudioRef.current
    if (!el || !voice.previewUrl) return
    if (previewingId === voice.id) {
      el.pause()
      setPreviewingId(null)
      return
    }
    el.src = voice.previewUrl
    el.play().then(() => setPreviewingId(voice.id)).catch(() => setPreviewingId(null))
  }

  const handleRecreate = (asset: any) => {
    const p = parseAssetParams(asset)
    const modelUsed: string = asset.modelUsed || ''
    const isVc = p.mode === 'voicechanger' || modelUsed.startsWith('elevenlabs:vc:')
    let engine: string = p.engine || p.provider || ''
    if (!engine || !availableEngines.some(e => e.id === engine)) engine = getAudioProvider(asset) || ''
    const voiceId = voiceIdOf(asset)

    // A line spoken with a cloned voice: the voice, its text and how it was said
    if (p.clonedVoiceId) {
      setGenMode('tts')
      setText(asset.prompt || '')
      const voice = clonedVoices.find((v) => v.id === p.clonedVoiceId)
      if (!voice) {
        toast.error('La voz clonada de esta generación ya no existe: se cargó solo el texto.')
        return
      }
      pickCloned(voice)
      if (typeof p.language === 'string' && p.language) setCloneLanguage(p.language)
      setCloneStyle(typeof p.instructions === 'string' ? p.instructions : '')
      if (p.model && voice.engine === ELEVEN_ENGINE) setTtsModel(String(p.model))
      requestAnimationFrame(() => textareaRef.current?.focus())
      return
    }
    setClonedId('')

    if (engine && availableEngines.some(e => e.id === engine)) {
      if (engine !== selectedEngine) {
        pendingVoiceRef.current = voiceId
        setSelectedEngine(engine)
      } else if (voiceId) {
        setSelectedVoice(voiceId)
      }
    }
    if (isVc) {
      setGenMode('vc')
    } else {
      setGenMode('tts')
      setText(asset.prompt || '')
    }
    if (p.speed != null) setSpeed(p.speed)
    if (p.model) setTtsModel(p.model)
    if (p.stability != null) setStability(p.stability)
    if (p.similarityBoost != null) setSimilarityBoost(p.similarityBoost)
    if (p.style != null) setStyle(p.style)
    if (p.useSpeakerBoost != null) setUseSpeakerBoost(p.useSpeakerBoost)
    // Seed Audio: the reference audios and the format come back with the rest
    if (!isVc && /seed-audio/.test(String(p.model || modelUsed))) {
      if (p.outputFormat === 'mp3' || p.outputFormat === 'wav') setSeedFormat(p.outputFormat)
      void loadStoredRefs(Array.isArray(p.audioRefs) ? p.audioRefs : [])
    }
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  const retryElevenLabs = async () => {
    const api = (window as any).electronAPI
    const k = await api?.settings?.get?.('elevenlabsApiKey').catch(() => '')
    setVoiceError('')
    if (!k) { setElevenLabsConfigured(false); return }
    setElevenLabsLoading(true)
    try {
      await loadElevenLabsPage()
    } finally {
      setElevenLabsLoading(false)
    }
  }

  // ── Voice selector: provider, model and voice in one place ──
  const pickVoice = (id: string) => {
    setClonedId('')
    setSelectedVoice(id)
    setVoiceOpen(false)
  }

  const pickEngine = (id: string) => {
    setPickerPane('engine')
    setModelListOpen(false)
    setVoiceSearch('')
    if (id !== selectedEngine) {
      setSelectedEngine(id)
      setClonedId('')
    }
  }

  const pickModel = (id: string) => {
    setTtsModel(id)
    setModelListOpen(false)
    // Only a voice cloned on ElevenLabs survives a change of model
    if (cloned && cloned.engine !== ELEVEN_ENGINE) setClonedId('')
    if (selectedEngine !== 'elevenlabs') {
      setSelectedVoice('')
      // Nothing left to choose when the model has no voices of its own
      if (!PRESET_VOICES_BY_MODEL[id]?.length) setVoiceOpen(false)
    }
  }

  const previewCloned = async (voice: ClonedVoice) => {
    const id = `clone:${voice.id}`
    if (previewingId === id) {
      previewAudioRef.current?.pause()
      setPreviewingId(null)
      return
    }
    try {
      const r = await cloneApi()?.reference(voice.id)
      if (r?.base64) togglePreview({ id, previewUrl: `data:${r.mime};base64,${r.base64}` })
    } catch { /* no reference to play */ }
  }

  const renderClonedRow = (voice: ClonedVoice) => {
    const isSelected = clonedId === voice.id
    const previewing = previewingId === `clone:${voice.id}`
    const provider = cloneProviderOf(voice)
    return (
      <div
        key={voice.id}
        role="option"
        aria-selected={isSelected}
        onClick={() => { pickCloned(voice); setVoiceOpen(false) }}
        className={`group flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors border ${
          isSelected ? 'bg-accent-500/10 border-accent-500/25' : 'border-transparent hover:bg-surface-800/70'
        }`}
      >
        <button
          onClick={(e) => { e.stopPropagation(); previewCloned(voice) }}
          title={previewing ? 'Detener' : `Escuchar la referencia de ${voice.name}`}
          aria-label={previewing ? 'Detener' : `Escuchar la referencia de ${voice.name}`}
          className="size-7 flex-shrink-0 rounded-full flex items-center justify-center bg-surface-800 text-surface-300 hover:bg-accent-500 hover:text-on-accent transition-colors"
        >
          {previewing ? <Pause size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" className="ml-px" />}
        </button>
        <span className="flex-1 min-w-0">
          <span className={`block text-xs font-medium truncate ${isSelected ? 'text-surface-100' : 'text-surface-200 group-hover:text-ink'}`}>{voice.name}</span>
          <span className="block text-[10px] text-surface-500 truncate leading-tight mt-0.5">
            {cloneModelLabel(voice)} · {voice.providerLabel || PROVIDER_LABELS[provider] || provider} · {langLabel(voice.language)}
          </span>
        </span>
        {isSelected && <Check size={13} className="text-accent-400 flex-shrink-0" />}
      </div>
    )
  }

  const modelRows = () => selectedEngine === 'elevenlabs'
    ? modelOptions.map((m) => (
      <SelectorOption
        key={m.value}
        icon={<ProviderLogo provider="elevenlabs" size={15} />}
        label={m.label}
        description={m.description}
        size="sm"
        selected={ttsModel === m.value}
        onClick={() => pickModel(m.value)}
      />
    ))
    : providerModels.map((m) => {
      const id = m.t2aId || m.name
      return (
        <SelectorOption
          key={id}
          icon={<ProviderLogo provider={selectedEngine} size={15} />}
          label={m.name}
          description={m.unit === 's'
            ? `$${(m.prices[0].cost * 60).toFixed(3)}/min · voz, efectos y ambiente`
            : (PRESET_VOICES_BY_MODEL[id]?.length ? `${PRESET_VOICES_BY_MODEL[id].length} voces` : 'Voz nativa')}
          size="sm"
          selected={!isCloneMode && ttsModel === id}
          onClick={() => pickModel(id)}
        />
      )
    })

  const renderVoiceRow = (voice: { id: string; label: string; detail?: string; previewUrl?: string; gender?: string }, opts: { favorite?: boolean } = {}) => {
    const isSelected = !isCloneMode && selectedVoice === voice.id
    const previewing = previewingId === voice.id
    return (
      <div
        key={voice.id}
        role="option"
        aria-selected={isSelected}
        onClick={() => pickVoice(voice.id)}
        className={`group flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer transition-colors border ${
          isSelected ? 'bg-accent-500/10 border-accent-500/25' : 'border-transparent hover:bg-surface-800/70'
        }`}
      >
        <button
          onClick={(e) => { e.stopPropagation(); togglePreview(voice) }}
          disabled={!voice.previewUrl}
          title={voice.previewUrl ? (previewing ? 'Detener' : `Escuchar ${voice.label}`) : voice.label}
          className="relative flex-shrink-0 rounded-full disabled:cursor-default"
        >
          <VoiceAvatar seed={voice.id} name={voice.label} size={28} />
          {voice.previewUrl && (
            <span className={`absolute inset-0 rounded-full bg-black/50 flex items-center justify-center text-white transition-opacity ${previewing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
              {previewing ? <Pause size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" className="ml-px" />}
            </span>
          )}
        </button>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5">
            <span className={`text-xs font-medium truncate ${isSelected ? 'text-surface-100' : 'text-surface-200 group-hover:text-ink'}`}>{voice.label}</span>
            {voice.gender && (
              <span className="text-[9px] px-1 rounded bg-surface-800 text-surface-400 uppercase font-mono flex-shrink-0">{voice.gender}</span>
            )}
          </span>
          {voice.detail && <span className="block text-[10px] text-surface-500 truncate leading-tight mt-0.5">{voice.detail}</span>}
        </span>
        {opts.favorite !== undefined && (
          <button
            onClick={(e) => { e.stopPropagation(); toggleVoiceFavorite(voice.id) }}
            title={opts.favorite ? 'Quitar de favoritas' : 'Añadir a favoritas'}
            className={`w-6 h-6 flex items-center justify-center flex-shrink-0 rounded-md transition-colors ${
              opts.favorite ? 'text-amber-500 dark:text-amber-400' : 'text-surface-600 opacity-0 group-hover:opacity-100 hover:text-amber-500 dark:hover:text-amber-400'
            }`}
          >
            <Star size={12} fill={opts.favorite ? 'currentColor' : 'none'} />
          </button>
        )}
        {isSelected && <Check size={13} className="text-accent-400 flex-shrink-0" />}
      </div>
    )
  }

  const voicePickerBody = (lead: React.ReactNode) => {
    if (selectedEngine !== 'elevenlabs') {
      return (
        <div className="max-h-[300px] overflow-y-auto p-0.5 space-y-0.5">
          {lead}
          <SelectorOption
            label="Automática"
            description="Voz nativa del modelo"
            icon={Wand2}
            size="sm"
            selected={!isCloneMode && !selectedVoice}
            hideCheck
            onClick={() => pickVoice('')}
          />
          {filteredPresetVoices.map((v) => renderVoiceRow(v))}
        </div>
      )
    }
    if (elevenlabsLoading) {
      return (
        <>
          {lead}
          <div className="flex flex-col items-center justify-center gap-2 py-10">
            <Loader size={16} className="animate-spin text-accent-400" />
            <p className="text-[11px] text-surface-500">Cargando voces…</p>
          </div>
        </>
      )
    }
    if (!elevenlabsConfigured || (voiceError && elevenlabsVoices.length === 0)) {
      return (
        <>
          {lead}
          <div className="flex flex-col items-center gap-2.5 py-8 px-4">
            <AlertCircle size={16} className="text-red-600 dark:text-red-400" />
            <p className="text-[11px] text-surface-400 text-center">
              {voiceError || 'ElevenLabs no configurado. Agregá tu API key en Settings → Providers.'}
            </p>
            <button onClick={retryElevenLabs} className="text-[11px] text-accent-400 hover:text-accent-300 flex items-center gap-1">
              <RefreshCw size={11} /> Reintentar
            </button>
          </div>
        </>
      )
    }
    return (
      <div ref={voicesScrollRef} onScroll={handleVoicesScroll} className="relative max-h-[300px] overflow-y-auto p-0.5 space-y-0.5">
        {lead}
        {(voicesRefreshing || searchPending) && filteredElevenLabsVoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10">
            <Loader size={16} className="animate-spin text-accent-400" />
            <p className="text-[11px] text-surface-500">Buscando voces…</p>
          </div>
        ) : filteredElevenLabsVoices.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-surface-500">
            {showFavoritesOnly && !favorites.size ? <Star size={16} className="opacity-40" /> : <Search size={16} className="opacity-40" />}
            <p className="text-[11px] text-center px-6">
              {showFavoritesOnly ? 'Todavía no hay voces favoritas. Tocá la estrella de una voz para guardarla.' : 'Ninguna voz coincide con los filtros.'}
            </p>
          </div>
        ) : (
          <div className={`space-y-0.5 transition-opacity ${voicesRefreshing || searchPending ? 'opacity-40 pointer-events-none' : ''}`}>
            {filteredElevenLabsVoices.map((v: any) => renderVoiceRow(v, { favorite: favorites.has(v.id) }))}
          </div>
        )}
        {loadingMore && !voicesRefreshing && (
          <div className="flex items-center justify-center gap-2 py-3 text-surface-500">
            <Loader size={12} className="animate-spin text-accent-400" />
            <span className="text-[10px]">Cargando más voces…</span>
          </div>
        )}
      </div>
    )
  }

  const hasVoicePicker = selectedEngine === 'elevenlabs' || presetVoices.length > 0
  const hasModelPicker = !isVcMode && (selectedEngine === 'elevenlabs' ? modelOptions.length > 0 : providerModels.length > 0)

  // Cloned voices, as the selector lists them: all of them, and the ones of the chosen provider
  const cloneQuery = voiceSearch.trim().toLowerCase()
  const shownClones = cloneQuery ? clonedVoices.filter((v) => v.name.toLowerCase().includes(cloneQuery)) : clonedVoices
  const engineClones = isVcMode || showFavoritesOnly ? [] : shownClones.filter((v) => CLONE_PROVIDER_ENGINE[cloneProviderOf(v)] === selectedEngine)
  const cloneGroup = engineClones.length > 0 ? (
    <div>
      <div className={POPUP_TITLE}>Clonadas</div>
      <div className="space-y-0.5">{engineClones.map(renderClonedRow)}</div>
      {hasVoicePicker && <div className={`${POPUP_TITLE} mt-1`}>Voces de {currentEngine?.name}</div>}
    </div>
  ) : null

  // What the selector's chip says: the voice first, then the model it speaks with
  const chipProvider = cloned ? cloneProviderOf(cloned) : currentEngine?.id
  const chipMain = cloned ? cloned.name
    : !hasVoicePicker ? currentModelLabel
    : selectedVoice ? (selectedVoiceName || `${selectedVoice.slice(0, 10)}…`)
    : needsVoice ? 'Elegir voz' : 'Voz automática'
  const chipSub = cloned ? `Clonada · ${cloneModel ? resolveModelLabel(cloneModel) : cloneModelLabel(cloned)}`
    : isVcMode ? ''
    : hasVoicePicker ? currentModelLabel
    // Some model names already carry their provider ("Seed Audio 1.5 (APIMart)")
    : currentEngine?.name && !currentModelLabel.includes(currentEngine.name) ? currentEngine.name : ''

  // ── History + player ──
  const history = useVoiceHistory({ assets: voiceAssets, loading })
  const player = history.player

  const modelLabelOf = useCallback((asset: any): string => {
    const p = parseAssetParams(asset)
    if (p.mode === 'voicechanger' || (asset.modelUsed || '').startsWith('elevenlabs:vc:')) return 'Voice changer'
    return p.model ? resolveModelLabel(String(p.model)) : formatAudioModelLabel(asset.modelUsed)
  }, [resolveModelLabel])
  // A line spoken with a cloned voice carries that voice's name
  const voiceLabelOf = useCallback(
    (asset: any): string => resolveAssetVoiceName(asset) || String(parseAssetParams(asset).clonedVoiceName || '') || modelLabelOf(asset),
    [resolveAssetVoiceName, modelLabelOf],
  )

  // The list rows are memoized: they get one stable handler that always runs the latest logic
  const recreateRef = useRef(handleRecreate)
  recreateRef.current = handleRecreate
  const onRecreate = useCallback((asset: any) => recreateRef.current(asset), [])

  const resetVoiceSettings = () => {
    setSpeed(1)
    setStability(0.5)
    setSimilarityBoost(0.75)
    setStyle(0)
    setUseSpeakerBoost(true)
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* ── Top bar: same language as the Playground's ── */}
      <div className="flex-shrink-0 flex flex-wrap items-center gap-2 px-4 pt-4 pb-3">
        <span className="text-sm font-semibold text-surface-200 mr-1">Voz</span>
        {header}
        {selectedEngine === 'elevenlabs' && !isCloneMode && (
          <div className={`${SEGMENT} ml-auto flex-shrink-0`}>
            <button onClick={() => setGenMode('tts')} aria-pressed={genMode === 'tts'} className={SEGMENT_ITEM(genMode === 'tts')}>
              <Type size={13} /> Texto a voz
            </button>
            <button onClick={() => setGenMode('vc')} aria-pressed={genMode === 'vc'} className={SEGMENT_ITEM(genMode === 'vc')}>
              <AudioLines size={13} /> Cambiar voz
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 flex min-h-0 border-t border-surface-800">
        {/* ── Editor ── */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <div
            className={`flex-1 min-h-0 flex flex-col relative transition-shadow ${dragOver ? 'ring-2 ring-inset ring-accent-400' : ''}`}
            onDragOver={(e) => { if (isVcMode) { e.preventDefault(); setDragOver(true) } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false) }}
            onDrop={(e) => {
              if (!isVcMode) return
              e.preventDefault()
              setDragOver(false)
              const file = e.dataTransfer.files?.[0]
              if (file) readAudioFile(file)
            }}
          >
            {!isVcMode ? (
              <textarea
                ref={textareaRef}
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault()
                    handleGenerate()
                  }
                }}
                placeholder={tagDialect
                  ? `Escribí o pegá el texto que querés convertir en voz…\n\nEj.: ${tagDialect.example}`
                  : 'Escribí o pegá el texto que querés convertir en voz…\n\nGuiones, artículos, diálogos: textos largos funcionan perfecto.'}
                className="flex-1 w-full min-h-0 bg-transparent px-8 pt-7 pb-4 text-[15px] leading-7 text-surface-100 placeholder:text-surface-500 resize-none outline-none"
              />
            ) : vcAudio ? (
              <div className="flex-1 min-h-0 overflow-y-auto px-8 pt-7 pb-4 flex flex-col gap-5">
                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="w-11 h-11 rounded-full bg-surface-800 border border-surface-700 flex items-center justify-center flex-shrink-0">
                    <AudioLines size={18} className="text-accent-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-surface-100 truncate">{vcAudio.fileName}</p>
                    <p className="text-[11px] text-surface-500">
                      {vcBuffer ? `${formatTime(vcBuffer.duration)} · ${vcAudio.mime}` : (vcAudio.duration ? `${vcAudio.duration.toFixed(1)}s` : vcAudio.mime)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button onClick={toggleVcPlay} title={vcPlaying ? 'Pausar' : 'Escuchar completo'} className={`${CHIP} w-7 justify-center px-0`}>
                      {vcPlaying ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
                    </button>
                    <button onClick={() => setVcAudio(null)} title="Reemplazar audio" className={`${CHIP} w-7 justify-center px-0`}>
                      <RotateCcw size={12} />
                    </button>
                    <button onClick={() => setVcAudio(null)} title="Quitar audio" className={`${CHIP} w-7 justify-center px-0 hover:!text-red-600 dark:hover:!text-red-300`}>
                      <X size={12} />
                    </button>
                  </div>
                </div>

                {vcDecoding ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-8 text-surface-500">
                    <Loader size={16} className="animate-spin text-accent-400" />
                    <p className="text-[11px]">Procesando audio…</p>
                  </div>
                ) : vcBuffer ? (
                  <div className="flex-shrink-0">
                    <p className="eyebrow mb-2">Seleccioná el fragmento a convertir</p>
                    <AudioTrimEditor
                      buffer={vcBuffer}
                      onChange={(s, e) => setVcTrim({ start: s, end: e })}
                      onApply={(s, e) => {
                        if (!vcAudio) return
                        const { base64, mime } = audioBufferToBase64(sliceAudioBuffer(vcBuffer, s, e))
                        setVcAudio({ base64, mime, fileName: vcAudio.fileName.replace(/\.[^.]+$/, '') + '_recorte.wav', duration: e - s })
                      }}
                    />
                    <p className="text-[10px] text-surface-600 mt-1.5">
                      Arrastrá los marcadores de inicio y fin; click para buscar. Solo la región elegida se envía a ElevenLabs.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 py-6 text-red-600 dark:text-red-400">
                    <AlertCircle size={16} />
                    <p className="text-[11px]">No se pudo decodificar el audio. Probá con otro archivo.</p>
                  </div>
                )}
              </div>
            ) : (
              <div className={`flex-1 min-h-0 m-6 mb-2 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed transition-colors ${dragOver ? 'border-accent-500/60 bg-accent-500/5' : 'border-surface-700/70'}`}>
                <div className="w-14 h-14 rounded-full bg-surface-800/80 border border-surface-700 flex items-center justify-center">
                  <AudioLines size={24} className="text-surface-400" />
                </div>
                <div className="text-center">
                  <p className="text-sm text-surface-200">Soltá un audio para cambiarle la voz</p>
                  <p className="text-[11px] text-surface-500 mt-0.5">o elegí una fuente</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => setShowAudioPicker(true)} className={CHIP}>
                    <Library size={12} className="text-accent-400" /> Biblioteca
                  </button>
                  <button onClick={() => uploadAudioRef.current?.click()} className={CHIP}>
                    <Upload size={12} className="text-blue-600 dark:text-blue-400" /> Subir
                  </button>
                  <button onClick={() => setShowRecorder(true)} className={`${CHIP} !bg-accent-600 hover:!bg-accent-500 !border-accent-500 !text-on-accent`}>
                    <Mic size={12} /> Grabar
                  </button>
                </div>
              </div>
            )}
          </div>
          <input
            ref={uploadAudioRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) readAudioFile(file)
              e.target.value = ''
            }}
          />

          {/* Errors */}
          {(errorMessage || (voiceError && elevenlabsConfigured)) && (
            <div className="mx-6 mb-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-300">
              <AlertCircle size={12} className="flex-shrink-0" />
              <span className="text-[11px] truncate flex-1">{errorMessage || voiceError}</span>
              <button onClick={() => { onClearError(); setVoiceError('') }} className="text-red-600/60 hover:text-red-700 dark:text-red-300/60 dark:hover:text-red-200 flex-shrink-0">
                <X size={12} />
              </button>
            </div>
          )}

          {/* Under the text: what the generation is waiting for, and the size of the text */}
          <div className="flex-shrink-0 flex items-center gap-3 min-h-5 px-8 text-[11px] text-surface-500 tabular-nums">
            <span className="min-w-0 truncate">
              {isGenerating && statusMessage ? (
                <span className="text-accent-300">{statusMessage}</span>
              ) : blocker && blocker !== 'Escribí un texto' ? blocker : null}
            </span>
            <div className="flex-1" />
            {!isVcMode && (
              <span className="flex-shrink-0">
                {charCount.toLocaleString()} caracteres{estSeconds > 0 && <> · ≈{formatTime(estSeconds)}</>}
              </span>
            )}
          </div>

          {/* The audio in the player, in its own card above the composer */}
          <VoicePlayerCard player={player} label={player.current ? voiceLabelOf(player.current) : ''} className="mx-4 mt-2" />

          {/* Composer, as in the Playground but without the text box: references on top, controls and Generate below */}
          <div
            className={`relative flex-shrink-0 mx-4 mt-3 mb-4 rounded-block border bg-sidebar/90 shadow-float backdrop-blur-xl backdrop-saturate-150 transition-colors ${refDragOver ? 'border-accent-400/80 ring-2 ring-accent-400' : 'border-surface-800'}`}
            onDragEnter={(e) => {
              if (!refDragAccepts(e)) return
              e.preventDefault()
              refDragDepth.current++
              setRefDragOver(true)
            }}
            onDragOver={(e) => {
              if (!refDragAccepts(e)) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
            }}
            onDragLeave={() => {
              refDragDepth.current = Math.max(0, refDragDepth.current - 1)
              if (refDragDepth.current === 0) setRefDragOver(false)
            }}
            onDrop={handleRefDrop}
          >
            {refDragOver && (
              <div className="absolute inset-0 z-20 rounded-block bg-accent-500/15 backdrop-blur-sm border-2 border-dashed border-accent-400/80 flex items-center justify-center pointer-events-none">
                <div className="flex items-center gap-2 px-3.5 py-1.5 bg-surface-900/90 border border-accent-400/40 rounded-pill shadow-float text-accent-300 text-xs font-medium">
                  <Upload size={14} /> Soltar para agregar como referencia
                </div>
              </div>
            )}

            {/* Reference audios: the voice (or sound) the generation follows */}
            {takesRefs && (
              <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2.5">
                {seedRefs.map((r, i) => {
                  const previewId = `ref:${i}`
                  return (
                    <span key={`${r.fileName}-${i}`} title={r.fileName} className="flex items-center gap-1.5 h-7 pl-1 pr-1 rounded-pill border border-surface-700 bg-surface-900/70 text-[11px]">
                      <button
                        onClick={() => togglePreview({ id: previewId, previewUrl: `data:${r.mime};base64,${r.base64}` })}
                        title={previewingId === previewId ? 'Pausar' : 'Escuchar'}
                        aria-label={previewingId === previewId ? 'Pausar la referencia' : 'Escuchar la referencia'}
                        className="size-5 rounded-full flex items-center justify-center flex-shrink-0 bg-surface-800 text-surface-200 hover:bg-accent-500 hover:text-on-accent transition-colors"
                      >
                        {previewingId === previewId ? <Pause size={9} fill="currentColor" /> : <Play size={9} fill="currentColor" className="ml-px" />}
                      </button>
                      <span className="font-medium text-surface-100">Audio {i + 1}</span>
                      <span className="max-w-[150px] truncate text-surface-500">{r.fileName}</span>
                      {r.duration ? <span className="font-mono text-[10px] text-surface-500 tabular-nums">{formatTime(r.duration)}</span> : null}
                      <button
                        onClick={() => { if (previewingId === previewId) previewAudioRef.current?.pause(); setSeedRefs(list => list.filter((_, n) => n !== i)) }}
                        title="Quitar la referencia"
                        aria-label="Quitar la referencia"
                        className="size-5 rounded-full flex items-center justify-center flex-shrink-0 text-surface-500 hover:text-surface-100 hover:bg-surface-800 transition-colors"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  )
                })}
                {seedRefs.length < SEED_AUDIO_MAX_REFS && (
                  <button
                    onClick={() => { setSeedRefError(''); setShowSeedRefPicker(true) }}
                    title={`Agregar un audio de referencia desde la biblioteca (hasta ${SEED_AUDIO_MAX_REFS}, de 2 a 30 s)`}
                    className="h-7 pl-2 pr-2.5 rounded-pill flex items-center gap-1 border border-dashed border-surface-700 text-[11px] text-surface-400 hover:text-surface-100 hover:border-surface-500 transition-colors"
                  >
                    <Plus size={12} /> Referencia
                  </button>
                )}
                {seedRefError ? (
                  <span className="text-[11px] text-red-600 dark:text-red-400">{seedRefError}</span>
                ) : seedRefs.length === 0 ? (
                  <span className="text-[11px] text-surface-500">Arrastra aquí un audio de 2 a 30 s para usar su voz como referencia</span>
                ) : null}
              </div>
            )}

            {/* A cloned voice: the clip it was cloned from and, when the model takes it, how to say the line */}
            {cloned && (
              <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2.5">
                <span
                  className="flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-pill border border-surface-700 bg-surface-900/70 text-[11px]"
                  title={cloned.referenceText ? `Audio con que se clonó la voz: “${cloned.referenceText}”` : 'Audio con que se clonó la voz'}
                >
                  <button
                    onClick={() => togglePreview({ id: 'clone-ref', previewUrl: cloneRefSrc })}
                    disabled={!cloneRefSrc}
                    title={previewingId === 'clone-ref' ? 'Pausar' : 'Escuchar la referencia'}
                    aria-label={previewingId === 'clone-ref' ? 'Pausar la referencia' : 'Escuchar la referencia'}
                    className="size-5 rounded-full flex items-center justify-center flex-shrink-0 bg-surface-800 text-surface-200 hover:bg-accent-500 hover:text-on-accent disabled:opacity-50 disabled:hover:bg-surface-800 disabled:hover:text-surface-200 transition-colors"
                  >
                    {!cloneRefSrc ? <Loader size={9} className="animate-spin" />
                      : previewingId === 'clone-ref' ? <Pause size={9} fill="currentColor" />
                      : <Play size={9} fill="currentColor" className="ml-px" />}
                  </button>
                  <span className="font-medium text-surface-100">Referencia</span>
                  {cloned.referenceSeconds ? <span className="font-mono text-[10px] text-surface-500 tabular-nums">{formatTime(cloned.referenceSeconds)}</span> : null}
                </span>
                {cloneTakesStyle(cloned) ? (
                  <label className="flex-1 min-w-[220px] flex items-center gap-2 h-7 px-3 rounded-pill border border-surface-800 bg-surface-900/50 focus-within:border-surface-600 transition-colors">
                    <span className="eyebrow flex-shrink-0">Estilo</span>
                    <input
                      value={cloneStyle}
                      onChange={(e) => setCloneStyle(e.target.value)}
                      placeholder="Opcional, en inglés: Warm and natural · Tired, speaking quietly"
                      aria-label="Estilo de la línea"
                      className="flex-1 min-w-0 bg-transparent text-[11px] text-surface-200 placeholder:text-surface-600 outline-none"
                    />
                  </label>
                ) : (
                  <span className="text-[11px] text-surface-500">Voz clonada · la línea sale con el timbre de la referencia</span>
                )}
              </div>
            )}

            <div className="flex items-end gap-2 p-2.5">
            <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
              {/* Voice: the provider, its model and the voice, cloned ones included */}
              <Popover
                open={voiceOpen}
                onOpenChange={(o) => {
                  setVoiceOpen(o)
                  if (o) {
                    setPickerPane(isCloneMode ? 'cloned' : 'engine')
                    setModelListOpen(false)
                  } else {
                    setPreviewingId(null)
                  }
                }}
              >
                <PopoverTrigger asChild>
                  <button
                    className={`${CHIP} max-w-[340px] ${needsVoice && !selectedVoice ? '!border-brand/60 !text-surface-100' : ''}`}
                    title={cloned ? `${cloned.name} · voz clonada` : (selectedVoiceDetail || 'Proveedor, modelo y voz')}
                  >
                    <span className="flex size-3.5 shrink-0 items-center justify-center">
                      <ProviderLogo provider={chipProvider as any} size={13} />
                    </span>
                    <span className="truncate text-surface-100">{chipMain}</span>
                    {chipSub && <span className="truncate font-normal text-surface-500">{chipSub}</span>}
                    <ChevronDown size={11} className={`text-surface-400 flex-shrink-0 transition-transform duration-150 ${voiceOpen ? 'rotate-180 text-surface-200' : ''}`} />
                  </button>
                </PopoverTrigger>
                <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-[560px] max-w-[94vw] p-0 overflow-hidden`} onOpenAutoFocus={(e) => e.preventDefault()}>
                  <div className="flex">
                    {/* Providers, and the cloned voices of all of them */}
                    <div className="w-[172px] flex-shrink-0 border-r border-surface-800 bg-surface-950/40 p-1">
                      <div className={POPUP_TITLE}>Proveedor</div>
                      <div className="space-y-0.5">
                        {availableEngines.map((eng) => (
                          <SelectorOption
                            key={eng.id}
                            icon={<ProviderLogo provider={eng.id} size={15} />}
                            label={eng.name}
                            size="sm"
                            hideCheck
                            selected={pickerPane === 'engine' && eng.id === selectedEngine}
                            onClick={() => pickEngine(eng.id)}
                          />
                        ))}
                      </div>
                      <div className="my-1.5 mx-2 border-t border-surface-800" />
                      <SelectorOption
                        icon={AudioLines}
                        label="Voces clonadas"
                        endContent={<span className="font-mono text-[10px] text-surface-500">{clonedVoices.length}</span>}
                        size="sm"
                        hideCheck
                        selected={pickerPane === 'cloned'}
                        onClick={() => { setPickerPane('cloned'); setModelListOpen(false); setVoiceSearch('') }}
                      />
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col">
                      {pickerPane === 'cloned' ? (
                        <>
                          <div className="p-1.5 border-b border-surface-800 bg-surface-950/50">
                            <div className="relative flex items-center">
                              <Search size={12} className="absolute left-2.5 text-surface-500" />
                              <input
                                value={voiceSearch}
                                onChange={(e) => setVoiceSearch(e.target.value)}
                                placeholder="Buscar voz clonada..."
                                autoFocus
                                className="w-full bg-surface-800/90 text-xs text-surface-200 pl-7 pr-6 py-1.5 rounded-lg border border-surface-700/80 outline-none focus:border-accent-500 placeholder:text-surface-500 transition-colors"
                              />
                            </div>
                          </div>
                          <div className="max-h-[340px] min-h-[120px] overflow-y-auto p-1 space-y-0.5">
                            {!clonesLoaded ? (
                              <div className="flex items-center justify-center py-10"><Loader size={16} className="animate-spin text-accent-400" /></div>
                            ) : shownClones.length === 0 ? (
                              <p className="px-6 py-8 text-center text-[11px] leading-relaxed text-surface-500">
                                {clonedVoices.length === 0 ? 'Todavía no hay voces clonadas. Clona una desde unos segundos de audio.' : 'Ninguna voz clonada coincide.'}
                              </p>
                            ) : shownClones.map(renderClonedRow)}
                          </div>
                        </>
                      ) : modelListOpen && hasVoicePicker ? (
                        <>
                          <button
                            onClick={() => setModelListOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 border-b border-surface-800 text-left text-xs font-medium text-surface-200 hover:text-surface-100 hover:bg-surface-800/50 transition-colors"
                          >
                            <ArrowLeft size={12} className="text-surface-400" /> Modelo de {currentEngine?.name}
                          </button>
                          <div className="max-h-[360px] overflow-y-auto p-1 space-y-0.5">{modelRows()}</div>
                        </>
                      ) : hasVoicePicker ? (
                        <>
                          {hasModelPicker && (
                            <button
                              onClick={() => setModelListOpen(true)}
                              title="Cambiar de modelo"
                              className="flex items-center gap-2 px-3 py-2 border-b border-surface-800 text-left hover:bg-surface-800/50 transition-colors"
                            >
                              <span className="eyebrow flex-shrink-0">Modelo</span>
                              <span className="flex-1 min-w-0 truncate text-xs font-medium text-surface-100">{currentModelLabel}</span>
                              <ChevronRight size={12} className="text-surface-500 flex-shrink-0" />
                            </button>
                          )}
                          <div className="p-1.5 border-b border-surface-800 bg-surface-950/50 space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              <div className="relative flex-1 flex items-center">
                                <Search size={12} className="absolute left-2.5 text-surface-500" />
                                <input
                                  value={voiceSearch}
                                  onChange={(e) => setVoiceSearch(e.target.value)}
                                  placeholder="Buscar voz..."
                                  autoFocus
                                  className="w-full bg-surface-800/90 text-xs text-surface-200 pl-7 pr-6 py-1.5 rounded-lg border border-surface-700/80 outline-none focus:border-accent-500 placeholder:text-surface-500 transition-colors"
                                />
                                {voiceSearch && (
                                  <button onClick={() => setVoiceSearch('')} className="absolute right-2 text-surface-500 hover:text-surface-300">
                                    <X size={12} />
                                  </button>
                                )}
                              </div>
                              {selectedEngine === 'elevenlabs' && (
                                <button
                                  onClick={() => setShowFavoritesOnly(v => !v)}
                                  title={showFavoritesOnly ? 'Ver todas' : 'Solo favoritas'}
                                  className={`flex-shrink-0 h-[30px] w-[30px] flex items-center justify-center rounded-lg border transition-colors ${showFavoritesOnly ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400' : 'border-surface-700/80 text-surface-500 hover:text-amber-600 dark:hover:text-amber-400 hover:border-amber-500/30'}`}
                                >
                                  <Star size={13} fill={showFavoritesOnly ? 'currentColor' : 'none'} />
                                </button>
                              )}
                            </div>
                            {selectedEngine === 'elevenlabs' && elevenlabsConfigured && (
                              <div className="grid grid-cols-3 gap-1.5">
                                <SearchableSelect value={voiceLang} onChange={setVoiceLang} options={languageOptions} placeholder="Idioma" />
                                <SearchableSelect
                                  value={voiceAccent}
                                  onChange={setVoiceAccent}
                                  options={accentOptions.map((a) => ({ value: a, label: a }))}
                                  placeholder="Acento"
                                  disabled={!voiceLang}
                                />
                                <Select value={voiceGender || ANY} onValueChange={(v) => setVoiceGender(v === ANY ? '' : v)}>
                                  <SelectTrigger className={`h-6 rounded-md px-1.5 text-[10px] gap-1 bg-surface-800/80 border-surface-700 [&>svg]:size-3 ${voiceGender ? 'border-accent-500/30 text-accent-300' : 'text-surface-300'}`} title="Género">
                                    <SelectValue placeholder="Género" />
                                  </SelectTrigger>
                                  <SelectContent className="text-surface-200 max-h-56">
                                    <SelectItem value={ANY} className="text-xs py-1">Cualquiera</SelectItem>
                                    {genderOptions.map((g) => (
                                      <SelectItem key={g} value={g} className="text-xs py-1">{g.charAt(0).toUpperCase() + g.slice(1)}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                            {hasVoiceFilters && selectedEngine === 'elevenlabs' && (
                              <div className="flex items-center justify-between px-0.5">
                                <span className="text-[10px] text-surface-500 flex items-center gap-1.5">
                                  {voicesRefreshing || searchPending
                                    ? <><Loader size={10} className="animate-spin text-accent-400" /> Buscando en ElevenLabs…</>
                                    : <>{filteredElevenLabsVoices.length}{elevenlabsHasMore ? '+' : ''} voces · incluye Voice Library</>}
                                </span>
                                <button onClick={() => { setVoiceSearch(''); setVoiceLang(''); setVoiceAccent(''); setVoiceGender('') }} className="text-[10px] text-accent-400 hover:text-accent-300 flex items-center gap-1">
                                  <X size={10} /> Limpiar filtros
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="p-1">{voicePickerBody(cloneGroup)}</div>
                        </>
                      ) : (
                        <div className="max-h-[400px] overflow-y-auto p-1">
                          <div className={POPUP_TITLE}>Modelo</div>
                          <div className="space-y-0.5">{modelRows()}</div>
                          {cloneGroup}
                          <p className="px-2.5 pt-2 pb-1.5 text-[10px] leading-relaxed text-surface-500">
                            {isSeedAudio
                              ? 'Seed Audio 1.5 no tiene voces fijas: la voz sale de lo que describe el texto y de los audios de referencia.'
                              : 'Este modelo habla con su voz nativa.'}
                          </p>
                        </div>
                      )}

                      <button
                        onClick={() => { setVoiceOpen(false); setShowCloneModal(true) }}
                        className="mt-auto flex items-center gap-2 px-3 py-2 border-t border-surface-800 text-left text-xs font-medium text-surface-300 hover:text-surface-100 hover:bg-surface-800/50 transition-colors"
                      >
                        <Plus size={13} /> Clonar voz
                        <span className="ml-auto text-[10px] font-normal text-surface-500">desde un audio o una grabación</span>
                      </button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Language of the line, for a cloned voice */}
              {cloned && (
                <Popover open={langOpen} onOpenChange={setLangOpen}>
                  <PopoverTrigger asChild>
                    <button className={CHIP} title="Idioma de la línea">
                      <Globe size={12} className="text-surface-400" />
                      <span>{langLabel(cloneLanguage)}</span>
                      <ChevronDown size={11} className={`text-surface-400 flex-shrink-0 transition-transform duration-150 ${langOpen ? 'rotate-180 text-surface-200' : ''}`} />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-52`}>
                    <div className={POPUP_TITLE}>Idioma de la línea</div>
                    <div className="max-h-[280px] overflow-y-auto space-y-0.5">
                      {DEFAULT_LANGUAGES.map((l) => (
                        <SelectorOption key={l} label={langLabel(l)} size="sm" selected={l === cloneLanguage} onClick={() => { setCloneLanguage(l); setLangOpen(false) }} />
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )}

              {/* Settings */}
              {!isVcMode && !isCloneMode && (
                <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
                  <PopoverTrigger asChild>
                    <button className={CHIP} title="Ajustes de voz">
                      <SlidersHorizontal size={12} className="text-surface-400" />
                      <span className="font-mono">{speed.toFixed(1)}x</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-72 p-3.5`}>
                    <p className="eyebrow mb-3">Ajustes de voz</p>
                    <div className="space-y-4">
                      <SliderSetting
                        label="Velocidad"
                        lo="Más lenta"
                        hi="Más rápida"
                        value={speed}
                        onChange={setSpeed}
                        min={selectedEngine === 'elevenlabs' ? 0.7 : 0.5}
                        max={selectedEngine === 'elevenlabs' ? 1.2 : 2.0}
                        step={0.1}
                        fmt={(v) => `${v.toFixed(1)}x`}
                      />
                      {isSeedAudio && selectedEngine === 'kie' && (
                        <p className="!mt-2 text-[10px] text-surface-500">KIE no expone velocidad para Seed Audio 1.5: indícala en el texto.</p>
                      )}
                      {selectedEngine === 'elevenlabs' && (
                        <>
                          <SliderSetting label="Estabilidad" lo="Más variable" hi="Más estable" value={stability} onChange={setStability} min={0} max={1} step={0.05} />
                          <SliderSetting label="Similitud" lo="Baja" hi="Alta" value={similarityBoost} onChange={setSimilarityBoost} min={0} max={1} step={0.05} />
                          <SliderSetting label="Estilo" lo="Ninguno" hi="Exagerado" value={style} onChange={setStyle} min={0} max={1} step={0.05} />
                        </>
                      )}
                      {isSeedAudio && (
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-surface-200">Formato</span>
                          <div className="flex gap-1">
                            {(['mp3', 'wav'] as const).map(f => (
                              <button
                                key={f}
                                onClick={() => setSeedFormat(f)}
                                className={`h-7 px-2.5 rounded-md text-[10px] font-mono uppercase border transition-colors ${seedFormat === f ? 'border-accent-500/50 bg-accent-500/15 text-accent-300' : 'border-surface-700 text-surface-400 hover:text-surface-200'}`}
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3">
                        {selectedEngine === 'elevenlabs' ? (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={useSpeakerBoost}
                            onClick={() => setUseSpeakerBoost(v => !v)}
                            className="flex items-center gap-2 text-xs font-medium text-surface-200"
                          >
                            <span className={`w-9 h-5 rounded-full relative transition-colors flex-shrink-0 ${useSpeakerBoost ? 'bg-accent-500' : 'bg-surface-700'}`}>
                              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-canvas shadow-sm transition-all ${useSpeakerBoost ? 'left-[18px]' : 'left-0.5'}`} />
                            </span>
                            Speaker boost
                          </button>
                        ) : <span />}
                        <button onClick={resetVoiceSettings} className="flex items-center gap-1.5 text-[11px] text-surface-400 hover:text-surface-100 transition-colors">
                          <RotateCcw size={11} /> Restablecer
                        </button>
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              )}

              {/* Expression tags */}
              {tagDialect && <VoiceTagPicker dialect={tagDialect} onInsert={insertTag} />}

            </div>

            {/* Generate */}
            <button
              onClick={handleGenerate}
              disabled={!canGenerate}
              title={blocker || (isVcMode ? 'Cambiar la voz del audio' : 'Generar (Ctrl + Enter)')}
              className="relative overflow-hidden flex-shrink-0 h-10 pl-3.5 pr-4 flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover disabled:bg-brand/50 disabled:cursor-not-allowed text-on-brand rounded-pill text-sm font-medium transition-colors active:scale-[0.98]"
            >
              {isGenerating ? <Loader size={15} className="animate-spin" /> : <Sparkles size={15} />}
              <span className="leading-none">{isGenerating ? 'Generando' : 'Generar'}</span>
              {/* The estimated cost rides inside the button, set apart by a hairline, as in the Playground */}
              {!isGenerating && estCost > 0 && (
                <span
                  className="ml-0.5 border-l border-on-brand/30 pl-2 font-mono text-xs leading-none tabular-nums opacity-90"
                  title={cloned
                    ? `Estimación · $${cloneRate.toFixed(2)} por 1.000 caracteres`
                    : `Estimación según el largo del texto · $${(perSecond * 60).toFixed(3)} por minuto de audio`}
                >
                  ${estCost.toFixed(estCost < 0.1 ? 3 : 2)}
                </span>
              )}
              {isGenerating && (
                <span className="absolute bottom-0 left-0 h-0.5 bg-on-brand/70 transition-all duration-300" style={{ width: `${Math.min(Math.max(statusPct || 5, 2), 100)}%` }} />
              )}
            </button>
            </div>
          </div>
        </div>

        {/* ── History ── */}
        <VoiceHistoryPanel
          history={history}
          loading={loading}
          hasMore={hasMore}
          loadingMore={historyLoadingMore}
          sentinelRef={sentinelRef}
          resolveVoiceName={voiceLabelOf}
          onRecreate={onRecreate}
          isGenerating={isGenerating}
          statusMessage={statusMessage}
        />
      </div>

      <audio {...player.audioProps} className="hidden" />

      {showCloneModal && (
        <VoiceCloneModal
          onClose={() => setShowCloneModal(false)}
          onCreated={async (voice) => {
            setShowCloneModal(false)
            await reloadClones()
            pickCloned(voice)
          }}
        />
      )}

      <audio
        ref={previewAudioRef}
        className="hidden"
        onEnded={() => setPreviewingId(null)}
        onPause={() => setPreviewingId(null)}
      />

      {vcAudioUrl && (
        <audio
          ref={vcAudioRef}
          src={vcAudioUrl}
          className="hidden"
          onEnded={() => setVcPlaying(false)}
          onPause={() => setVcPlaying(false)}
        />
      )}

      {showAudioPicker && (
        <AudioLibraryPicker
          onClose={() => setShowAudioPicker(false)}
          onSelect={(audio) => {
            setVcAudio(audio)
            setShowAudioPicker(false)
          }}
        />
      )}

      {showSeedRefPicker && (
        <AudioLibraryPicker
          onClose={() => setShowSeedRefPicker(false)}
          onSelect={(audio) => {
            setShowSeedRefPicker(false)
            void addSeedRef(audio)
          }}
        />
      )}

      {showRecorder && (
        <RecorderModal
          onClose={() => setShowRecorder(false)}
          onConfirm={(audio) => {
            setVcAudio(audio)
            setShowRecorder(false)
          }}
        />
      )}
    </div>
  )
}

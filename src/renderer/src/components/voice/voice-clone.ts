import { useCallback, useEffect, useState } from 'react'
import { getAudioProvider } from '../../lib/audio'
import { ELEVENLABS_MODELS, parseAssetParams, prettifyElevenModelId } from './voice-constants'

// Cloned voices, shared by the Generate tab (they are voices of its selector), the Voices tab
// (the library) and the clone modal. The work itself is in main: voice-clone-service.

export interface ClonedVoice {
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
export interface CloneEngine {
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

/** What the Generate tab needs to pick a cloned voice up: the voice and, when a line is reused, its text */
export interface UseClonedVoiceRequest {
  voiceId: string
  text?: string
  instructions?: string
  model?: string
}

export interface RefAudio { base64: string; mime: string; fileName: string; duration?: number }

export const BYTEPLUS_ENGINE = 'byteplus-seedtts3'
export const ELEVEN_ENGINE = 'elevenlabs-ivc'
export const APIMART_ENGINE = 'apimart-seedaudio'

export const MAX_REFERENCE_SECONDS = 30
export const MIN_CHARS_PER_SECOND = 7

/** Shown until voiceClone:info answers (it checks balances and plans over the network) */
export const FALLBACK_ENGINE: CloneEngine = {
  id: 'fal-qwen3', label: 'Qwen3-TTS 1.7B', provider: 'fal', providerLabel: 'fal.ai', cloneUsd: 0.001, usdPer1kChars: 0.09,
  priceLabel: 'clonar < $0.01 · $0.09 / 1.000 car.', needsTranscript: true, maxSeconds: MAX_REFERENCE_SECONDS, minSeconds: 0,
  idealLength: '5–20 s', note: '', available: true,
}

export const DEFAULT_LANGUAGES = ['Auto', 'Spanish', 'English', 'Portuguese', 'French', 'German', 'Italian', 'Japanese', 'Korean', 'Chinese', 'Russian']
const LANGUAGE_LABELS: Record<string, string> = {
  Auto: 'Automático', Spanish: 'Español', English: 'Inglés', Portuguese: 'Portugués', French: 'Francés', German: 'Alemán',
  Italian: 'Italiano', Japanese: 'Japonés', Korean: 'Coreano', Chinese: 'Chino', Russian: 'Ruso',
}
export const langLabel = (l: string) => LANGUAGE_LABELS[l] || l

export const PROVIDER_LABELS: Record<string, string> = { fal: 'fal.ai', replicate: 'Replicate', elevenlabs: 'ElevenLabs', byteplus: 'BytePlus', apimart: 'APIMart' }
export const ENGINE_PROVIDER: Record<string, string> = {
  'fal-qwen3': 'fal', 'replicate-qwen3': 'replicate', [ELEVEN_ENGINE]: 'elevenlabs', [BYTEPLUS_ENGINE]: 'byteplus', [APIMART_ENGINE]: 'apimart',
}
/** Model family of an engine */
const ENGINE_MODEL: Record<string, string> = {
  'fal-qwen3': 'Qwen3-TTS', 'replicate-qwen3': 'Qwen3-TTS', [BYTEPLUS_ENGINE]: 'Seed TTS 3.0', [APIMART_ENGINE]: 'Seed Audio 1.5',
}
/** The provider of the Generate tab a cloned voice is listed under */
export const CLONE_PROVIDER_ENGINE: Record<string, string> = { fal: 'fal', replicate: 'replicate', elevenlabs: 'elevenlabs', apimart: 'apimart', byteplus: 'byteplusark' }

export const cloneProviderOf = (v: Pick<ClonedVoice, 'engine' | 'provider'>): string => ENGINE_PROVIDER[v.engine || ''] || v.provider || 'fal'
export const cloneModelLabel = (v: Pick<ClonedVoice, 'engineLabel'>): string => v.engineLabel || 'Qwen3-TTS 1.7B'
/** Seed TTS 3.0 and Seed Audio 1.5 take a style instruction for the line */
export const cloneTakesStyle = (v: Pick<ClonedVoice, 'engine' | 'audioTags'>): boolean => !!v.audioTags || v.engine === APIMART_ENGINE

/**
 * Where a cloned voice lives, in one sentence. It differs by model: some register a voice in the
 * provider's account, others keep nothing there and send the reference clip with every line.
 */
export function cloneStorageNote(engine?: string): string {
  switch (engine) {
    case ELEVEN_ENGINE: return 'Es una voz de tu cuenta de ElevenLabs y ocupa uno de sus espacios de voz. Openfield guarda además el audio de referencia.'
    case BYTEPLUS_ENGINE: return 'Queda registrada como voz en tu cuenta de BytePlus. Openfield guarda además el audio de referencia.'
    case 'replicate-qwen3': return 'No se guarda nada en Replicate: el audio de referencia y su transcripción viajan con cada línea.'
    case APIMART_ENGINE: return 'No se guarda nada en APIMart: el audio de referencia viaja con cada línea.'
    default: return 'fal.ai guarda un archivo con la huella de la voz, que puede caducar; Openfield conserva el audio de referencia y la vuelve a clonar si hace falta.'
  }
}

export function cloneApi() {
  return (window as any).electronAPI?.voiceClone
}

export const errMsg = (err: any) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

const elevenModelLabel = (id: string) => ELEVENLABS_MODELS.find((m) => m.value === id)?.label || prettifyElevenModelId(id)

/** Voice, model and provider of a line generated with a cloned voice */
export function lineInfo(asset: any) {
  const p = parseAssetParams(asset)
  const engine: string = p.cloneEngine || ''
  const provider: string = ENGINE_PROVIDER[engine] || getAudioProvider(asset) || p.provider || ''
  const model = engine === ELEVEN_ENGINE || (!engine && provider === 'elevenlabs')
    ? `ElevenLabs ${p.model ? elevenModelLabel(String(p.model)) : 'TTS'}`
    : ENGINE_MODEL[engine] || (provider === 'apimart' ? 'Seed Audio 1.5' : 'Qwen3-TTS')
  return { voiceId: String(p.clonedVoiceId || ''), voiceName: String(p.clonedVoiceName || p.voiceName || ''), provider, model, params: p }
}

/**
 * The cloned voices, kept fresh: the MCP can clone and delete voices too and announces it the
 * same way the library announces its changes.
 */
export function useClonedVoices() {
  const [voices, setVoices] = useState<ClonedVoice[]>([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async (): Promise<ClonedVoice[]> => {
    try {
      const list = await cloneApi()?.list()
      const vs: ClonedVoice[] = Array.isArray(list) ? list : []
      setVoices(vs)
      return vs
    } catch (err) {
      console.error('[voice-clone] Could not load the cloned voices:', err)
      return []
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => { reload() }, [reload])
  useEffect(() => {
    const unsub = (window as any).electronAPI?.on?.('assets:changed', () => { reload() })
    return () => { try { unsub?.() } catch { /* already gone */ } }
  }, [reload])

  return { voices, loaded, reload }
}

/** Which models can clone right now, and what they cost (asks the providers: balances and plans) */
export function useCloneInfo() {
  const [configured, setConfigured] = useState<boolean | null>(null)
  const [languages, setLanguages] = useState<string[]>(DEFAULT_LANGUAGES)
  const [engines, setEngines] = useState<CloneEngine[]>([])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const info = await cloneApi()?.info()
        if (cancelled) return
        setConfigured(!!info?.configured)
        if (Array.isArray(info?.languages) && info.languages.length) setLanguages(info.languages)
        setEngines(Array.isArray(info?.engines) ? info.engines : [])
      } catch (err) {
        console.error('[voice-clone] Could not read the clone models:', err)
        if (!cancelled) setConfigured(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  return { configured, languages, engines }
}

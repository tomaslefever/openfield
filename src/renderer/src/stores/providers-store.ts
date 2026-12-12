import { create } from 'zustand'
import type { ModelPricing } from '../lib/models'

export type ProviderId =
  | 'kie'
  | 'replicate'
  | 'fal'
  | 'elevenlabs'
  | 'byteplus'
  | 'byteplusark'
  | 'vidu'
  | 'machgen'
  | 'higgsfield'
  | 'apimart'
  | 'klingai'
  | 'pruna'
  | 'local'
  | 'deepseek'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'openrouter'

export interface ProviderStatus {
  provider: ProviderId
  label: string
  kind: 'credits' | 'account' | 'dollars' | 'token'
  value?: number | string
  url?: string
}

export interface ProviderDef {
  id: ProviderId
  label: string
  description: string
  keyName: string
  keyPlaceholder: string
  helperUrl?: string
  category?: 'media' | 'llm'
}

export const PROVIDER_DEFS: ProviderDef[] = [
  // Generación Audiovisual (Video, Imagen, Audio)
  {
    id: 'apimart',
    label: 'APIMart',
    description: 'Gateway multi-modelo: GPT Image, Kling, Seedance, Sora, VEO3 y más',
    keyName: 'apimartApiKey',
    keyPlaceholder: 'sk-... (APIMart API key)',
    helperUrl: 'https://apimart.ai/keys',
    category: 'media',
  },
  {
    id: 'machgen',
    label: 'MachGen',
    description: 'Dollar balance via MachGen API',
    keyName: 'machgenApiKey',
    keyPlaceholder: 'MGA_... (MachGen API key)',
    helperUrl: 'https://www.machgen.ai',
    category: 'media',
  },
  {
    id: 'higgsfield',
    label: 'Higgsfield AI',
    description: 'Seedance 2.5 / Kling / Wan / MiniMax via Higgsfield',
    keyName: 'higgsfieldApiKey',
    keyPlaceholder: 'KEY_ID:KEY_SECRET o API Key (console.higgsfield.ai)',
    helperUrl: 'https://console.higgsfield.ai',
    category: 'media',
  },
  {
    id: 'klingai',
    label: 'Kling AI',
    description: 'API oficial de Kling: Kling 3.0 y 3.0 Turbo (720p / 1080p / 4K)',
    keyName: 'klingApiKey',
    keyPlaceholder: 'API Key de Kling (console → API Keys)',
    helperUrl: 'https://kling.ai/dev/api-key',
    category: 'media',
  },
  {
    id: 'pruna',
    label: 'Pruna',
    description: 'API oficial de Pruna (P-API): P-Video 2 y P-Video 2 Pro con referencias',
    keyName: 'prunaApiKey',
    keyPlaceholder: 'API Key de Pruna (dashboard → API Keys)',
    helperUrl: 'https://dashboard.pruna.ai',
    category: 'media',
  },
  {
    id: 'kie',
    label: 'KIE.ai',
    description: 'Credits balance via KIE API',
    keyName: 'openfieldApiKey',
    keyPlaceholder: 'Enter your KIE.ai API key',
    helperUrl: 'https://app.kie.ai',
    category: 'media',
  },
  {
    id: 'replicate',
    label: 'Replicate',
    description: 'Account username via Replicate API',
    keyName: 'replicateApiKey',
    keyPlaceholder: 'r8_... (Replicate token)',
    helperUrl: 'https://replicate.com/account/api-tokens',
    category: 'media',
  },
  {
    id: 'fal',
    label: 'fal.ai',
    description: 'Dollar balance via fal.ai API',
    keyName: 'falApiKey',
    keyPlaceholder: 'FAL_KEY (fal.ai key)',
    helperUrl: 'https://fal.ai/dashboard/keys',
    category: 'media',
  },
  {
    id: 'elevenlabs',
    label: 'ElevenLabs',
    description: 'AI voice synthesis (TTS)',
    keyName: 'elevenlabsApiKey',
    keyPlaceholder: 'sk_... (ElevenLabs API key)',
    helperUrl: 'https://elevenlabs.io/app/settings/api-keys',
    category: 'media',
  },
  {
    id: 'byteplus',
    label: 'BytePlus',
    description: 'Seed TTS 3.0 (ByteDance): clonación de voz con etiquetas de emoción, en Voice Studio → Clonar voz',
    keyName: 'byteplusApiKey',
    keyPlaceholder: 'API Key de BytePlus (consola → Settings → API Keys)',
    helperUrl: 'https://console.byteplus.com',
    category: 'media',
  },
  // ModelArk keys are not the BytePlus Voice key above: each product issues its own
  {
    id: 'byteplusark',
    label: 'BytePlus ModelArk',
    description: 'Seed Audio 1.5 (ByteDance): voz, efectos y ambiente desde un prompt, en Voice Studio',
    keyName: 'byteplusArkApiKey',
    keyPlaceholder: 'API Key de ModelArk (consola → ModelArk → API Key Management)',
    helperUrl: 'https://console.byteplus.com/ark',
    category: 'media',
  },
  {
    id: 'vidu',
    label: 'Vidu',
    description: 'Vidu S3 en tiempo real: avatar conversacional y edición de la cámara en vivo, en Livestream',
    keyName: 'viduApiKey',
    keyPlaceholder: 'vda_... (platform.vidu.com → API Keys)',
    helperUrl: 'https://platform.vidu.com/api-keys',
    category: 'media',
  },
  // Modelos de Lenguaje (LLM)
  {
    id: 'deepseek',
    label: 'DeepSeek',
    description: 'DeepSeek V3 y razonamiento R1',
    keyName: 'deepseekApiKey',
    keyPlaceholder: 'sk-... (DeepSeek API key)',
    helperUrl: 'https://platform.deepseek.com/api_keys',
    category: 'llm',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    description: 'GPT-4o, GPT-4.5, o3-mini y modelos GPT',
    keyName: 'openaiApiKey',
    keyPlaceholder: 'sk-proj-... (OpenAI API key)',
    helperUrl: 'https://platform.openai.com/api-keys',
    category: 'llm',
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    description: 'Claude 3.7 Sonnet, Claude 3.5 Sonnet y Haiku',
    keyName: 'anthropicApiKey',
    keyPlaceholder: 'sk-ant-... (Anthropic API key)',
    helperUrl: 'https://console.anthropic.com/settings/keys',
    category: 'llm',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    description: 'Gemini 2.5 Pro, 2.5 Flash y modelos Gemini',
    keyName: 'geminiApiKey',
    keyPlaceholder: 'AIza... (Gemini API key)',
    helperUrl: 'https://aistudio.google.com/app/apikey',
    category: 'llm',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    description: 'Acceso unificado a cientos de LLMs (Claude, Llama, DeepSeek, GPT)',
    keyName: 'openrouterApiKey',
    keyPlaceholder: 'sk-or-v1-... (OpenRouter API key)',
    helperUrl: 'https://openrouter.ai/keys',
    category: 'llm',
  },
]

export function hasAnyConfiguredProvider(configured: Record<string, boolean>): boolean {
  return PROVIDER_DEFS.some((p) => Boolean(configured[p.id]))
}

/** Setting key holding the ids of providers the user switched off on the Providers page */
const DISABLED_PROVIDERS_KEY = 'disabledProviders'

/** A provider is usable when it has an API key and the user hasn't switched it off */
function buildConfigured(keys: Record<string, string>, disabled: string[]): Record<string, boolean> {
  const res: Record<string, boolean> = {}
  PROVIDER_DEFS.forEach((p) => {
    res[p.id] = Boolean(String(keys[p.id] ?? '').trim()) && !disabled.includes(p.id)
  })
  return res
}

/** `configured` = has a key AND is enabled, so disabled providers drop out of every model picker */
export function isModelConfigured(model: ModelPricing, configured: Record<string, boolean>): boolean {
  const provider = model.provider || 'kie'
  return !!configured[provider]
}

function buildInitialConfigured(): Record<string, boolean> {
  const res: Record<string, boolean> = {}
  PROVIDER_DEFS.forEach((p) => {
    res[p.id] = false
  })
  return res
}

interface ProvidersState {
  keys: Record<string, string>
  /** Providers with an API key that are enabled (see buildConfigured) */
  configuredProviders: Record<string, boolean>
  /** Providers switched off by the user: hidden from model selectors, still listed in the price comparator */
  disabledProviders: string[]
  hasAnyProvider: boolean
  statuses: Record<string, ProviderStatus | null>
  loaded: boolean
  isRefreshing: boolean

  load: () => Promise<void>
  refreshBalances: () => Promise<void>
  setKey: (providerId: ProviderId, keyName: string, value: string) => Promise<void>
  removeKey: (providerId: ProviderId, keyName: string) => Promise<void>
  setProviderEnabled: (providerId: ProviderId, enabled: boolean) => Promise<void>
}

export const useProvidersStore = create<ProvidersState>((set, get) => ({
  keys: {},
  configuredProviders: buildInitialConfigured(),
  disabledProviders: [],
  hasAnyProvider: false,
  statuses: {},
  loaded: false,
  isRefreshing: false,

  load: async () => {
    try {
      const api = (window as any).electronAPI
      const settings = (await api?.settings?.getAll?.()) || {}

      const keys: Record<string, string> = {}
      PROVIDER_DEFS.forEach((p) => {
        if (settings[p.keyName]) keys[p.id] = settings[p.keyName]
      })
      if (!keys.kie && settings.kieApiKey) {
        keys.kie = settings.kieApiKey
      }

      const disabled: string[] = Array.isArray(settings[DISABLED_PROVIDERS_KEY])
        ? settings[DISABLED_PROVIDERS_KEY].filter((id: unknown) => typeof id === 'string')
        : []
      const configured = buildConfigured(keys, disabled)

      const hasAny = hasAnyConfiguredProvider(configured)
      set({ keys, configuredProviders: configured, disabledProviders: disabled, hasAnyProvider: hasAny, loaded: true })
      await get().refreshBalances()
    } catch (e) {
      console.warn('[providers-store] load error:', e)
      set({ loaded: true })
    }
  },

  refreshBalances: async () => {
    set({ isRefreshing: true })
    try {
      const api = (window as any).electronAPI
      const list: any[] = (await api?.balances?.list?.()) || []
      const map: Record<string, ProviderStatus | null> = {}
      list.forEach((b: any) => {
        if (b?.provider) map[b.provider] = b
      })
      set({ statuses: map, isRefreshing: false })
    } catch {
      set({ isRefreshing: false })
    }
  },

  setKey: async (providerId: ProviderId, keyName: string, value: string) => {
    const api = (window as any).electronAPI
    await api?.settings?.set?.(keyName, value)
    if (providerId === 'kie') {
      await api?.settings?.set?.('kieApiKey', value).catch(() => {})
    }

    set((state) => {
      const newKeys = { ...state.keys, [providerId]: value }
      const newConfigured = buildConfigured(newKeys, state.disabledProviders)
      return {
        keys: newKeys,
        configuredProviders: newConfigured,
        hasAnyProvider: hasAnyConfiguredProvider(newConfigured),
      }
    })

    await get().refreshBalances()
  },

  removeKey: async (providerId: ProviderId, keyName: string) => {
    const api = (window as any).electronAPI
    await api?.settings?.set?.(keyName, '')
    if (providerId === 'kie') {
      await api?.settings?.set?.('kieApiKey', '').catch(() => {})
    }

    set((state) => {
      const newKeys = { ...state.keys }
      delete newKeys[providerId]
      const newConfigured = buildConfigured(newKeys, state.disabledProviders)
      const newStatuses = { ...state.statuses, [providerId]: null }
      return {
        keys: newKeys,
        configuredProviders: newConfigured,
        hasAnyProvider: hasAnyConfiguredProvider(newConfigured),
        statuses: newStatuses,
      }
    })
  },

  setProviderEnabled: async (providerId: ProviderId, enabled: boolean) => {
    const prev = get().disabledProviders
    const disabled = enabled ? prev.filter((id) => id !== providerId) : Array.from(new Set([...prev, providerId]))
    set((state) => {
      const newConfigured = buildConfigured(state.keys, disabled)
      return {
        disabledProviders: disabled,
        configuredProviders: newConfigured,
        hasAnyProvider: hasAnyConfiguredProvider(newConfigured),
      }
    })
    try {
      await (window as any).electronAPI?.settings?.set?.(DISABLED_PROVIDERS_KEY, disabled)
    } catch (e) {
      console.warn('[providers-store] failed to persist disabled providers:', e)
    }
  },
}))

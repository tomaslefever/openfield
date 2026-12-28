export const CREDITS_PER_DOLLAR = 200

export interface PriceEntry {
  resolution: string
  cost: number
  /** Per-second rate billed on input + output seconds when a video ref is attached */
  costWithVideoInput?: number
  /** Per-second rate added for each input video second, on top of `cost` × output seconds (HappyWan) */
  inputVideoCost?: number
}

import type { ProviderId } from '../stores/providers-store'
export type { ProviderId }

export interface ModelPricing {
  name: string
  category: string
  unit: 'img' | 's' | 'video'
  prices: PriceEntry[]
  durationMax?: number
  durationOptions?: string[]
  resolutions?: string[]
  supportsVideoRef?: boolean
  supportsAudioRef?: boolean
  refTags?: {
    image?: string
    video?: string
    audio?: string
    skipTagValidation?: boolean
  }
  t2iId?: string
  i2iId?: string
  editId?: string
  t2vId?: string
  i2vId?: string
  fflfId?: string
  refId?: string
  extendId?: string
  t2aId?: string
  kind?: 'voice' | 'music'
  voiceId?: string
  local?: boolean
  modelId?: string
  engine?: string
  provider?: ProviderId
  replicateVoices?: string[]
  replicateLanguages?: string[]
  falAspectRatios?: string[]
  pvAspectRatios?: string[]
  aspectRatios?: string[]
  /** Topaz (MachGen) upscale engines; omitted = the tier's default engine */
  upscaleEngines?: string[]
  /** Maximum number of video references the model accepts */
  maxVideoRefs?: number
  /** Billed by the length of the input video (video upscalers), not a chosen duration */
  durationFromInputVideo?: boolean
  /** Audio-driven (talking portraits): needs an image and an audio, and lasts what the audio does */
  durationFromAudio?: boolean
  /** Selectable frame rates; the FPS selector only shows with more than one */
  fpsOptions?: number[]
  /** Music model that picks its own length: no duration control is shown or sent */
  hideDuration?: boolean
  /** Music model with an instrumental (no vocals) switch */
  supportsInstrumental?: boolean
  /** Token-billed images: price multiplier per quality (the listed prices are the "high" estimate) */
  qualityCostFactors?: Record<string, number>
}

/**
 * GPT Image 2.6 output tokens by quality, relative to high — from Replicate's per-quality prices
 * for the same model (low $0.05, medium $0.09, high $0.128, xhigh $0.25, max $0.50). "auto" is
 * priced like xhigh, as Replicate bills it.
 */
const GPT26_QUALITY_FACTORS: Record<string, number> = { low: 0.39, medium: 0.7, high: 1, xhigh: 1.95, max: 3.9, auto: 1.95 }

/** Resolution option that runs Seedance 2.5 (MachGen) in draft mode: a 480p sample */
export const SEEDANCE_DRAFT_RES = 'Draft 480p'

/** FLUX 3 Max launch promo on fal ran until 2026-11-07 (US time); list price applies from 2026-11-08 */
const FLUX3_MAX_PROMO_ACTIVE = Date.now() < Date.UTC(2026, 10, 8, 8)

/** FLUX 3.1 Video Fast launch promo on fal: 50 % off until 2026-12-23 08:00 UTC, then 25 % off until 2027-01-06 08:00 UTC */
const FLUX31_FAST_VIDEO_FACTOR = Date.now() < Date.UTC(2026, 11, 23, 8) ? 0.5 : Date.now() < Date.UTC(2027, 0, 6, 8) ? 0.75 : 1

/** HappyWan launch promo on fal: 50 % off every endpoint until 2026-12-14 00:00 UTC */
const HAPPYWAN_FAL_PROMO_ACTIVE = Date.now() < Date.UTC(2026, 11, 14)

/**
 * HappyWan (Wan 4.0) price table: $/s of output at 480p / 720p / 1080p. Input video seconds
 * (references, edit and extend sources) are billed too, at `inputFactor` × the output rate.
 */
function happyWanPrices(rates: [number, number, number], inputFactor = 1, discount = 1): PriceEntry[] {
  const round = (n: number) => Math.round(n * 10000) / 10000
  return ['480p', '720p', '1080p'].map((resolution, i) => ({
    resolution,
    cost: round(rates[i] * discount),
    inputVideoCost: round(rates[i] * inputFactor * discount),
  }))
}
const HAPPYWAN_RATIOS = ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16']
/** HappyWan on any provider (ids: happywan/…, alibaba/happy-wan/…, apimart/happywan…, machgen/HappyWan…) */
export function isHappyWanModel(model: Pick<ModelPricing, 't2vId'>): boolean {
  return /happy-?wan/i.test(model.t2vId || '')
}

/** PixVerse V7 on any provider (ids: pixverse-v7/…, pixverse/v7/…, apimart/pixverse-v7, pixverse/pixverse-v7) */
export function isPixverseV7Model(model: Pick<ModelPricing, 't2vId'>): boolean {
  return /pixverse[-/]v7/i.test(model.t2vId || '')
}
const PIXVERSE_V7_RATIOS = ['16:9', '4:3', '3:2', '21:9', '1:1', '9:16', '3:4', '2:3']
/**
 * PixVerse V7 price table: $/s of output at 480p / 720p / 1080p / 2k, audio free. With
 * `billsVideoRefs` the reference videos' seconds are billed at the same rate (fal, KIE).
 */
function pixverseV7Prices(rates: [number, number, number, number], billsVideoRefs: boolean): PriceEntry[] {
  return ['480p', '720p', '1080p', '2k'].map((resolution, i) => ({
    resolution,
    cost: rates[i],
    ...(billsVideoRefs ? { costWithVideoInput: rates[i] } : {}),
  }))
}
const PIXVERSE_V7_COMMON = {
  durationMax: 60, durationOptions: secondsRange(3, 60), resolutions: ['480p', '720p', '1080p', '2k'],
  supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
  refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' },
}

/** Every whole second from min to max, as duration options */
function secondsRange(min: number, max: number): string[] {
  return Array.from({ length: max - min + 1 }, (_, i) => String(min + i))
}

/**
 * Strips provider name in parentheses e.g. " (Higgsfield)", " (KIE)", " (Replicate)", etc.
 * from model name for clean UI display. The icon already associates the model with the platform.
 */
export function cleanModelName(name?: string | null): string {
  if (!name) return ''
  return name.replace(/\s*\([a-zA-Z0-9\s._/-]+\)$/, '').trim()
}

// ─── Image models ──────────────────────────────────────────────────────────

export const IMAGE_MODELS: ModelPricing[] = [
  { name: 'GPT Image 2.5 Flare', category: 'OpenAI', unit: 'img',
    t2iId: 'gpt-image-2-5-flare-text-to-image', i2iId: 'gpt-image-2-5-flare-image-to-image',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.05 }, { resolution: '4K', cost: 0.08 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9', '16:27', '27:16', '8:9', '9:8'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  { name: 'GPT Image 2.5 Sunburst', category: 'OpenAI', unit: 'img',
    t2iId: 'gpt-image-2-5-sunburst-text-to-image', i2iId: 'gpt-image-2-5-sunburst-image-to-image',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.05 }, { resolution: '4K', cost: 0.08 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9', '16:27', '27:16', '8:9', '9:8'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  // GPT Image 2.6 (KIE): Flare/Sunburst bill by tokens (image output $27 per 1M, 10% below OpenAI).
  // Prices are estimated at high quality (OpenAI token counts × 0.9) and scaled by the chosen
  // quality (KIE's default is medium); still estimates until a real run confirms them.
  // Economy: flat $0.025, 1K only.
  { name: 'GPT Image 2.6 Flare', category: 'OpenAI', unit: 'img', qualityCostFactors: GPT26_QUALITY_FACTORS,
    t2iId: 'gpt-image-2-6/flare-text-to-image', i2iId: 'gpt-image-2-6/flare-image-to-image',
    prices: [{ resolution: '1K', cost: 0.117 }, { resolution: '2K', cost: 0.45 }, { resolution: '4K', cost: 0.90 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  { name: 'GPT Image 2.6 Sunburst', category: 'OpenAI', unit: 'img', qualityCostFactors: GPT26_QUALITY_FACTORS,
    t2iId: 'gpt-image-2-6/sunburst-text-to-image', i2iId: 'gpt-image-2-6/sunburst-image-to-image',
    prices: [{ resolution: '1K', cost: 0.117 }, { resolution: '2K', cost: 0.45 }, { resolution: '4K', cost: 0.90 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  { name: 'GPT Image 2.6 Economy', category: 'OpenAI', unit: 'img',
    t2iId: 'gpt-image-2-6/economy-text-to-image', i2iId: 'gpt-image-2-6/economy-image-to-image',
    prices: [{ resolution: '1K', cost: 0.025 }],
    resolutions: ['1K'],
    aspectRatios: ['auto', '1:1', '16:9', '9:16', '3:2', '2:3', '21:9', '4:3'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  // FLUX 3 Klein (KIE): 1.6 / 2.5 / 6.5 credits per 1K / 2K / 4K image; edit takes 1–10 refs at no extra cost
  { name: 'FLUX 3 Klein', category: 'Flux', unit: 'img',
    t2iId: 'flux-3/klein-text-to-image', editId: 'flux-3/klein-edit-image',
    prices: [{ resolution: '1K', cost: 0.008 }, { resolution: '2K', cost: 0.0125 }, { resolution: '4K', cost: 0.0325 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '4:3', '3:4', '3:2', '2:3', '16:9', '9:16', '21:9', '9:21'] },
  { name: 'GPT Image 2', category: 'OpenAI', unit: 'img', t2iId: 'gpt-image-2-text-to-image', i2iId: 'gpt-image-2-image-to-image',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.05 }, { resolution: '4K', cost: 0.08 }],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  { name: 'Nano Banana 2', category: 'Google', unit: 'img', t2iId: 'nano-banana-2',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.06 }, { resolution: '4K', cost: 0.09 }] },
  { name: 'Nano Banana 2.1', category: 'Google', unit: 'img', t2iId: 'nano-banana-2-1',
    // kie.ai/nano-banana-2-1 (Oct 2026): 4 / 6 / 9 credits
    prices: [{ resolution: '1K', cost: 0.02 }, { resolution: '2K', cost: 0.03 }, { resolution: '4K', cost: 0.045 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'] },
  { name: 'Nano Banana 3', category: 'Google', unit: 'img', t2iId: 'nano-banana-3',
    // kie.ai/nano-banana-3 (2026-12-09): 4 / 6 / 9 / 18 credits; up to 14 reference images
    prices: [{ resolution: '1K', cost: 0.02 }, { resolution: '2K', cost: 0.03 }, { resolution: '4K', cost: 0.045 }, { resolution: '8K', cost: 0.09 }],
    resolutions: ['1K', '2K', '4K', '8K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'] },
  // Nano Banana 3 Upscale (KIE, 2026-12-14): the attached PNG / JPEG (≤ 50 MB) at 2K / 4K / 8K, same
  // composition and ratio; the prompt is not sent. Price card figures (6 / 9 / 18 credits)
  { name: 'Nano Banana 3 Upscale', category: 'Google', unit: 'img',
    t2iId: 'nano-banana-3-upscale', editId: 'nano-banana-3-upscale',
    prices: [{ resolution: '2K', cost: 0.03 }, { resolution: '4K', cost: 0.045 }, { resolution: '8K', cost: 0.09 }],
    resolutions: ['2K', '4K', '8K'],
    aspectRatios: ['auto'] },
  { name: 'Nano Banana 2 Lite', category: 'Google', unit: 'img', t2iId: 'nano-banana-2-lite',
    prices: [{ resolution: '1K', cost: 0.02 }] },
  // Seedream 5.5 on KIE (kie.ai/seedream-5-5): up to 10 references, each billed separately; 3K = 3840×2160 at 16:9
  { name: 'Seedream 5.5', category: 'Seedream', unit: 'img', t2iId: 'seedream/5-5-text-to-image', i2iId: 'seedream/5-5-image-to-image', editId: 'seedream/5-5-image-to-image',
    prices: [{ resolution: '1K', cost: 0.018 }, { resolution: '1.5K', cost: 0.018 }, { resolution: '2K', cost: 0.0315 }, { resolution: '3K', cost: 0.071 }],
    resolutions: ['1K', '1.5K', '2K', '3K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '21:9'] },
  { name: 'Seedream 5 Pro', category: 'Seedream', unit: 'img', t2iId: 'seedream/5-pro-text-to-image', i2iId: 'seedream/5-pro-image-to-image', editId: 'seedream/5-pro-image-to-image',
    prices: [{ resolution: '1K', cost: 0.06 }, { resolution: '2K', cost: 0.09 }, { resolution: '4K', cost: 0.15 }] },

  { name: 'Imagen 4 Fast', category: 'Google', unit: 'img', t2iId: 'imagen4-fast',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.06 }] },
  { name: 'Remove Background', category: 'Recraft', unit: 'img', t2iId: 'recraft/remove-background',
    prices: [{ resolution: '1K', cost: 0.02 }] },
  // fal.ai image models (https://fal.ai/explore/best-image-models)
  { name: 'GPT Image 2 (Fal)', category: 'OpenAI', unit: 'img', provider: 'fal',
    t2iId: 'openai/gpt-image-2', i2iId: 'openai/gpt-image-2/edit',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.10 }, { resolution: '4K', cost: 0.30 }],
    falAspectRatios: ['auto', '21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16'] },
  { name: 'Nano Banana 2.1 (Fal)', category: 'Google', unit: 'img', provider: 'fal',
    t2iId: 'google/nano-banana-2.1', editId: 'google/nano-banana-2.1/edit',
    // fal bills per token; representative cost at medium thinking (Oct 2026)
    prices: [{ resolution: '1K', cost: 0.040 }, { resolution: '2K', cost: 0.059 }, { resolution: '4K', cost: 0.134 }],
    falAspectRatios: ['auto', '21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16', '4:1', '1:4', '8:1', '1:8'] },
  { name: 'Nano Banana 3 (Fal)', category: 'Google', unit: 'img', provider: 'fal',
    t2iId: 'google/nano-banana-3', editId: 'google/nano-banana-3/edit',
    // fal bills per token ($35.294 per 1M image output tokens); representative cost (Dec 2026)
    prices: [{ resolution: '1K', cost: 0.040 }, { resolution: '2K', cost: 0.059 }, { resolution: '4K', cost: 0.133 }, { resolution: '8K', cost: 0.40 }],
    falAspectRatios: ['auto', '21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16', '4:1', '1:4', '8:1', '1:8'] },
  // Muse Image 2 (Meta on fal, 2026-12-16): $0.01 per image at about 2.4 MP; edit takes 1–10 images
  { name: 'Muse Image 2 (Fal)', category: 'Meta', unit: 'img', provider: 'fal',
    t2iId: 'meta/muse-image-2', editId: 'meta/muse-image-2/edit',
    prices: [{ resolution: '2K', cost: 0.01 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9'] },
  { name: 'Nano Banana Pro', category: 'Google', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/nano-banana-pro', editId: 'fal-ai/nano-banana-pro/edit',
    prices: [{ resolution: '1K', cost: 0.15 }, { resolution: '2K', cost: 0.15 }, { resolution: '4K', cost: 0.30 }],
    falAspectRatios: ['auto', '21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16'] },
  { name: 'Recraft V4', category: 'Recraft', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/recraft/v4/text-to-image',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.08 }],
    falAspectRatios: ['1:1', '16:9', '4:3', '3:4', '9:16'] },
  { name: 'Recraft V4 Pro', category: 'Recraft', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/recraft/v4/pro/text-to-image',
    prices: [{ resolution: '1K', cost: 0.25 }, { resolution: '2K', cost: 0.30 }],
    falAspectRatios: ['1:1', '16:9', '4:3', '3:4', '9:16'] },
  { name: 'Recraft V3', category: 'Recraft', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/recraft/v3/text-to-image',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.08 }],
    falAspectRatios: ['1:1', '16:9', '4:3', '3:4', '9:16'] },
  { name: 'ImagineArt 2.0', category: 'ImagineArt', unit: 'img', provider: 'fal',
    t2iId: 'imagineart/imagineart-2.0-preview/text-to-image',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.08 }],
    falAspectRatios: ['1:1', '16:9', '4:3', '3:4', '9:16'] },
  { name: 'FLUX.1 Kontext [pro]', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/flux-pro/kontext', editId: 'fal-ai/flux-pro/kontext',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.08 }],
    falAspectRatios: ['1:1', '16:9', '3:2', '4:3', '3:4', '2:3', '9:16'] },
  { name: 'FLUX Krea LoRA stream', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/flux-krea-lora/stream',
    prices: [{ resolution: '1K', cost: 0.035 }, { resolution: '2K', cost: 0.07 }],
    falAspectRatios: ['1:1', '16:9', '3:2', '4:3', '3:4', '2:3', '9:16'] },
  { name: 'Bria FIBO', category: 'Bria', unit: 'img', provider: 'fal',
    t2iId: 'bria/fibo/generate',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.08 }],
    falAspectRatios: ['1:1', '16:9', '4:3', '3:4', '9:16'] },

  { name: 'Qwen Image 3', category: 'Qwen', unit: 'img', provider: 'kie',
    t2iId: 'qwen-image-3', i2iId: 'qwen-image-3',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.05 }],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'] },

  // Missing fal.ai image models
  { name: 'FLUX.1 [dev] (Fal)', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/flux/dev',
    prices: [{ resolution: '1K', cost: 0.025 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] },
  { name: 'FLUX.1 [schnell] (Fal)', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/flux/schnell',
    prices: [{ resolution: '1K', cost: 0.003 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] },
  { name: 'FLUX.1 [pro] (Fal)', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/flux-pro',
    prices: [{ resolution: '1K', cost: 0.040 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] },
  { name: 'Ideogram v2 (Fal)', category: 'Ideogram', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/ideogram/v2',
    prices: [{ resolution: '1K', cost: 0.080 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Ideogram v2 Turbo (Fal)', category: 'Ideogram', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/ideogram/v2/turbo',
    prices: [{ resolution: '1K', cost: 0.040 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Kling O1 Image (Fal)', category: 'Kling', unit: 'img', provider: 'fal',
    t2iId: 'fal-ai/kling-o1/image-to-image', i2iId: 'fal-ai/kling-o1/image-to-image',
    prices: [{ resolution: '1K', cost: 0.040 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4'] },
  // GPT Image 2.6 (Fal): token-billed like GPT Image 2 at quality high (estimates)
  { name: 'GPT Image 2.6 Flare (Fal)', category: 'OpenAI', unit: 'img', provider: 'fal',
    t2iId: 'openai/gpt-image-2.6/flare/text-to-image', i2iId: 'openai/gpt-image-2.6/flare/edit',
    prices: [{ resolution: '1K', cost: 0.13 }, { resolution: '2K', cost: 0.50 }, { resolution: '4K', cost: 1.00 }],
    falAspectRatios: ['auto', '21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16'] },
  { name: 'GPT Image 2.6 Sunburst (Fal)', category: 'OpenAI', unit: 'img', provider: 'fal',
    t2iId: 'openai/gpt-image-2.6/sunburst/text-to-image', i2iId: 'openai/gpt-image-2.6/sunburst/edit',
    prices: [{ resolution: '1K', cost: 0.13 }, { resolution: '2K', cost: 0.50 }, { resolution: '4K', cost: 1.00 }],
    falAspectRatios: ['auto', '21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16'] },
  // FLUX 3 (Fal): $0.048 per 1 MP; 2K/4K estimated. Edit: 1–10 images
  { name: 'FLUX 3 (Fal)', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'blackforestlabs/flux-3/text-to-image', editId: 'blackforestlabs/flux-3/edit-image',
    prices: [{ resolution: '1K', cost: 0.048 }, { resolution: '2K', cost: 0.10 }, { resolution: '4K', cost: 0.61 }],
    falAspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2'] },
  // FLUX 3.1 (Fal): quality $0.03 / $0.06 / $0.28 and fast $0.015 / $0.04 / $0.11 per 1K / 2K / 4K image.
  // Edit: 1–10 images at no extra cost
  { name: 'FLUX 3.1 (Fal)', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'blackforestlabs/flux-3.1/text-to-image', editId: 'blackforestlabs/flux-3.1/edit-image',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.06 }, { resolution: '4K', cost: 0.28 }],
    falAspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2'] },
  { name: 'FLUX 3.1 Fast (Fal)', category: 'Flux', unit: 'img', provider: 'fal',
    t2iId: 'blackforestlabs/flux-3.1/fast/text-to-image', editId: 'blackforestlabs/flux-3.1/fast/edit-image',
    prices: [{ resolution: '1K', cost: 0.015 }, { resolution: '2K', cost: 0.04 }, { resolution: '4K', cost: 0.11 }],
    falAspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2'] },
  // Ideogram 4.5 (Fal): medium quality $0.06 at any size. Edit: source + up to 4 references
  { name: 'Ideogram 4.5 (Fal)', category: 'Ideogram', unit: 'img', provider: 'fal',
    t2iId: 'ideogram/v4.5', editId: 'ideogram/v4.5/edit',
    prices: [{ resolution: '1K', cost: 0.06 }, { resolution: '2K', cost: 0.06 }],
    falAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '2:1', '1:2', '3:1', '1:3'] },
  // Krea 3 (Fal): $0.025 per output megapixel (+ references). Edit: 1–8 images
  { name: 'Krea 3 (Fal)', category: 'Krea', unit: 'img', provider: 'fal',
    t2iId: 'krea/v3/text-to-image', editId: 'krea/v3/edit',
    prices: [{ resolution: '1K', cost: 0.025 }, { resolution: '2K', cost: 0.10 }],
    falAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9'] },
  // Kandinsky Image SR 2.0 (Fal): upscales the attached image ×4 / ×2 / ×1 (restore), longest side
  // ≤ 8192 px. $0.001 per output megapixel, rounded up; estimated here for a 1K (1 MP) source
  { name: 'Kandinsky Image SR 2.0 (Fal)', category: 'Kandinsky', unit: 'img', provider: 'fal',
    t2iId: 'kandinsky/image-sr/v2', editId: 'kandinsky/image-sr/v2',
    prices: [{ resolution: '4x', cost: 0.016 }, { resolution: '2x', cost: 0.004 }, { resolution: '1x', cost: 0.001 }],
    resolutions: ['4x', '2x', '1x'],
    falAspectRatios: ['auto'] },

  // Missing Replicate image models
  { name: 'FLUX.1 Dev (Replicate)', category: 'Flux', unit: 'img', provider: 'replicate',
    t2iId: 'black-forest-labs/flux-dev',
    prices: [{ resolution: '1K', cost: 0.025 }, { resolution: '2K', cost: 0.040 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] },
  { name: 'FLUX.1 Schnell (Replicate)', category: 'Flux', unit: 'img', provider: 'replicate',
    t2iId: 'black-forest-labs/flux-schnell',
    prices: [{ resolution: '1K', cost: 0.003 }, { resolution: '2K', cost: 0.006 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] },
  { name: 'FLUX 1.1 Pro (Replicate)', category: 'Flux', unit: 'img', provider: 'replicate',
    t2iId: 'black-forest-labs/flux-1.1-pro',
    prices: [{ resolution: '1K', cost: 0.040 }, { resolution: '2K', cost: 0.060 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '21:9'] },
  { name: 'Ideogram v2 (Replicate)', category: 'Ideogram', unit: 'img', provider: 'replicate',
    t2iId: 'ideogram-ai/ideogram-v2',
    prices: [{ resolution: '1K', cost: 0.080 }, { resolution: '2K', cost: 0.120 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Ideogram v2 Turbo (Replicate)', category: 'Ideogram', unit: 'img', provider: 'replicate',
    t2iId: 'ideogram-ai/ideogram-v2-turbo',
    prices: [{ resolution: '1K', cost: 0.040 }, { resolution: '2K', cost: 0.060 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Nano Banana 2.1 (Replicate)', category: 'Google', unit: 'img', provider: 'replicate',
    t2iId: 'replicate/google/nano-banana-2.1',
    // Replicate does not publish the price; Google's list rate as an estimate
    prices: [{ resolution: '1K', cost: 0.034 }, { resolution: '2K', cost: 0.050 }, { resolution: '4K', cost: 0.090 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'] },
  { name: 'Nano Banana 3 (Replicate)', category: 'Google', unit: 'img', provider: 'replicate',
    t2iId: 'replicate/google/nano-banana-3',
    // Replicate does not publish the price; Google's list rate as an estimate
    prices: [{ resolution: '1K', cost: 0.034 }, { resolution: '2K', cost: 0.050 }, { resolution: '4K', cost: 0.113 }, { resolution: '8K', cost: 0.34 }],
    resolutions: ['1K', '2K', '4K', '8K'],
    aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'] },
  { name: 'Imagen 3 (Replicate)', category: 'Google', unit: 'img', provider: 'replicate',
    t2iId: 'google/imagen-3',
    prices: [{ resolution: '1K', cost: 0.030 }, { resolution: '2K', cost: 0.050 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4'] },
  { name: 'Recraft V3 (Replicate)', category: 'Recraft', unit: 'img', provider: 'replicate',
    t2iId: 'recraft-ai/recraft-v3',
    prices: [{ resolution: '1K', cost: 0.040 }, { resolution: '2K', cost: 0.060 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4'] },
  // GPT Image 2.6 (Replicate): per image by quality; Openfield sends "high" ($0.128; "auto" bills $0.25)
  { name: 'GPT Image 2.6 Flare (Replicate)', category: 'OpenAI', unit: 'img', provider: 'replicate',
    t2iId: 'openai/gpt-image-2.6-flare',
    prices: [{ resolution: '1K', cost: 0.128 }, { resolution: '2K', cost: 0.128 }, { resolution: '4K', cost: 0.128 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16'] },
  { name: 'GPT Image 2.6 Sunburst (Replicate)', category: 'OpenAI', unit: 'img', provider: 'replicate',
    t2iId: 'openai/gpt-image-2.6-sunburst',
    prices: [{ resolution: '1K', cost: 0.128 }, { resolution: '2K', cost: 0.128 }, { resolution: '4K', cost: 0.128 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16'] },
  { name: 'FLUX 3 (Replicate)', category: 'Flux', unit: 'img', provider: 'replicate',
    t2iId: 'black-forest-labs/flux-3-image',
    prices: [{ resolution: '1K', cost: 0.024 }, { resolution: '2K', cost: 0.05 }, { resolution: '4K', cost: 0.3035 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16', '1:2', '9:21'] },
  // FLUX 3.1 (Replicate): one model, `mode` quality / fast. Same prices as fal; up to 10 images
  { name: 'FLUX 3.1 (Replicate)', category: 'Flux', unit: 'img', provider: 'replicate',
    t2iId: 'black-forest-labs/flux-3.1-image',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.06 }, { resolution: '4K', cost: 0.28 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'] },
  { name: 'FLUX 3.1 Fast (Replicate)', category: 'Flux', unit: 'img', provider: 'replicate',
    t2iId: 'replicate/black-forest-labs/flux-3.1-image-fast',
    prices: [{ resolution: '1K', cost: 0.015 }, { resolution: '2K', cost: 0.04 }, { resolution: '4K', cost: 0.11 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'] },
  { name: 'Ideogram 4.5 (Replicate)', category: 'Ideogram', unit: 'img', provider: 'replicate',
    t2iId: 'ideogram-ai/ideogram-4-5',
    prices: [{ resolution: '1K', cost: 0.06 }],
    resolutions: ['1K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'] },
  // Edits one source image (first image) restoring unchanged pixels; images 2–5 are references
  { name: 'Ideogram 4.5 Precise Edit (Replicate)', category: 'Ideogram', unit: 'img', provider: 'replicate',
    t2iId: 'ideogram-ai/ideogram-4-5-precise-edit',
    prices: [{ resolution: '1K', cost: 0.06 }],
    resolutions: ['1K'] },
  { name: 'Krea 3 (Replicate)', category: 'Krea', unit: 'img', provider: 'replicate',
    t2iId: 'krea/krea-3',
    prices: [{ resolution: '1K', cost: 0.03 }, { resolution: '2K', cost: 0.06 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['auto', '1:1', '4:5', '3:4', '2:3', '9:16', '5:4', '4:3', '3:2', '16:9', '21:9'] },

  // MachGen image models (https://www.machgen.ai)
  { name: 'FLUX.2 Dev (MachGen)', category: 'Flux', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/FLUX.2-dev',
    prices: [{ resolution: '1K', cost: 0.025 }, { resolution: '2K', cost: 0.040 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4'] },
  { name: 'HiDream-O1-Image (MachGen)', category: 'HiDream', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/HiDream-O1-Image',
    prices: [{ resolution: '1K', cost: 0.020 }, { resolution: '2K', cost: 0.035 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Topaz-Image-Precision (MachGen)', category: 'Topaz', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Topaz-Image-Precision/upscale',
    prices: [{ resolution: '2K', cost: 0.015 }, { resolution: '4K', cost: 0.020 }],
    resolutions: ['2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Topaz-Image-Generative (MachGen)', category: 'Topaz', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Topaz-Image-Generative/upscale',
    prices: [{ resolution: '2K', cost: 0.020 }, { resolution: '4K', cost: 0.025 }],
    resolutions: ['2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Grok-Imagine-Image (MachGen)', category: 'xAI', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Grok-Imagine-Image',
    prices: [{ resolution: '1K', cost: 0.015 }, { resolution: '2K', cost: 0.025 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Grok-Imagine-Image-Quality (MachGen)', category: 'xAI', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Grok-Imagine-Image-Quality',
    prices: [{ resolution: '1K', cost: 0.025 }, { resolution: '2K', cost: 0.040 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Nano-Banana-2 (MachGen)', category: 'Google', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Nano-Banana-2',
    // machgen.ai/pricing (Oct 2026): 1024p / 2048p / 4096p
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.048 }, { resolution: '4K', cost: 0.089 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Nano-Banana-2.1 (MachGen)', category: 'Google', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Nano-Banana-2.1',
    // machgen.ai/pricing (Oct 2026): 1024p / 2048p / 4096p
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.048 }, { resolution: '4K', cost: 0.089 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['16:9', '21:9', '3:2', '4:3', '1:1', '4:5', '3:4', '2:3', '9:16'] },
  // Muse Image 2.0 (Meta on MachGen, 2026-12-19): $0.005 per image, 1–10 reference images.
  // Needs early access on the account; sizes beyond 1024×1024 are read from the account's model list
  { name: 'Muse Image 2 (MachGen)', category: 'Meta', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Muse-Image-2.0',
    prices: [{ resolution: '1K', cost: 0.005 }, { resolution: '2K', cost: 0.005 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4'] },
  { name: 'Nano-Banana-Pro (MachGen)', category: 'Google', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Nano-Banana-Pro',
    // machgen.ai/pricing (Oct 2026): 1024p / 2048p / 4096p
    prices: [{ resolution: '1K', cost: 0.079 }, { resolution: '2K', cost: 0.079 }, { resolution: '4K', cost: 0.142 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'Seedream-5.0-lite (MachGen)', category: 'ByteDance', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/Seedream-5.0-lite',
    // machgen.ai/pricing (Oct 2026): flat $0.038 at any resolution
    prices: [{ resolution: '1K', cost: 0.038 }, { resolution: '2K', cost: 0.038 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'GPT-Image-2 (MachGen)', category: 'OpenAI', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/GPT-Image-2',
    // machgen.ai/pricing (Oct 2026) prices by exact size; these are the 16:9 sizes (1280×720, 2048×1152,
    // 3840×2160). Squarer sizes cost more (1280×1280 $0.148, 2048×2048 $0.252)
    prices: [{ resolution: '1K', cost: 0.068 }, { resolution: '2K', cost: 0.10 }, { resolution: '4K', cost: 0.236 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'GPT-Image-2.5-Sunburst (MachGen)', category: 'OpenAI', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/GPT-Image-2.5-Sunburst',
    // machgen.ai/pricing (Oct 2026), 16:9 sizes; 1280×1280 $0.208, 2048×2048 $0.353
    prices: [{ resolution: '1K', cost: 0.094 }, { resolution: '2K', cost: 0.14 }, { resolution: '4K', cost: 0.33 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },
  { name: 'GPT-Image-2.5-Flare (MachGen)', category: 'OpenAI', unit: 'img', provider: 'machgen',
    t2iId: 'machgen/GPT-Image-2.5-Flare',
    // machgen.ai/pricing (Oct 2026), 16:9 sizes; 1280×1280 $0.208, 2048×2048 $0.353
    prices: [{ resolution: '1K', cost: 0.094 }, { resolution: '2K', cost: 0.14 }, { resolution: '4K', cost: 0.33 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['1:1', '16:9', '9:16'] },

  // Higgsfield image models
  { name: 'Soul Image 2.0 (Higgsfield)', category: 'Higgsfield', unit: 'img', provider: 'higgsfield',
    t2iId: 'higgsfield-ai/soul/v2/standard',
    prices: [{ resolution: '720p', cost: 0.030 }, { resolution: '1080p', cost: 0.050 }],
    resolutions: ['720p', '1080p'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  // docs.higgsfield.ai/docs/models/soul-standard/generate: SOUL v1, selectable style_id/style_strength.
  // Higgsfield publishes no per-image API price; these are carried over and unverified
  { name: 'Soul v1 (Higgsfield)', category: 'Higgsfield', unit: 'img', provider: 'higgsfield',
    t2iId: 'higgsfield-ai/soul/standard',
    prices: [{ resolution: '720p', cost: 0.035 }, { resolution: '1080p', cost: 0.060 }],
    resolutions: ['720p', '1080p'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  // docs.higgsfield.ai/docs/models/soul-cinema/generate: still images in a fixed cinematic style
  // (style_id is ignored). Not a video model. Prices unverified, same as Soul v1
  { name: 'Soul Cinema (Higgsfield)', category: 'Higgsfield', unit: 'img', provider: 'higgsfield',
    t2iId: 'higgsfield-ai/soul/cinema',
    prices: [{ resolution: '720p', cost: 0.035 }, { resolution: '1080p', cost: 0.060 }],
    resolutions: ['720p', '1080p'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Grok Image 2.0 (Higgsfield)', category: 'Grok', unit: 'img', provider: 'higgsfield',
    t2iId: 'xai/grok-imagine-image-2.0',
    prices: [{ resolution: '1K', cost: 0.030 }, { resolution: '2K', cost: 0.050 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '2:1', '1:2'] },
  { name: 'Ideogram v4 (Higgsfield)', category: 'Ideogram', unit: 'img', provider: 'higgsfield',
    t2iId: 'ideogram/v4.0',
    prices: [{ resolution: '1K', cost: 0.040 }],
    resolutions: ['1K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Recraft v4.1 (Higgsfield)', category: 'Recraft', unit: 'img', provider: 'higgsfield',
    t2iId: 'recraft/v4.1/text-to-image',
    prices: [{ resolution: '1K', cost: 0.035 }],
    resolutions: ['1K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Qwen Image 3 (Higgsfield)', category: 'Alibaba', unit: 'img', provider: 'higgsfield',
    t2iId: 'alibaba/qwen-image-3/text-to-image',
    prices: [{ resolution: '1K', cost: 0.025 }, { resolution: '2K', cost: 0.045 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'] },
  { name: 'Z-Image Turbo (Higgsfield)', category: 'Higgsfield', unit: 'img', provider: 'higgsfield',
    t2iId: 'z-image/turbo',
    prices: [{ resolution: '1K', cost: 0.020 }, { resolution: '2K', cost: 0.035 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'] },
  // Character sheet from a trait catalog: output is fixed at 2K 16:9; the prompt is the "brief".
  // First attached image = identity photo, the next (max 3) = clothing/item references
  { name: 'AI Influencer (Higgsfield)', category: 'Higgsfield', unit: 'img', provider: 'higgsfield',
    t2iId: 'higgsfield/ai-influencer', i2iId: 'higgsfield/ai-influencer',
    prices: [{ resolution: '2K', cost: 0.05 }],
    resolutions: ['2K'],
    aspectRatios: ['16:9'] },
  { name: 'Graphic Ads', category: 'Marketing', unit: 'img', provider: 'higgsfield',
    t2iId: 'marketing-studio/image', i2iId: 'marketing-studio/image', editId: 'marketing-studio/image',
    prices: [{ resolution: '1k', cost: 0.040 }, { resolution: '2k', cost: 0.060 }, { resolution: '4k', cost: 0.090 }],
    resolutions: ['1k', '2k', '4k'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9'] },
  { name: 'Marketplace Design', category: 'Marketing', unit: 'img', provider: 'higgsfield',
    t2iId: 'marketing-studio/image/marketplace', i2iId: 'marketing-studio/image/marketplace', editId: 'marketing-studio/image/marketplace',
    prices: [{ resolution: '1k', cost: 0.040 }, { resolution: '2k', cost: 0.060 }, { resolution: '4k', cost: 0.090 }],
    resolutions: ['1k', '2k', '4k'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9'] },

  // APIMart image models (https://docs.apimart.ai). Prices: Gold column of apimart.ai/model/<slug>
  // (2026-11-29); keep in sync with src/main/services/apimart/catalog.ts
  { name: 'Nano Banana 2 (APIMart)', category: 'Google', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gemini-3.1-flash-image-preview-official', i2iId: 'apimart/gemini-3.1-flash-image-preview-official',
    prices: [{ resolution: '0.5K', cost: 0.0536 }, { resolution: '1K', cost: 0.0536 }, { resolution: '2K', cost: 0.0808 }, { resolution: '4K', cost: 0.1208 }],
    resolutions: ['0.5K', '1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '21:9', '1:4', '4:1', '1:8', '8:1'] },
  { name: 'Nano Banana Pro (APIMart)', category: 'Google', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gemini-3-pro-image-preview', i2iId: 'apimart/gemini-3-pro-image-preview',
    prices: [{ resolution: '1K', cost: 0.02 }, { resolution: '2K', cost: 0.02 }, { resolution: '4K', cost: 0.03 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '21:9'] },
  { name: 'Imagen 4.0 (APIMart)', category: 'Google', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/imagen-4.0-apimart',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.04 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  { name: 'GPT Image 2 (APIMart)', category: 'OpenAI', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gpt-image-2', i2iId: 'apimart/gpt-image-2',
    prices: [{ resolution: '1k', cost: 0.0085 }, { resolution: '2k', cost: 0.015 }, { resolution: '4k', cost: 0.022 }],
    resolutions: ['1k', '2k', '4k'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '3:1', '1:3', '21:9', '9:21'] },
  { name: 'GPT Image 2.5 Ext (APIMart)', category: 'OpenAI', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gpt-image-2.5-ext', i2iId: 'apimart/gpt-image-2.5-ext',
    prices: [{ resolution: '1K', cost: 0.0085 }, { resolution: '2K', cost: 0.03 }, { resolution: '4K', cost: 0.04 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9'] },
  // GPT Image 2.6 (APIMart): token-billed; listed prices are the quality "high" estimate (the default),
  // scaled by the quality picked in the composer
  { name: 'GPT Image 2.6 Flare (APIMart)', category: 'OpenAI', unit: 'img', provider: 'apimart', qualityCostFactors: GPT26_QUALITY_FACTORS,
    t2iId: 'apimart/gpt-image-2.6-flare', i2iId: 'apimart/gpt-image-2.6-flare',
    prices: [{ resolution: '1K', cost: 0.104 }, { resolution: '2K', cost: 0.40 }, { resolution: '4K', cost: 0.80 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  { name: 'GPT Image 2.6 Sunburst (APIMart)', category: 'OpenAI', unit: 'img', provider: 'apimart', qualityCostFactors: GPT26_QUALITY_FACTORS,
    t2iId: 'apimart/gpt-image-2.6-sunburst', i2iId: 'apimart/gpt-image-2.6-sunburst',
    prices: [{ resolution: '1K', cost: 0.104 }, { resolution: '2K', cost: 0.40 }, { resolution: '4K', cost: 0.80 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    refTags: { image: 'Image %d', skipTagValidation: true } },
  // Seedream 4.5 / 5.0 Lite: "auto" keeps the input image's ratio (1:1 without images)
  { name: 'Seedream 4.5 (APIMart)', category: 'ByteDance', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/seedream-4.5', i2iId: 'apimart/seedream-4.5',
    prices: [{ resolution: '2K', cost: 0.026 }, { resolution: '4K', cost: 0.026 }],
    resolutions: ['2K', '4K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9', '9:21'] },
  { name: 'Seedream 5.0 Lite (APIMart)', category: 'ByteDance', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/seedream-5-lite', i2iId: 'apimart/seedream-5-lite',
    prices: [{ resolution: '2K', cost: 0.028 }, { resolution: '3K', cost: 0.028 }, { resolution: '4K', cost: 0.028 }],
    resolutions: ['2K', '3K', '4K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'] },
  { name: 'Seedream 5.0 Pro (APIMart)', category: 'ByteDance', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/seedream-5-0-pro', i2iId: 'apimart/seedream-5-0-pro',
    prices: [{ resolution: '1K', cost: 0.036 }, { resolution: '1.5K', cost: 0.036 }, { resolution: '2K', cost: 0.072 }],
    resolutions: ['1K', '1.5K', '2K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'] },
  // Seedream 5.5 (APIMart, seedream-5-5): no Pro variant; each reference image adds ~$0.0064
  { name: 'Seedream 5.5 (APIMart)', category: 'ByteDance', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/seedream-5-5', i2iId: 'apimart/seedream-5-5',
    prices: [{ resolution: '1K', cost: 0.028 }, { resolution: '1.5K', cost: 0.028 }, { resolution: '2K', cost: 0.028 }],
    resolutions: ['1K', '1.5K', '2K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'] },
  { name: 'Seedream 5.0 Flash (APIMart)', category: 'ByteDance', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/seedream-5-0-flash', i2iId: 'apimart/seedream-5-0-flash',
    prices: [{ resolution: '1K', cost: 0.0144 }, { resolution: '1.5K', cost: 0.0144 }, { resolution: '2K', cost: 0.0144 }],
    resolutions: ['1K', '1.5K', '2K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'] },
  { name: 'Qwen Image 3.0 (APIMart)', category: 'Alibaba', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/qwen-image-3.0', i2iId: 'apimart/qwen-image-3.0',
    prices: [{ resolution: '1K', cost: 0.0206 }, { resolution: '2K', cost: 0.0206 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  // "2K" text-to-image is sent as resolution "quality"; with images the output follows the input
  { name: 'Grok Imagine 2.0 Ext (APIMart)', category: 'xAI', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/grok-imagine-2.0-ext', i2iId: 'apimart/grok-imagine-2.0-ext',
    prices: [{ resolution: '1K', cost: 0.015 }, { resolution: '2K', cost: 0.015 }],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'] },
  { name: 'Nano Banana 2.1 (APIMart)', category: 'Google', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gemini-nano-banana-2.1', i2iId: 'apimart/gemini-nano-banana-2.1',
    // Official channel is token billed ($24/M output tokens): estimate, input tokens not included
    prices: [{ resolution: '1K', cost: 0.027 }, { resolution: '2K', cost: 0.04 }, { resolution: '4K', cost: 0.06 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'] },
  // Nano Banana 3 on APIMart (gemini-nano-banana-3, official Google route): same request as 2.1,
  // up to 14 references; token billed, so these prices are estimates (see apimart/catalog.ts)
  { name: 'Nano Banana 3 (APIMart)', category: 'Google', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gemini-nano-banana-3', i2iId: 'apimart/gemini-nano-banana-3',
    prices: [{ resolution: '1K', cost: 0.04 }, { resolution: '2K', cost: 0.06 }, { resolution: '4K', cost: 0.13 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'] },
  { name: 'Nano Banana 2.1 Ext (APIMart)', category: 'Google', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/gemini-nano-banana-2.1-ext', i2iId: 'apimart/gemini-nano-banana-2.1-ext',
    prices: [{ resolution: '1K', cost: 0.012 }, { resolution: '2K', cost: 0.014 }, { resolution: '4K', cost: 0.018 }],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'] },
  { name: 'FLUX 3 Image (APIMart)', category: 'Flux', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/flux-3-image', i2iId: 'apimart/flux-3-image',
    prices: [{ resolution: '768sq', cost: 0.0328 }, { resolution: '1k', cost: 0.0384 }, { resolution: '1.5k', cost: 0.056 }, { resolution: '2k', cost: 0.08 }, { resolution: '4k', cost: 0.4856 }],
    resolutions: ['768sq', '1k', '1.5k', '2k', '4k'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'] },
  { name: 'FLUX 3 Klein (APIMart)', category: 'Flux', unit: 'img', provider: 'apimart',
    t2iId: 'apimart/flux-3-image-klein', i2iId: 'apimart/flux-3-image-klein',
    prices: [{ resolution: '768sq', cost: 0.0064 }, { resolution: '1k', cost: 0.0072 }, { resolution: '1.5k', cost: 0.0088 }, { resolution: '2k', cost: 0.0112 }, { resolution: '4k', cost: 0.0288 }],
    resolutions: ['768sq', '1k', '1.5k', '2k', '4k'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'] },
]

// ─── Video models ──────────────────────────────────────────────────────────

// PixVerse V6 routes to a single model; the price table depends on the routed mode
export const PIXVERSE_T2V_PRICES = [
  { resolution: '360p', cost: 0.020 }, { resolution: '360p-audio', cost: 0.028 },
  { resolution: '540p', cost: 0.028 }, { resolution: '540p-audio', cost: 0.036 },
  { resolution: '720p', cost: 0.036 }, { resolution: '720p-audio', cost: 0.048 },
  { resolution: '1080p', cost: 0.072 }, { resolution: '1080p-audio', cost: 0.092 },
]
export const PIXVERSE_REF_PRICES = [
  { resolution: '360p', cost: 0.0225 }, { resolution: '360p-audio', cost: 0.0315 },
  { resolution: '540p', cost: 0.0315 }, { resolution: '540p-audio', cost: 0.0405 },
  { resolution: '720p', cost: 0.0405 }, { resolution: '720p-audio', cost: 0.054 },
  { resolution: '1080p', cost: 0.081 }, { resolution: '1080p-audio', cost: 0.1035 },
]

export const VIDEO_MODELS: ModelPricing[] = [
  // Kling 4.0 (KIE): FF/LF or one image → keyframe-to-video (images after the first are
  // keyframes); 2+ images or videos → reference-to-video, which is also the text-to-video path.
  // Native audio always on, so the "-audio" rates match.
  // Kling 4.5 Preview (KIE, docs.kie.ai/market/kling/v4-5-preview-*, 2026-12-19): 3–45 s, audio
  // always on. FF/LF or one image → image-to-video (no aspect ratio), else text. 8.8 / 35.4
  // credits/s; 480p is only a cheaper resolution here (no draft-to-final step on KIE)
  { name: 'Kling 4.5 Preview', category: 'Kling', unit: 's',
    t2vId: 'kling-4.5-preview/text-to-video', i2vId: 'kling-4.5-preview/image-to-video',
    fflfId: 'kling-4.5-preview/image-to-video',
    prices: [
      { resolution: '1080p', cost: 0.177 }, { resolution: '1080p-audio', cost: 0.177 },
      { resolution: '480p', cost: 0.044 }, { resolution: '480p-audio', cost: 0.044 },
    ],
    durationMax: 45, durationOptions: secondsRange(3, 45), resolutions: ['1080p', '480p'],
    aspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'Kling 4.0', category: 'Kling', unit: 's',
    t2vId: 'kling-4.0/reference-to-video', i2vId: 'kling-4.0/keyframe-to-video',
    fflfId: 'kling-4.0/keyframe-to-video', refId: 'kling-4.0/reference-to-video',
    prices: [
      { resolution: '720p', cost: 0.1425, costWithVideoInput: 0.085 }, { resolution: '720p-audio', cost: 0.1425, costWithVideoInput: 0.085 },
      { resolution: '1080p', cost: 0.2125, costWithVideoInput: 0.1275 }, { resolution: '1080p-audio', cost: 0.2125, costWithVideoInput: 0.1275 },
    ],
    durationMax: 30, durationOptions: secondsRange(3, 30), resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 5,
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'],
    refTags: { image: '@image_%d', video: '@video_%d' } },
  // Kling 4.0 Flash (KIE): 720p only, 3–20 s, native audio. FF or one image → flash keyframe (first
  // frame only: no keyframes, no last frame); 2+ images or a video → flash references, also the
  // text-to-video path. With a video: $0.0565/s of max(output × 2, input + output), already covered
  // by the kling-4.0/ rule in calcVideoCost.
  { name: 'Kling 4.0 Flash', category: 'Kling', unit: 's',
    t2vId: 'kling-4.0/flash-reference-to-video', i2vId: 'kling-4.0/flash-keyframe-to-video',
    fflfId: 'kling-4.0/flash-keyframe-to-video', refId: 'kling-4.0/flash-reference-to-video',
    prices: [
      { resolution: '720p', cost: 0.085, costWithVideoInput: 0.0565 }, { resolution: '720p-audio', cost: 0.085, costWithVideoInput: 0.0565 },
    ],
    durationMax: 20, durationOptions: secondsRange(3, 20), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5,
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'],
    refTags: { image: '@image_%d', video: '@video_%d' } },
  { name: 'Kling 3.0', category: 'Kling', unit: 's', t2vId: 'kling-3.0/video', i2vId: 'kling-3.0/video',
    prices: [{ resolution: 'std', cost: 0.07 }, { resolution: 'std-audio', cost: 0.10 }, { resolution: 'pro', cost: 0.09 }, { resolution: 'pro-audio', cost: 0.135 }, { resolution: '4k', cost: 0.335 }],
    durationMax: 15, resolutions: ['std', 'pro', '4k'] },
  { name: 'Kling 2.5 Turbo', category: 'Kling', unit: 's', t2vId: 'kling/v25-turbo-text-to-video-pro', i2vId: 'kling/v25-turbo-image-to-video-pro',
    prices: [{ resolution: 's', cost: 0.05 }], durationMax: 10 },
  { name: 'Grok Imagine', category: 'Grok', unit: 's',
    t2vId: 'grok-imagine/text-to-video', i2vId: 'grok-imagine/image-to-video', extendId: 'grok-imagine/extend',
    prices: [{ resolution: '480p', cost: 0.012 }, { resolution: '720p', cost: 0.0225 }, { resolution: '1080p', cost: 0.04 }],
    durationMax: 30, resolutions: ['480p', '720p', '1080p'], supportsVideoRef: true },
  // Grok Imagine Video 1.5 Preview (KIE): needs one image or a first frame (optional last frame), 1–15 s.
  // With a first frame, attached images after the first become mid-video keyframes (up to 4, evenly
  // spaced). 1080p = 8 credits/s (confirmed by KIE on 2026-11-10).
  { name: 'Grok Imagine Video 1.5', category: 'Grok', unit: 's',
    t2vId: 'grok-imagine-video-1-5-preview', i2vId: 'grok-imagine-video-1-5-preview', fflfId: 'grok-imagine-video-1-5-preview',
    prices: [{ resolution: '480p', cost: 0.012 }, { resolution: '720p', cost: 0.0225 }, { resolution: '1080p', cost: 0.04 }],
    durationMax: 15, durationOptions: secondsRange(1, 15), resolutions: ['480p', '720p', '1080p'],
    aspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3'],
    refTags: { image: '@image%d' } },
  { name: 'Seedance 2', category: 'ByteDance', unit: 's', t2vId: 'bytedance/seedance-2', i2vId: 'bytedance/seedance-2', fflfId: 'bytedance/seedance-2',
    prices: [{ resolution: '480p', cost: 0.095 }, { resolution: '720p', cost: 0.205 }, { resolution: '1080p', cost: 0.51 }, { resolution: '4k', cost: 1.04 }], durationMax: 15,
    durationOptions: secondsRange(4, 15), resolutions: ['480p', '720p', '1080p', '4k'], supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' } },
  { name: 'Seedance 2.5', category: 'ByteDance', unit: 's', t2vId: 'bytedance/seedance-2-5', i2vId: 'bytedance/seedance-2-5', fflfId: 'bytedance/seedance-2-5',
    // kie.ai/seedance-2-5 (confirmed 2026-11-27): 28 / 63 / 158 credits/s; with a reference video
    // 17 / 38 / 95 over input + output. 4K (251 / 155 credits/s) exists but is not offered here.
    // No "Draft 480p" here yet: the Finalize button and IPC only finalize MachGen drafts, so a KIE
    // draft (draft: true → bytedance/seedance-2-5-draft) could never get its 1080p final.
    prices: [
      { resolution: '480p', cost: 0.14, costWithVideoInput: 0.085 }, { resolution: '720p', cost: 0.315, costWithVideoInput: 0.19 },
      { resolution: '1080p', cost: 0.79, costWithVideoInput: 0.475 },
    ], durationMax: 30,
    durationOptions: secondsRange(4, 30), resolutions: ['480p', '720p', '1080p'], supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' } },
  { name: 'Seedance 2 Fast', category: 'ByteDance', unit: 's', t2vId: 'bytedance/seedance-2-fast', i2vId: 'bytedance/seedance-2-fast', fflfId: 'bytedance/seedance-2-fast',
    prices: [{ resolution: '480p', cost: 0.059 }, { resolution: '720p', cost: 0.124 }], durationMax: 15,
    durationOptions: secondsRange(4, 15), resolutions: ['480p', '720p'], supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' } },
  { name: 'Seedance 2 Mini', category: 'ByteDance', unit: 's', t2vId: 'bytedance/seedance-2-mini', i2vId: 'bytedance/seedance-2-mini', fflfId: 'bytedance/seedance-2-mini',
    prices: [{ resolution: '480p', cost: 0.019 }, { resolution: '720p', cost: 0.041 }], durationMax: 15,
    durationOptions: secondsRange(4, 15), resolutions: ['480p', '720p'], supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' } },
  { name: 'Seedance 2.0 (Higgsfield)', category: 'ByteDance', unit: 's', provider: 'higgsfield',
    t2vId: 'bytedance/seedance-2.0/text-to-video',
    i2vId: 'bytedance/seedance-2.0/image-to-video',
    refId: 'bytedance/seedance-2.0/reference-to-video',
    prices: [
      { resolution: '480p', cost: 0.135 },
      { resolution: '720p', cost: 0.302 },
      { resolution: '1080p', cost: 0.680 },
      { resolution: '4k', cost: 1.555 },
    ],
    durationMax: 15,
    durationOptions: secondsRange(4, 15),
    resolutions: ['480p', '720p', '1080p', '4k'],
    supportsVideoRef: true,
    supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' },
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'] },
  { name: 'Seedance 2.5 (Higgsfield)', category: 'ByteDance', unit: 's', provider: 'higgsfield',
    t2vId: 'bytedance/seedance-2.5/text-to-video',
    i2vId: 'bytedance/seedance-2.5/image-to-video',
    refId: 'bytedance/seedance-2.5/reference-to-video',
    extendId: 'bytedance/seedance-2.5/video-extend',
    // open.higgsfield.ai (2026-11-27): flat rate × output seconds. Text/image-to-video here; any
    // reference runs reference-to-video at HIGGSFIELD_SEEDANCE25_REF_RATES (see calcVideoCost)
    prices: [
      { resolution: '480p', cost: 0.1177 },
      { resolution: '720p', cost: 0.2647 },
      { resolution: '1080p', cost: 0.6518 },
    ],
    durationMax: 30,
    durationOptions: secondsRange(4, 30),
    resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true,
    supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' },
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'] },
  { name: 'Kling 3.0 Standard (Higgsfield)', category: 'Kling', unit: 's', provider: 'higgsfield',
    t2vId: 'kling-video/v3.0/std/text-to-video',
    i2vId: 'kling-video/v3.0/std/image-to-video',
    prices: [{ resolution: 'std', cost: 0.063 }],
    durationMax: 15,
    durationOptions: ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'],
    resolutions: ['std'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // Kling 3.0 tiers on Higgsfield (open.higgsfield.ai/pricing, Nov 2026, sound on). Pro/4K take a
  // last frame (FF toggle); Turbo has no sound, multi-shot, elements or last frame.
  { name: 'Kling 3.0 Pro (Higgsfield)', category: 'Kling', unit: 's', provider: 'higgsfield',
    t2vId: 'kling-video/v3.0/pro/text-to-video', i2vId: 'kling-video/v3.0/pro/image-to-video',
    prices: [{ resolution: 'pro', cost: 0.084 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['pro'], aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling 3.0 4K (Higgsfield)', category: 'Kling', unit: 's', provider: 'higgsfield',
    t2vId: 'kling-video/v3.0/4k/text-to-video', i2vId: 'kling-video/v3.0/4k/image-to-video',
    prices: [{ resolution: '4k', cost: 0.21 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['4k'], aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling 3.0 Turbo (Higgsfield)', category: 'Kling', unit: 's', provider: 'higgsfield',
    t2vId: 'kling-video/v3.0-turbo/text-to-video', i2vId: 'kling-video/v3.0-turbo/image-to-video',
    prices: [{ resolution: '720p', cost: 0.056 }, { resolution: '1080p', cost: 0.07 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['720p', '1080p'], aspectRatios: ['16:9', '9:16', '1:1'] },
  // HappyHorse 1.1 (Higgsfield): $0.09/s published at 1080p; 720p not published (assumed equal)
  { name: 'HappyHorse 1.1 (Higgsfield)', category: 'Alibaba', unit: 's', provider: 'higgsfield',
    t2vId: 'alibaba/happy-horse/v1.1/text-to-video', i2vId: 'alibaba/happy-horse/v1.1/image-to-video',
    refId: 'alibaba/happy-horse/v1.1/reference-to-video',
    prices: [{ resolution: '1080p', cost: 0.09 }, { resolution: '720p', cost: 0.09 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['1080p', '720p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  // Seedance 2.5 Edit / Extend (Higgsfield): first attached video = source; extra videos, images and
  // audio are references. open.higgsfield.ai (2026-11-27): rate × edited duration (edit) or ×
  // extension seconds (extend); the source video's seconds are not billed again
  { name: 'Seedance 2.5 Edit (Higgsfield)', category: 'ByteDance', unit: 's', provider: 'higgsfield',
    t2vId: 'bytedance/seedance-2.5/video-edit', i2vId: 'bytedance/seedance-2.5/video-edit', refId: 'bytedance/seedance-2.5/video-edit',
    prices: [{ resolution: '480p', cost: 0.1387 }, { resolution: '720p', cost: 0.3264 }, { resolution: '1080p', cost: 0.7858 }],
    durationFromInputVideo: true, resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' } },
  { name: 'Seedance 2.5 Extend (Higgsfield)', category: 'ByteDance', unit: 's', provider: 'higgsfield',
    t2vId: 'bytedance/seedance-2.5/video-extend', i2vId: 'bytedance/seedance-2.5/video-extend', refId: 'bytedance/seedance-2.5/video-extend',
    prices: [{ resolution: '480p', cost: 0.1387 }, { resolution: '720p', cost: 0.3264 }, { resolution: '1080p', cost: 0.7858 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: '@image_%d', video: '@video_%d', audio: '@audio_%d' } },
  { name: 'Wan 2.7', category: 'Wan', unit: 's', t2vId: 'wan-2-7-text-to-video', i2vId: 'wan-2-7-image-to-video',
    prices: [{ resolution: 's', cost: 0.04 }], durationMax: 10 },
  { name: 'Wan 3.0', category: 'Wan', unit: 's',
    t2vId: 'wan/3-0-video', i2vId: 'wan/3-0-video', fflfId: 'wan/3-0-video', refId: 'wan/3-0-video',
    prices: [{ resolution: '480p', cost: 0.04 }, { resolution: '720p', cost: 0.08 }, { resolution: '1080p', cost: 0.16 }],
    durationMax: 30, durationOptions: ['3', '4', '5', '6', '8', '10', '12', '15', '20', '30'],
    resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: 'Image%d', video: 'Video%d', audio: 'Audio%d' } },
  // HappyWan / HappyWan Prime (Wan 4.0, KIE, Dec 2026): one endpoint. First and/or last frame, or
  // references (50 images, 10 videos, 10 audios, cited as Image1 / Video1 / Audio1); 2–45 s, native
  // audio. kie.ai/pricing: 10 / 20 / 40 credits per second, input video seconds at the same rate;
  // Prime 13.6 / 28 / 56 credits, input video at 60 %.
  { name: 'HappyWan', category: 'Wan', unit: 's',
    t2vId: 'happywan/video', i2vId: 'happywan/video', fflfId: 'happywan/video', refId: 'happywan/video',
    prices: happyWanPrices([0.05, 0.10, 0.20]),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true, aspectRatios: HAPPYWAN_RATIOS,
    refTags: { image: 'Image%d', video: 'Video%d', audio: 'Audio%d' } },
  { name: 'HappyWan Prime', category: 'Wan', unit: 's',
    t2vId: 'happywan/video-prime', i2vId: 'happywan/video-prime', fflfId: 'happywan/video-prime', refId: 'happywan/video-prime',
    prices: happyWanPrices([0.068, 0.14, 0.28], 0.6),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true, aspectRatios: HAPPYWAN_RATIOS,
    refTags: { image: 'Image%d', video: 'Video%d', audio: 'Audio%d' } },
  // Edit: the output follows the source video (billed output + source seconds). Extend: returns
  // only the new segment; the source is billed too.
  { name: 'HappyWan Edit', category: 'Wan', unit: 's',
    t2vId: 'happywan/video/edit', i2vId: 'happywan/video/edit', refId: 'happywan/video/edit',
    prices: happyWanPrices([0.05, 0.10, 0.20]),
    durationFromInputVideo: true, resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true,
    refTags: { image: 'Image%d', video: 'Video%d', audio: 'Audio%d' } },
  { name: 'HappyWan Extend', category: 'Wan', unit: 's',
    t2vId: 'happywan/video/extend', i2vId: 'happywan/video/extend', refId: 'happywan/video/extend',
    prices: happyWanPrices([0.05, 0.10, 0.20]),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    refTags: { video: 'Video%d' } },
  // Muse Video 2 (Meta on KIE, docs.kie.ai/market/muse/video-2-0, 2026-12-19): one model, 4–30 s,
  // 720p only, audio always on, no draft. 6 credits/s. Images (20), videos (5, 30 s in total) and
  // audios (5) are references cited @Image1 / @Video1 / @Audio1; a first frame joins as the last
  // image (there is no first/last-frame field). Whether reference video seconds are billed is not documented
  { name: 'Muse Video 2', category: 'Meta', unit: 's',
    t2vId: 'muse/video-2-0', i2vId: 'muse/video-2-0', fflfId: 'muse/video-2-0', refId: 'muse/video-2-0',
    prices: [{ resolution: '720p', cost: 0.03 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'auto'],
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  // Continues the attached video (previous_video) and returns only the new clip. Call it "the previous video" in the prompt
  { name: 'Muse Video 2 Extend', category: 'Meta', unit: 's',
    t2vId: 'muse/video-2-0/extend', i2vId: 'muse/video-2-0/extend', refId: 'muse/video-2-0/extend',
    prices: [{ resolution: '720p', cost: 0.03 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'auto'],
    refTags: { image: '@Image%d', audio: '@Audio%d' } },
  { name: 'Hailuo 2 Pro', category: 'Hailuo', unit: 's', t2vId: 'hailuo/02-text-to-video-pro',
    prices: [{ resolution: 's', cost: 0.06 }], durationMax: 10 },
  { name: 'Gemini Omni 1.1 Flash', category: 'Google', unit: 'video',
    t2vId: 'google/gemini-omni-flash-1-1', i2vId: 'google/gemini-omni-flash-1-1', fflfId: 'google/gemini-omni-flash-1-1',
    prices: [{ resolution: '360p', cost: 0.315 }, { resolution: '720p', cost: 0.315 }, { resolution: '1080p', cost: 0.315 }, { resolution: '4k', cost: 0.735 }],
    durationOptions: ['4', '6', '8', '10'], resolutions: ['360p', '720p', '1080p', '4k'],
    supportsVideoRef: true },
  // Gemini Omni 1.2 Flash (KIE): per second. Text/references or FF 3–15 s, FF + LF 3–10 s; a video
  // switches to editing (≤ 15 s, billed for its length, see resolveVideoDuration). Up to 6 reference
  // images (5 with a video); frames exclude references and video. Audio always generated.
  { name: 'Gemini Omni 1.2 Flash', category: 'Google', unit: 's',
    t2vId: 'google/gemini-omni-flash-1-2', i2vId: 'google/gemini-omni-flash-1-2', fflfId: 'google/gemini-omni-flash-1-2',
    prices: [{ resolution: '360p', cost: 0.02 }, { resolution: '720p', cost: 0.045 }, { resolution: '1080p', cost: 0.05 }, { resolution: '4k', cost: 0.11 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['360p', '720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16', 'auto'],
    supportsVideoRef: true, maxVideoRefs: 1 },
  // Gemini Omni Video (KIE): no first/last frame (FF/LF images become references); images + video × 2
  // + Omni characters ≤ 7 slots; same per-video price table as 1.1 Flash (calcVideoCost already handles the id)
  { name: 'Gemini Omni Video', category: 'Google', unit: 'video',
    t2vId: 'gemini-omni-video', i2vId: 'gemini-omni-video',
    prices: [{ resolution: '720p', cost: 0.315 }, { resolution: '1080p', cost: 0.315 }, { resolution: '4k', cost: 0.735 }],
    durationOptions: ['4', '6', '8', '10'], resolutions: ['720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16'],
    supportsVideoRef: true, maxVideoRefs: 1 },
  { name: 'PixVerse V6', category: 'PixVerse', unit: 's',
    t2vId: 'pixverse-v6/text-to-video', i2vId: 'pixverse-v6/image-to-video', fflfId: 'pixverse-v6/image-to-video', refId: 'pixverse-v6/reference-to-video',
    prices: PIXVERSE_T2V_PRICES,
    durationMax: 15, resolutions: ['360p', '540p', '720p', '1080p'] },
  // PixVerse V6 Max (KIE): text-to-video, or one image (FF or attached) → image-to-video, which keeps
  // the image's aspect ratio. 1–15 s, optional audio ("-audio" rates). No last frame or references.
  { name: 'PixVerse V6 Max', category: 'PixVerse', unit: 's',
    t2vId: 'pixverse-v6-max/text-to-video', i2vId: 'pixverse-v6-max/image-to-video', fflfId: 'pixverse-v6-max/image-to-video',
    prices: [
      { resolution: '360p', cost: 0.024 }, { resolution: '360p-audio', cost: 0.036 },
      { resolution: '540p', cost: 0.036 }, { resolution: '540p-audio', cost: 0.044 },
      { resolution: '720p', cost: 0.044 }, { resolution: '720p-audio', cost: 0.06 },
      { resolution: '1080p', cost: 0.088 }, { resolution: '1080p-audio', cost: 0.112 },
    ],
    durationMax: 15, durationOptions: secondsRange(1, 15), resolutions: ['360p', '540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'] },
  // PixVerse V7 (KIE, 2026-12): FF → image-to-video (follows the frame's ratio); any image, video
  // or audio → Fusion / reference-to-video (30 / 5 / 5, cited @image1 / @video1 / @audio1); else
  // text-to-video. 3–60 s, 480p–2K, audio free. Reference videos' seconds are billed too.
  { name: 'PixVerse V7', category: 'PixVerse', unit: 's',
    t2vId: 'pixverse-v7/text-to-video', i2vId: 'pixverse-v7/image-to-video', fflfId: 'pixverse-v7/image-to-video', refId: 'pixverse-v7/reference-to-video',
    prices: pixverseV7Prices([0.036, 0.071, 0.142, 0.267], true),
    ...PIXVERSE_V7_COMMON, aspectRatios: PIXVERSE_V7_RATIOS },
  // KIE Video Upscale: fits one source video (≤ 50 MB, ≤ 60 s) into a 1080P / 2K / 4K box without
  // cropping; length, fps and audio kept. Billed for the clip's length at the tier rate.
  { name: 'KIE Video Upscale', category: 'KIE', unit: 's',
    t2vId: 'video/upscale', i2vId: 'video/upscale',
    prices: [{ resolution: '1080P', cost: 0.0075 }, { resolution: '2K', cost: 0.015 }, { resolution: '4K', cost: 0.03 }],
    resolutions: ['1080P', '2K', '4K'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 1 },
  { name: 'OmniHuman 1.5', category: 'OmniHuman', unit: 's', t2vId: 'omnihuman-1-5',
    prices: [{ resolution: '1080', cost: 0.135 }],
    durationMax: 15, durationOptions: ['4', '5', '6', '8', '10', '12', '15'], resolutions: ['1080', '720'],
    supportsAudioRef: true },
  // OmniHuman 2.0 (KIE): portrait + driving audio (wav/mp3, 4–300 s; other formats converted to mp3),
  // 720p, billed on the output length (= the audio's length)
  { name: 'OmniHuman 2.0', category: 'OmniHuman', unit: 's', t2vId: 'omnihuman-2-0',
    prices: [{ resolution: '720p', cost: 0.07 }],
    durationMax: 300, resolutions: ['720p'],
    supportsAudioRef: true },
  // Vidu Q4 Preview (KIE): no text to video. FF or one image → image-to-video; 2+ images or audio →
  // reference-to-video (1–15 images, up to 3 voice clips of 3–12 s; converted to MP3). No last frame.
  { name: 'Vidu Q4', category: 'Vidu', unit: 's',
    t2vId: 'vidu-q4/image-to-video', i2vId: 'vidu-q4/image-to-video', refId: 'vidu-q4/reference-to-video',
    prices: [
      { resolution: '540p', cost: 0.036 }, { resolution: '720p', cost: 0.076 }, { resolution: '1080p', cost: 0.096 },
      { resolution: '2k', cost: 0.152 }, { resolution: '4k', cost: 0.312 },
    ],
    durationMax: 16, durationOptions: secondsRange(3, 16), resolutions: ['540p', '720p', '1080p', '2k', '4k'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    supportsAudioRef: true },
  { name: 'P-Video Avatar', category: 'Replicate', unit: 's', provider: 'replicate',
    t2vId: 'prunaai/p-video-avatar', i2vId: 'prunaai/p-video-avatar',
    prices: [{ resolution: '720p', cost: 0.025 }, { resolution: '1080p', cost: 0.045 }],
    durationMax: 15, resolutions: ['720p', '1080p'], supportsAudioRef: true,
    replicateVoices: [
      'Zephyr (Female)', 'Puck (Male)', 'Charon (Male)', 'Kore (Female)', 'Fenrir (Male)',
      'Leda (Female)', 'Orus (Male)', 'Aoede (Female)', 'Callirrhoe (Female)', 'Autonoe (Female)',
      'Enceladus (Male)', 'Iapetus (Male)', 'Umbriel (Male)', 'Algenib (Male)', 'Despina (Female)',
      'Erinome (Female)', 'Laomedeia (Female)', 'Achernar (Female)', 'Algieba (Male)', 'Schedar (Male)',
      'Gacrux (Female)', 'Pulcherrima (Female)', 'Achird (Male)', 'Zubenelgenubi (Male)',
      'Vindemiatrix (Female)', 'Sadachbia (Male)', 'Sadaltager (Male)', 'Sulafat (Female)',
      'Alnilam (Male)', 'Rasalgethi (Male)',
    ],
    replicateLanguages: [
      'English (US)', 'English (UK)', 'Spanish', 'French', 'German', 'Italian',
      'Portuguese (Brazil)', 'Japanese', 'Korean', 'Hindi',
    ] },
  // P-Video 2 Pro Avatar: portrait + audio (length follows the audio), or the prompt as a script read by a Gemini voice
  { name: 'P-Video 2 Pro Avatar', category: 'PrunaAI', unit: 's', provider: 'replicate',
    t2vId: 'prunaai/p-video-2-pro-avatar', i2vId: 'prunaai/p-video-2-pro-avatar',
    prices: [{ resolution: '768p', cost: 0.04 }, { resolution: '480p', cost: 0.02 }, { resolution: '1080p', cost: 0.06 }, { resolution: '2k', cost: 0.08 }, { resolution: '4k', cost: 0.12 }],
    durationMax: 15, resolutions: ['768p', '480p', '1080p', '2k', '4k'], supportsAudioRef: true,
    replicateVoices: [
      'Zephyr (Female)', 'Puck (Male)', 'Charon (Male)', 'Kore (Female)', 'Fenrir (Male)',
      'Leda (Female)', 'Orus (Male)', 'Aoede (Female)', 'Callirrhoe (Female)', 'Autonoe (Female)',
      'Enceladus (Male)', 'Iapetus (Male)', 'Umbriel (Male)', 'Algenib (Male)', 'Despina (Female)',
      'Erinome (Female)', 'Laomedeia (Female)', 'Achernar (Female)', 'Algieba (Male)', 'Schedar (Male)',
      'Gacrux (Female)', 'Pulcherrima (Female)', 'Achird (Male)', 'Zubenelgenubi (Male)',
      'Vindemiatrix (Female)', 'Sadachbia (Male)', 'Sadaltager (Male)', 'Sulafat (Female)',
      'Alnilam (Male)', 'Rasalgethi (Male)',
    ],
    replicateLanguages: [
      'English (US)', 'English (UK)', 'Spanish', 'French', 'German', 'Italian',
      'Portuguese (Brazil)', 'Japanese', 'Korean', 'Hindi',
    ] },
  { name: 'Crystal Upscaler', category: 'Crystal', unit: 's', provider: 'replicate',
    t2vId: 'philz1337x/crystal-video-upscaler', i2vId: 'philz1337x/crystal-video-upscaler',
    prices: [{ resolution: 'video', cost: 0.10 }],
    supportsVideoRef: true },
  { name: 'Lipsync 2 Pro', category: 'Sync', unit: 's', provider: 'replicate',
    t2vId: 'sync/lipsync-2-pro', i2vId: 'sync/lipsync-2-pro',
    prices: [{ resolution: 'video', cost: 0.08325 }],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true, durationFromInputVideo: true },
  { name: 'P-Video', category: 'PrunaAI', unit: 's', provider: 'replicate',
    t2vId: 'prunaai/p-video', i2vId: 'prunaai/p-video',
    prices: [{ resolution: '720p', cost: 0.02 }, { resolution: '1080p', cost: 0.04 }],
    durationMax: 20, durationOptions: ['4', '5', '6', '8', '10', '12', '15', '20'], resolutions: ['720p', '1080p'],
    supportsAudioRef: true,
    pvAspectRatios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'] },
  // Pruna P-2 family on Replicate (docs.api.pruna.ai/guides/models/p-video-2*). Prices are the
  // standard rates; draft (P-Video 2) and mode (P-Video 2 Pro) are applied in calcVideoCost.
  { name: 'P-Video 2', category: 'PrunaAI', unit: 's', provider: 'replicate',
    t2vId: 'prunaai/p-video-2', i2vId: 'prunaai/p-video-2', fflfId: 'prunaai/p-video-2',
    prices: [{ resolution: '720p', cost: 0.025 }, { resolution: '1080p', cost: 0.05 }],
    durationMax: 20, durationOptions: ['4', '5', '6', '8', '10', '12', '15', '20'], resolutions: ['720p', '1080p'],
    supportsAudioRef: true,
    pvAspectRatios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'] },
  // One model, routed by input: text / FF-LF → p-video-2-pro; any image, video or audio
  // reference → p-video-2-pro-reference (MiniMax H3 reference-to-video)
  { name: 'P-Video 2 Pro', category: 'PrunaAI', unit: 's', provider: 'replicate',
    t2vId: 'prunaai/p-video-2-pro', i2vId: 'prunaai/p-video-2-pro', fflfId: 'prunaai/p-video-2-pro',
    refId: 'prunaai/p-video-2-pro-reference',
    prices: [{ resolution: '480p', cost: 0.02 }, { resolution: '768p', cost: 0.035 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['768p', '480p'],
    supportsVideoRef: true, maxVideoRefs: 3, supportsAudioRef: true,
    pvAspectRatios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'] },
  // Same P-2 models on the official Pruna API (docs.api.pruna.ai): same inputs and list prices;
  // references are uploaded to Pruna instead of sent inline
  { name: 'P-Video 2 (Pruna)', category: 'PrunaAI', unit: 's', provider: 'pruna',
    t2vId: 'pruna/p-video-2', i2vId: 'pruna/p-video-2', fflfId: 'pruna/p-video-2',
    prices: [{ resolution: '720p', cost: 0.025 }, { resolution: '1080p', cost: 0.05 }],
    durationMax: 20, durationOptions: ['4', '5', '6', '8', '10', '12', '15', '20'], resolutions: ['720p', '1080p'],
    supportsAudioRef: true,
    pvAspectRatios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'] },
  { name: 'P-Video 2 Pro (Pruna)', category: 'PrunaAI', unit: 's', provider: 'pruna',
    t2vId: 'pruna/p-video-2-pro', i2vId: 'pruna/p-video-2-pro', fflfId: 'pruna/p-video-2-pro',
    refId: 'pruna/p-video-2-pro-reference',
    prices: [{ resolution: '480p', cost: 0.02 }, { resolution: '768p', cost: 0.035 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['768p', '480p'],
    supportsVideoRef: true, maxVideoRefs: 3, supportsAudioRef: true,
    pvAspectRatios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1'] },
  // Billed on the speech length (attached audio, or the script read by TTS); 1080p/2k/4k upscale 768p
  { name: 'P-Video 2 Pro Avatar (Pruna)', category: 'PrunaAI', unit: 's', provider: 'pruna',
    t2vId: 'pruna/p-video-2-pro-avatar', i2vId: 'pruna/p-video-2-pro-avatar',
    prices: [{ resolution: '480p', cost: 0.02 }, { resolution: '768p', cost: 0.04 }, { resolution: '1080p', cost: 0.06 }, { resolution: '2k', cost: 0.08 }, { resolution: '4k', cost: 0.12 }],
    durationMax: 180, resolutions: ['768p', '480p', '1080p', '2k', '4k'], supportsAudioRef: true,
    replicateVoices: [
      'Zephyr (Female)', 'Puck (Male)', 'Charon (Male)', 'Kore (Female)', 'Fenrir (Male)',
      'Leda (Female)', 'Orus (Male)', 'Aoede (Female)', 'Callirrhoe (Female)', 'Autonoe (Female)',
      'Enceladus (Male)', 'Iapetus (Male)', 'Umbriel (Male)', 'Algenib (Male)', 'Despina (Female)',
      'Erinome (Female)', 'Laomedeia (Female)', 'Achernar (Female)', 'Algieba (Male)', 'Schedar (Male)',
      'Gacrux (Female)', 'Pulcherrima (Female)', 'Achird (Male)', 'Zubenelgenubi (Male)',
      'Vindemiatrix (Female)', 'Sadachbia (Male)', 'Sadaltager (Male)', 'Sulafat (Female)',
      'Alnilam (Male)', 'Rasalgethi (Male)',
    ],
    replicateLanguages: [
      'English (US)', 'English (UK)', 'Spanish', 'French', 'German', 'Italian',
      'Portuguese (Brazil)', 'Japanese', 'Korean', 'Hindi',
    ] },
  { name: 'MiniMax H3', category: 'MiniMax', unit: 's',
    t2vId: 'minimax-h3/text-to-video', i2vId: 'minimax-h3/image-to-video', fflfId: 'minimax-h3/image-to-video', refId: 'minimax-h3/reference-to-video',
    prices: [{ resolution: '768P', cost: 0.04 }, { resolution: '2K', cost: 0.065 }],
    durationMax: 15, durationOptions: secondsRange(4, 15), resolutions: ['768P', '2K'],
    supportsVideoRef: true, supportsAudioRef: true },
  { name: 'MiniMax H3 (Fal)', category: 'MiniMax', unit: 's', provider: 'fal',
    t2vId: 'minimax/h3/reference-to-video', i2vId: 'minimax/h3/reference-to-video',
    prices: [{ resolution: '768P', cost: 0.08 }, { resolution: '2K', cost: 0.13 }, { resolution: '4K', cost: 0.16 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['768P', '2K', '4K'],
    supportsVideoRef: true, supportsAudioRef: true,
    falAspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] },
  { name: 'MiniMax H3 Max Turbo (Fal)', category: 'MiniMax', unit: 's', provider: 'fal',
    t2vId: 'minimax/h3-max-turbo/text-to-video',
    prices: [{ resolution: '768P', cost: 0.01 }, { resolution: '480P', cost: 0.00625 }, { resolution: '1080P', cost: 0.02 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['768P', '480P', '1080P'],
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'MiniMax H3 Max (Fal)', category: 'MiniMax', unit: 's', provider: 'fal',
    t2vId: 'minimax/h3-max/text-to-video',
    prices: [{ resolution: '768P', cost: 0.02 }, { resolution: '480P', cost: 0.0125 }, { resolution: '1080P', cost: 0.04 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['768P', '480P', '1080P'],
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'MiniMax H3 Max Ref (Fal)', category: 'MiniMax', unit: 's', provider: 'fal',
    t2vId: 'minimax/h3-max/reference-to-video', i2vId: 'minimax/h3-max/reference-to-video', refId: 'minimax/h3-max/reference-to-video',
    prices: [{ resolution: '768P', cost: 0.08 }, { resolution: '480P', cost: 0.05 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['768P', '480P'],
    supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: 'Image %d', video: 'Video %d', audio: 'Audio %d' },
    falAspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] },
  // MachGen video models (https://www.machgen.ai)
  { name: 'Wan2.2-A14B (MachGen)', category: 'Wan', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Wan2.2-A14B/t2v', i2vId: 'machgen/Wan2.2-A14B/i2v',
    fpsOptions: [16, 24],
    prices: [{ resolution: '480p', cost: 0.018 }, { resolution: '720p', cost: 0.036 }],
    durationMax: 10, durationOptions: ['5', '6', '8', '10'], resolutions: ['480p', '720p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  { name: 'LTX-2.3-Pro (MachGen)', category: 'Lightricks', unit: 's', provider: 'machgen',
    t2vId: 'machgen/LTX-2.3-Pro/t2v', i2vId: 'machgen/LTX-2.3-Pro/i2v', fflfId: 'machgen/LTX-2.3-Pro/fflf',
    prices: [{ resolution: '540p', cost: 0.008 }, { resolution: '720p', cost: 0.015 }, { resolution: '1080p', cost: 0.03 }],
    durationMax: 10, durationOptions: ['5', '6', '8', '10'], resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'Vidu-Q3-Turbo (MachGen)', category: 'Vidu', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Vidu-Q3-Turbo/t2v', i2vId: 'machgen/Vidu-Q3-Turbo/i2v', fflfId: 'machgen/Vidu-Q3-Turbo/fflf', refId: 'machgen/Vidu-Q3-Turbo/ref',
    prices: [{ resolution: '720p', cost: 0.03 }, { resolution: '1080p', cost: 0.06 }],
    durationMax: 8, durationOptions: ['4', '8'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Vidu-Q3-Pro (MachGen)', category: 'Vidu', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Vidu-Q3-Pro/t2v', i2vId: 'machgen/Vidu-Q3-Pro/i2v', fflfId: 'machgen/Vidu-Q3-Pro/fflf', refId: 'machgen/Vidu-Q3-Pro/ref',
    prices: [{ resolution: '720p', cost: 0.04 }, { resolution: '1080p', cost: 0.08 }],
    durationMax: 8, durationOptions: ['4', '8'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Vidu-Q4-Preview (MachGen)', category: 'Vidu', unit: 's', provider: 'machgen',
    // No text to video: image to video, or reference to video with images and up to 3 audio clips
    t2vId: 'machgen/Vidu-Q4-Preview/i2v', i2vId: 'machgen/Vidu-Q4-Preview/i2v', refId: 'machgen/Vidu-Q4-Preview/ref',
    // machgen.ai/pricing (Oct 2026)
    prices: [
      { resolution: '540p', cost: 0.045 }, { resolution: '720p', cost: 0.095 }, { resolution: '1080p', cost: 0.12 },
      { resolution: '2K', cost: 0.19 }, { resolution: '4K', cost: 0.39 },
    ],
    durationMax: 16, durationOptions: secondsRange(3, 16), resolutions: ['540p', '720p', '1080p', '2K', '4K'],
    supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'MiniMax H3 (MachGen)', category: 'MiniMax', unit: 's', provider: 'machgen',
    t2vId: 'machgen/MiniMax-H3/t2v', i2vId: 'machgen/MiniMax-H3/i2v', fflfId: 'machgen/MiniMax-H3/fflf', refId: 'machgen/MiniMax-H3/ref',
    prices: [{ resolution: '480p', cost: 0.035 }, { resolution: '768p', cost: 0.04 }, { resolution: '1080p', cost: 0.08 }, { resolution: '2K', cost: 0.10 }],
    durationMax: 15, durationOptions: secondsRange(4, 15), resolutions: ['480p', '768p', '1080p', '2K'],
    supportsVideoRef: true, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'MiniMax H3 Turbo (MachGen)', category: 'MiniMax', unit: 's', provider: 'machgen',
    t2vId: 'machgen/MiniMax-H3-Turbo/t2v', i2vId: 'machgen/MiniMax-H3-Turbo/i2v', fflfId: 'machgen/MiniMax-H3-Turbo/fflf', refId: 'machgen/MiniMax-H3-Turbo/ref',
    // machgen.ai/pricing (Oct 2026): $0.01/s at 480p/768p (discounted); 1080p not listed there
    prices: [{ resolution: '480p', cost: 0.01 }, { resolution: '768p', cost: 0.01 }, { resolution: '1080p', cost: 0.040 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['480p', '768p', '1080p'],
    supportsVideoRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'] },
  { name: 'Seedance 2.5 (MachGen)', category: 'ByteDance', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Seedance-2.5/t2v', i2vId: 'machgen/Seedance-2.5/i2v', fflfId: 'machgen/Seedance-2.5/fflf', refId: 'machgen/Seedance-2.5/ref',
    // machgen.ai/pricing (2026-11-27); with an input video: input + output seconds, at least 5/3 × output
    prices: [
      { resolution: '480p', cost: 0.103, costWithVideoInput: 0.061 },
      { resolution: '720p', cost: 0.231, costWithVideoInput: 0.138 },
      { resolution: '1080p', cost: 0.569, costWithVideoInput: 0.34 },
    ],
    // The composer never auto-selects the draft option; drafts are billed at the 480p rate
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: [SEEDANCE_DRAFT_RES, '480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  // Kling 4.5 Preview (MachGen, 2026-12-19): 3–45 s, audio always on, start and/or end frame.
  // The only provider wired with draft → final: "Draft 480p" ($0.049/s) and then the 1080p final
  // ($0.197/s) from the asset, reusing the draft (MachGen keeps it 14 days). Billed in whole seconds
  { name: 'Kling 4.5 Preview (MachGen)', category: 'Kling', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Kling-v4.5-preview/t2v', i2vId: 'machgen/Kling-v4.5-preview/i2v', fflfId: 'machgen/Kling-v4.5-preview/fflf',
    prices: [{ resolution: '480p', cost: 0.049 }, { resolution: '1080p', cost: 0.197 }],
    durationMax: 45, durationOptions: secondsRange(3, 45), resolutions: [SEEDANCE_DRAFT_RES, '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4', 'adaptive'] },
  // Muse Video 2.0 (MachGen, 2026-12-19): 720p, 4–30 s, text or references (20 images, 5 videos,
  // 5 audios; @Image1 / @Video1 / @Audio1). A first frame joins the references; no last frame, no
  // draft. $0.04/s launch promo (list $0.08, no end date published); input video at the same rate
  { name: 'Muse Video 2 (MachGen)', category: 'Meta', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Muse-Video-2.0/t2v', i2vId: 'machgen/Muse-Video-2.0/ref', refId: 'machgen/Muse-Video-2.0/ref',
    prices: [{ resolution: '720p', cost: 0.04, costWithVideoInput: 0.04 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  { name: 'Seedance 2.0 (MachGen)', category: 'ByteDance', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Seedance-2.0/t2v', i2vId: 'machgen/Seedance-2.0/i2v', fflfId: 'machgen/Seedance-2.0/fflf', refId: 'machgen/Seedance-2.0/ref',
    // machgen.ai/pricing (Oct 2026); with an input video, input + output seconds at the lower rate
    prices: [
      { resolution: '480p', cost: 0.07, costWithVideoInput: 0.04 },
      { resolution: '720p', cost: 0.15, costWithVideoInput: 0.085 },
      { resolution: '1080p', cost: 0.37, costWithVideoInput: 0.23 },
      { resolution: '4K', cost: 0.78, costWithVideoInput: 0.465 },
    ],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['480p', '720p', '1080p', '4K'],
    supportsVideoRef: true,
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Seedance 2.0 Fast (MachGen)', category: 'ByteDance', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Seedance-2.0-Fast/t2v', i2vId: 'machgen/Seedance-2.0-Fast/i2v', fflfId: 'machgen/Seedance-2.0-Fast/fflf', refId: 'machgen/Seedance-2.0-Fast/ref',
    prices: [{ resolution: '480p', cost: 0.05, costWithVideoInput: 0.03 }, { resolution: '720p', cost: 0.12, costWithVideoInput: 0.07 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['480p', '720p'],
    supportsVideoRef: true,
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Seedance 2.0 Mini (MachGen)', category: 'ByteDance', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Seedance-2.0-Mini/t2v', i2vId: 'machgen/Seedance-2.0-Mini/i2v', fflfId: 'machgen/Seedance-2.0-Mini/fflf', refId: 'machgen/Seedance-2.0-Mini/ref',
    prices: [{ resolution: '480p', cost: 0.033, costWithVideoInput: 0.02 }, { resolution: '720p', cost: 0.08, costWithVideoInput: 0.045 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['480p', '720p'],
    supportsVideoRef: true,
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling-v3 (MachGen)', category: 'Kling', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Kling-v3/t2v', i2vId: 'machgen/Kling-v3/i2v', fflfId: 'machgen/Kling-v3/fflf',
    prices: [{ resolution: '720p', cost: 0.06 }, { resolution: '1080p', cost: 0.10 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling-o3 (MachGen)', category: 'Kling', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Kling-o3/t2v', refId: 'machgen/Kling-o3/ref',
    prices: [{ resolution: '720p', cost: 0.07 }, { resolution: '1080p', cost: 0.12 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Vidu-Q3 (MachGen)', category: 'Vidu', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Vidu-Q3/ref', refId: 'machgen/Vidu-Q3/ref',
    prices: [{ resolution: '720p', cost: 0.035 }],
    durationMax: 8, durationOptions: ['4', '8'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Vidu-Q3-Pro-Fast (MachGen)', category: 'Vidu', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Vidu-Q3-Pro-Fast/i2v', i2vId: 'machgen/Vidu-Q3-Pro-Fast/i2v',
    prices: [{ resolution: '720p', cost: 0.03 }],
    durationMax: 8, durationOptions: ['4', '8'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Alibaba-Wan-3.0 (MachGen)', category: 'Wan', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Alibaba-Wan-3.0/t2v', i2vId: 'machgen/Alibaba-Wan-3.0/i2v', fflfId: 'machgen/Alibaba-Wan-3.0/fflf', refId: 'machgen/Alibaba-Wan-3.0/ref',
    prices: [{ resolution: '720p', cost: 0.04 }, { resolution: '1080p', cost: 0.08 }],
    durationMax: 15, durationOptions: ['5', '10', '15'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // HappyWan (Wan 4.0) on MachGen: launch-promotion prices from machgen.ai/pricing (list $0.05 /
  // $0.10 / $0.20, Prime $0.068 / $0.14 / $0.28). No docs page yet: limits follow the public spec
  // and the input-video billing is assumed to match the other providers.
  { name: 'HappyWan (MachGen)', category: 'Wan', unit: 's', provider: 'machgen',
    t2vId: 'machgen/HappyWan/t2v', i2vId: 'machgen/HappyWan/i2v', fflfId: 'machgen/HappyWan/fflf', refId: 'machgen/HappyWan/ref',
    prices: happyWanPrices([0.043, 0.085, 0.17]),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'HappyWan Prime (MachGen)', category: 'Wan', unit: 's', provider: 'machgen',
    t2vId: 'machgen/HappyWan-Prime/t2v', i2vId: 'machgen/HappyWan-Prime/i2v', fflfId: 'machgen/HappyWan-Prime/fflf', refId: 'machgen/HappyWan-Prime/ref',
    prices: happyWanPrices([0.058, 0.119, 0.238], 0.6),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'Veo-3.1 (MachGen)', category: 'Google', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Veo-3.1/t2v',
    prices: [{ resolution: '720p', cost: 0.15 }, { resolution: '1080p', cost: 0.25 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16'] },
  { name: 'Veo-3.1-Fast (MachGen)', category: 'Google', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Veo-3.1-Fast/t2v',
    prices: [{ resolution: '720p', cost: 0.09 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16'] },
  { name: 'Pixverse-V6 (MachGen)', category: 'Pixverse', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Pixverse-V6/t2v', i2vId: 'machgen/Pixverse-V6/i2v', refId: 'machgen/Pixverse-V6/ref',
    prices: [{ resolution: '720p', cost: 0.04 }, { resolution: '1080p', cost: 0.08 }],
    durationMax: 8, durationOptions: ['5', '8'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Pixverse-C1 (MachGen)', category: 'Pixverse', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Pixverse-C1/t2v', i2vId: 'machgen/Pixverse-C1/i2v', refId: 'machgen/Pixverse-C1/ref',
    prices: [{ resolution: '720p', cost: 0.05 }, { resolution: '1080p', cost: 0.09 }],
    durationMax: 8, durationOptions: ['5', '8'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'HappyHorse-1.1 (MachGen)', category: 'HappyHorse', unit: 's', provider: 'machgen',
    t2vId: 'machgen/HappyHorse-1.1/t2v', i2vId: 'machgen/HappyHorse-1.1/i2v', refId: 'machgen/HappyHorse-1.1/ref',
    prices: [{ resolution: '720p', cost: 0.035 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16'] },
  { name: 'HappyHorse-1.0 (MachGen)', category: 'HappyHorse', unit: 's', provider: 'machgen',
    t2vId: 'machgen/HappyHorse-1.0/t2v', i2vId: 'machgen/HappyHorse-1.0/i2v', refId: 'machgen/HappyHorse-1.0/ref',
    prices: [{ resolution: '720p', cost: 0.025 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16'] },
  { name: 'Grok-Imagine-Video (MachGen)', category: 'xAI', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Grok-Imagine-Video/t2v',
    prices: [{ resolution: '720p', cost: 0.05 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Grok-Imagine-Video-1.5 (MachGen)', category: 'xAI', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Grok-Imagine-Video-1.5/i2v', i2vId: 'machgen/Grok-Imagine-Video-1.5/i2v',
    prices: [{ resolution: '720p', cost: 0.06 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Topaz-Video-Precision (MachGen)', category: 'Topaz', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Topaz-Video-Precision/upscale',
    upscaleEngines: ['proteus', 'artemis-hq', 'artemis-mq', 'artemis-lq', 'gaia-hq', 'gaia-cg'],
    // Video upscalers: one source video, billed by its length
    supportsVideoRef: true,
    maxVideoRefs: 1,
    durationFromInputVideo: true,
    prices: [{ resolution: '4K', cost: 0.05 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['4K'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Topaz-Video-Precision-Animation (MachGen)', category: 'Topaz', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Topaz-Video-Precision-Animation/upscale',
    upscaleEngines: ['gaia-2'],
    // Video upscalers: one source video, billed by its length
    supportsVideoRef: true,
    maxVideoRefs: 1,
    durationFromInputVideo: true,
    prices: [{ resolution: '4K', cost: 0.05 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['4K'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Topaz-Video-Generative (MachGen)', category: 'Topaz', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Topaz-Video-Generative/upscale',
    upscaleEngines: ['starlight-hq', 'starlight-precise-2-5', 'starlight-mini', 'starlight-sharp'],
    // Video upscalers: one source video, billed by its length
    supportsVideoRef: true,
    maxVideoRefs: 1,
    durationFromInputVideo: true,
    prices: [{ resolution: '4K', cost: 0.06 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['4K'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Topaz-Video-Generative-Fast (MachGen)', category: 'Topaz', unit: 's', provider: 'machgen',
    t2vId: 'machgen/Topaz-Video-Generative-Fast/upscale',
    upscaleEngines: ['starlight-fast-2'],
    // Video upscalers: one source video, billed by its length
    supportsVideoRef: true,
    maxVideoRefs: 1,
    durationFromInputVideo: true,
    prices: [{ resolution: '4K', cost: 0.04 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['4K'],
    aspectRatios: ['16:9', '9:16', '1:1'] },

  // Missing KIE video models (Sora 2 removed: OpenAI shut down the Videos API on 2026-09-24)
  { name: 'Runway Gen-4.5 (KIE)', category: 'Runway', unit: 's', provider: 'kie',
    t2vId: 'runway-gen-4-5', i2vId: 'runway-gen-4-5',
    prices: [{ resolution: '720p', cost: 0.10 }, { resolution: '1080p', cost: 0.15 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Veo 3.1 (KIE)', category: 'Google', unit: 's', provider: 'kie',
    t2vId: 'veo-3-1', i2vId: 'veo-3-1',
    prices: [{ resolution: '720p', cost: 0.15 }, { resolution: '1080p', cost: 0.20 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },

  // Missing Replicate video models
  { name: 'Runway Gen-4.5 (Replicate)', category: 'Runway', unit: 's', provider: 'replicate',
    t2vId: 'runway/gen-4.5', i2vId: 'runway/gen-4.5',
    prices: [{ resolution: '720p', cost: 0.10 }, { resolution: '1080p', cost: 0.15 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Veo 3.1 (Replicate)', category: 'Google', unit: 's', provider: 'replicate',
    t2vId: 'google/veo-3.1', i2vId: 'google/veo-3.1',
    prices: [{ resolution: '720p', cost: 0.15 }, { resolution: '1080p', cost: 0.20 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // kwaivgi/kling-v3-video (the old kling-ai/kling-video-3.0 id is aliased in the main process).
  // mode standard = 720p, pro = 1080p, 4k; audio raises the rate by half. Kling 1.5 Pro removed:
  // its Replicate model answers 404.
  { name: 'Kling 3.0 (Replicate)', category: 'Kling', unit: 's', provider: 'replicate',
    t2vId: 'kwaivgi/kling-v3-video', i2vId: 'kwaivgi/kling-v3-video', fflfId: 'kwaivgi/kling-v3-video',
    prices: [
      { resolution: '720p', cost: 0.168 }, { resolution: '720p-audio', cost: 0.252 },
      { resolution: '1080p', cost: 0.224 }, { resolution: '1080p-audio', cost: 0.336 },
      { resolution: '4K', cost: 0.42 },
    ],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['720p', '1080p', '4K'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // Kling 4.0 (Replicate): FF/LF → keyframes (other images become middle keyframes); 2+ images or a
  // video → references; one image → start frame. With video input $0.094/$0.141 on output + max(in, out)
  { name: 'Kling 4.0 (Replicate)', category: 'Kling', unit: 's', provider: 'replicate',
    t2vId: 'kwaivgi/kling-v4.0', i2vId: 'kwaivgi/kling-v4.0', fflfId: 'kwaivgi/kling-v4.0', refId: 'kwaivgi/kling-v4.0',
    prices: [{ resolution: '1080p', cost: 0.235, costWithVideoInput: 0.141 }, { resolution: '720p', cost: 0.157, costWithVideoInput: 0.094 }],
    durationMax: 30, durationOptions: secondsRange(3, 30), resolutions: ['1080p', '720p'],
    supportsVideoRef: true, maxVideoRefs: 5,
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'] },
  // Kling 4.5 Preview (Replicate, 2026-12-19): start frame + optional end frame (@image_1 / @image_2)
  // or text. No draft-to-final step on Replicate
  { name: 'Kling 4.5 Preview (Replicate)', category: 'Kling', unit: 's', provider: 'replicate',
    t2vId: 'kwaivgi/kling-v4.5-preview', i2vId: 'kwaivgi/kling-v4.5-preview', fflfId: 'kwaivgi/kling-v4.5-preview',
    prices: [{ resolution: '1080p', cost: 0.197 }, { resolution: '480p', cost: 0.049 }],
    durationMax: 45, durationOptions: secondsRange(3, 45), resolutions: ['1080p', '480p'],
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'] },
  // Seedance 2.6 and 2.6 Flash (Replicate, 2026-12-19; ids prefixed replicate/ so other providers'
  // bytedance/ rules do not catch them). Any image, video or audio → references ([Image1] /
  // [Video1] / [Audio1] in the queue); FF/LF alone → first/last frame; else text. With a reference
  // video the whole OUTPUT bills at the higher rate (input seconds are not billed): see calcVideoCost.
  // 2.6 has no 1080p on Replicate; Flash is the cheap tier (no draft-to-final link)
  { name: 'Seedance 2.6 (Replicate)', category: 'ByteDance', unit: 's', provider: 'replicate',
    t2vId: 'replicate/bytedance/seedance-2.6', i2vId: 'replicate/bytedance/seedance-2.6', fflfId: 'replicate/bytedance/seedance-2.6', refId: 'replicate/bytedance/seedance-2.6',
    prices: [{ resolution: '720p', cost: 0.2527, costWithVideoInput: 1.0584 }, { resolution: '4k', cost: 1.22, costWithVideoInput: 5.08 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'],
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  { name: 'Seedance 2.6 Flash (Replicate)', category: 'ByteDance', unit: 's', provider: 'replicate',
    t2vId: 'replicate/bytedance/seedance-2.6-flash', i2vId: 'replicate/bytedance/seedance-2.6-flash', fflfId: 'replicate/bytedance/seedance-2.6-flash', refId: 'replicate/bytedance/seedance-2.6-flash',
    prices: [{ resolution: '720p', cost: 0.1015, costWithVideoInput: 0.4234 }, { resolution: '1080p', cost: 0.2041, costWithVideoInput: 0.8506 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'],
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  // PixVerse V7 (Replicate, 2026-12): FF → image-to-video; images, videos and audios → references
  // (@image1 / @video1 / @audio1); else text. Billed per output second only; audio free.
  { name: 'PixVerse V7 (Replicate)', category: 'PixVerse', unit: 's', provider: 'replicate',
    t2vId: 'pixverse/pixverse-v7', i2vId: 'pixverse/pixverse-v7', fflfId: 'pixverse/pixverse-v7', refId: 'pixverse/pixverse-v7',
    prices: pixverseV7Prices([0.03556, 0.07112, 0.14223, 0.26667], false),
    ...PIXVERSE_V7_COMMON, aspectRatios: ['auto', ...PIXVERSE_V7_RATIOS] },
  // MiniMax H3 on Replicate (ids prefixed replicate/ so the pages' minimax/ → fal rule does not catch them)
  { name: 'MiniMax H3 Lite (Replicate)', category: 'MiniMax', unit: 's', provider: 'replicate',
    t2vId: 'replicate/minimax/h3-lite', i2vId: 'replicate/minimax/h3-lite', fflfId: 'replicate/minimax/h3-lite', refId: 'replicate/minimax/h3-lite',
    prices: [{ resolution: '768P', cost: 0.02 }, { resolution: '480P', cost: 0.0125 }],
    durationMax: 15, durationOptions: secondsRange(4, 15), resolutions: ['768P', '480P'],
    supportsVideoRef: true, maxVideoRefs: 3, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'MiniMax H3 Highspeed (Replicate)', category: 'MiniMax', unit: 's', provider: 'replicate',
    t2vId: 'replicate/minimax/h3-highspeed', i2vId: 'replicate/minimax/h3-highspeed', fflfId: 'replicate/minimax/h3-highspeed', refId: 'replicate/minimax/h3-highspeed',
    prices: [{ resolution: '768P', cost: 0.03 }],
    durationMax: 15, durationOptions: secondsRange(4, 15), resolutions: ['768P'],
    supportsVideoRef: true, maxVideoRefs: 3, supportsAudioRef: true,
    aspectRatios: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'Veo 3.1 Lite (Replicate)', category: 'Google', unit: 's', provider: 'replicate',
    t2vId: 'google/veo-3.1-lite', i2vId: 'google/veo-3.1-lite', fflfId: 'google/veo-3.1-lite',
    prices: [{ resolution: '720p', cost: 0.05 }, { resolution: '1080p', cost: 0.08 }],
    durationMax: 8, durationOptions: ['4', '6', '8'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16'] },
  // Audio on by default ($0.15/s); without audio $0.10/s
  { name: 'Veo 3.1 Fast (Replicate)', category: 'Google', unit: 's', provider: 'replicate',
    t2vId: 'google/veo-3.1-fast', i2vId: 'google/veo-3.1-fast', fflfId: 'google/veo-3.1-fast',
    prices: [{ resolution: '720p', cost: 0.15 }, { resolution: '1080p', cost: 0.15 }],
    durationMax: 8, durationOptions: ['4', '6', '8'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16'] },
  { name: 'Wan 2.1 Video (Replicate)', category: 'Wan', unit: 's', provider: 'replicate',
    t2vId: 'wan-video/wan-2.1', i2vId: 'wan-video/wan-2.1',
    prices: [{ resolution: '720p', cost: 0.025 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'LTX-Video (Replicate)', category: 'Lightricks', unit: 's', provider: 'replicate',
    t2vId: 'lightricks/ltx-video', i2vId: 'lightricks/ltx-video',
    prices: [{ resolution: '720p', cost: 0.01 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'MiniMax Video-01 (Replicate)', category: 'MiniMax', unit: 's', provider: 'replicate',
    t2vId: 'minimax/video-01', i2vId: 'minimax/video-01',
    prices: [{ resolution: '720p', cost: 0.03 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },

  // Missing fal.ai video models
  { name: 'Veo 3.1 (Fal)', category: 'Google', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/google/veo-3-1', i2vId: 'fal-ai/google/veo-3-1',
    prices: [{ resolution: '720p', cost: 0.15 }, { resolution: '1080p', cost: 0.20 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    falAspectRatios: ['16:9', '9:16', '1:1'] },
  // Kling 4.0 (Fal): same routing as the KIE model (image-to-video takes up to 8 middle keyframes)
  { name: 'Kling 4.0 (Fal)', category: 'Kling', unit: 's', provider: 'fal',
    t2vId: 'kling/v4/text-to-video', i2vId: 'kling/v4/image-to-video',
    fflfId: 'kling/v4/image-to-video', refId: 'kling/v4/reference-to-video',
    // fal.ai/models/kling/v4/reference-to-video: with video refs $0.094 / $0.141 per billable second
    prices: [
      { resolution: '720p', cost: 0.157, costWithVideoInput: 0.094 }, { resolution: '720p-audio', cost: 0.157, costWithVideoInput: 0.094 },
      { resolution: '1080p', cost: 0.235, costWithVideoInput: 0.141 }, { resolution: '1080p-audio', cost: 0.235, costWithVideoInput: 0.141 },
    ],
    durationMax: 30, durationOptions: secondsRange(3, 30), resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 5,
    falAspectRatios: ['16:9', '9:16', '1:1', '21:9'],
    refTags: { image: '@Image%d', video: '@Video%d' } },
  // Kling 4.5 Preview (Fal, 2026-12-14): 3–45 s. FF/LF or one image → image-to-video (start frame,
  // end frame or both, cited as @image_1 / @image_2; no aspect ratio), else text-to-video. 480p is
  // Draft Mode ($0.049/s); turning a draft into 1080p (draft-to-video, $0.197/s) is not integrated
  { name: 'Kling 4.5 Preview (Fal)', category: 'Kling', unit: 's', provider: 'fal',
    t2vId: 'kling/v4.5-preview/text-to-video', i2vId: 'kling/v4.5-preview/image-to-video',
    fflfId: 'kling/v4.5-preview/image-to-video',
    prices: [
      { resolution: '1080p', cost: 0.197 }, { resolution: '1080p-audio', cost: 0.197 },
      { resolution: '480p', cost: 0.049 }, { resolution: '480p-audio', cost: 0.049 },
    ],
    durationMax: 45, durationOptions: secondsRange(3, 45), resolutions: ['1080p', '480p'],
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'auto'] },
  // Kling 4.0 Flash (Fal): 720p, 3–20 s. FF or one image → image-to-video (start frame only, no end
  // frame); 2+ images or a video → reference-to-video. With reference videos $0.063/s on output +
  // max(input, output) seconds (calcVideoCost kling rule)
  { name: 'Kling 4.0 Flash (Fal)', category: 'Kling', unit: 's', provider: 'fal',
    t2vId: 'kling/v4/flash/text-to-video', i2vId: 'kling/v4/flash/image-to-video',
    fflfId: 'kling/v4/flash/image-to-video', refId: 'kling/v4/flash/reference-to-video',
    prices: [{ resolution: '720p', cost: 0.094, costWithVideoInput: 0.063 }, { resolution: '720p-audio', cost: 0.094, costWithVideoInput: 0.063 }],
    durationMax: 20, durationOptions: secondsRange(3, 20), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5,
    falAspectRatios: ['16:9', '9:16', '1:1', '21:9'],
    refTags: { image: '@Image%d', video: '@Video%d' } },
  // Edits the first video (@Video1) with optional image/video references; billed $0.063/s on output + max(input, output)
  { name: 'Kling 4.0 Flash Edit (Fal)', category: 'Kling', unit: 's', provider: 'fal',
    t2vId: 'kling/v4/flash/video-to-video', i2vId: 'kling/v4/flash/video-to-video', refId: 'kling/v4/flash/video-to-video',
    prices: [{ resolution: '720p', cost: 0.063, costWithVideoInput: 0.063 }, { resolution: '720p-audio', cost: 0.063, costWithVideoInput: 0.063 }],
    resolutions: ['720p'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 5,
    refTags: { image: '@Image%d', video: '@Video%d' } },
  // Re-lights a source video (≤15 s) to match a lighting-sphere image (first image / first frame); billed on source length
  { name: 'MiniMax H3 Max Relight (Fal)', category: 'MiniMax', unit: 's', provider: 'fal',
    t2vId: 'minimax/h3-max/relight', i2vId: 'minimax/h3-max/relight', refId: 'minimax/h3-max/relight',
    prices: [{ resolution: '768P', cost: 0.08 }, { resolution: '480P', cost: 0.05 }, { resolution: '1080P', cost: 0.16 }, { resolution: '2K', cost: 0.32 }],
    durationMax: 15, resolutions: ['768P', '480P', '1080P', '2K'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 1,
    falAspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] },
  // Sync-3: video + audio → lipsync; image + audio → talking video (the queue picks the endpoint)
  { name: 'Sync-3 Lipsync (Fal)', category: 'Sync', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/sync-lipsync/v3', i2vId: 'fal-ai/sync-lipsync/v3/image-to-video', refId: 'fal-ai/sync-lipsync/v3',
    prices: [{ resolution: 'video', cost: 0.1333 }],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true, durationFromInputVideo: true },
  // VEED Fabric 2.0: portrait + audio up to 5 min → talking video, 720p, no prompt
  { name: 'VEED Fabric 2.0 (Fal)', category: 'VEED', unit: 's', provider: 'fal',
    t2vId: 'veed/fabric-2.0', i2vId: 'veed/fabric-2.0',
    prices: [{ resolution: '720p', cost: 0.10 }],
    durationMax: 300, resolutions: ['720p'],
    supportsAudioRef: true, durationFromAudio: true },
  // Mirelo SFX 2.1: the same clip back with sound effects matched to the picture; the prompt is optional
  { name: 'Mirelo SFX 2.1 (Fal)', category: 'Mirelo', unit: 's', provider: 'fal',
    t2vId: 'mirelo-ai/sfx2.1/video-to-video', refId: 'mirelo-ai/sfx2.1/video-to-video',
    prices: [{ resolution: 'video', cost: 0.02 }],
    supportsVideoRef: true, maxVideoRefs: 1, durationFromInputVideo: true },
  { name: 'Mirelo SFX 2.1 Mono (Fal)', category: 'Mirelo', unit: 's', provider: 'fal',
    t2vId: 'mirelo-ai/sfx2.1/video-to-video/mono', refId: 'mirelo-ai/sfx2.1/video-to-video/mono',
    prices: [{ resolution: 'video', cost: 0.015 }],
    supportsVideoRef: true, maxVideoRefs: 1, durationFromInputVideo: true },
  // FLUX Video Upscaler V2: up to 60 s and 50 MB. Plain = precise (faithful, up to ×3), Creative adds
  // detail (up to ×5); the queue works out the factor from the source
  { name: 'FLUX Video Upscaler V2 (Fal)', category: 'Black Forest Labs', unit: 's', provider: 'fal',
    t2vId: 'blackforestlabs/flux-video-upscale', refId: 'blackforestlabs/flux-video-upscale',
    prices: [
      { resolution: '1080p', cost: 0.084 }, { resolution: '2K', cost: 0.15 }, { resolution: '4K', cost: 0.33 },
      { resolution: '1080p Creative', cost: 0.12 }, { resolution: '2K Creative', cost: 0.21 }, { resolution: '4K Creative', cost: 0.474 },
    ],
    durationMax: 60, resolutions: ['1080p', '2K', '4K', '1080p Creative', '2K Creative', '4K Creative'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 1 },
  // Same model on Replicate, billed per output megapixel-second: $0.035 precise / $0.05 creative
  // (1 MP = 1024 × 1024), priced here for 16:9 frames. Also takes a source already at the target (×1)
  { name: 'FLUX Video Upscaler V2 (Replicate)', category: 'Black Forest Labs', unit: 's', provider: 'replicate',
    t2vId: 'black-forest-labs/flux-video-upscale-v2', i2vId: 'black-forest-labs/flux-video-upscale-v2',
    prices: [
      { resolution: '1080p', cost: 0.0692 }, { resolution: '2K', cost: 0.1230 }, { resolution: '4K', cost: 0.2769 },
      { resolution: '1080p Creative', cost: 0.0989 }, { resolution: '2K Creative', cost: 0.1758 }, { resolution: '4K Creative', cost: 0.3955 },
    ],
    durationMax: 60, resolutions: ['1080p', '2K', '4K', '1080p Creative', '2K Creative', '4K Creative'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 1 },
  // Per second at ≤30 fps (above 30 fps ×2); standard tier
  { name: 'ByteDance Video Upscaler (Fal)', category: 'ByteDance', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/bytedance-upscaler/upscale/video', i2vId: 'fal-ai/bytedance-upscaler/upscale/video',
    prices: [{ resolution: '1080p', cost: 0.0072 }, { resolution: '2K', cost: 0.0144 }, { resolution: '4K', cost: 0.0288 }],
    resolutions: ['1080p', '2K', '4K'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 1 },
  // Kandinsky Video SR 2.0: ×2 / ×2.25 / ×4, resampled to 24 fps, trimmed to 15 s, audio kept.
  // $0.0003 per output megapixel-frame; estimated here for a 720p source (a 1080p source costs 2.25× more)
  { name: 'Kandinsky Video SR 2.0 (Fal)', category: 'Kandinsky', unit: 's', provider: 'fal',
    t2vId: 'kandinsky/video-sr/v2', i2vId: 'kandinsky/video-sr/v2',
    prices: [{ resolution: '2x', cost: 0.0265 }, { resolution: '2.25x', cost: 0.0336 }, { resolution: '4x', cost: 0.1062 }],
    durationMax: 15, resolutions: ['2x', '2.25x', '4x'], durationFromInputVideo: true,
    supportsVideoRef: true, maxVideoRefs: 1 },
  { name: 'Kling 3.0 Video (Fal)', category: 'Kling', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/kling-video/v3/text-to-video', i2vId: 'fal-ai/kling-video/v3/image-to-video',
    prices: [{ resolution: 'std', cost: 0.08 }],
    durationMax: 15, durationOptions: ['5', '10', '15'], resolutions: ['std'],
    falAspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling 2.5 Turbo Video (Fal)', category: 'Kling', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/kling-video/v2.5/turbo', i2vId: 'fal-ai/kling-video/v2.5/turbo',
    prices: [{ resolution: 'std', cost: 0.05 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['std'],
    falAspectRatios: ['16:9', '9:16', '1:1'] },
  // Wan 3.0 on fal: start frame (+ optional end frame) → image-to-video, else text-to-video
  { name: 'Wan 3.0 Video (Fal)', category: 'Wan', unit: 's', provider: 'fal',
    t2vId: 'alibaba/wan-3.0/text-to-video', i2vId: 'alibaba/wan-3.0/image-to-video',
    fflfId: 'alibaba/wan-3.0/image-to-video',
    prices: [{ resolution: '480p', cost: 0.05 }, { resolution: '720p', cost: 0.10 }, { resolution: '1080p', cost: 0.20 }],
    durationMax: 30, durationOptions: secondsRange(2, 30), resolutions: ['480p', '720p', '1080p'],
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  // HappyWan / HappyWan Prime (Wan 4.0) on fal: FF/LF → image-to-video; any image, video or audio
  // → reference-to-video (50 images, 10 videos, 10 audios, cited as "Image 1" / "Video 1" /
  // "Audio 1"); else text-to-video. 2–45 s. $0.05 / $0.10 / $0.20 per second, input video seconds
  // billed at the same rate (Prime $0.068 / $0.14 / $0.28, input video at 60 %). 50 % launch promo.
  { name: 'HappyWan (Fal)', category: 'Wan', unit: 's', provider: 'fal',
    t2vId: 'alibaba/happy-wan/text-to-video', i2vId: 'alibaba/happy-wan/reference-to-video',
    fflfId: 'alibaba/happy-wan/image-to-video', refId: 'alibaba/happy-wan/reference-to-video',
    prices: happyWanPrices([0.05, 0.10, 0.20], 1, HAPPYWAN_FAL_PROMO_ACTIVE ? 0.5 : 1),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true, falAspectRatios: HAPPYWAN_RATIOS,
    refTags: { image: 'Image %d', video: 'Video %d', audio: 'Audio %d' } },
  { name: 'HappyWan Prime (Fal)', category: 'Wan', unit: 's', provider: 'fal',
    t2vId: 'alibaba/happy-wan/prime/text-to-video', i2vId: 'alibaba/happy-wan/prime/reference-to-video',
    fflfId: 'alibaba/happy-wan/prime/image-to-video', refId: 'alibaba/happy-wan/prime/reference-to-video',
    prices: happyWanPrices([0.068, 0.14, 0.28], 0.6, HAPPYWAN_FAL_PROMO_ACTIVE ? 0.5 : 1),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true, falAspectRatios: HAPPYWAN_RATIOS,
    refTags: { image: 'Image %d', video: 'Video %d', audio: 'Audio %d' } },
  // Edit: the first video is the source ("Video 1"); the output follows its length. Extend returns
  // only the new segment. Both bill the source seconds too.
  { name: 'HappyWan Edit (Fal)', category: 'Wan', unit: 's', provider: 'fal',
    t2vId: 'alibaba/happy-wan/edit-video', i2vId: 'alibaba/happy-wan/edit-video', refId: 'alibaba/happy-wan/edit-video',
    prices: happyWanPrices([0.05, 0.10, 0.20], 1, HAPPYWAN_FAL_PROMO_ACTIVE ? 0.5 : 1),
    durationFromInputVideo: true, resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true,
    refTags: { image: 'Image %d', video: 'Video %d', audio: 'Audio %d' } },
  { name: 'HappyWan Extend (Fal)', category: 'Wan', unit: 's', provider: 'fal',
    t2vId: 'alibaba/happy-wan/extend-video', i2vId: 'alibaba/happy-wan/extend-video', refId: 'alibaba/happy-wan/extend-video',
    prices: happyWanPrices([0.05, 0.10, 0.20], 1, HAPPYWAN_FAL_PROMO_ACTIVE ? 0.5 : 1),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    refTags: { video: 'Video %d' } },
  { name: 'Wan 2.1 Video (Fal)', category: 'Wan', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/wan/v2.1/text-to-video', i2vId: 'fal-ai/wan/v2.1/image-to-video',
    prices: [{ resolution: '720p', cost: 0.025 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  // US-hosted endpoints. FF/LF → image-to-video; images, videos or audio → reference-to-video
  { name: 'Seedance 2.5 (Fal)', category: 'ByteDance', unit: 's', provider: 'fal',
    t2vId: 'bytedance/seedance-2.5/us/text-to-video', i2vId: 'bytedance/seedance-2.5/us/image-to-video',
    fflfId: 'bytedance/seedance-2.5/us/image-to-video', refId: 'bytedance/seedance-2.5/us/reference-to-video',
    supportsVideoRef: true, supportsAudioRef: true,
    // fal's per-second figures for its token pricing (2026-11-27: $0.0214 / 1K tokens at 480p–720p,
    // $0.0234 at 1080p). With a video reference the whole request bills $0.0128 / $0.0140 per 1K
    // tokens (≈ × 0.598) on input + output seconds
    prices: [
      { resolution: '480p', cost: 0.2205, costWithVideoInput: 0.1319 },
      { resolution: '720p', cost: 0.473, costWithVideoInput: 0.2829 },
      { resolution: '1080p', cost: 1.164, costWithVideoInput: 0.6964 },
    ],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['480p', '720p', '1080p'],
    falAspectRatios: ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4'] },
  // Seedance 2.6 (Fal, 2026-12-18): same routing as Seedance 2.5 (Fal). 720p / 1080p / 4k, no 480p,
  // no draft and no Flash on fal. Token pricing ($0.0226 / $0.0248 / $0.0100 per 1K tokens; with a
  // video reference $0.0136 / $0.0148 / $0.0062 on input + output seconds), shown per second at 16:9
  { name: 'Seedance 2.6 (Fal)', category: 'ByteDance', unit: 's', provider: 'fal',
    t2vId: 'bytedance/seedance-2.6/text-to-video', i2vId: 'bytedance/seedance-2.6/image-to-video',
    fflfId: 'bytedance/seedance-2.6/image-to-video', refId: 'bytedance/seedance-2.6/reference-to-video',
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true,
    prices: [
      { resolution: '720p', cost: 0.4882, costWithVideoInput: 0.2938 },
      { resolution: '1080p', cost: 1.2053, costWithVideoInput: 0.7193 },
      { resolution: '4k', cost: 1.944, costWithVideoInput: 1.2053 },
    ],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p', '1080p', '4k'],
    falAspectRatios: ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4'],
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  // MAGI-2 (Sand AI on fal, 2026-12-09): always 1080p, 4–30 s, $0.10/s, references not billed.
  // FF/LF → image-to-video; images, videos or audios (10 / 5 / 5) → reference-to-video; else text
  { name: 'MAGI-2 (Fal)', category: 'Sand AI', unit: 's', provider: 'fal',
    t2vId: 'sand-ai/magi-2/text-to-video', i2vId: 'sand-ai/magi-2/image-to-video',
    fflfId: 'sand-ai/magi-2/image-to-video', refId: 'sand-ai/magi-2/reference-to-video',
    prices: [{ resolution: '1080p', cost: 0.10 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['1080p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  { name: 'HunyuanVideo (Fal)', category: 'Tencent', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/hunyuan-video', i2vId: 'fal-ai/hunyuan-video',
    prices: [{ resolution: '720p', cost: 0.03 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    falAspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'LTX-Video 2B (Fal)', category: 'Lightricks', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/ltx-video', i2vId: 'fal-ai/ltx-video',
    prices: [{ resolution: '720p', cost: 0.008 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p'],
    falAspectRatios: ['16:9', '9:16', '1:1'] },
  // PixVerse V7 (Fal, 2026-12): FF → image-to-video (follows the frame's ratio); any image, video
  // or audio → reference-to-video (30 / 5 / 5, cited @image1 / @video1 / @audio1); else text.
  // 3–60 s, 480p–2k, audio free; reference videos' seconds are billed at the same rate.
  { name: 'PixVerse V7 (Fal)', category: 'PixVerse', unit: 's', provider: 'fal',
    t2vId: 'pixverse/v7/text-to-video', i2vId: 'pixverse/v7/image-to-video',
    fflfId: 'pixverse/v7/image-to-video', refId: 'pixverse/v7/reference-to-video',
    prices: pixverseV7Prices([0.03552, 0.07104, 0.14208, 0.2664], true),
    ...PIXVERSE_V7_COMMON, falAspectRatios: ['auto', ...PIXVERSE_V7_RATIOS] },
  // Muse Video 2 (Meta on fal, 2026-12-16): 4–30 s, 720p only, audio always on, no draft mode.
  // Any image or audio → reference-to-video (20 / 5, cited @Image1 / @Audio1; a first frame joins
  // as the last image); FF alone → image-to-video (no last frame); else text. $0.08/s; fal's
  // "50% off until Jan 1" banner does not say whether that price already includes it
  { name: 'Muse Video 2 (Fal)', category: 'Meta', unit: 's', provider: 'fal',
    t2vId: 'meta/muse-video-2/text-to-video', i2vId: 'meta/muse-video-2/image-to-video',
    fflfId: 'meta/muse-video-2/image-to-video', refId: 'meta/muse-video-2/reference-to-video',
    prices: [{ resolution: '720p', cost: 0.08 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsAudioRef: true,
    falAspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    refTags: { image: '@Image%d', audio: '@Audio%d' } },
  // Edits up to 5 videos (≥ 4 s each, 30 s in total) by instruction; the output follows the first
  // video's ratio. Bills $0.08 per input second + $0.08 per output second
  { name: 'Muse Video 2 Edit (Fal)', category: 'Meta', unit: 's', provider: 'fal',
    t2vId: 'meta/muse-video-2/video-to-video', i2vId: 'meta/muse-video-2/video-to-video', refId: 'meta/muse-video-2/video-to-video',
    prices: [{ resolution: '720p', cost: 0.08, costWithVideoInput: 0.08 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  // Continues one video (≥ 4 s; only its last 30 s are sent) and returns just the new clip. Same billing
  { name: 'Muse Video 2 Extend (Fal)', category: 'Meta', unit: 's', provider: 'fal',
    t2vId: 'meta/muse-video-2/continue-video', i2vId: 'meta/muse-video-2/continue-video', refId: 'meta/muse-video-2/continue-video',
    prices: [{ resolution: '720p', cost: 0.08, costWithVideoInput: 0.08 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true,
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  { name: 'PixVerse V6 (Fal)', category: 'PixVerse', unit: 's', provider: 'fal',
    t2vId: 'fal-ai/pixverse/v6', i2vId: 'fal-ai/pixverse/v6',
    prices: [{ resolution: '720p', cost: 0.036 }],
    durationMax: 15, durationOptions: ['5', '10', '15'], resolutions: ['720p'],
    falAspectRatios: ['16:9', '9:16', '1:1'] },
  // One model, routed by input: FF/LF and a single image → image-to-video; 2+ images →
  // keyframes-to-video (spread evenly over the clip). Launch promo prices until 2026-11-07,
  // then $0.17/s (720p), $0.29/s (1080p), $0.40/s (2K) and $0.80/s (4K, all upscaled from 720p).
  { name: 'FLUX 3 Max (Fal)', category: 'Flux', unit: 's', provider: 'fal',
    t2vId: 'blackforestlabs/flux-3-max/text-to-video',
    i2vId: 'blackforestlabs/flux-3-max/image-to-video',
    fflfId: 'blackforestlabs/flux-3-max/image-to-video',
    refId: 'blackforestlabs/flux-3-max/keyframes-to-video',
    prices: FLUX3_MAX_PROMO_ACTIVE
      ? [{ resolution: '720p', cost: 0.0425 }, { resolution: '1080p', cost: 0.0725 }]
      : [{ resolution: '720p', cost: 0.17 }, { resolution: '1080p', cost: 0.29 }, { resolution: '2K', cost: 0.40 }, { resolution: '4K', cost: 0.80 }],
    durationMax: 20, durationOptions: secondsRange(5, 20), resolutions: FLUX3_MAX_PROMO_ACTIVE ? ['720p', '1080p'] : ['720p', '1080p', '2K', '4K'],
    falAspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9', '2:1'] },
  // FLUX 3.1 Video (Fal): a first frame or a single image → image-to-video; several images, a video
  // or an audio → reference-to-video (1–8 references, cited as "image 1" / "video 1" / "audio 1").
  // Prices are text / image-to-video; reference-to-video bills $0.13 / $0.23 / $0.30 / $0.44 per s
  { name: 'FLUX 3.1 Video (Fal)', category: 'Flux', unit: 's', provider: 'fal',
    t2vId: 'blackforestlabs/flux-3.1/text-to-video',
    i2vId: 'blackforestlabs/flux-3.1/image-to-video',
    refId: 'blackforestlabs/flux-3.1/reference-to-video',
    supportsVideoRef: true, supportsAudioRef: true,
    prices: [{ resolution: '720p', cost: 0.12 }, { resolution: '1080p', cost: 0.22 }, { resolution: '1440p', cost: 0.28 }, { resolution: '4K', cost: 0.41 }],
    durationMax: 20, durationOptions: secondsRange(5, 20), resolutions: ['720p', '1080p', '1440p', '4K'],
    falAspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9', '2:1', '9:21'] },
  // FLUX 3.1 Video Fast (Fal, 2026-12-10): same inputs and routing as FLUX 3.1 Video. List prices
  // $0.10 / $0.20 / $0.26 / $0.39 per s (reference-to-video $0.11 / $0.21 / $0.28 / $0.42), with the
  // launch discount applied while it lasts
  { name: 'FLUX 3.1 Video Fast (Fal)', category: 'Flux', unit: 's', provider: 'fal',
    t2vId: 'blackforestlabs/flux-3.1/fast/text-to-video',
    i2vId: 'blackforestlabs/flux-3.1/fast/image-to-video',
    refId: 'blackforestlabs/flux-3.1/fast/reference-to-video',
    supportsVideoRef: true, supportsAudioRef: true,
    prices: ([['720p', 0.10], ['1080p', 0.20], ['1440p', 0.26], ['4K', 0.39]] as [string, number][])
      .map(([resolution, cost]) => ({ resolution, cost: Math.round(cost * FLUX31_FAST_VIDEO_FACTOR * 10000) / 10000 })),
    durationMax: 20, durationOptions: secondsRange(5, 20), resolutions: ['720p', '1080p', '1440p', '4K'],
    falAspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9', '2:1', '9:21'] },

  // Higgsfield video models
  { name: 'Wan 3.0 (Higgsfield)', category: 'Wan', unit: 's', provider: 'higgsfield',
    t2vId: 'alibaba/wan-3.0/text-to-video', i2vId: 'alibaba/wan-3.0/image-to-video', refId: 'alibaba/wan-3.0/reference-to-video',
    prices: [{ resolution: '480p', cost: 0.03 }, { resolution: '720p', cost: 0.05 }, { resolution: '1080p', cost: 0.08 }],
    durationMax: 30, durationOptions: ['3', '4', '5', '6', '8', '10', '12', '15', '20', '30'], resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: 'Image%d', video: 'Video%d', audio: 'Audio%d' },
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Wan 3.0 Prime (Higgsfield)', category: 'Wan', unit: 's', provider: 'higgsfield',
    t2vId: 'alibaba/wan-3.0-prime/text-to-video', i2vId: 'alibaba/wan-3.0-prime/image-to-video', refId: 'alibaba/wan-3.0-prime/reference-to-video',
    prices: [{ resolution: '480p', cost: 0.03 }, { resolution: '720p', cost: 0.05 }, { resolution: '1080p', cost: 0.08 }],
    durationMax: 30, durationOptions: ['2', '3', '4', '5', '6', '8', '10', '12', '15', '20', '30'], resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, supportsAudioRef: true,
    refTags: { image: 'Image%d', video: 'Video%d', audio: 'Audio%d' },
    aspectRatios: ['adaptive', '16:9', '4:3', '1:1', '3:4', '9:16'] },
  // docs.higgsfield.ai/docs/models/cinema-studio-4/generate: one endpoint, text-to-video without
  // references and reference-to-video with any (up to 30 images, 10 videos, 10 audio, 50 total).
  // The product formerly listed as "Soul 2.0 Cinema". Price unverified: Higgsfield publishes no
  // API rate; $0.12/s is the console listing from modelos_plataformas_catastro.csv (Jan 2026)
  { name: 'Cinema Studio 4.0 (Higgsfield)', category: 'Higgsfield', unit: 's', provider: 'higgsfield',
    t2vId: 'higgsfield/cinema-studio/4.0', refId: 'higgsfield/cinema-studio/4.0',
    prices: [{ resolution: '480p', cost: 0.12 }, { resolution: '720p', cost: 0.12 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['480p', '720p'],
    supportsVideoRef: true, supportsAudioRef: true,
    maxVideoRefs: 10,
    refTags: { image: '<<<image_%d>>>', video: '<<<video_%d>>>', audio: '<<<audio_%d>>>' },
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'] },
  // Re-skins a source video (motion, camera and timing kept) with 1–8 image references.
  // Billed per second of the source video (min 4 s, trimmed to 30 s), playground rates Oct 2026
  { name: 'Genjutsu Motion Transfer (Higgsfield)', category: 'Higgsfield', unit: 's', provider: 'higgsfield',
    t2vId: 'higgsfield/genjutsu/motion-transfer/v1.0', refId: 'higgsfield/genjutsu/motion-transfer/v1.0',
    supportsVideoRef: true,
    maxVideoRefs: 1,
    durationFromInputVideo: true,
    prices: [{ resolution: '480p', cost: 0.318 }, { resolution: '720p', cost: 0.681 }, { resolution: '1080p', cost: 1.632 }],
    durationMax: 30, resolutions: ['480p', '720p', '1080p'] },
  // Cheaper Genjutsu: uses the first 15 s of the source and keeps its audio. Billed per total
  // second (output + input video, so ~2× the source length), list rates Oct 2026
  { name: 'Genjutsu Light Motion Transfer (Higgsfield)', category: 'Higgsfield', unit: 's', provider: 'higgsfield',
    t2vId: 'higgsfield/genjutsu-light/motion-transfer/v1.0', refId: 'higgsfield/genjutsu-light/motion-transfer/v1.0',
    supportsVideoRef: true,
    maxVideoRefs: 1,
    durationFromInputVideo: true,
    prices: [{ resolution: '480p', cost: 0.05 }, { resolution: '720p', cost: 0.10 }, { resolution: '1080p', cost: 0.20 }],
    durationMax: 15, resolutions: ['480p', '720p', '1080p'] },
  { name: 'MiniMax H3 (Higgsfield)', category: 'MiniMax', unit: 's', provider: 'higgsfield',
    t2vId: 'minimax/h3/text-to-video', i2vId: 'minimax/h3/image-to-video', refId: 'minimax/h3/reference-to-video',
    prices: [{ resolution: '2K', cost: 0.13 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['2K'],
    supportsVideoRef: true, supportsAudioRef: true,
    aspectRatios: ['auto', 'adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] },

  // APIMart video models (https://docs.apimart.ai). Prices: Gold column of apimart.ai/model/<slug>
  // (2026-11-29), per output second; keep in sync with src/main/services/apimart/catalog.ts.
  // Every entry uses one id for all modes: the queue builder picks t2v / frames / references from
  // the attached media (one image alone = first frame, FF/LF toggle = explicit frames).
  // Attached images are references; the FF/LF toggle sends first/last frame (not combinable with
  // video/audio refs). With a reference video: (reference + output seconds) × the -input rate.
  { name: 'Seedance 2.0 (APIMart)', category: 'ByteDance', unit: 's', provider: 'apimart',
    t2vId: 'apimart/seedance-2-0', i2vId: 'apimart/seedance-2-0', fflfId: 'apimart/seedance-2-0', refId: 'apimart/seedance-2-0',
    prices: [
      { resolution: '480p', cost: 0.066, costWithVideoInput: 0.04 },
      { resolution: '720p', cost: 0.142, costWithVideoInput: 0.0858 },
      { resolution: '1080p', cost: 0.3544, costWithVideoInput: 0.2157 },
      { resolution: '4k', cost: 0.722, costWithVideoInput: 0.4443 },
    ],
    durationMax: 15, durationOptions: secondsRange(4, 15), resolutions: ['480p', '720p', '1080p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 3, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'] },
  // Attached images are references (@image1 → @图片1 in the queue); the FF/LF toggle sends
  // first/last frame (forces "adaptive"). Local video/audio refs are uploaded to APIMart.
  { name: 'Seedance 2.5 (APIMart)', category: 'ByteDance', unit: 's', provider: 'apimart',
    t2vId: 'apimart/seedance-2-5', i2vId: 'apimart/seedance-2-5', fflfId: 'apimart/seedance-2-5', refId: 'apimart/seedance-2-5', extendId: 'apimart/seedance-2-5/extend',
    // apimart.ai/model/doubao-seedance-2-5 (2026-11-28), Gold tier (default; Platinum/Diamond ≈ 10%
    // less). With a reference video: (reference + output seconds) × the -input rate
    prices: [
      { resolution: '480p', cost: 0.0961, costWithVideoInput: 0.0576 },
      { resolution: '720p', cost: 0.216, costWithVideoInput: 0.1296 },
      { resolution: '1080p', cost: 0.5346, costWithVideoInput: 0.3192 },
      { resolution: '4k', cost: 0.8609, costWithVideoInput: 0.5277 },
    ],
    // "Draft 480p": a 480p sample billed at the 480p rate; its 1080p or 4K final is generated
    // later from the asset (draft_task_id, valid 3 days). Never auto-selected by the composer.
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: [SEEDANCE_DRAFT_RES, '480p', '720p', '1080p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'],
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  // Seedance 2.6 (APIMart, 2026-12-19): same request and routing as Seedance 2.5, without draft
  // mode or 480p. apimart.ai/model/doubao-seedance-2-6, Gold tier (= list); pre-charge estimates,
  // the task settles by output tokens. With a reference video: (reference + output) × the -input rate
  { name: 'Seedance 2.6 (APIMart)', category: 'ByteDance', unit: 's', provider: 'apimart',
    t2vId: 'apimart/seedance-2-6', i2vId: 'apimart/seedance-2-6', fflfId: 'apimart/seedance-2-6', refId: 'apimart/seedance-2-6', extendId: 'apimart/seedance-2-6/extend',
    prices: [
      { resolution: '720p', cost: 0.2527, costWithVideoInput: 0.1512 },
      { resolution: '1080p', cost: 0.6221, costWithVideoInput: 0.3742 },
      { resolution: '4k', cost: 1.0109, costWithVideoInput: 0.6221 },
    ],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p', '1080p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'],
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  // Seedance 2.6 Flash (APIMart, 2026-12-26): same request and routing as Seedance 2.6, with 480p and
  // without 4K; up to 10 images, 5 videos and 5 audios. apimart.ai/model/seedance-2-6-flash, Gold tier
  { name: 'Seedance 2.6 Flash (APIMart)', category: 'ByteDance', unit: 's', provider: 'apimart',
    t2vId: 'apimart/seedance-2-6-flash', i2vId: 'apimart/seedance-2-6-flash', fflfId: 'apimart/seedance-2-6-flash', refId: 'apimart/seedance-2-6-flash', extendId: 'apimart/seedance-2-6-flash/extend',
    prices: [
      { resolution: '480p', cost: 0.0399, costWithVideoInput: 0.0246 },
      { resolution: '720p', cost: 0.0812, costWithVideoInput: 0.0484 },
      { resolution: '1080p', cost: 0.1633, costWithVideoInput: 0.0972 },
    ],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'],
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  // Kling 4.5 Preview (APIMart, 2026-12-19): 3–45 s, audio always on, prompt required in every
  // mode. FF/LF (or one image) → first / first + last frame; no references. Gold tier; no
  // draft-to-final step on APIMart
  { name: 'Kling 4.5 Preview (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v4.5-preview', i2vId: 'apimart/kling-v4.5-preview', fflfId: 'apimart/kling-v4.5-preview',
    prices: [{ resolution: '1080p', cost: 0.1985 }, { resolution: '480p', cost: 0.0529 }],
    durationMax: 45, durationOptions: secondsRange(3, 45), resolutions: ['1080p', '480p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  // Muse Video 2.0 Ext (APIMart, 2026-12-19): an "Ext" channel of Meta's Muse Video 2, 4–30 s,
  // 720p, $0.012/s (Gold) in every mode. Attached images, videos and audios are references
  // (@Image1 / @Video1 / @Audio1, 10 attachments in total); the FF/LF toggle sends first / last frame
  { name: 'Muse Video 2 Ext (APIMart)', category: 'Meta', unit: 's', provider: 'apimart',
    t2vId: 'apimart/muse-video-2-ext', i2vId: 'apimart/muse-video-2-ext', fflfId: 'apimart/muse-video-2-ext', refId: 'apimart/muse-video-2-ext', extendId: 'apimart/muse-video-2-ext/extend',
    prices: [{ resolution: '720p', cost: 0.012 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'],
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  // Edits the attached source video by instruction
  { name: 'Muse Video 2 Ext Edit (APIMart)', category: 'Meta', unit: 's', provider: 'apimart',
    t2vId: 'apimart/muse-video-2-ext/edit', i2vId: 'apimart/muse-video-2-ext/edit', refId: 'apimart/muse-video-2-ext/edit',
    prices: [{ resolution: '720p', cost: 0.012 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  // MAGI-2 (Sand AI): always 1080p, 4-30 s, $0.08/s in every mode (audio on or off). Attached
  // images are references; the FF/LF toggle is image-to-video and cannot be mixed with references.
  { name: 'MAGI-2 (APIMart)', category: 'Sand AI', unit: 's', provider: 'apimart',
    t2vId: 'apimart/magi-2', i2vId: 'apimart/magi-2', fflfId: 'apimart/magi-2', refId: 'apimart/magi-2',
    prices: [{ resolution: '1080p', cost: 0.08 }],
    durationMax: 30, durationOptions: secondsRange(4, 30), resolutions: ['1080p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
  // Hailuo 2.3: optional first frame, no aspect ratio (16:9), 10 s only at 768p
  { name: 'MiniMax-Hailuo-2.3 (APIMart)', category: 'MiniMax', unit: 's', provider: 'apimart',
    t2vId: 'apimart/minimax-hailuo-2.3', i2vId: 'apimart/minimax-hailuo-2.3',
    prices: [{ resolution: '768p', cost: 0.0488 }, { resolution: '1080p', cost: 0.072 }],
    durationMax: 10, durationOptions: ['6', '10'], resolutions: ['768p', '1080p'],
    aspectRatios: ['16:9'] },
  { name: 'MiniMax H3 (APIMart)', category: 'MiniMax', unit: 's', provider: 'apimart',
    t2vId: 'apimart/minimax-h3', i2vId: 'apimart/minimax-h3', fflfId: 'apimart/minimax-h3', refId: 'apimart/minimax-h3',
    prices: [{ resolution: '768p', cost: 0.0571, costWithVideoInput: 0.0571 }, { resolution: '2K', cost: 0.0914, costWithVideoInput: 0.0914 }],
    durationMax: 15, durationOptions: secondsRange(4, 15), resolutions: ['768p', '2K'],
    supportsVideoRef: true, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'] },
  // FLUX 3 Video: images are keyframes in order (1 = first frame, 2 = first + last, more = evenly
  // spaced); one video is continued. Video continuation bills more (0.328 / 0.424 per s, not modeled)
  { name: 'FLUX 3 Video (APIMart)', category: 'Flux', unit: 's', provider: 'apimart',
    t2vId: 'apimart/flux-3-video', i2vId: 'apimart/flux-3-video', fflfId: 'apimart/flux-3-video', extendId: 'apimart/flux-3-video',
    prices: [{ resolution: 'hd', cost: 0.136 }, { resolution: 'fhd', cost: 0.232 }],
    durationMax: 20, durationOptions: secondsRange(5, 20), resolutions: ['hd', 'fhd'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '4:3', '1:1', '3:4', '9:16'] },
  // SkyReels V4 Fast: first/end frame, or Omni references (3 images + 1 video, cited @image1 /
  // @video1; a ref video bills 0.12 / 0.16 / 0.40 per s, not modeled). Never both.
  { name: 'SkyReels V4 Fast (APIMart)', category: 'SkyReels', unit: 's', provider: 'apimart',
    t2vId: 'apimart/skyreels-v4', i2vId: 'apimart/skyreels-v4', fflfId: 'apimart/skyreels-v4', refId: 'apimart/skyreels-v4',
    prices: [{ resolution: '480p', cost: 0.064 }, { resolution: '720p', cost: 0.088 }, { resolution: '1080p', cost: 0.22 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '4:3', '1:1', '9:16', '3:4'],
    refTags: { image: '@image%d', video: '@video%d' } },
  // HappyHorse 1.0: first frame (no last frame) or 1-9 reference images
  { name: 'HappyHorse (APIMart)', category: 'Alibaba', unit: 's', provider: 'apimart',
    t2vId: 'apimart/happyhorse-1.0', i2vId: 'apimart/happyhorse-1.0', refId: 'apimart/happyhorse-1.0',
    prices: [{ resolution: '720p', cost: 0.13 }, { resolution: '1080p', cost: 0.23 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  // Wan 3.0: frames or references (10 images, 5 videos, 5 audios; cited @image1 → 图1 in the queue)
  { name: 'Wan 3.0 (APIMart)', category: 'Wan', unit: 's', provider: 'apimart',
    t2vId: 'apimart/wan3.0', i2vId: 'apimart/wan3.0', fflfId: 'apimart/wan3.0', refId: 'apimart/wan3.0',
    prices: [{ resolution: '480p', cost: 0.0329 }, { resolution: '720p', cost: 0.0658 }, { resolution: '1080p', cost: 0.1315 }],
    durationMax: 30, durationOptions: secondsRange(2, 30), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'adaptive'],
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  // HappyWan / HappyWan Prime (Wan 4.0): frames (first, last or both) or references (50 images, 10
  // videos, 10 audios; cited @image1 → 图1 in the queue). Gold-tier rates; input video seconds are
  // billed too (Prime at 60 %). Video/audio refs must be public URLs.
  { name: 'HappyWan (APIMart)', category: 'Wan', unit: 's', provider: 'apimart',
    t2vId: 'apimart/happywan', i2vId: 'apimart/happywan', fflfId: 'apimart/happywan', refId: 'apimart/happywan',
    prices: happyWanPrices([0.0429, 0.0857, 0.1714]),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true, aspectRatios: HAPPYWAN_RATIOS,
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  { name: 'HappyWan Prime (APIMart)', category: 'Wan', unit: 's', provider: 'apimart',
    t2vId: 'apimart/happywan-prime', i2vId: 'apimart/happywan-prime', fflfId: 'apimart/happywan-prime', refId: 'apimart/happywan-prime',
    prices: happyWanPrices([0.0643, 0.1286, 0.2571], 0.6),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 10, supportsAudioRef: true, aspectRatios: HAPPYWAN_RATIOS,
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  { name: 'HappyWan Edit (APIMart)', category: 'Wan', unit: 's', provider: 'apimart',
    t2vId: 'apimart/happywan/edit', i2vId: 'apimart/happywan/edit', refId: 'apimart/happywan/edit',
    prices: happyWanPrices([0.0429, 0.0857, 0.1714]),
    durationFromInputVideo: true, resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1, supportsAudioRef: true,
    refTags: { image: '@image%d', video: '@video%d', audio: '@audio%d' } },
  { name: 'HappyWan Extend (APIMart)', category: 'Wan', unit: 's', provider: 'apimart',
    t2vId: 'apimart/happywan/extend', i2vId: 'apimart/happywan/extend', refId: 'apimart/happywan/extend',
    prices: happyWanPrices([0.0429, 0.0857, 0.1714]),
    durationMax: 45, durationOptions: secondsRange(2, 45), resolutions: ['480p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    refTags: { video: '@video%d' } },
  // Wan 2.7: t2v / first (+ last) frame, or references through wan2.7-r2v (5 images + videos;
  // cited as "image 1" / "video 1"). An audio is background music for text-to-video only.
  { name: 'Wan 2.7 (APIMart)', category: 'Wan', unit: 's', provider: 'apimart',
    t2vId: 'apimart/wan2.7', i2vId: 'apimart/wan2.7', fflfId: 'apimart/wan2.7', refId: 'apimart/wan2.7',
    prices: [{ resolution: '720p', cost: 0.0664 }, { resolution: '1080p', cost: 0.1096 }],
    durationMax: 15, durationOptions: secondsRange(2, 15), resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    refTags: { image: '@image%d', video: '@video%d' } },
  // Kling AI official API (https://kling.ai/document-api), prices per second in USD
  // Kling 4.0 needs the Flagship Resource Pack; image refs after the first frame become keyframes
  // Kling 4.0 Flash (Kling AI): 720p, 3-20 s, native audio always on. A first frame or one image →
  // image-to-video; first frame + refs, 2+ images or a video → Omni (cite @image_1 / @video_1).
  // Reference videos must be public URLs (Kling takes no uploads); with one, Omni bills
  // $0.063/s × max(output × 2, input + output)
  { name: 'Kling 4.0 Flash (Kling AI)', category: 'Kling', unit: 's', provider: 'klingai',
    t2vId: 'klingai/kling-4.0-flash', i2vId: 'klingai/kling-4.0-flash', refId: 'klingai/kling-4.0-flash/omni',
    prices: [{ resolution: '720p', cost: 0.094, costWithVideoInput: 0.063 }, { resolution: '720p-audio', cost: 0.094, costWithVideoInput: 0.063 }],
    durationMax: 20, durationOptions: secondsRange(3, 20), resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'],
    refTags: { image: '@image_%d', video: '@video_%d' } },
  { name: 'Kling 4.0 (Kling AI)', category: 'Kling', unit: 's', provider: 'klingai',
    t2vId: 'klingai/kling-4.0', i2vId: 'klingai/kling-4.0', fflfId: 'klingai/kling-4.0',
    // Always generates native audio: same rate with or without the sound switch
    // kling.ai/document-api/pricing (Nov 2026): 1.0 / 1.5 units = $0.157 / $0.235 per second;
    // with an input video (Omni) $0.094 / $0.141, as in kling/catalog.ts
    prices: [
      { resolution: '720p', cost: 0.157, costWithVideoInput: 0.094 }, { resolution: '720p-audio', cost: 0.157, costWithVideoInput: 0.094 },
      { resolution: '1080p', cost: 0.235, costWithVideoInput: 0.141 }, { resolution: '1080p-audio', cost: 0.235, costWithVideoInput: 0.141 },
    ],
    durationMax: 30, durationOptions: secondsRange(3, 30), resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'] },
  { name: 'Kling 3.0 (Kling AI)', category: 'Kling', unit: 's', provider: 'klingai',
    t2vId: 'klingai/kling-3.0', i2vId: 'klingai/kling-3.0', fflfId: 'klingai/kling-3.0',
    prices: [{ resolution: '720p', cost: 0.084 }, { resolution: '720p-audio', cost: 0.126 }, { resolution: '1080p', cost: 0.112 }, { resolution: '1080p-audio', cost: 0.168 }, { resolution: '4k', cost: 0.42 }],
    durationMax: 15, durationOptions: ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'], resolutions: ['720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling 3.0 Turbo (Kling AI)', category: 'Kling', unit: 's', provider: 'klingai',
    t2vId: 'klingai/kling-3.0-turbo', i2vId: 'klingai/kling-3.0-turbo',
    // Always generates native audio: same rate with or without the sound switch
    prices: [{ resolution: '720p', cost: 0.112 }, { resolution: '720p-audio', cost: 0.112 }, { resolution: '1080p', cost: 0.14 }, { resolution: '1080p-audio', cost: 0.14 }],
    durationMax: 15, durationOptions: ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // APIMart Kling classic: `mode` std = 720p, pro = 1080p, 4k. '-audio' rows apply with the
  // sound switch on (2.6: audio only at 1080p and never with a last frame)
  { name: 'Kling 2.6 (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v2-6', i2vId: 'apimart/kling-v2-6', fflfId: 'apimart/kling-v2-6',
    prices: [{ resolution: '720p', cost: 0.0368 }, { resolution: '1080p', cost: 0.0625 }, { resolution: '1080p-audio', cost: 0.125 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  { name: 'Kling v3 (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v3', i2vId: 'apimart/kling-v3', fflfId: 'apimart/kling-v3',
    prices: [
      { resolution: '720p', cost: 0.0672 }, { resolution: '720p-audio', cost: 0.1008 },
      { resolution: '1080p', cost: 0.0896 }, { resolution: '1080p-audio', cost: 0.1344 },
      { resolution: '4k', cost: 0.4286 }, { resolution: '4k-audio', cost: 0.4286 },
    ],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // First frame only (no last frame or references); aspect ratio applies to text-to-video
  { name: 'Kling 3.0 Turbo (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-3.0-turbo', i2vId: 'apimart/kling-3.0-turbo',
    prices: [{ resolution: '720p', cost: 0.1144 }, { resolution: '1080p', cost: 0.1432 }],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'] },
  // Omni / O1: references cited @image1 (→ <<<image_1>>> in the queue), first/last frame, one
  // reference video (bills 0.1008 / 0.1344 per s at 720p / 1080p, not modeled)
  { name: 'Kling v3 Omni (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v3-omni', i2vId: 'apimart/kling-v3-omni', fflfId: 'apimart/kling-v3-omni', refId: 'apimart/kling-v3-omni',
    prices: [
      { resolution: '720p', cost: 0.0672 }, { resolution: '720p-audio', cost: 0.0896 },
      { resolution: '1080p', cost: 0.0896 }, { resolution: '1080p-audio', cost: 0.112 },
      { resolution: '4k', cost: 0.4286 }, { resolution: '4k-audio', cost: 0.4286 },
    ],
    durationMax: 15, durationOptions: secondsRange(3, 15), resolutions: ['720p', '1080p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '9:16', '1:1'],
    refTags: { image: '@image%d' } },
  { name: 'Kling Video O1 (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-video-o1', i2vId: 'apimart/kling-video-o1', fflfId: 'apimart/kling-video-o1', refId: 'apimart/kling-video-o1',
    prices: [{ resolution: '720p', cost: 0.0672 }, { resolution: '1080p', cost: 0.0896 }],
    durationMax: 10, durationOptions: ['5', '10'], resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '9:16', '1:1'],
    refTags: { image: '@image%d' } },
  // Vidu Q3 Pro / Turbo: text, first frame or first + last frame (aspect ratio only without images)
  { name: 'Vidu Q3 Pro (APIMart)', category: 'Vidu', unit: 's', provider: 'apimart',
    t2vId: 'apimart/vidu-q3-pro', i2vId: 'apimart/vidu-q3-pro', fflfId: 'apimart/vidu-q3-pro',
    prices: [{ resolution: '540p', cost: 0.056 }, { resolution: '720p', cost: 0.12 }, { resolution: '1080p', cost: 0.128 }],
    durationMax: 16, durationOptions: secondsRange(1, 16), resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '4:3', '3:4', '1:1'] },
  { name: 'Vidu Q3 Turbo (APIMart)', category: 'Vidu', unit: 's', provider: 'apimart',
    t2vId: 'apimart/vidu-q3-turbo', i2vId: 'apimart/vidu-q3-turbo', fflfId: 'apimart/vidu-q3-turbo',
    prices: [{ resolution: '540p', cost: 0.032 }, { resolution: '720p', cost: 0.048 }, { resolution: '1080p', cost: 0.056 }],
    durationMax: 16, durationOptions: secondsRange(1, 16), resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '4:3', '3:4', '1:1'] },
  // Vidu Q3 (viduq3): reference-to-video only, 1-7 images required
  { name: 'Vidu Q3 Referencias (APIMart)', category: 'Vidu', unit: 's', provider: 'apimart',
    t2vId: 'apimart/vidu-q3', i2vId: 'apimart/vidu-q3', refId: 'apimart/vidu-q3',
    prices: [{ resolution: '540p', cost: 0.04 }, { resolution: '720p', cost: 0.08 }, { resolution: '1080p', cost: 0.1 }],
    durationMax: 16, durationOptions: secondsRange(3, 16), resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '4:3', '3:4', '1:1'] },
  // Grok Imagine (official channel): 480p / 720p; an attached video is edited (prompt only)
  { name: 'Grok Imagine Video (APIMart)', category: 'xAI', unit: 's', provider: 'apimart',
    t2vId: 'apimart/grok-imagine-video', i2vId: 'apimart/grok-imagine-video',
    prices: [{ resolution: '480p', cost: 0.04 }, { resolution: '720p', cost: 0.056 }],
    durationMax: 15, durationOptions: secondsRange(1, 15), resolutions: ['480p', '720p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3'] },
  // Pixverse v6: one image = i2v, FF + LF (5 or 8 s), 2-7 images = multi-reference; a video is
  // extended only when it was generated with Pixverse v6 on APIMart (extend_from_task_id)
  { name: 'Pixverse v6 (APIMart)', category: 'Pixverse', unit: 's', provider: 'apimart',
    t2vId: 'apimart/pixverse-v6', i2vId: 'apimart/pixverse-v6', fflfId: 'apimart/pixverse-v6', refId: 'apimart/pixverse-v6', extendId: 'apimart/pixverse-v6',
    prices: [
      { resolution: '360p', cost: 0.016 }, { resolution: '360p-audio', cost: 0.024 },
      { resolution: '540p', cost: 0.024 }, { resolution: '540p-audio', cost: 0.032 },
      { resolution: '720p', cost: 0.032 }, { resolution: '720p-audio', cost: 0.04 },
      { resolution: '1080p', cost: 0.064 }, { resolution: '1080p-audio', cost: 0.08 },
    ],
    durationMax: 15, durationOptions: secondsRange(1, 15), resolutions: ['360p', '540p', '720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '2:3', '3:2', '21:9'] },
  // PixVerse V7 (APIMart, 2026-12): one model; FF → single-image-to-video, images / videos / audios
  // → Fusion (@image1 / @video1 / @audio1), else text. Current "Gold" price, audio free; the docs
  // do not say whether reference videos are billed (assumed: output seconds only).
  { name: 'PixVerse V7 (APIMart)', category: 'Pixverse', unit: 's', provider: 'apimart',
    t2vId: 'apimart/pixverse-v7', i2vId: 'apimart/pixverse-v7', fflfId: 'apimart/pixverse-v7', refId: 'apimart/pixverse-v7',
    prices: pixverseV7Prices([0.0288, 0.0568, 0.1136, 0.2136], false),
    ...PIXVERSE_V7_COMMON, aspectRatios: ['auto', ...PIXVERSE_V7_RATIOS] },
  // Gemini Omni 1.1 Flash Ext: billed per generation by duration (calcVideoCost has the table);
  // 1 image = frame, 1 or 3 = references; a video replaces the duration
  { name: 'Gemini Omni 1.1 Flash Ext (APIMart)', category: 'Google', unit: 's', provider: 'apimart',
    t2vId: 'apimart/gemini-omni-1.1-flash-ext', i2vId: 'apimart/gemini-omni-1.1-flash-ext', refId: 'apimart/gemini-omni-1.1-flash-ext',
    prices: [{ resolution: '360p', cost: 0.0225 }, { resolution: '720p', cost: 0.04 }, { resolution: '1080p', cost: 0.04 }, { resolution: '4k', cost: 0.09 }],
    durationMax: 10, durationOptions: ['4', '6', '8', '10'], resolutions: ['360p', '720p', '1080p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '9:16'] },
  // Gemini Omni 1.1 Flash / Flash Preview: no duration field (10 s clips); a video is edited
  { name: 'Gemini Omni 1.1 Flash (APIMart)', category: 'Google', unit: 's', provider: 'apimart',
    t2vId: 'apimart/gemini-omni-1.1-flash', i2vId: 'apimart/gemini-omni-1.1-flash', fflfId: 'apimart/gemini-omni-1.1-flash', refId: 'apimart/gemini-omni-1.1-flash',
    prices: [{ resolution: '360p', cost: 0.0296 }, { resolution: '720p', cost: 0.088 }, { resolution: '1080p', cost: 0.132 }, { resolution: '4k', cost: 0.264 }],
    durationMax: 10, durationOptions: ['10'], resolutions: ['360p', '720p', '1080p', '4k'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '9:16'] },
  { name: 'Gemini Omni Flash (APIMart)', category: 'Google', unit: 's', provider: 'apimart',
    t2vId: 'apimart/gemini-omni-flash-preview', i2vId: 'apimart/gemini-omni-flash-preview', refId: 'apimart/gemini-omni-flash-preview',
    prices: [{ resolution: '720p', cost: 0.088 }],
    durationMax: 10, durationOptions: ['10'], resolutions: ['720p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    aspectRatios: ['16:9', '9:16'] },
  // APIMart Kling V4: one entry routes t2v / i2v (FF-LF + keyframes) / references by input.
  // Video/audio refs must be public URLs (APIMart only uploads images).
  { name: 'Kling V4 (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v4', i2vId: 'apimart/kling-v4', fflfId: 'apimart/kling-v4', refId: 'apimart/kling-v4',
    prices: [{ resolution: '720p', cost: 0.14, costWithVideoInput: 0.084 }, { resolution: '1080p', cost: 0.21, costWithVideoInput: 0.126 }],
    durationMax: 30, durationOptions: secondsRange(3, 30), resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 5, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '21:9', 'auto'],
    refTags: { image: '@Image%d', video: '@Video%d', audio: '@Audio%d' } },
  // Output follows the source video; billed video-input rate x (output + max(output, input))
  { name: 'Kling V4 Edit (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v4/edit', i2vId: 'apimart/kling-v4/edit', refId: 'apimart/kling-v4/edit',
    prices: [{ resolution: '720p', cost: 0.084, costWithVideoInput: 0.084 }, { resolution: '1080p', cost: 0.126, costWithVideoInput: 0.126 }],
    durationFromInputVideo: true, resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1,
    refTags: { image: '@Image%d', video: '@Video%d' } },
  // Only the new segment is billed, at the standard rate (no costWithVideoInput on purpose)
  { name: 'Kling V4 Extend (APIMart)', category: 'Kling', unit: 's', provider: 'apimart',
    t2vId: 'apimart/kling-v4/extend', i2vId: 'apimart/kling-v4/extend', fflfId: 'apimart/kling-v4/extend',
    prices: [{ resolution: '720p', cost: 0.14 }, { resolution: '1080p', cost: 0.21 }],
    durationMax: 30, durationOptions: secondsRange(3, 30), resolutions: ['720p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 1 },
  { name: 'Vidu Q4 (APIMart)', category: 'Vidu', unit: 's', provider: 'apimart',
    t2vId: 'apimart/viduq4-preview', i2vId: 'apimart/viduq4-preview', refId: 'apimart/viduq4-preview',
    prices: [{ resolution: '540p', cost: 0.0448 }, { resolution: '720p', cost: 0.0912 }, { resolution: '1080p', cost: 0.1024 }, { resolution: '2k', cost: 0.1624 }, { resolution: '4k', cost: 0.3328 }],
    durationMax: 16, durationOptions: secondsRange(3, 16), resolutions: ['540p', '720p', '1080p', '2k', '4k'],
    supportsAudioRef: true, aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'] },
  // '-audio' rows apply with the sound switch on (PromptComposer effectiveResolution)
  { name: 'Veo 3.1 Fast (APIMart)', category: 'Google', unit: 's', provider: 'apimart',
    t2vId: 'apimart/veo3.1-fast-official', i2vId: 'apimart/veo3.1-fast-official', fflfId: 'apimart/veo3.1-fast-official',
    prices: [{ resolution: '720p', cost: 0.064 }, { resolution: '720p-audio', cost: 0.08 }, { resolution: '1080p', cost: 0.08 }, { resolution: '1080p-audio', cost: 0.096 }, { resolution: '4k', cost: 0.20 }, { resolution: '4k-audio', cost: 0.24 }],
    durationMax: 8, durationOptions: ['4', '6', '8'], resolutions: ['720p', '1080p', '4k'], aspectRatios: ['16:9', '9:16'] },
  { name: 'Veo 3.1 Quality (APIMart)', category: 'Google', unit: 's', provider: 'apimart',
    t2vId: 'apimart/veo3.1-quality-official', i2vId: 'apimart/veo3.1-quality-official', fflfId: 'apimart/veo3.1-quality-official',
    prices: [{ resolution: '720p', cost: 0.16 }, { resolution: '720p-audio', cost: 0.32 }, { resolution: '1080p', cost: 0.16 }, { resolution: '1080p-audio', cost: 0.32 }, { resolution: '4k', cost: 0.32 }, { resolution: '4k-audio', cost: 0.48 }],
    durationMax: 8, durationOptions: ['4', '6', '8'], resolutions: ['720p', '1080p', '4k'], aspectRatios: ['16:9', '9:16'] },
  { name: 'MiniMax H3 Max (APIMart)', category: 'MiniMax', unit: 's', provider: 'apimart',
    t2vId: 'apimart/MiniMax-H3-Max', i2vId: 'apimart/MiniMax-H3-Max', fflfId: 'apimart/MiniMax-H3-Max', refId: 'apimart/MiniMax-H3-Max',
    prices: [{ resolution: '480p', cost: 0.0377 }, { resolution: '768p', cost: 0.0571 }, { resolution: '1080p', cost: 0.128 }],
    durationMax: 15, durationOptions: secondsRange(5, 15), resolutions: ['480p', '768p', '1080p'],
    supportsVideoRef: true, maxVideoRefs: 3, supportsAudioRef: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'] },
]

// ─── Audio models ──────────────────────────────────────────────────────────

export const AUDIO_MODELS: ModelPricing[] = [
  { name: 'Eleven v4', category: 'ElevenLabs', unit: 'img', t2aId: 'eleven_v4', kind: 'voice', provider: 'elevenlabs', engine: 'elevenlabs',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  // Eleven v4 Turbo: ~100 ms, $0.04 per 1K characters vs $0.08 for v4 (elevenlabs.io/pricing/api)
  { name: 'Eleven v4 Turbo', category: 'ElevenLabs', unit: 'img', t2aId: 'eleven_v4_turbo', kind: 'voice', provider: 'elevenlabs', engine: 'elevenlabs',
    prices: [{ resolution: 'clip', cost: 0.0075 }] },
  { name: 'ElevenLabs TTS', category: 'ElevenLabs', unit: 'img', t2aId: 'elevenlabs-tts', kind: 'voice', provider: 'elevenlabs', engine: 'elevenlabs',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  // KIE TTS (docs.kie.ai/market): costs are estimates, KIE doesn't publish per-request prices
  { name: 'ElevenLabs Multilingual v2 (KIE)', category: 'ElevenLabs', unit: 'img', t2aId: 'elevenlabs/text-to-speech-multilingual-v2', kind: 'voice', provider: 'kie',
    prices: [{ resolution: 'clip', cost: 0.020 }] },
  { name: 'ElevenLabs Turbo 2.5 (KIE)', category: 'ElevenLabs', unit: 'img', t2aId: 'elevenlabs/text-to-speech-turbo-2-5', kind: 'voice', provider: 'kie',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  { name: 'Gemini 3.1 Flash TTS (KIE)', category: 'Google', unit: 'img', t2aId: 'google/gemini-3-1-flash-tts', kind: 'voice', provider: 'kie',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  { name: 'Gemini 3.8 Flash TTS (KIE)', category: 'Google', unit: 'img', t2aId: 'google/gemini-3-8-flash-tts', kind: 'voice', provider: 'kie',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  { name: 'ElevenLabs Music', category: 'ElevenLabs', unit: 's', t2aId: 'elevenlabs-music', kind: 'music', provider: 'elevenlabs', engine: 'elevenlabs',
    prices: [{ resolution: 'std', cost: 0.004 }],
    durationMax: 600, durationOptions: ['15', '30', '60', '120', '180', '300'] },

  // Missing TTS (Voice) models
  { name: 'Dia TTS (Fal)', category: 'Fal', unit: 'img', t2aId: 'fal-ai/dia-tts', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.030 }] },
  { name: 'Orpheus TTS (Fal)', category: 'Fal', unit: 'img', t2aId: 'fal-ai/orpheus-tts', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.025 }] },
  { name: 'Qwen Audio 3.0 TTS (Fal)', category: 'Qwen', unit: 'img', t2aId: 'fal-ai/qwen-audio-3-tts', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  { name: 'Kokoro TTS (Fal)', category: 'Kokoro', unit: 'img', t2aId: 'fal-ai/kokoro', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.020 }] },
  { name: 'Gemini TTS (Fal)', category: 'Google', unit: 'img', t2aId: 'fal-ai/gemini-tts', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  // fal retired Gemini 3.1 Flash TTS on 2026-12-18 (the old id is aliased in the main process); 3.8 is $0.045 per 1k characters
  { name: 'Gemini 3.8 Flash TTS (Fal)', category: 'Google', unit: 'img', t2aId: 'google/gemini-3.8-flash-tts', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.02 }] },
  // fal moved xAI TTS to xai/tts/v1 ($0.015 per 1k characters); the old id is aliased in the main process
  { name: 'xAI TTS (Fal)', category: 'xAI', unit: 'img', t2aId: 'xai/tts/v1', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  { name: 'ElevenLabs TTS (Fal)', category: 'ElevenLabs', unit: 'img', t2aId: 'fal-ai/elevenlabs/tts', kind: 'voice', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.020 }] },
  { name: 'Gemini 3.1 Flash TTS (Replicate)', category: 'Google', unit: 'img', t2aId: 'google/gemini-3.1-flash-tts', kind: 'voice', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.015 }] },
  { name: 'F5-TTS (Replicate)', category: 'F5', unit: 'img', t2aId: 'f5-tts', kind: 'voice', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.005 }] },
  { name: 'Inworld TTS (Replicate)', category: 'Inworld', unit: 'img', t2aId: 'inworld/inworld-tts', kind: 'voice', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.010 }] },
  { name: 'Kokoro (Replicate)', category: 'Kokoro', unit: 'img', t2aId: 'cjwbw/kokoro', kind: 'voice', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.002 }] },
  { name: 'XTTS v2 (Replicate)', category: 'Coqui', unit: 'img', t2aId: 'lucataco/xtts-v2', kind: 'voice', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.005 }] },
  { name: 'Eleven-v3 (MachGen)', category: 'ElevenLabs', unit: 'img', t2aId: 'machgen/Eleven-v3', kind: 'voice', provider: 'machgen',
    prices: [{ resolution: 'clip', cost: 0.005 }] },
  { name: 'Eleven-SFX-v2 (MachGen)', category: 'ElevenLabs', unit: 'img', t2aId: 'machgen/Eleven-SFX-v2', kind: 'voice', provider: 'machgen',
    prices: [{ resolution: 'clip', cost: 0.005 }] },
  // Seed Audio 1.5 (ByteDance): speech, effects and ambience from one prompt, up to 6 reference
  // audios. Billed per second of output; list prices read 2026-12-10 (docs/MODELOS_NUEVOS_2026-11.md).
  // The video, dubbing and separation modes are reached through the seed_audio_generate MCP tool.
  { name: 'Seed Audio 1.5', category: 'ByteDance', unit: 's', t2aId: 'bytedance/seed-audio-1-5-text-to-audio', kind: 'voice', provider: 'kie', supportsAudioRef: true,
    prices: [{ resolution: 'std', cost: 0.00225 }] },
  { name: 'Seed Audio 1.5 (Fal)', category: 'ByteDance', unit: 's', t2aId: 'bytedance/seed-audio-1.5/text-to-audio', kind: 'voice', provider: 'fal', supportsAudioRef: true,
    prices: [{ resolution: 'std', cost: 0.0025 }] },
  { name: 'Seed Audio 1.5 (APIMart)', category: 'ByteDance', unit: 's', t2aId: 'apimart/seed-audio-1.5', kind: 'voice', provider: 'apimart', supportsAudioRef: true,
    prices: [{ resolution: 'std', cost: 0.0025 }] },
  { name: 'Seed Audio 1.5 (BytePlus)', category: 'ByteDance', unit: 's', t2aId: 'dola-seed-audio-1-5-261128', kind: 'voice', provider: 'byteplusark', supportsAudioRef: true,
    prices: [{ resolution: 'std', cost: 0.0025 }] },

  // Missing Music Generation models
  { name: 'ElevenLabs Music v2.5', category: 'ElevenLabs', unit: 's', t2aId: 'elevenlabs-music-v2-5', kind: 'music', provider: 'elevenlabs', engine: 'elevenlabs',
    prices: [{ resolution: 'std', cost: 0.004 }],
    durationMax: 600, durationOptions: ['15', '30', '60', '120', '180', '300'] },
  // Suno on KIE: older versions are discontinued; the length is chosen by the model. Cost is an estimate
  { name: 'Suno V6 (KIE)', category: 'Suno', unit: 'img', t2aId: 'suno/V6', kind: 'music', provider: 'kie', hideDuration: true, supportsInstrumental: true,
    prices: [{ resolution: 'song', cost: 0.060 }] },
  { name: 'Suno V6 Mini (KIE)', category: 'Suno', unit: 'img', t2aId: 'suno/V6_MINI', kind: 'music', provider: 'kie', hideDuration: true, supportsInstrumental: true,
    prices: [{ resolution: 'song', cost: 0.060 }] },
  { name: 'Suno V6 Wild (KIE)', category: 'Suno', unit: 'img', t2aId: 'suno/V6_WILD', kind: 'music', provider: 'kie', hideDuration: true, supportsInstrumental: true,
    prices: [{ resolution: 'song', cost: 0.060 }] },
  { name: 'MiniMax Music 3 (Fal)', category: 'MiniMax', unit: 'img', t2aId: 'fal-ai/minimax/music-3', kind: 'music', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.030 }] },
  { name: 'MiniMax Music 2.0 (Fal)', category: 'MiniMax', unit: 'img', t2aId: 'fal-ai/minimax-music', kind: 'music', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.020 }] },
  // fal moved CassetteAI and Sonilo to new ids (old ids aliased in the main process); prices for a 30 s clip
  { name: 'CassetteAI (Fal)', category: 'CassetteAI', unit: 'img', t2aId: 'cassetteai/music-generator', kind: 'music', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.01 }] },
  { name: 'Sonilo V1.1 (Fal)', category: 'Sonilo', unit: 'img', t2aId: 'sonilo/v1.1/text-to-music', kind: 'music', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.075 }] },
  // Mirelo SFX 2.1: sound effects and ambience from a prompt, up to 600 s
  { name: 'Mirelo SFX 2.1 (Fal)', category: 'Mirelo', unit: 's', t2aId: 'mirelo-ai/sfx2.1/text-to-audio', kind: 'music', provider: 'fal', durationMax: 600,
    prices: [{ resolution: 'std', cost: 0.02 }] },
  { name: 'Mirelo SFX 2.1 Mono (Fal)', category: 'Mirelo', unit: 's', t2aId: 'mirelo-ai/sfx2.1/text-to-audio/mono', kind: 'music', provider: 'fal', durationMax: 600,
    prices: [{ resolution: 'std', cost: 0.015 }] },
  { name: 'Lyria 3.5 (Fal)', category: 'Google', unit: 'img', t2aId: 'google/lyria-3.5', kind: 'music', provider: 'fal', hideDuration: true,
    prices: [{ resolution: 'clip', cost: 0.10 }] },
  { name: 'Stable Audio Open (Fal)', category: 'Stability', unit: 'img', t2aId: 'fal-ai/stable-audio-open', kind: 'music', provider: 'fal',
    prices: [{ resolution: 'clip', cost: 0.008 }] },
  { name: 'ElevenLabs Music (Fal)', category: 'ElevenLabs', unit: 's', t2aId: 'fal-ai/elevenlabs/music', kind: 'music', provider: 'fal',
    prices: [{ resolution: 'std', cost: 0.004 }],
    durationMax: 300, durationOptions: ['15', '30', '60', '120', '180', '300'] },
  { name: 'Lyria 3 (Replicate)', category: 'Google', unit: 'img', t2aId: 'google/lyria-3', kind: 'music', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.030 }] },
  { name: 'Stable Audio 2.5 (Replicate)', category: 'Stability', unit: 'img', t2aId: 'stability-ai/stable-audio-2.5', kind: 'music', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.020 }] },
  { name: 'Stable Audio Open 1.0 (Replicate)', category: 'Stability', unit: 'img', t2aId: 'stability-ai/stable-audio-open-1.0', kind: 'music', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.005 }] },
  { name: 'MusicGen (Replicate)', category: 'Meta', unit: 'img', t2aId: 'meta/musicgen', kind: 'music', provider: 'replicate',
    prices: [{ resolution: 'clip', cost: 0.010 }] },
  { name: 'Eleven-Music-v2 (MachGen)', category: 'ElevenLabs', unit: 'img', t2aId: 'machgen/Eleven-Music-v2', kind: 'music', provider: 'machgen',
    prices: [{ resolution: 'clip', cost: 0.008 }] },
  // Lyria 3.5 via APIMart Flow Music: one track per request, flat $0.06, 1-240 s
  { name: 'Lyria 3.5 (APIMart)', category: 'Google', unit: 'img', t2aId: 'apimart/flowmusic-lyria-3.5', kind: 'music', provider: 'apimart',
    prices: [{ resolution: 'clip', cost: 0.06 }],
    durationMax: 240, durationOptions: ['30', '60', '120', '180', '240'] },
]

// ─── Speech-to-text (timeline autocaptions) ────────────────────────────────
// Priced per second of audio sent. ElevenLabs Scribe v2: $0.22/h (Oct 2026; plans bill it in
// credits). OpenAI whisper-1: $0.006/min, transcription and translation alike.

export const TRANSCRIPTION_MODELS: ModelPricing[] = [
  { name: 'ElevenLabs Scribe v2', category: 'ElevenLabs', unit: 's', modelId: 'scribe_v2', provider: 'elevenlabs',
    prices: [{ resolution: 'std', cost: 0.22 / 3600 }] },
  { name: 'OpenAI Whisper', category: 'OpenAI', unit: 's', modelId: 'whisper-1', provider: 'openai',
    prices: [{ resolution: 'std', cost: 0.006 / 60 }] },
]

// ─── Cost calculation (single source of truth) ─────────────────────────────

const MODEL_ID_KEYS = ['t2iId', 'i2iId', 'editId', 't2vId', 'i2vId', 'fflfId', 'refId', 'extendId', 't2aId', 'modelId'] as const

/**
 * Catalog entry for a stored model id (or display name). Several providers share ids — e.g.
 * 'minimax/h3/reference-to-video' is the Higgsfield ref endpoint and also the fal entry's t2vId —
 * so a plain first-match `find` silently switches providers. Ties are broken by the provider
 * (persisted on assets), then by the currently selected model, then by catalog order.
 */
export function findModelById(
  models: ModelPricing[],
  id: string | null | undefined,
  opts: { provider?: string | null; preferName?: string | null } = {},
): ModelPricing | undefined {
  if (!id) return undefined
  const lower = id.toLowerCase()
  const matches = models.filter(m =>
    MODEL_ID_KEYS.some(k => m[k] === id) || m.voiceId === id || m.name.toLowerCase() === lower)
  if (matches.length <= 1) return matches[0]
  const providerOf = (m: ModelPricing) => (m.local ? 'local' : (m.provider || 'kie'))
  if (opts.provider) {
    const byProvider = matches.find(m => providerOf(m) === opts.provider)
    if (byProvider) return byProvider
  }
  if (opts.preferName) {
    const current = matches.find(m => m.name === opts.preferName)
    if (current) return current
  }
  return matches[0]
}

/**
 * Provider that generated an asset: the persisted `provider` column first, then the stored
 * payload, then a catalog lookup — only when the model id belongs to a single provider
 * (e.g. 'minimax/h3/reference-to-video' exists on both fal and Higgsfield, so it is not guessed).
 */
export function getAssetProvider(asset: any): ProviderId | null {
  if (!asset) return null
  if (asset.provider) return asset.provider as ProviderId
  try {
    const p = typeof asset.parameters === 'string' ? JSON.parse(asset.parameters || '{}') : (asset.parameters || {})
    if (p?.provider) return p.provider as ProviderId
  } catch {}
  const model = asset.modelUsed
  if (!model || model === 'import' || model === 'upload' || model === 'ref') return null
  const providers = new Set<ProviderId>()
  for (const m of [...IMAGE_MODELS, ...VIDEO_MODELS, ...AUDIO_MODELS]) {
    if (MODEL_ID_KEYS.some(k => m[k] === model)) providers.add(m.local ? 'local' : (m.provider || 'kie'))
  }
  return providers.size === 1 ? [...providers][0] : null
}

export function unitPrice(model: ModelPricing, resolution?: string): number {
  let perUnit = model.prices[0]?.cost || 0
  if (resolution) {
    const entry = model.prices.find(p => p.resolution.toLowerCase() === resolution.toLowerCase())
    if (entry) perUnit = entry.cost
  }
  return perUnit
}

export function calcCost(model: ModelPricing, resolution?: string, duration?: number, batchSize = 1) {
  let perUnit = unitPrice(model, resolution)
  if (model.unit === 's' && duration) perUnit *= duration
  const totalDollars = perUnit * batchSize
  return {
    perUnitCredits: Math.round(perUnit * CREDITS_PER_DOLLAR),
    totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
    perUnitDollars: perUnit,
    totalDollars,
  }
}

export function costCredits(model: ModelPricing, resolution?: string): number {
  return calcCost(model, resolution).totalCredits
}

export interface CostContext {
  resolution?: string
  aspectRatio?: string
  requestedSeconds?: number
  audioRefSeconds?: number
  wordCount?: number
  multiSceneSeconds?: number[]
  imageCount?: number
  inputVideoSeconds?: number
  batchSize?: number
  /** P-Video 2 draft preview */
  draft?: boolean
  /** P-Video 2 Pro generation mode: quality | speed | cost */
  pvMode?: string
  /** Image quality, for models with qualityCostFactors */
  quality?: string
}

// P-Video 2 Pro $/s by resolution and mode (list prices, Oct 2026). With any reference the
// -reference variant runs (no quality mode) and each reference is billed on top.
const P_VIDEO_2_PRO_RATES: Record<string, Record<string, number>> = {
  '480p': { cost: 0.01, speed: 0.02, quality: 0.04 },
  '768p': { cost: 0.025, speed: 0.035, quality: 0.075 },
}
const P_VIDEO_2_PRO_REF_RATES: Record<string, { output: number; video: number; image: number; audio: number }> = {
  'cost-480p': { output: 0.015, video: 0.03, image: 0.005, audio: 0.0015 },
  'cost-768p': { output: 0.025, video: 0.06, image: 0.005, audio: 0.0015 },
  'speed-480p': { output: 0.02, video: 0.04, image: 0.01, audio: 0.0025 },
  'speed-768p': { output: 0.035, video: 0.06, image: 0.01, audio: 0.0025 },
}

/** Pruna P-2 variant of a model id on either provider ('prunaai/…' Replicate, 'pruna/…' official) */
export function pVideo2Variant(id?: string | null): 'p-video-2' | 'p-video-2-pro' | 'p-video-2-pro-reference' | null {
  const name = String(id || '').replace(/^(prunaai|pruna)\//, '')
  return name === 'p-video-2' || name === 'p-video-2-pro' || name === 'p-video-2-pro-reference' ? name : null
}

function calcPVideo2ProCost(ctx: CostContext) {
  const res = ctx.resolution === '480p' ? '480p' : '768p'
  const dur = Math.min(15, Math.max(5, ctx.requestedSeconds || 5))
  const audioSecs = ctx.audioRefSeconds || 0
  const hasRefs = (ctx.imageCount || 0) > 0 || (ctx.inputVideoSeconds || 0) > 0 || audioSecs > 0
  let baseDollars: number
  if (hasRefs) {
    const r = P_VIDEO_2_PRO_REF_RATES[`${ctx.pvMode === 'cost' ? 'cost' : 'speed'}-${res}`]
    // Each reference clip is billed up to the output length + 0.5 s (combined max 15 s)
    const refVideoSecs = Math.min(ctx.inputVideoSeconds || 0, 15, dur + 0.5)
    baseDollars = r.output * dur + r.video * refVideoSecs + r.image * (ctx.imageCount || 0) + r.audio * Math.min(audioSecs, 15)
  } else {
    const mode = ['cost', 'speed', 'quality'].includes(ctx.pvMode || '') ? ctx.pvMode! : 'speed'
    baseDollars = P_VIDEO_2_PRO_RATES[res][mode] * dur
  }
  const totalDollars = baseDollars * (ctx.batchSize || 1)
  return {
    perUnitCredits: Math.round(baseDollars * CREDITS_PER_DOLLAR),
    totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
    perUnitDollars: baseDollars,
    totalDollars,
  }
}

export function getSeedance20Dimensions(resolution: string = '720p', aspectRatio: string = '16:9'): { width: number; height: number } {
  const res = resolution.toLowerCase()
  const ar = aspectRatio.toLowerCase()

  const dims: Record<string, Record<string, { width: number; height: number }>> = {
    '480p': {
      '16:9': { width: 854, height: 480 },
      '4:3': { width: 640, height: 480 },
      '1:1': { width: 480, height: 480 },
      '3:4': { width: 480, height: 640 },
      '9:16': { width: 480, height: 854 },
      '21:9': { width: 1120, height: 480 },
    },
    '720p': {
      '16:9': { width: 1280, height: 720 },
      '4:3': { width: 960, height: 720 },
      '1:1': { width: 720, height: 720 },
      '3:4': { width: 720, height: 960 },
      '9:16': { width: 720, height: 1280 },
      '21:9': { width: 1680, height: 720 },
    },
    '1080p': {
      '16:9': { width: 1920, height: 1080 },
      '4:3': { width: 1440, height: 1080 },
      '1:1': { width: 1080, height: 1080 },
      '3:4': { width: 1080, height: 1440 },
      '9:16': { width: 1080, height: 1920 },
      '21:9': { width: 2520, height: 1080 },
    },
    '4k': {
      '16:9': { width: 3840, height: 2160 },
      '4:3': { width: 2880, height: 2160 },
      '1:1': { width: 2160, height: 2160 },
      '3:4': { width: 2160, height: 2880 },
      '9:16': { width: 2160, height: 3840 },
      '21:9': { width: 5040, height: 2160 },
    },
  }
  return dims[res]?.[ar] || dims['720p']?.['16:9'] || { width: 1280, height: 720 }
}

// The billed duration depends on the model:
// - OmniHuman 1.5 is audio-driven (output length follows the attached audio)
// - P-Video Avatar is audio-driven too; without audio the speech length is
//   estimated from the script (~2.5 words/sec)
// - Kling 3.0 multi-shot bills the sum of all scene durations
export function resolveVideoDuration(model: ModelPricing, ctx: CostContext = {}): number {
  const audio = ctx.audioRefSeconds && ctx.audioRefSeconds > 0 ? ctx.audioRefSeconds : 0
  if (model.t2vId === 'omnihuman-1-5' || model.t2vId === 'omnihuman-2-0' || model.durationFromAudio) return audio
  // P-Video 2 (Replicate or Pruna) with audio bills the audio's length, not the requested duration
  if (pVideo2Variant(model.t2vId) === 'p-video-2' && audio > 0) return audio
  if (model.t2vId === 'pruna/p-video-2-pro-avatar') {
    return audio > 0 ? audio : Math.max(1, Math.round(((ctx.wordCount || 0) / 2.5) * 10) / 10)
  }
  // Gemini Omni 1.2 Flash (KIE) editing bills the input video's length (≤ 15 s), not a duration
  if (model.t2vId === 'google/gemini-omni-flash-1-2' && (ctx.inputVideoSeconds || 0) > 0) {
    return Math.min(15, Math.ceil(ctx.inputVideoSeconds || 0))
  }
  if (model.provider === 'replicate') {
    if (model.t2vId === 'prunaai/p-video-avatar' || model.t2vId === 'prunaai/p-video-2-pro-avatar') {
      return audio > 0 ? audio : Math.max(1, Math.round(((ctx.wordCount || 0) / 2.5) * 10) / 10)
    }
    if (model.t2vId === 'black-forest-labs/flux-video-upscale-v2') return Math.ceil(ctx.inputVideoSeconds || 0)
    return ctx.requestedSeconds || 0
  }
  // Video upscalers process (and bill) the whole source video, rounded up to the second
  // (Motion Transfer trims sources longer than 30 s — Light 15 s — so durationMax caps it there)
  if (model.durationFromInputVideo) {
    const secs = Math.ceil(ctx.inputVideoSeconds || 0)
    if (model.t2vId?.includes('motion-transfer') && model.durationMax) return Math.min(secs, model.durationMax)
    // APIMart Kling V4 Edit trims the source to its first 30 s
    if (model.t2vId === 'apimart/kling-v4/edit') return Math.min(secs, 30)
    // HappyWan Edit: source videos total at most 45 s
    if (isHappyWanModel(model)) return Math.min(secs, 45)
    // Kandinsky Video SR trims the source to 15 s
    if (model.t2vId === 'kandinsky/video-sr/v2') return Math.min(secs, 15)
    // Mirelo SFX generates at most 600 s of sound
    if (model.t2vId?.startsWith('mirelo-ai/')) return Math.min(secs, 600)
    return secs
  }
  if ((model.t2vId?.startsWith('kling-3') || model.t2vId?.startsWith('kling-video/v3') || model.t2vId?.startsWith('klingai/kling-3')) && ctx.multiSceneSeconds && ctx.multiSceneSeconds.length > 0) {
    return ctx.multiSceneSeconds.reduce((s, x) => s + x, 0)
  }
  return ctx.requestedSeconds || 0
}

// Total cost for a video generation, including model-specific surcharges:
// - Wan 3.0 (KIE): Total = Unit Price × (Generated + Input Video Duration)
// - Kling 4.0 (KIE): with a reference video, Video-Input Price × max(Generated × 2, Input + Generated)
// - Gemini Omni 1.1 Flash (KIE):
//   No video: 4s/6s/8s/10s at 360p/720p/1080p = 63/84/105/126 credits ($0.315-$0.630), 4k = 147/168/189/210 credits ($0.735-$1.050)
//   With video: 360p/720p/1080p = 168 credits ($0.840), 4k = 252 credits ($1.260)
// - fal.ai MiniMax H3 / H3 Max: first 5/4 reference images free, +$0.08/$0.02 per extra image
// - KIE MiniMax H3: Total = Unit Price × (Generated + Input Video Duration) + Additional Image Cost
//   (first 5 images free, +$0.02 per extra image; audio input free)
// - Seedance 2.5 (Higgsfield, open.higgsfield.ai 2026-11-27): rate × output seconds. Text/image-to-video
//   $0.1177 / $0.2647 / $0.6518 per second at 480p / 720p / 1080p; reference-to-video (any image,
//   video or audio reference) $0.1387 / $0.3264 / $0.7858.
// - Seedance 2.0 (Higgsfield): Token-metered pricing.
//   Billable video tokens = ceil(generated video seconds × output width × output height × 24 fps / 1024).
//   Per 1,000 video tokens: 480p/720p/1080p $0.014, 4K $0.008.
// - Seedance 2.5 (MachGen): flat rate per output second; with an input video the
//   `costWithVideoInput` rate applies to input + output seconds, at least 5/3 × output, rounded
//   up to whole seconds (machgen.ai/pricing). Draft = 480p.
/** Seedance 2.5 reference-to-video on Higgsfield, $ per output second (open.higgsfield.ai, 2026-11-27) */
const HIGGSFIELD_SEEDANCE25_REF_RATES: Record<string, number> = { '480p': 0.1387, '720p': 0.3264, '1080p': 0.7858 }

export function calcVideoCost(model: ModelPricing, ctx: CostContext = {}) {
  if (ctx.resolution === SEEDANCE_DRAFT_RES) ctx = { ...ctx, resolution: '480p' }

  const inputVideoSecs = ctx.inputVideoSeconds || 0
  const videoInputEntry = inputVideoSecs > 0 && ctx.resolution
    ? model.prices.find(p => p.resolution.toLowerCase() === ctx.resolution!.toLowerCase() && p.costWithVideoInput != null)
    : undefined
  if (videoInputEntry) {
    // Kling 4.0 bills max(output × 2, input + output) seconds
    const outputSecs = resolveVideoDuration(model, ctx)
    const billsMaxInput = ['kling-4.0/', 'klingai/kling-4.0', 'kling/v4/', 'kwaivgi/kling-v4.0', 'apimart/kling-v4'].some(p => model.t2vId?.startsWith(p))
    // APIMart Kling V4 sums the input clips, rounds up and caps them at 30 s
    const inputSecs = model.t2vId?.startsWith('apimart/kling-v4') ? Math.min(30, Math.ceil(inputVideoSecs)) : inputVideoSecs
    const billedInputSecs = billsMaxInput ? Math.max(outputSecs, inputSecs) : inputSecs
    // MachGen: input + output seconds, at least 5/3 × the output, rounded up to whole seconds
    // Replicate Seedance 2.6: a video input only raises the rate; input seconds are not billed
    const outputOnly = !!model.t2vId?.startsWith('replicate/bytedance/seedance-2.6')
    const billedSecs = model.provider === 'machgen' && !model.t2vId?.includes('Muse-Video')
      ? Math.max(Math.ceil(outputSecs + billedInputSecs), Math.ceil(outputSecs * 5 / 3))
      : outputOnly ? outputSecs : outputSecs + billedInputSecs
    const baseDollars = videoInputEntry.costWithVideoInput! * billedSecs
    const totalDollars = baseDollars * (ctx.batchSize || 1)
    return {
      perUnitCredits: Math.round(baseDollars * CREDITS_PER_DOLLAR),
      totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
      perUnitDollars: baseDollars,
      totalDollars,
    }
  }

  if (model.t2vId === 'bytedance/seedance-2.5/text-to-video') {
    // Higgsfield: the queue sends any reference (image, video or audio) to reference-to-video
    const isRef = (ctx.imageCount || 0) > 0 || (ctx.inputVideoSeconds || 0) > 0 || (ctx.audioRefSeconds || 0) > 0
    const res = (ctx.resolution || '720p').toLowerCase()
    const rate = isRef
      ? (HIGGSFIELD_SEEDANCE25_REF_RATES[res] ?? HIGGSFIELD_SEEDANCE25_REF_RATES['720p'])
      : (model.prices.find(p => p.resolution.toLowerCase() === res) ?? model.prices.find(p => p.resolution === '720p'))?.cost ?? 0
    const baseDollars = rate * (ctx.requestedSeconds || 5)
    const totalDollars = baseDollars * (ctx.batchSize || 1)
    return {
      perUnitCredits: Math.round(baseDollars * CREDITS_PER_DOLLAR),
      totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
      perUnitDollars: baseDollars,
      totalDollars,
    }
  }

  if (model.t2vId === 'bytedance/seedance-2.0/text-to-video') {
    const dur = ctx.requestedSeconds || 5
    const { width, height } = getSeedance20Dimensions(ctx.resolution, ctx.aspectRatio)
    const billableTokens = Math.ceil((dur * width * height * 24) / 1024)
    const ratePer1k = ctx.resolution?.toLowerCase() === '4k' ? 0.008 : 0.014
    const baseDollars = (billableTokens / 1000) * ratePer1k
    const totalDollars = baseDollars * (ctx.batchSize || 1)
    return {
      perUnitCredits: Math.round(baseDollars * CREDITS_PER_DOLLAR),
      totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
      perUnitDollars: baseDollars,
      totalDollars,
    }
  }

  if (model.t2vId === 'google/gemini-omni-flash-1-1' || model.t2vId === 'gemini-omni-video') {
    const dur = ctx.requestedSeconds || 6
    const extraSteps = Math.max(0, (dur - 4) / 2)
    const is4k = ctx.resolution?.toLowerCase() === '4k'
    const hasInputVideo = (ctx.inputVideoSeconds || 0) > 0
    let baseDollars = is4k ? 0.735 : 0.315
    if (hasInputVideo) {
      baseDollars = is4k ? 1.260 : 0.840
    } else {
      baseDollars += extraSteps * 0.105
    }
    const totalDollars = baseDollars * (ctx.batchSize || 1)
    return {
      perUnitCredits: Math.round(baseDollars * CREDITS_PER_DOLLAR),
      totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
      perUnitDollars: baseDollars,
      totalDollars,
    }
  }

  if (model.t2vId === 'apimart/gemini-omni-1.1-flash-ext') {
    // APIMart omni-flash-ext: billed per generation by duration; with a video, per source second
    const res = (ctx.resolution || '720p').toLowerCase()
    const tier = res === '360p' ? '360p' : res === '4k' ? '4k' : 'hd'
    const inputSecs = ctx.inputVideoSeconds || 0
    let baseDollars: number
    if (inputSecs > 0) {
      const perSecond: Record<string, number> = { '360p': 0.04, hd: 0.08, '4k': 0.24 }
      baseDollars = perSecond[tier] * inputSecs
    } else {
      const byDuration: Record<string, Record<number, number>> = {
        '360p': { 4: 0.15, 6: 0.175, 8: 0.2, 10: 0.225 },
        hd: { 4: 0.25, 6: 0.3, 8: 0.35, 10: 0.4 },
        '4k': { 4: 0.75, 8: 0.85, 6: 0.8, 10: 0.9 },
      }
      const dur = Number(ctx.requestedSeconds) || 6
      const nearest = [4, 6, 8, 10].reduce((best, d) => (Math.abs(d - dur) < Math.abs(best - dur) ? d : best), 6)
      baseDollars = byDuration[tier][nearest]
    }
    const totalDollars = baseDollars * (ctx.batchSize || 1)
    return {
      perUnitCredits: Math.round(baseDollars * CREDITS_PER_DOLLAR),
      totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
      perUnitDollars: baseDollars,
      totalDollars,
    }
  }

  if (pVideo2Variant(model.t2vId) === 'p-video-2-pro') return calcPVideo2ProCost(ctx)

  const duration = resolveVideoDuration(model, ctx)
  // P-Video 2 draft: 60% of the standard rate ($0.015 / $0.03 per second)
  const draftFactor = (pVideo2Variant(model.t2vId) === 'p-video-2' && ctx.draft ? 0.6 : 1)
    // Token-billed images (GPT Image 2.6): listed at high quality, scaled by the chosen one
    * (ctx.quality && model.qualityCostFactors?.[ctx.quality] || 1)
  const fullBase = calcCost(model, ctx.resolution, duration, ctx.batchSize || 1)
  const base = draftFactor === 1 ? fullBase : {
    perUnitCredits: Math.round(fullBase.perUnitDollars * draftFactor * CREDITS_PER_DOLLAR),
    totalCredits: Math.round(fullBase.totalDollars * draftFactor * CREDITS_PER_DOLLAR),
    perUnitDollars: fullBase.perUnitDollars * draftFactor,
    totalDollars: fullBase.totalDollars * draftFactor,
  }
  const imageCount = ctx.imageCount || 0
  let surcharge = 0
  if (model.provider === 'fal' && model.t2vId?.startsWith('minimax/') && !model.t2vId.includes('text-to-video')) {
    const freeImages = model.t2vId.includes('h3-max') ? 4 : 5
    const extraCost = model.t2vId.includes('h3-max') ? 0.02 : 0.08
    surcharge += Math.max(0, imageCount - freeImages) * extraCost
  }
  if (model.t2vId?.startsWith('minimax-h3/') || model.t2vId?.startsWith('wan/3-0')) {
    if (model.t2vId?.startsWith('minimax-h3/')) {
      surcharge += Math.max(0, imageCount - 5) * 0.02
    }
    // Unit price × input video seconds, per generation
    surcharge += (ctx.inputVideoSeconds || 0) * unitPrice(model, ctx.resolution) * (ctx.batchSize || 1)
  }
  // HappyWan: input video seconds (references, edit / extend source; 45 s at most) at their own rate
  const inputVideoRate = model.prices.find(p => p.resolution.toLowerCase() === (ctx.resolution || '').toLowerCase())?.inputVideoCost
  if (inputVideoRate != null) {
    surcharge += Math.min(45, Math.ceil(ctx.inputVideoSeconds || 0)) * inputVideoRate * (ctx.batchSize || 1)
  }
  if (model.t2vId?.startsWith('higgsfield/genjutsu-light/')) {
    // Genjutsu Light bills output + input video seconds; the input is the same trimmed source,
    // so the input half costs exactly what the output does
    surcharge += base.totalDollars
  }
  if (model.provider === 'higgsfield' && model.t2vId?.startsWith('minimax/h3/')) {
    // MiniMax H3 (Higgsfield) reference-to-video: first 5 reference images free, +$0.08 per extra image
    surcharge += Math.max(0, imageCount - 5) * 0.08
  }
  if (model.t2vId === 'apimart/minimax-h3') {
    // APIMart H3: first 5 reference images included, then $0.0229 each
    surcharge += Math.max(0, imageCount - 5) * 0.0229
  }
  if (model.t2vId === 'apimart/MiniMax-H3-Max') {
    // APIMart H3 Max: first 2 images (frames + refs) free, then $0.0571 each; reference video per source second
    const refVideoRate: Record<string, number> = { '480p': 0.0423, '768p': 0.1109, '1080p': 0.1194 }
    surcharge += Math.max(0, imageCount - 2) * 0.0571
    surcharge += (ctx.inputVideoSeconds || 0) * (refVideoRate[(ctx.resolution || '').toLowerCase()] || 0)
  }
  const totalDollars = base.totalDollars + surcharge
  return {
    ...base,
    totalDollars,
    totalCredits: Math.round(totalDollars * CREDITS_PER_DOLLAR),
  }
}

// ─── LLM / Chat models ───────────────────────────────────────────────────

export const LLM_MODELS: ModelPricing[] = [
  // ─── DeepSeek Native ──────────────────────────────────────────────
  {
    name: 'DeepSeek V3',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek-chat',
    prices: [{ resolution: 'default', cost: 0.002 }],
    provider: 'deepseek',
  },
  {
    name: 'DeepSeek R1',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek-reasoner',
    prices: [{ resolution: 'default', cost: 0.004 }],
    provider: 'deepseek',
  },

  // ─── OpenAI Native ────────────────────────────────────────────────
  {
    name: 'GPT-4o',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'gpt-4o',
    prices: [{ resolution: 'default', cost: 0.005 }],
    provider: 'openai',
  },
  {
    name: 'GPT-4o mini',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'gpt-4o-mini',
    prices: [{ resolution: 'default', cost: 0.001 }],
    provider: 'openai',
  },
  {
    name: 'o3-mini',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'o3-mini',
    prices: [{ resolution: 'default', cost: 0.003 }],
    provider: 'openai',
  },
  {
    name: 'GPT-4.5 Preview',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'gpt-4.5-preview',
    prices: [{ resolution: 'default', cost: 0.075 }],
    provider: 'openai',
  },

  // ─── Anthropic Native ─────────────────────────────────────────────
  {
    name: 'Claude 3.7 Sonnet',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-3-7-sonnet-20250219',
    prices: [{ resolution: 'default', cost: 0.015 }],
    provider: 'anthropic',
  },
  {
    name: 'Claude 3.5 Sonnet',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-3-5-sonnet-20241022',
    prices: [{ resolution: 'default', cost: 0.015 }],
    provider: 'anthropic',
  },
  {
    name: 'Claude 3.5 Haiku',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-3-5-haiku-20241022',
    prices: [{ resolution: 'default', cost: 0.002 }],
    provider: 'anthropic',
  },

  // ─── Google Gemini Native ─────────────────────────────────────────
  {
    name: 'Gemini 2.5 Pro',
    category: 'Google',
    unit: 'img',
    modelId: 'gemini-2.5-pro',
    prices: [{ resolution: 'default', cost: 0.005 }],
    provider: 'gemini',
  },
  {
    name: 'Gemini 2.5 Flash',
    category: 'Google',
    unit: 'img',
    modelId: 'gemini-2.5-flash',
    prices: [{ resolution: 'default', cost: 0.001 }],
    provider: 'gemini',
  },
  {
    name: 'Gemini 2.0 Flash',
    category: 'Google',
    unit: 'img',
    modelId: 'gemini-2.0-flash',
    prices: [{ resolution: 'default', cost: 0.0005 }],
    provider: 'gemini',
  },

  // ─── OpenRouter Top Ranked Models (Leaderboard) ───────────────────
  {
    name: 'DeepSeek V4.1 Flash (OpenRouter)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek/deepseek-v4.1-flash',
    prices: [{ resolution: 'default', cost: 0.0008 }],
    provider: 'openrouter',
  },
  {
    name: 'GLM 5.3 Flash (OpenRouter)',
    category: 'Z-AI',
    unit: 'img',
    modelId: 'z-ai/glm-5.3-flash',
    prices: [{ resolution: 'default', cost: 0.0006 }],
    provider: 'openrouter',
  },
  {
    name: 'Hy4 Preview (OpenRouter)',
    category: 'Tencent',
    unit: 'img',
    modelId: 'tencent/hy4-preview',
    prices: [{ resolution: 'default', cost: 0.001 }],
    provider: 'openrouter',
  },
  {
    name: 'DeepSeek V4 Flash 0731 (OpenRouter)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek/deepseek-v4-flash-0731',
    prices: [{ resolution: 'default', cost: 0.0007 }],
    provider: 'openrouter',
  },
  {
    name: 'GPT-5.6 Luna (OpenRouter)',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'openai/gpt-5.6-luna',
    prices: [{ resolution: 'default', cost: 0.002 }],
    provider: 'openrouter',
  },
  {
    name: 'MiMo-V2.5 (OpenRouter)',
    category: 'Xiaomi',
    unit: 'img',
    modelId: 'xiaomi/mimo-v2.5',
    prices: [{ resolution: 'default', cost: 0.0008 }],
    provider: 'openrouter',
  },
  {
    name: 'Nemotron 3 Ultra [Free] (OpenRouter)',
    category: 'NVIDIA',
    unit: 'img',
    modelId: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    prices: [{ resolution: 'default', cost: 0 }],
    provider: 'openrouter',
  },
  {
    name: 'Hy3 (OpenRouter)',
    category: 'Tencent',
    unit: 'img',
    modelId: 'tencent/hy3',
    prices: [{ resolution: 'default', cost: 0.0008 }],
    provider: 'openrouter',
  },
  {
    name: 'DeepSeek V4 Flash 0423 (OpenRouter)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek/deepseek-v4-flash',
    prices: [{ resolution: 'default', cost: 0.0007 }],
    provider: 'openrouter',
  },
  {
    name: 'GLM 5.3 (OpenRouter)',
    category: 'Z-AI',
    unit: 'img',
    modelId: 'z-ai/glm-5.3',
    prices: [{ resolution: 'default', cost: 0.0015 }],
    provider: 'openrouter',
  },
  {
    name: 'Gemini 3.8 Flash (OpenRouter)',
    category: 'Google',
    unit: 'img',
    modelId: 'google/gemini-3.8-flash',
    prices: [{ resolution: 'default', cost: 0.0005 }],
    provider: 'openrouter',
  },
  {
    name: 'Muse Spark 1.3 Contributor (OpenRouter)',
    category: 'Meta',
    unit: 'img',
    modelId: 'meta/muse-spark-1.3-contributor',
    prices: [{ resolution: 'default', cost: 0.0006 }],
    provider: 'openrouter',
  },
  {
    name: 'GPT-5.6 Sol (OpenRouter)',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'openai/gpt-5.6-sol',
    prices: [{ resolution: 'default', cost: 0.0025 }],
    provider: 'openrouter',
  },
  {
    name: 'GPT-6 Astra (OpenRouter)',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'openai/gpt-6-astra',
    prices: [{ resolution: 'default', cost: 0.004 }],
    provider: 'openrouter',
  },
  {
    name: 'GLM 5.2 (OpenRouter)',
    category: 'Z-AI',
    unit: 'img',
    modelId: 'z-ai/glm-5.2',
    prices: [{ resolution: 'default', cost: 0.001 }],
    provider: 'openrouter',
  },
  {
    name: 'Solar Pro 4 (OpenRouter)',
    category: 'Upstage',
    unit: 'img',
    modelId: 'upstage/solar-pro4',
    prices: [{ resolution: 'default', cost: 0.0009 }],
    provider: 'openrouter',
  },
  {
    name: 'Claude Sonnet 5 (OpenRouter)',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'anthropic/claude-sonnet-5',
    prices: [{ resolution: 'default', cost: 0.0035 }],
    provider: 'openrouter',
  },
  {
    name: 'MiniMax M3 (OpenRouter)',
    category: 'MiniMax',
    unit: 'img',
    modelId: 'minimax/minimax-m3',
    prices: [{ resolution: 'default', cost: 0.001 }],
    provider: 'openrouter',
  },
  {
    name: 'Kimi K3 (OpenRouter)',
    category: 'Moonshot AI',
    unit: 'img',
    modelId: 'moonshotai/kimi-k3',
    prices: [{ resolution: 'default', cost: 0.0012 }],
    provider: 'openrouter',
  },
  {
    name: 'Laguna S 2.1 [Free] (OpenRouter)',
    category: 'Poolside',
    unit: 'img',
    modelId: 'poolside/laguna-s-2.1:free',
    prices: [{ resolution: 'default', cost: 0 }],
    provider: 'openrouter',
  },

  // ─── OpenRouter Popular Classics ───────────────────────────────────
  {
    name: 'Claude 3.7 Sonnet (OpenRouter)',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'anthropic/claude-3.7-sonnet',
    prices: [{ resolution: 'default', cost: 0.003 }],
    provider: 'openrouter',
  },
  {
    name: 'DeepSeek R1 (OpenRouter)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek/deepseek-r1',
    prices: [{ resolution: 'default', cost: 0.002 }],
    provider: 'openrouter',
  },
  {
    name: 'DeepSeek V3 (OpenRouter)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek/deepseek-chat',
    prices: [{ resolution: 'default', cost: 0.001 }],
    provider: 'openrouter',
  },
  {
    name: 'Llama 3.3 70B (OpenRouter)',
    category: 'Meta',
    unit: 'img',
    modelId: 'meta-llama/llama-3.3-70b-instruct',
    prices: [{ resolution: 'default', cost: 0.0008 }],
    provider: 'openrouter',
  },
  {
    name: 'Gemini 2.0 Flash (OpenRouter)',
    category: 'Google',
    unit: 'img',
    modelId: 'google/gemini-2.0-flash-001',
    prices: [{ resolution: 'default', cost: 0.0005 }],
    provider: 'openrouter',
  },
  {
    name: 'Mistral Large (OpenRouter)',
    category: 'Mistral',
    unit: 'img',
    modelId: 'mistralai/mistral-large-2411',
    prices: [{ resolution: 'default', cost: 0.002 }],
    provider: 'openrouter',
  },
  {
    name: 'Qwen 2.5 72B (OpenRouter)',
    category: 'Alibaba',
    unit: 'img',
    modelId: 'qwen/qwen-2.5-72b-instruct',
    prices: [{ resolution: 'default', cost: 0.0008 }],
    provider: 'openrouter',
  },
  {
    name: 'GPT-4o (OpenRouter)',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'openai/gpt-4o',
    prices: [{ resolution: 'default', cost: 0.0025 }],
    provider: 'openrouter',
  },
  {
    name: 'o3-mini (OpenRouter)',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'openai/o3-mini',
    prices: [{ resolution: 'default', cost: 0.0015 }],
    provider: 'openrouter',
  },

  // ─── KIE.ai Hosted LLMs ───────────────────────────────────────────
  {
    name: 'Claude Opus 4.7 (KIE)',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-opus-4-7',
    prices: [{ resolution: 'default', cost: 0.025 }],
    provider: 'kie',
  },
  {
    name: 'Claude Opus 4.8 (KIE)',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-opus-4-8',
    prices: [{ resolution: 'default', cost: 0.03 }],
    provider: 'kie',
  },
  {
    name: 'Claude Fable 5 (KIE)',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-fable-5',
    prices: [{ resolution: 'default', cost: 0.035 }],
    provider: 'kie',
  },
  {
    name: 'Claude 3.7 Sonnet (KIE)',
    category: 'Anthropic',
    unit: 'img',
    modelId: 'claude-3-7-sonnet',
    prices: [{ resolution: 'default', cost: 0.015 }],
    provider: 'kie',
  },
  {
    name: 'GPT-5.2 (KIE)',
    category: 'OpenAI',
    unit: 'img',
    modelId: 'gpt-5-2',
    prices: [{ resolution: 'default', cost: 0.01 }],
    provider: 'kie',
  },
  {
    name: 'DeepSeek R1 (KIE)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek-r1',
    prices: [{ resolution: 'default', cost: 0.003 }],
    provider: 'kie',
  },
  {
    name: 'Gemini 2.5 Pro (KIE)',
    category: 'Google',
    unit: 'img',
    modelId: 'gemini-2-5-pro',
    prices: [{ resolution: 'default', cost: 0.005 }],
    provider: 'kie',
  },
  {
    name: 'Grok 4.5 (KIE)',
    category: 'xAI',
    unit: 'img',
    modelId: 'grok-4-5',
    prices: [{ resolution: 'default', cost: 0.008 }],
    provider: 'kie',
  },
  {
    name: 'DeepSeek V3 (KIE)',
    category: 'DeepSeek',
    unit: 'img',
    modelId: 'deepseek-v3',
    prices: [{ resolution: 'default', cost: 0.002 }],
    provider: 'kie',
  },
]

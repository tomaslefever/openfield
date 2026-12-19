import type { ModelPricing } from './models'

export type ComparisonKind = 'video' | 'image' | 'audio'

export interface PriceComparison {
  id: string
  name: string
  /** video: priced per second (VIDEO_MODELS, matched by t2vId); image: per image (IMAGE_MODELS, by t2iId);
   *  audio: per second of output, shown per minute (AUDIO_MODELS with unit 's', by t2aId) */
  kind: ComparisonKind
  modelIds: string[]
  /** Resolution columns, lowercase */
  resolutions: string[]
}

/**
 * Model families compared across providers in the price comparator (PriceComparatorModal).
 * Each lists every provider's entry of the SAME model — variants (Fast, Mini, Turbo, Max, Lite,
 * Pro, Sunburst, Flare…) get their own family, so "best price" never crowns a different model.
 * Add a family here to make it comparable.
 */
export const PRICE_COMPARISONS: PriceComparison[] = [
  // ─── Video (per second) ───────────────────────────────────────────────
  {
    id: 'seedance-2.5',
    name: 'Seedance 2.5',
    kind: 'video',
    modelIds: [
      'bytedance/seedance-2-5',
      'bytedance/seedance-2.5/text-to-video',
      'machgen/Seedance-2.5/t2v',
      'bytedance/seedance-2.5/us/text-to-video',
      'apimart/seedance-2-5',
    ],
    resolutions: ['480p', '720p', '1080p'],
  },
  // Only APIMart has it so far (2026-12-19): add each provider's id as it ships
  {
    id: 'seedance-2.6',
    name: 'Seedance 2.6',
    kind: 'video',
    modelIds: ['apimart/seedance-2-6', 'bytedance/seedance-2.6/text-to-video', 'replicate/bytedance/seedance-2.6'],
    resolutions: ['720p', '1080p', '4k'],
  },
  {
    id: 'seedance-2.0',
    name: 'Seedance 2.0',
    kind: 'video',
    modelIds: [
      'bytedance/seedance-2',
      'bytedance/seedance-2.0/text-to-video',
      'machgen/Seedance-2.0/t2v',
      'apimart/seedance-2-0',
    ],
    resolutions: ['480p', '720p', '1080p', '4k'],
  },
  {
    id: 'minimax-h3',
    name: 'MiniMax H3',
    kind: 'video',
    modelIds: [
      'minimax-h3/text-to-video',
      'minimax/h3/reference-to-video',
      'machgen/MiniMax-H3/t2v',
      'minimax/h3/text-to-video',
      'apimart/minimax-h3',
    ],
    resolutions: ['480p', '768p', '1080p', '2k', '4k'],
  },
  {
    id: 'happywan',
    name: 'HappyWan (Wan 4.0)',
    kind: 'video',
    modelIds: ['happywan/video', 'alibaba/happy-wan/text-to-video', 'apimart/happywan', 'machgen/HappyWan/t2v'],
    resolutions: ['480p', '720p', '1080p'],
  },
  {
    id: 'happywan-prime',
    name: 'HappyWan Prime',
    kind: 'video',
    modelIds: ['happywan/video-prime', 'alibaba/happy-wan/prime/text-to-video', 'apimart/happywan-prime', 'machgen/HappyWan-Prime/t2v'],
    resolutions: ['480p', '720p', '1080p'],
  },
  // On fal, KIE, APIMart, Replicate and MachGen (2026-12-19); only MachGen's 480p is a draft with a 1080p final
  {
    id: 'kling-4.5-preview',
    name: 'Kling 4.5 Preview',
    kind: 'video',
    modelIds: ['kling/v4.5-preview/text-to-video', 'kling-4.5-preview/text-to-video', 'apimart/kling-v4.5-preview', 'kwaivgi/kling-v4.5-preview', 'machgen/Kling-v4.5-preview/t2v'],
    resolutions: ['480p', '1080p'],
  },
  // On fal, KIE, MachGen (launch promo) and APIMart's "Ext" channel (2026-12-19); not on Replicate
  {
    id: 'muse-video-2',
    name: 'Muse Video 2',
    kind: 'video',
    modelIds: ['meta/muse-video-2/text-to-video', 'muse/video-2-0', 'machgen/Muse-Video-2.0/t2v', 'apimart/muse-video-2-ext'],
    resolutions: ['720p'],
  },
  // MachGen and BytePlus do not offer PixVerse V7 (2026-12-15)
  {
    id: 'pixverse-v7',
    name: 'PixVerse V7',
    kind: 'video',
    modelIds: ['pixverse-v7/text-to-video', 'pixverse/v7/text-to-video', 'apimart/pixverse-v7', 'pixverse/pixverse-v7'],
    resolutions: ['480p', '720p', '1080p', '2k'],
  },
  {
    id: 'kling-4.0',
    name: 'Kling 4.0',
    kind: 'video',
    modelIds: [
      'kling-4.0/reference-to-video',
      'kling/v4/text-to-video',
      'klingai/kling-4.0',
      'kwaivgi/kling-v4.0',
      'apimart/kling-v4',
    ],
    resolutions: ['720p', '1080p'],
  },
  {
    id: 'kling-4.0-flash',
    name: 'Kling 4.0 Flash',
    kind: 'video',
    modelIds: [
      'kling-4.0/flash-reference-to-video',
      'kling/v4/flash/text-to-video',
      'klingai/kling-4.0-flash',
    ],
    resolutions: ['720p'],
  },
  {
    id: 'vidu-q4',
    name: 'Vidu Q4',
    kind: 'video',
    modelIds: ['vidu-q4/image-to-video', 'machgen/Vidu-Q4-Preview/i2v', 'apimart/viduq4-preview'],
    resolutions: ['540p', '720p', '1080p', '2k', '4k'],
  },
  {
    id: 'minimax-h3-max',
    name: 'MiniMax H3 Max',
    kind: 'video',
    modelIds: ['minimax/h3-max/text-to-video', 'apimart/MiniMax-H3-Max'],
    resolutions: ['480p', '768p', '1080p'],
  },

  // ─── Image (per image) ────────────────────────────────────────────────
  {
    id: 'gpt-image-2',
    name: 'GPT Image 2',
    kind: 'image',
    modelIds: ['gpt-image-2-text-to-image', 'openai/gpt-image-2', 'machgen/GPT-Image-2', 'apimart/gpt-image-2'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'gpt-image-2.5-sunburst',
    name: 'GPT Image 2.5 Sunburst',
    kind: 'image',
    modelIds: ['gpt-image-2-5-sunburst-text-to-image', 'machgen/GPT-Image-2.5-Sunburst'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'gpt-image-2.5-flare',
    name: 'GPT Image 2.5 Flare',
    kind: 'image',
    modelIds: ['gpt-image-2-5-flare-text-to-image', 'machgen/GPT-Image-2.5-Flare'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'gpt-image-2.6-flare',
    name: 'GPT Image 2.6 Flare',
    kind: 'image',
    modelIds: ['gpt-image-2-6/flare-text-to-image', 'openai/gpt-image-2.6/flare/text-to-image', 'openai/gpt-image-2.6-flare', 'apimart/gpt-image-2.6-flare'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'gpt-image-2.6-sunburst',
    name: 'GPT Image 2.6 Sunburst',
    kind: 'image',
    modelIds: ['gpt-image-2-6/sunburst-text-to-image', 'openai/gpt-image-2.6/sunburst/text-to-image', 'openai/gpt-image-2.6-sunburst', 'apimart/gpt-image-2.6-sunburst'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'flux-3',
    name: 'FLUX 3',
    kind: 'image',
    modelIds: ['blackforestlabs/flux-3/text-to-image', 'black-forest-labs/flux-3-image', 'apimart/flux-3-image'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'flux-3.1',
    name: 'FLUX 3.1',
    kind: 'image',
    modelIds: ['blackforestlabs/flux-3.1/text-to-image', 'black-forest-labs/flux-3.1-image'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'flux-3.1-fast',
    name: 'FLUX 3.1 Fast',
    kind: 'image',
    modelIds: ['blackforestlabs/flux-3.1/fast/text-to-image', 'replicate/black-forest-labs/flux-3.1-image-fast'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'flux-3-klein',
    name: 'FLUX 3 Klein',
    kind: 'image',
    modelIds: ['flux-3/klein-text-to-image', 'apimart/flux-3-image-klein'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'ideogram-4.5',
    name: 'Ideogram 4.5',
    kind: 'image',
    modelIds: ['ideogram/v4.5', 'ideogram-ai/ideogram-4-5'],
    resolutions: ['1k', '2k'],
  },
  {
    id: 'krea-3',
    name: 'Krea 3',
    kind: 'image',
    modelIds: ['krea/v3/text-to-image', 'krea/krea-3'],
    resolutions: ['1k', '2k'],
  },
  {
    id: 'nano-banana-2',
    name: 'Nano Banana 2',
    kind: 'image',
    modelIds: ['nano-banana-2', 'machgen/Nano-Banana-2', 'apimart/gemini-3.1-flash-image-preview-official'],
    resolutions: ['0.5k', '1k', '2k', '4k'],
  },
  {
    id: 'nano-banana-2.1',
    name: 'Nano Banana 2.1',
    kind: 'image',
    modelIds: ['nano-banana-2-1', 'google/nano-banana-2.1', 'replicate/google/nano-banana-2.1', 'machgen/Nano-Banana-2.1', 'apimart/gemini-nano-banana-2.1', 'apimart/gemini-nano-banana-2.1-ext'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'nano-banana-3',
    name: 'Nano Banana 3',
    kind: 'image',
    modelIds: ['nano-banana-3', 'google/nano-banana-3', 'replicate/google/nano-banana-3', 'apimart/gemini-nano-banana-3'],
    resolutions: ['1k', '2k', '4k', '8k'],
  },
  {
    id: 'nano-banana-pro',
    name: 'Nano Banana Pro',
    kind: 'image',
    modelIds: ['fal-ai/nano-banana-pro', 'machgen/Nano-Banana-Pro', 'apimart/gemini-3-pro-image-preview'],
    resolutions: ['1k', '2k', '4k'],
  },
  {
    id: 'seedream-5-5',
    name: 'Seedream 5.5',
    kind: 'image',
    modelIds: ['seedream/5-5-text-to-image', 'apimart/seedream-5-5'],
    resolutions: ['1k', '1.5k', '2k', '3k'],
  },
  {
    id: 'seedream-5-pro',
    name: 'Seedream 5 Pro',
    kind: 'image',
    modelIds: ['seedream/5-pro-text-to-image', 'apimart/seedream-5-0-pro'],
    resolutions: ['1k', '1.5k', '2k', '4k'],
  },
  {
    id: 'seedream-5-lite',
    name: 'Seedream 5 Lite',
    kind: 'image',
    modelIds: ['machgen/Seedream-5.0-lite', 'apimart/seedream-5-lite'],
    resolutions: ['1k', '2k', '3k'],
  },
  {
    id: 'qwen-image-3',
    name: 'Qwen Image 3',
    kind: 'image',
    modelIds: ['qwen-image-3', 'alibaba/qwen-image-3/text-to-image', 'apimart/qwen-image-3.0'],
    resolutions: ['1k', '2k'],
  },

  // ─── Audio (per minute of output) ─────────────────────────────────────
  {
    id: 'seed-audio-1.5',
    name: 'Seed Audio 1.5',
    kind: 'audio',
    modelIds: [
      'bytedance/seed-audio-1-5-text-to-audio',
      'bytedance/seed-audio-1.5/text-to-audio',
      'apimart/seed-audio-1.5',
      'dola-seed-audio-1-5-261128',
    ],
    resolutions: ['std'],
  },
]

/** The id a comparison matches a model by */
export function comparisonModelId(model: ModelPricing, kind: ComparisonKind): string | undefined {
  return kind === 'video' ? model.t2vId : kind === 'audio' ? model.t2aId : model.t2iId
}

/** The comparison a model belongs to, if any */
export function findPriceComparison(model?: ModelPricing | null) {
  if (!model) return undefined
  return PRICE_COMPARISONS.find(c => {
    const id = comparisonModelId(model, c.kind)
    return !!id && c.modelIds.includes(id)
  })
}

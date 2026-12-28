import type { ApimartModelDef } from './types'

/** "4".."30" style duration lists */
const secs = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i))

// Catalog audited 2026-11-29 against docs.apimart.ai (llms manual + per-model pages) and the
// live GET /v1/models list. `id` is the stable Openfield id (renderer: apimart/<id>); `apiModel`
// is the model string the API expects when it differs. Prices: apimart.ai/model/<slug>, Gold
// member column (USD, per image or per output second).
export const APIMART_IMAGE_MODELS: ApimartModelDef[] = [
  {
    // gemini-3.1-flash/generation: "-official" = alias nano-banana-2 (official route), token
    // billed; per-image figures are the model page's estimates
    id: 'gemini-3.1-flash-image-preview-official',
    name: 'Nano Banana 2',
    category: 'Google',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['0.5K', '1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '21:9', '1:4', '4:1', '1:8', '8:1'],
    pricing: [
      { resolution: '0.5K', cost: 0.0536 },
      { resolution: '1K', cost: 0.0536 },
      { resolution: '2K', cost: 0.0808 },
      { resolution: '4K', cost: 0.1208 },
    ],
    unit: 'img',
    maxImages: 14,
    builder: 'image-basic',
  },
  {
    // gemini-3-pro/generation: the standard (non-official) route, alias nano-banana-pro-ext
    id: 'gemini-3-pro-image-preview',
    name: 'Nano Banana Pro',
    category: 'Google',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '21:9'],
    pricing: [
      { resolution: '1K', cost: 0.02 },
      { resolution: '2K', cost: 0.02 },
      { resolution: '4K', cost: 0.03 },
    ],
    unit: 'img',
    maxImages: 14,
    builder: 'image-basic',
  },
  {
    // Undocumented on docs.apimart.ai but still in the live model list; pricing page: $0.04
    id: 'imagen-4.0-apimart',
    name: 'Imagen 4.0',
    category: 'Google',
    type: 'image',
    supportedTasks: ['T2I'],
    resolutions: ['1K', '2K'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    pricing: [
      { resolution: '1K', cost: 0.04 },
      { resolution: '2K', cost: 0.04 },
    ],
    unit: 'img',
    maxImages: 0,
    builder: 'image-basic',
  },
  {
    // gpt-image-2/generation: alias gpt-image-2-ext; resolution is lowercase 1k/2k/4k
    id: 'gpt-image-2',
    name: 'GPT Image 2',
    category: 'OpenAI',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1k', '2k', '4k'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '3:1', '1:3', '21:9', '9:21'],
    pricing: [
      { resolution: '1k', cost: 0.0085 },
      { resolution: '2k', cost: 0.015 },
      { resolution: '4k', cost: 0.022 },
    ],
    unit: 'img',
    maxImages: 15,
    builder: 'image-basic',
  },
  {
    // gpt-image-2.5-ext/generation: fixed model + `version` flare (default) / sunburst
    id: 'gpt-image-2.5-ext',
    name: 'GPT Image 2.5 Ext',
    category: 'OpenAI',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9'],
    pricing: [
      { resolution: '1K', cost: 0.0085 },
      { resolution: '2K', cost: 0.03 },
      { resolution: '4K', cost: 0.04 },
    ],
    unit: 'img',
    apiVersion: 'flare',
    maxImages: 16,
    builder: 'image-basic',
  },
  // GPT Image 2.6 (docs.apimart.ai/en/api-reference/images/gpt-image-2.6/generation): billed by
  // tokens (image output 240 credits per 1M, ~$24, 20% below OpenAI). Quality defaults to
  // "high" (the composer / MCP can pick low…max); per-image prices are estimates from OpenAI's
  // high-quality token counts. The -ext
  // variants exist on the model pages but are undocumented, so they are not offered.
  {
    id: 'gpt-image-2.6-flare',
    name: 'GPT Image 2.6 Flare',
    category: 'OpenAI',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    pricing: [
      { resolution: '1K', cost: 0.104 },
      { resolution: '2K', cost: 0.40 },
      { resolution: '4K', cost: 0.80 },
    ],
    unit: 'img',
    builder: 'gpt-image-2.6',
  },
  {
    id: 'gpt-image-2.6-sunburst',
    name: 'GPT Image 2.6 Sunburst',
    category: 'OpenAI',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21', '3:1', '1:3'],
    pricing: [
      { resolution: '1K', cost: 0.104 },
      { resolution: '2K', cost: 0.40 },
      { resolution: '4K', cost: 0.80 },
    ],
    unit: 'img',
    builder: 'gpt-image-2.6',
  },
  {
    // seedream-4.5/generation: only 2K / 4K (no 1K); "auto" needs input images
    id: 'seedream-4.5',
    name: 'Seedream 4.5',
    category: 'ByteDance',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['2K', '4K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9', '9:21'],
    pricing: [
      { resolution: '2K', cost: 0.026 },
      { resolution: '4K', cost: 0.026 },
    ],
    unit: 'img',
    maxImages: 14,
    autoNeedsImages: true,
    builder: 'image-basic',
  },
  {
    // seedream-5-lite/generation: the model string is seedream-5-0-lite (seedream-5-lite is a 400)
    id: 'seedream-5-lite',
    name: 'Seedream 5.0 Lite',
    category: 'ByteDance',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['2K', '3K', '4K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'],
    pricing: [
      { resolution: '2K', cost: 0.028 },
      { resolution: '3K', cost: 0.028 },
      { resolution: '4K', cost: 0.028 },
    ],
    unit: 'img',
    apiModel: 'seedream-5-0-lite',
    maxImages: 14,
    autoNeedsImages: true,
    builder: 'image-basic',
  },
  {
    // seedream-5-0-pro/generation: 1K / 1.5K / 2K; first reference free, then $0.0024 each
    id: 'seedream-5-0-pro',
    name: 'Seedream 5.0 Pro',
    category: 'ByteDance',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '1.5K', '2K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'],
    pricing: [
      { resolution: '1K', cost: 0.036 },
      { resolution: '1.5K', cost: 0.036 },
      { resolution: '2K', cost: 0.072 },
    ],
    unit: 'img',
    maxImages: 10,
    builder: 'image-basic',
  },
  {
    // seedream-5-5/generation (no "Pro" variant): 1K / 1.5K / 2K (default 2K), aspect-ratio size + tier
    // resolution, up to 10 references. ~$0.028 per image (Gold) plus ~$0.0064 per reference image.
    id: 'seedream-5-5',
    name: 'Seedream 5.5',
    category: 'ByteDance',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '1.5K', '2K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'],
    pricing: [
      { resolution: '1K', cost: 0.028 },
      { resolution: '1.5K', cost: 0.028 },
      { resolution: '2K', cost: 0.028 },
    ],
    unit: 'img',
    maxImages: 10,
    builder: 'image-basic',
  },
  {
    id: 'seedream-5-0-flash',
    name: 'Seedream 5.0 Flash',
    category: 'ByteDance',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '1.5K', '2K'],
    aspectRatios: ['auto', '1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '2:1', '1:2', '21:9'],
    pricing: [
      { resolution: '1K', cost: 0.0144 },
      { resolution: '1.5K', cost: 0.0144 },
      { resolution: '2K', cost: 0.0144 },
    ],
    unit: 'img',
    maxImages: 10,
    builder: 'image-basic',
  },
  {
    // qwen-image-3.0/generation: 1-3 references ($0.0023 each), no 21:9
    id: 'qwen-image-3.0',
    name: 'Qwen Image 3.0',
    category: 'Alibaba',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
    pricing: [
      { resolution: '1K', cost: 0.0206 },
      { resolution: '2K', cost: 0.0206 },
    ],
    unit: 'img',
    maxImages: 3,
    builder: 'image-basic',
  },
  {
    // grok-imagine-2.0-ext/generation: no 1K/2K tiers (resolution "quality" is text-to-image
    // only, sent for the 2K option); up to 5 references; no "auto" size
    id: 'grok-imagine-2.0-ext',
    name: 'Grok Imagine 2.0 Ext',
    category: 'xAI',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K'],
    aspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3'],
    pricing: [
      { resolution: '1K', cost: 0.015 },
      { resolution: '2K', cost: 0.015 },
    ],
    unit: 'img',
    maxImages: 5,
    builder: 'grok-image',
  },
  // --- Added 2026-11 (docs.apimart.ai; prices from apimart.ai/model pages, Gold tier USD) ---
  {
    // Official Google channel, token billed ($24/M image-output tokens). Prices are estimates
    // from the output token counts (1K~1120, 2K~1680, 4K~2520); input tokens not included.
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1 (APIMart)',
    category: 'Google',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'],
    pricing: [
      { resolution: '1K', cost: 0.027 },
      { resolution: '2K', cost: 0.04 },
      { resolution: '4K', cost: 0.06 },
    ],
    unit: 'img',
    builder: 'nano-banana-2.1',
  },
  {
    // docs.apimart.ai/en/api-reference/images/gemini-nano-banana-3/generation (2026-12-09): official
    // Google route, token billed; same fields as 2.1 (model, prompt, size, resolution, n, image_urls,
    // up to 14 refs). Output tokens 1K 1120 / 2K 1680 / 4K 3780; prices are estimates.
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3 (APIMart)',
    category: 'Google',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'],
    pricing: [
      { resolution: '1K', cost: 0.04 },
      { resolution: '2K', cost: 0.06 },
      { resolution: '4K', cost: 0.13 },
    ],
    unit: 'img',
    builder: 'nano-banana-2.1',
  },
  {
    id: 'gemini-nano-banana-2.1-ext',
    name: 'Nano Banana 2.1 ext (APIMart)',
    category: 'Google',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['1K', '2K', '4K'],
    aspectRatios: ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'],
    pricing: [
      { resolution: '1K', cost: 0.012 },
      { resolution: '2K', cost: 0.014 },
      { resolution: '4K', cost: 0.018 },
    ],
    unit: 'img',
    builder: 'nano-banana-2.1',
  },
  {
    id: 'flux-3-image',
    name: 'FLUX 3 Image',
    category: 'Black Forest Labs',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['768sq', '1k', '1.5k', '2k', '4k'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'],
    pricing: [
      { resolution: '768sq', cost: 0.0328 },
      { resolution: '1k', cost: 0.0384 },
      { resolution: '1.5k', cost: 0.056 },
      { resolution: '2k', cost: 0.08 },
      { resolution: '4k', cost: 0.4856 },
    ],
    unit: 'img',
    builder: 'flux-3',
  },
  {
    id: 'flux-3-image-klein',
    name: 'FLUX 3 Image Klein',
    category: 'Black Forest Labs',
    type: 'image',
    supportedTasks: ['T2I', 'I2I'],
    resolutions: ['768sq', '1k', '1.5k', '2k', '4k'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'],
    pricing: [
      { resolution: '768sq', cost: 0.0064 },
      { resolution: '1k', cost: 0.0072 },
      { resolution: '1.5k', cost: 0.0088 },
      { resolution: '2k', cost: 0.0112 },
      { resolution: '4k', cost: 0.0288 },
    ],
    unit: 'img',
    builder: 'flux-3',
  },
]

export const APIMART_VIDEO_MODELS: ApimartModelDef[] = [
  {
    // seedance-2-0/generation: API model "seedance-2.0". 4-15 s; first/last frame via
    // image_with_roles (not mixable with video/audio refs); 9 images, 3 videos, 3 audios.
    // With a reference video: (reference + output seconds) × the -input rate
    id: 'seedance-2-0',
    name: 'seedance-2-0',
    category: 'ByteDance',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 15,
    durationOptions: secs(4, 15),
    resolutions: ['480p', '720p', '1080p', '4k'],
    aspectRatios: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '480p', cost: 0.066, costWithVideoInput: 0.04 },
      { resolution: '720p', cost: 0.142, costWithVideoInput: 0.0858 },
      { resolution: '1080p', cost: 0.3544, costWithVideoInput: 0.2157 },
      { resolution: '4k', cost: 0.722, costWithVideoInput: 0.4443 },
    ],
    unit: 's',
    apiModel: 'seedance-2.0',
    builder: 'seedance-2.0',
  },
  {
    // docs.apimart.ai/es/api-reference/videos/seedance-2-5/generation: API model "seedance-2.5".
    // t2v, references (30 images, 10 videos / 10 audios of 30 s total), first/last frame, edit and
    // extend (renderer id suffix /edit, /extend). 1080p and 4k come out as 10-bit H.265.
    id: 'seedance-2-5',
    name: 'seedance-2-5',
    category: 'ByteDance',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 30,
    durationOptions: secs(4, 30),
    resolutions: ['480p', '720p', '1080p', '4k'],
    aspectRatios: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    // apimart.ai/model/doubao-seedance-2-5 (2026-11-28), Gold tier, per output second. With a
    // reference video: (reference + output seconds) × the -input rate
    pricing: [
      { resolution: '480p', cost: 0.0961, costWithVideoInput: 0.0576 },
      { resolution: '720p', cost: 0.216, costWithVideoInput: 0.1296 },
      { resolution: '1080p', cost: 0.5346, costWithVideoInput: 0.3192 },
      { resolution: '4k', cost: 0.8609, costWithVideoInput: 0.5277 },
    ],
    unit: 's',
    apiModel: 'seedance-2.5',
    builder: 'seedance-2.5',
  },
  {
    // docs.apimart.ai/en/api-reference/videos/seedance-2-6/generation (2026-12-19): API model
    // "seedance-2-6" (the dotted "seedance-2.6" answers "Model not found"). Same request as
    // Seedance 2.5, minus draft mode ("draft mode is not supported for seedance-2-6 yet") and 480p.
    id: 'seedance-2-6',
    name: 'seedance-2-6',
    category: 'ByteDance',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 30,
    durationOptions: secs(4, 30),
    resolutions: ['720p', '1080p', '4k'],
    aspectRatios: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    // apimart.ai/model/doubao-seedance-2-6 (2026-12-19), Gold tier (= list), per output second.
    // With a reference video: (reference + output seconds) × the -input rate. Pre-charge
    // estimates: the task settles by output tokens
    pricing: [
      { resolution: '720p', cost: 0.2527, costWithVideoInput: 0.1512 },
      { resolution: '1080p', cost: 0.6221, costWithVideoInput: 0.3742 },
      { resolution: '4k', cost: 1.0109, costWithVideoInput: 0.6221 },
    ],
    unit: 's',
    apiModel: 'seedance-2-6',
    builder: 'seedance-2.5',
  },
  {
    // docs.apimart.ai/en/api-reference/videos/seedance-2-6-flash/generation (2026-12-26): same
    // request as Seedance 2.6 (no draft mode), with 480p and without 4k; 10 images, 5 videos and
    // 5 audios of 30 s total.
    id: 'seedance-2-6-flash',
    name: 'seedance-2-6-flash',
    category: 'ByteDance',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 30,
    durationOptions: secs(4, 30),
    resolutions: ['480p', '720p', '1080p'],
    aspectRatios: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    // apimart.ai/model/seedance-2-6-flash (2026-12-26), Gold tier (list is 25% more at 480p), per
    // output second. With a reference video: (reference + output seconds) × the -input rate.
    // Pre-charge estimates: the task settles by output tokens
    pricing: [
      { resolution: '480p', cost: 0.0399, costWithVideoInput: 0.0246 },
      { resolution: '720p', cost: 0.0812, costWithVideoInput: 0.0484 },
      { resolution: '1080p', cost: 0.1633, costWithVideoInput: 0.0972 },
    ],
    unit: 's',
    apiModel: 'seedance-2-6-flash',
    builder: 'seedance-2.5',
  },
  {
    // MAGI-2 (Sand AI, announced 2026-11-24): docs.apimart.ai/es/api-reference/videos/magi-2/generation.
    // Always 1080p, 4-30 s, native audio. t2v, image-to-video (first + optional last frame) or
    // references (10 images, 5 videos / 5 audios of 30 s total). No edit / extend.
    id: 'magi-2',
    name: 'MAGI-2',
    category: 'Sand AI',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 30,
    durationOptions: secs(4, 30),
    resolutions: ['1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    // apimart.ai/model/magi-2 (2026-11-28), Gold tier: one rate for every mode, audio on or off
    pricing: [{ resolution: '1080p', cost: 0.08 }],
    unit: 's',
    builder: 'magi-2',
  },
  {
    // Muse Video 2.0 Ext (Meta): docs.apimart.ai/en/api-reference/videos/muse-video-ext/generation
    // (2026-12-19). API model "muse-video-2-ext" (legacy alias "muse-video-ext"). 720p only,
    // 4-30 s, optional audio. Text, first / first+last frame, references, edit and extend
    // (renderer id suffix /edit, /extend); at most 10 attachments per request (frames included),
    // videos up to 120 s each. Media are cited as @Image1 / @Video1 / @Audio1. No seed, no draft.
    id: 'muse-video-2-ext',
    name: 'Muse Video 2.0 Ext',
    category: 'Meta',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 30,
    durationOptions: secs(4, 30),
    resolutions: ['720p'],
    aspectRatios: ['auto', '16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    // apimart.ai/model/muse-video and /api/pricing/model?model=muse-video-2-ext (2026-12-19),
    // Gold tier (list 0.015): one rate per output second for every mode, audio on or off
    pricing: [{ resolution: '720p', cost: 0.012 }],
    unit: 's',
    builder: 'muse-video',
  },
  {
    // minimax-hailuo-2.3/generation: first frame only, 6 or 10 s (1080p is 6 s only), no aspect
    // ratio field
    id: 'minimax-hailuo-2.3',
    name: 'MiniMax-Hailuo-2.3',
    category: 'MiniMax',
    type: 'video',
    supportedTasks: ['T2V', 'I2V'],
    durationMax: 10,
    durationOptions: ['6', '10'],
    resolutions: ['768p', '1080p'],
    aspectRatios: ['16:9'],
    pricing: [
      { resolution: '768p', cost: 0.0488 },
      { resolution: '1080p', cost: 0.072 },
    ],
    unit: 's',
    apiModel: 'MiniMax-Hailuo-2.3',
    builder: 'hailuo',
  },
  {
    // minimax-h3/generation: model "MiniMax-H3", 768P / 2K, 4-15 s. First/last frame or
    // references (9 images, 3 videos, 3 audios); never both. Reference video seconds are billed
    // at the output rate; reference images after the first 5 cost $0.0229 each.
    id: 'minimax-h3',
    name: 'MiniMax-H3',
    category: 'MiniMax',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 15,
    durationOptions: secs(4, 15),
    resolutions: ['768P', '2K'],
    aspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '768P', cost: 0.0571, costWithVideoInput: 0.0571 },
      { resolution: '2K', cost: 0.0914, costWithVideoInput: 0.0914 },
    ],
    unit: 's',
    apiModel: 'MiniMax-H3',
    builder: 'minimax-h3',
  },
  {
    // flux-3-video/generation: 5-20 s, hd / fhd, image_urls are keyframes (first … last), a
    // video continues it (V2V rates). No reference images.
    id: 'flux-3-video',
    name: 'FLUX 3 Video',
    category: 'Flux',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'EXTEND'],
    durationMax: 20,
    durationOptions: secs(5, 20),
    resolutions: ['hd', 'fhd'],
    aspectRatios: ['auto', '21:9', '2:1', '16:9', '4:3', '1:1', '3:4', '9:16'],
    supportsAudio: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: 'hd', cost: 0.136 },
      { resolution: 'fhd', cost: 0.232 },
    ],
    unit: 's',
    builder: 'flux-3-video',
  },
  {
    // skyreels-v4/generation: models skyreels-v4-fast / -std (plain "skyreels-v4" does not
    // exist). Openfield uses Fast. First/end frame, or Omni references (tagged images, 1 video).
    id: 'skyreels-v4',
    name: 'SkyReels V4 Fast',
    category: 'SkyReels',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 15,
    durationOptions: secs(3, 15),
    resolutions: ['480p', '720p', '1080p'],
    aspectRatios: ['16:9', '4:3', '1:1', '9:16', '3:4'],
    supportsVideoRef: true,
    pricing: [
      { resolution: '480p', cost: 0.064 },
      { resolution: '720p', cost: 0.088 },
      { resolution: '1080p', cost: 0.22 },
    ],
    unit: 's',
    apiModel: 'skyreels-v4-fast',
    builder: 'skyreels-v4',
  },
  {
    // happyhorse-1.0/generation: t2v, first frame (no last frame) or 1-9 reference images
    id: 'happyhorse-1.0',
    name: 'HappyHorse',
    category: 'Alibaba',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'R2V'],
    durationMax: 15,
    durationOptions: secs(3, 15),
    resolutions: ['720P', '1080P'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    pricing: [
      { resolution: '720P', cost: 0.13 },
      { resolution: '1080P', cost: 0.23 },
    ],
    unit: 's',
    builder: 'happyhorse',
  },
  {
    // happywan/generation (Wan 4.0, Dec 2026): models "happywan" and "happywan-prime" (faster),
    // 2-45 s, 480P/720P/1080P, audio on by default. Frames (first, last or both) or references
    // (50 images, 10 videos, 10 audios), never both; edit and extend come from the renderer id
    // suffix (apimart/happywan/edit, /extend). Billed output seconds x rate + input video
    // seconds (capped at 45) x input rate. Gold tier USD/s from apimart.ai/model/happywan.
    id: 'happywan',
    name: 'HappyWan',
    category: 'Wan',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 45,
    durationOptions: secs(2, 45),
    resolutions: ['480P', '720P', '1080P'],
    aspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '480P', cost: 0.0429, inputVideoCost: 0.0429 },
      { resolution: '720P', cost: 0.0857, inputVideoCost: 0.0857 },
      { resolution: '1080P', cost: 0.1714, inputVideoCost: 0.1714 },
    ],
    unit: 's',
    builder: 'happywan',
  },
  {
    id: 'happywan-prime',
    name: 'HappyWan Prime',
    category: 'Wan',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 45,
    durationOptions: secs(2, 45),
    resolutions: ['480P', '720P', '1080P'],
    aspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '480P', cost: 0.0643, inputVideoCost: 0.0386 },
      { resolution: '720P', cost: 0.1286, inputVideoCost: 0.0771 },
      { resolution: '1080P', cost: 0.2571, inputVideoCost: 0.1543 },
    ],
    unit: 's',
    builder: 'happywan',
  },
  {
    // wan3.0-video/generation: model "wan3.0-video", 2-30 s, 480P/720P/1080P, audio on by
    // default at no extra cost. Frames or references (10 images, 5 videos, 5 audios), never both.
    id: 'wan3.0',
    name: 'Wan 3.0',
    category: 'Wan',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 30,
    durationOptions: secs(2, 30),
    resolutions: ['480P', '720P', '1080P'],
    aspectRatios: ['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '480P', cost: 0.0329 },
      { resolution: '720P', cost: 0.0658 },
      { resolution: '1080P', cost: 0.1315 },
    ],
    unit: 's',
    apiModel: 'wan3.0-video',
    builder: 'wan3.0',
  },
  {
    // wan2.7/generation (first / first+last frame) and wan2.7-r2v/generation (references): the
    // queue picks the model from the inputs. Same rates for both.
    id: 'wan2.7',
    name: 'Wan 2.7',
    category: 'Wan',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 15,
    durationOptions: secs(2, 15),
    resolutions: ['720P', '1080P'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    supportsVideoRef: true,
    pricing: [
      { resolution: '720P', cost: 0.0664 },
      { resolution: '1080P', cost: 0.1096 },
    ],
    unit: 's',
    builder: 'wan2.7',
  },
  {
    // kling-v2-6/generation: mode std (720p, silent) / pro (1080p, optional audio); last frame
    // needs pro and no audio
    id: 'kling-v2-6',
    name: 'Kling 2.6',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 10,
    durationOptions: ['5', '10'],
    resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'],
    supportsAudio: true,
    pricing: [
      { resolution: '720p', cost: 0.0368 },
      { resolution: '1080p', cost: 0.0625, costWithAudio: 0.125 },
    ],
    unit: 's',
    builder: 'kling-classic',
  },
  {
    // kling-v3/generation: mode std / pro / 4k, 3-15 s, first+last frame, optional audio
    id: 'kling-v3',
    name: 'Kling v3',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 15,
    durationOptions: secs(3, 15),
    resolutions: ['720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16', '1:1'],
    supportsAudio: true,
    pricing: [
      { resolution: '720p', cost: 0.0672, costWithAudio: 0.1008 },
      { resolution: '1080p', cost: 0.0896, costWithAudio: 0.1344 },
      { resolution: '4k', cost: 0.4286, costWithAudio: 0.4286 },
    ],
    unit: 's',
    builder: 'kling-classic',
  },
  {
    // kling-3.0-turbo/generation: first_frame_image + resolution 720p/1080p (no mode, no audio)
    id: 'kling-3.0-turbo',
    name: 'Kling 3.0 Turbo',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V'],
    durationMax: 15,
    durationOptions: secs(3, 15),
    resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'],
    pricing: [
      { resolution: '720p', cost: 0.1144 },
      { resolution: '1080p', cost: 0.1432 },
    ],
    unit: 's',
    builder: 'kling-3.0-turbo',
  },
  {
    // kling-v3-omni/generation: references cited as <<<image_N>>>, first/last frame via
    // image_with_roles, one reference video (video_list, refer_type feature), audio without video.
    // With a video the output rate rises (720P+Video $0.1008, 1080P+Video $0.1344).
    id: 'kling-v3-omni',
    name: 'Kling v3 Omni',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 15,
    durationOptions: secs(3, 15),
    resolutions: ['720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16', '1:1'],
    supportsAudio: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '720p', cost: 0.0672, costWithAudio: 0.0896 },
      { resolution: '1080p', cost: 0.0896, costWithAudio: 0.112 },
      { resolution: '4k', cost: 0.4286, costWithAudio: 0.4286 },
    ],
    unit: 's',
    builder: 'kling-classic',
  },
  {
    // kling-video-o1/generation: std / pro, 5 or 10 s, no audio field; references as
    // <<<image_N>>>, one reference video
    id: 'kling-video-o1',
    name: 'Kling Video O1',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 10,
    durationOptions: ['5', '10'],
    resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1'],
    supportsVideoRef: true,
    pricing: [
      { resolution: '720p', cost: 0.0672 },
      { resolution: '1080p', cost: 0.0896 },
    ],
    unit: 's',
    builder: 'kling-classic',
  },
  {
    // vidu-q3-pro/generation: model "viduq3-pro"; 0 images t2v, 1 first frame, 2 first+last.
    // 1-16 s, audio on by default
    id: 'vidu-q3-pro',
    name: 'Vidu Q3 Pro',
    category: 'Vidu',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 16,
    durationOptions: secs(1, 16),
    resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '4:3', '3:4', '1:1'],
    supportsAudio: true,
    pricing: [
      { resolution: '540p', cost: 0.056 },
      { resolution: '720p', cost: 0.12 },
      { resolution: '1080p', cost: 0.128 },
    ],
    unit: 's',
    apiModel: 'viduq3-pro',
    builder: 'vidu-q3',
  },
  {
    id: 'vidu-q3-turbo',
    name: 'Vidu Q3 Turbo',
    category: 'Vidu',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 16,
    durationOptions: secs(1, 16),
    resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '4:3', '3:4', '1:1'],
    supportsAudio: true,
    pricing: [
      { resolution: '540p', cost: 0.032 },
      { resolution: '720p', cost: 0.048 },
      { resolution: '1080p', cost: 0.056 },
    ],
    unit: 's',
    apiModel: 'viduq3-turbo',
    builder: 'vidu-q3',
  },
  {
    // vidu-q3/generation: model "viduq3", reference-to-video only (1-7 images required), 3-16 s
    id: 'vidu-q3',
    name: 'Vidu Q3 (referencias)',
    category: 'Vidu',
    type: 'video',
    supportedTasks: ['R2V'],
    durationMax: 16,
    durationOptions: secs(3, 16),
    resolutions: ['540p', '720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '4:3', '3:4', '1:1'],
    pricing: [
      { resolution: '540p', cost: 0.04 },
      { resolution: '720p', cost: 0.08 },
      { resolution: '1080p', cost: 0.1 },
    ],
    unit: 's',
    apiModel: 'viduq3',
    builder: 'vidu-q3',
  },
  {
    // grok-imagine/official: base model "grok-imagine-video", 480p / 720p, 1-15 s, aspect_ratio,
    // optional image_urls ($0.0016 each)
    id: 'grok-imagine-video',
    name: 'Grok Imagine',
    category: 'xAI',
    type: 'video',
    supportedTasks: ['T2V', 'I2V'],
    durationMax: 15,
    durationOptions: secs(1, 15),
    resolutions: ['480p', '720p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3'],
    supportsAudio: true,
    pricing: [
      { resolution: '480p', cost: 0.04 },
      { resolution: '720p', cost: 0.056 },
    ],
    unit: 's',
    builder: 'grok-video',
  },
  {
    // pixverse-v6/generation: `size` (not aspect_ratio), 1-15 s (first+last frame: 5 or 8),
    // img_references for multi-reference, extend_from_task_id for extensions. Audio raises the rate.
    id: 'pixverse-v6',
    name: 'Pixverse v6',
    category: 'Pixverse',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EXTEND'],
    durationMax: 15,
    durationOptions: secs(1, 15),
    resolutions: ['360p', '540p', '720p', '1080p'],
    aspectRatios: ['16:9', '4:3', '1:1', '3:4', '9:16', '2:3', '3:2', '21:9'],
    supportsAudio: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '360p', cost: 0.016, costWithAudio: 0.024 },
      { resolution: '540p', cost: 0.024, costWithAudio: 0.032 },
      { resolution: '720p', cost: 0.032, costWithAudio: 0.04 },
      { resolution: '1080p', cost: 0.064, costWithAudio: 0.08 },
    ],
    unit: 's',
    builder: 'pixverse-v6',
  },
  {
    // pixverse-v7/generation: one model, the mode follows the media (text; one image in
    // image_urls; Fusion with image/video/audio_references up to 30/5/5, cited as "@name ").
    // 3-60 s, 480p-2k. apimart.ai/model/pixverse-v7 (2026-12-15), current "Gold" price; audio
    // is free (list price 0.036 / 0.071 / 0.142 / 0.267).
    id: 'pixverse-v7',
    name: 'PixVerse V7',
    category: 'Pixverse',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'R2V'],
    durationMax: 60,
    durationOptions: secs(3, 60),
    resolutions: ['480p', '720p', '1080p', '2k'],
    aspectRatios: ['16:9', '4:3', '3:2', '21:9', '1:1', '9:16', '3:4', '2:3'],
    supportsAudio: true,
    supportsVideoRef: true,
    supportsAudioRef: true,
    pricing: [
      { resolution: '480p', cost: 0.0288 },
      { resolution: '720p', cost: 0.0568 },
      { resolution: '1080p', cost: 0.1136 },
      { resolution: '2k', cost: 0.2136 },
    ],
    unit: 's',
    builder: 'pixverse-v7',
  },
  {
    // omni-flash-ext/generation: duration 4/6/8/10, 1 image (frame) or 1/3 images (reference),
    // one reference video. Billed per generation (720p 4 s $0.25 … 10 s $0.40); the per-second
    // figures here are the 10 s price / 10, the renderer uses the real table.
    id: 'gemini-omni-1.1-flash-ext',
    name: 'Gemini Omni 1.1 Flash Ext',
    category: 'Google',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'R2V'],
    durationMax: 10,
    durationOptions: ['4', '6', '8', '10'],
    resolutions: ['360p', '720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16'],
    supportsAudio: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '360p', cost: 0.0225 },
      { resolution: '720p', cost: 0.04 },
      { resolution: '1080p', cost: 0.04 },
      { resolution: '4k', cost: 0.09 },
    ],
    unit: 's',
    builder: 'gemini-omni',
  },
  {
    // gemini-omni-1.1-flash/generation: no duration field (the model picks ~3-10 s), first/last
    // frame, references, one video to edit, extend_from_task_id
    id: 'gemini-omni-1.1-flash',
    name: 'Gemini Omni 1.1 Flash',
    category: 'Google',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 10,
    durationOptions: ['10'],
    resolutions: ['360p', '720p', '1080p', '4k'],
    aspectRatios: ['16:9', '9:16'],
    supportsAudio: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '360p', cost: 0.0296 },
      { resolution: '720p', cost: 0.088 },
      { resolution: '1080p', cost: 0.132 },
      { resolution: '4k', cost: 0.264 },
    ],
    unit: 's',
    builder: 'gemini-omni',
  },
  {
    // gemini-omni-flash-preview/generation: 720p only, no duration (3-10 s), up to 16 images,
    // one video, extend_from_task_id
    id: 'gemini-omni-flash-preview',
    name: 'Gemini Omni Flash',
    category: 'Google',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'R2V', 'EXTEND'],
    durationMax: 10,
    durationOptions: ['10'],
    resolutions: ['720p'],
    aspectRatios: ['16:9', '9:16'],
    supportsAudio: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '720p', cost: 0.088 },
    ],
    unit: 's',
    builder: 'gemini-omni',
  },
  // --- Added 2026-11 (docs.apimart.ai; prices from apimart.ai/model pages, Gold tier USD/s) ---
  {
    // Kling V4: t2v, i2v (first/last + keyframes), reference (images/videos/audio), edit and
    // extend. Edit/extend come from the renderer id suffix: apimart/kling-v4/edit, /extend.
    id: 'kling-v4',
    name: 'Kling V4',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V', 'EDIT', 'EXTEND'],
    durationMax: 30,
    durationOptions: ['3', '30'],
    resolutions: ['720p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '21:9'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '720p', cost: 0.14, costWithVideoInput: 0.084 },
      { resolution: '1080p', cost: 0.21, costWithVideoInput: 0.126 },
    ],
    unit: 's',
    builder: 'kling-v4',
  },
  {
    // Kling 4.5 Preview: docs.apimart.ai/en/api-reference/videos/kling-v4.5-preview/generation
    // (2026-12-19). Text-to-video or first / first+last frame only: no references, edit or
    // extend. 480p / 1080p (anything else is a 400), 3-45 s, audio always on (no switch).
    // aspect_ratio applies to text-to-video only. No draft mode.
    id: 'kling-v4.5-preview',
    name: 'Kling 4.5 Preview',
    category: 'Kling',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 45,
    durationOptions: secs(3, 45),
    resolutions: ['480p', '1080p'],
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    supportsAudio: true,
    // apimart.ai/model/kling-v4-5-preview and /api/pricing/model?model=kling-v4.5-preview
    // (2026-12-19), Gold tier (list 0.0588 / 0.2206), same rate for text and image-to-video
    pricing: [
      { resolution: '480p', cost: 0.0529 },
      { resolution: '1080p', cost: 0.1985 },
    ],
    unit: 's',
    builder: 'kling-v4.5-preview',
  },
  {
    // Vidu Q4 Preview: I2V (one first frame) or R2V (1-15 images + up to 3 MP3s). No T2V.
    id: 'viduq4-preview',
    name: 'Vidu Q4 Preview',
    category: 'Vidu',
    type: 'video',
    supportedTasks: ['I2V', 'R2V'],
    durationMax: 16,
    durationOptions: ['3', '16'],
    resolutions: ['540p', '720p', '1080p', '2K', '4K'],
    aspectRatios: ['16:9', '9:16', '1:1', '3:4', '4:3'],
    supportsAudio: true,
    supportsAudioRef: true,
    pricing: [
      { resolution: '540p', cost: 0.0448 },
      { resolution: '720p', cost: 0.0912 },
      { resolution: '1080p', cost: 0.1024 },
      { resolution: '2K', cost: 0.1624 },
      { resolution: '4K', cost: 0.3328 },
    ],
    unit: 's',
    builder: 'vidu-q4',
  },
  {
    // Official Vertex channel, billed per second; generate_audio raises the rate.
    id: 'veo3.1-fast-official',
    name: 'Veo 3.1 Fast (official)',
    category: 'Google',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 8,
    durationOptions: ['4', '6', '8'],
    resolutions: ['720p', '1080p', '4K'],
    aspectRatios: ['16:9', '9:16'],
    supportsAudio: true,
    pricing: [
      { resolution: '720p', cost: 0.064, costWithAudio: 0.08 },
      { resolution: '1080p', cost: 0.08, costWithAudio: 0.096 },
      { resolution: '4K', cost: 0.2, costWithAudio: 0.24 },
    ],
    unit: 's',
    builder: 'veo-official',
  },
  {
    id: 'veo3.1-quality-official',
    name: 'Veo 3.1 Quality (official)',
    category: 'Google',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF'],
    durationMax: 8,
    durationOptions: ['4', '6', '8'],
    resolutions: ['720p', '1080p', '4K'],
    aspectRatios: ['16:9', '9:16'],
    supportsAudio: true,
    pricing: [
      { resolution: '720p', cost: 0.16, costWithAudio: 0.32 },
      { resolution: '1080p', cost: 0.16, costWithAudio: 0.32 },
      { resolution: '4K', cost: 0.32, costWithAudio: 0.48 },
    ],
    unit: 's',
    builder: 'veo-official',
  },
  {
    // MiniMax H3 Max: T2V, I2V (first/last frame) or references (images, videos, audio).
    // Extra images beyond the first two cost $0.0571 each; reference video seconds are billed.
    id: 'MiniMax-H3-Max',
    name: 'MiniMax H3 Max (APIMart)',
    category: 'MiniMax',
    type: 'video',
    supportedTasks: ['T2V', 'I2V', 'FFLF', 'R2V'],
    durationMax: 15,
    durationOptions: ['5', '15'],
    resolutions: ['480P', '768P', '1080P'],
    aspectRatios: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'],
    supportsAudio: true,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: '480P', cost: 0.0377, costWithVideoInput: 0.0423 },
      { resolution: '768P', cost: 0.0571, costWithVideoInput: 0.1109 },
      { resolution: '1080P', cost: 0.128, costWithVideoInput: 0.1194 },
    ],
    unit: 's',
    builder: 'minimax-h3',
  },
]

export const APIMART_AUDIO_MODELS: ApimartModelDef[] = [
  {
    // Flow Music with the Lyria 3.5 engine: POST /v1/music/generations, one track per request,
    // flat $0.06 per generation. Length 1-240 s.
    id: 'flowmusic-lyria-3.5',
    name: 'Lyria 3.5 (Flow Music)',
    category: 'Google',
    type: 'audio',
    supportedTasks: ['T2M'],
    durationMax: 240,
    pricing: [{ resolution: 'default', cost: 0.06 }],
    unit: 'video',
    apiModel: 'flowmusic',
    apiVersion: 'lyria-3.5',
    builder: 'flowmusic',
  },
  {
    // Seed Audio 1.5 (ByteDance): POST /v1/audios/generations, one model with task_type generate /
    // separate / dubbing (payload.seedAudioTask). apimart.ai/model/seed-audio-1-5 (2026-12-10),
    // Gold tier per minute of output: text or audio/image references $0.15, with a reference video
    // $0.90, dubbing $0.60, separation $0.05 summed over every track. Up to 6 minutes per request.
    id: 'seed-audio-1.5',
    name: 'Seed Audio 1.5',
    category: 'ByteDance',
    type: 'audio',
    supportedTasks: ['T2M'],
    durationMax: 360,
    supportsAudioRef: true,
    supportsVideoRef: true,
    pricing: [
      { resolution: 'default', cost: 0.0025 },
      { resolution: 'reference-video', cost: 0.015 },
      { resolution: 'dubbing', cost: 0.01 },
      { resolution: 'separate', cost: 0.000833 },
    ],
    unit: 's',
    builder: 'seed-audio',
  },
]

export const APIMART_MODELS: ApimartModelDef[] = [
  ...APIMART_IMAGE_MODELS,
  ...APIMART_VIDEO_MODELS,
  ...APIMART_AUDIO_MODELS,
]

/** Mode suffix a renderer id may carry (apimart/kling-v4/edit -> 'edit'). */
export const APIMART_MODE_SUFFIX_RE = /\/(t2v|i2v|fflf|ref|t2i|i2i|extend|edit)$/

export function getApimartModel(modelOrId?: string): ApimartModelDef | undefined {
  if (!modelOrId) return undefined
  const cleaned = modelOrId
    .replace(/^apimart\//, '')
    .replace(APIMART_MODE_SUFFIX_RE, '')
    .trim()
    .toLowerCase()

  return APIMART_MODELS.find(
    (m) =>
      m.id.toLowerCase() === cleaned ||
      m.name.toLowerCase() === cleaned ||
      (m.type !== 'audio' && m.apiModel?.toLowerCase() === cleaned) ||
      m.id.toLowerCase() === modelOrId.toLowerCase() ||
      m.name.toLowerCase() === modelOrId.toLowerCase()
  )
}

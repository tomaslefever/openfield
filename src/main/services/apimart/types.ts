export interface ApimartImageRequest {
  model: string
  prompt: string
  size?: string
  resolution?: string
  n?: number
  image_urls?: string[] | { url: string }[]
  google_search?: boolean
  google_image_search?: boolean
  nsfw_check?: boolean
  [key: string]: any
}

export interface ApimartVideoRequest {
  model: string
  prompt: string
  mode?: string
  duration?: number
  aspect_ratio?: string
  image_urls?: string[]
  audio?: boolean
  negative_prompt?: string
  watermark?: boolean
  multi_shot?: boolean
  shot_type?: string
  multi_prompt?: Array<{ index: number; prompt: string; duration: number }>
  element_list?: Array<{ name: string; description: string; element_input_urls: string[] }>
  [key: string]: any
}

export interface ApimartSubmitResponse {
  code?: number
  data?: Array<{
    status?: string
    task_id?: string
    id?: string
  }>
  id?: string
  task_id?: string
  error?: {
    code?: number
    message?: string
    type?: string
  }
}

export interface ApimartTaskResultItem {
  url?: string | string[]
  expires_at?: number
  [key: string]: any
}

export interface ApimartTaskStatusData {
  id?: string
  task_id?: string
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | string
  cost?: number
  credits_cost?: number
  progress?: number
  result?: {
    images?: Array<ApimartTaskResultItem | string>
    videos?: Array<ApimartTaskResultItem | string>
    [key: string]: any
  }
  created?: number
  completed?: number
  estimated_time?: number
  actual_time?: number
  error?: {
    code?: number
    message?: string
    type?: string
  }
  fail_reason?: string
}

export interface ApimartTaskStatusResponse {
  code?: number
  data?: ApimartTaskStatusData
  status?: string
  result?: any
  error?: {
    code?: number
    message?: string
    type?: string
  }
}

export interface ApimartBalanceResponse {
  success: boolean
  message?: string
  remain_balance?: number
  remain_credits?: number
  used_balance?: number
  used_credits?: number
}

export interface ApimartUploadResponse {
  url: string
  filename?: string
  content_type?: string
  bytes?: number
  created_at?: number
  error?: {
    message?: string
    type?: string
  }
}

/**
 * Per-model request builder used by apimart-queue. Every catalog model has one; only the
 * fields documented on that model's docs.apimart.ai page are sent.
 */
export type ApimartRequestBuilder =
  // Images
  | 'image-basic'
  | 'grok-image'
  | 'flux-3'
  | 'nano-banana-2.1'
  | 'gpt-image-2.6'
  // Video
  | 'kling-v4'
  | 'kling-v4.5-preview'
  | 'muse-video'
  | 'vidu-q4'
  | 'veo-official'
  | 'minimax-h3'
  | 'seedance-2.0'
  | 'seedance-2.5'
  | 'magi-2'
  | 'hailuo'
  | 'flux-3-video'
  | 'skyreels-v4'
  | 'happyhorse'
  | 'wan3.0'
  | 'happywan'
  | 'wan2.7'
  | 'kling-classic'
  | 'kling-3.0-turbo'
  | 'vidu-q3'
  | 'grok-video'
  | 'pixverse-v6'
  | 'pixverse-v7'
  | 'gemini-omni'
  // Audio
  | 'flowmusic'
  | 'seed-audio'

export interface ApimartModelDef {
  id: string
  name: string
  category: string
  type: 'image' | 'video' | 'audio'
  supportedTasks: Array<'T2I' | 'I2I' | 'T2V' | 'I2V' | 'R2V' | 'FFLF' | 'EXTEND' | 'EDIT' | 'T2M'>
  resolutions?: string[]
  aspectRatios?: string[]
  durationOptions?: string[]
  durationMax?: number
  supportsAudio?: boolean
  supportsAudioRef?: boolean
  supportsVideoRef?: boolean
  pricing?: {
    resolution: string
    cost: number
    /** Per-second rate charged for input video seconds (edit / reference with video). */
    costWithVideoInput?: number
    /** Per-second rate added for each input video second, on top of `cost` × output seconds (HappyWan). */
    inputVideoCost?: number
    /** Per-second rate when native audio is generated, if it differs from `cost`. */
    costWithAudio?: number
  }[]
  unit: 'img' | 's' | 'video'
  /** Model id sent to the API when it differs from `id` (e.g. Flow Music: id 'flowmusic-lyria-3.5', api 'flowmusic'). */
  apiModel?: string
  /** Flow Music `version` field; GPT Image 2.5 Ext `version` (flare / sunburst). */
  apiVersion?: string
  /** Reference images the model accepts (image-basic builder). */
  maxImages?: number
  /** Image models whose `size: "auto"` is only valid with input images (Seedream 4.5 / 5.0 Lite). */
  autoNeedsImages?: boolean
  builder?: ApimartRequestBuilder
}

export interface ApimartMusicRequest {
  model: string
  version?: string
  sound_prompt?: string
  lyrics?: string
  title?: string
  bpm?: string
  length?: number
  seed?: string
  [key: string]: any
}

/** Seed Audio 1.5: POST /v1/audios/generations (docs.apimart.ai/en/api-reference/audios/seed-audio-1-5/generation) */
export interface ApimartAudioRequest {
  model: string
  task_type?: 'generate' | 'separate' | 'dubbing'
  prompt?: string
  audio_urls?: string[]
  image_urls?: string[]
  video_urls?: string[]
  output_format?: string
  audio_config?: { sample_rate?: number; speech_rate?: number; loudness_rate?: number; pitch_rate?: number }
  include?: string[]
  dubbing_config?: { target_language: string; glossaries?: { source: string; target: string }[]; dialogue_enhancement?: string }
  [key: string]: any
}

export interface ApimartMusicTaskData {
  id?: string
  task_id?: string
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | string
  progress?: number
  result?: {
    music?: Array<{ audio_url?: string; wav_url?: string; title?: string; duration?: number; [key: string]: any }>
    [key: string]: any
  }
  error?: { code?: number; message?: string; type?: string }
  fail_reason?: string
  [key: string]: any
}

export interface ApimartMusicTaskResponse {
  code?: number
  data?: ApimartMusicTaskData
  error?: { code?: number; message?: string; type?: string }
}

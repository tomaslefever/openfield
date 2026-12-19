export type MachgenTaskType =
  | 'T2V' | 'I2V' | 'R2V' | 'UPSCALE'
  | 'T2I' | 'I2I'
  | 'T2S' | 'T2D' | 'T2SFX' | 'T2M'

export interface MachgenVideoConfig {
  duration_secs: number
  height: number
  width?: number | null
  aspect_ratio?: string | null
  fps?: number | null
  infer_steps?: number | null
  guidance_scale?: number[] | null
  audio?: boolean | null
  bitrate_mode?: 'standard' | 'high' | null
  negative_prompt?: string | null
  shot_type?: string | null
  multi_prompt?: string[] | null
  shot_durations?: number[] | null
  element_ids?: number[] | null
  element_handles?: string[] | null
}

export interface MachgenUpscaleConfig {
  factor?: number | null
  /** Topaz engine (e.g. proteus, starlight-hq); omitted = the tier default */
  engine?: string | null
}

export interface MachgenImageConfig {
  height: number
  width?: number | null
  aspect_ratio?: string | null
  infer_steps?: number | null
}

export interface MachgenReferenceOrderItem {
  kind: 'image' | 'video' | 'audio'
  index: number
}

export interface MachgenTaskInput {
  model: string
  task_type: MachgenTaskType
  prompt: string
  enhance_prompt?: boolean | null
  prompt_enhancer?: 'default' | 'native' | null
  seed?: number | null
  optimization_level?: 'STANDARD' | 'FAST' | 'EXPRESS' | null
  adapter?: string | null
  src_image_urls?: string[] | null
  keyframe_indices?: (0 | -1)[] | null
  src_video_urls?: string[] | null
  src_audio_urls?: string[] | null
  src_task_ids?: string[] | null
  src_file_urls?: string[] | null
  src_webpage_urls?: string[] | null
  reference_video_operation?: 'reference' | 'edit' | 'extend' | null
  reference_video_start_secs?: number[] | null
  subject_to_image_ids?: Record<string, number[]> | null
  subject_to_video_ids?: Record<string, number[]> | null
  subject_to_audio_ids?: Record<string, number[]> | null
  reference_order?: MachgenReferenceOrderItem[] | null
  moderate?: boolean
  video_config?: MachgenVideoConfig | null
  image_config?: MachgenImageConfig | null
  upscale_config?: MachgenUpscaleConfig | null
  /** Draft-capable models (Seedance 2.5, Kling 4.5 Preview): render a 480p sample */
  draft?: boolean
  /** Draft-capable models: render the 1080p final of this completed draft (MachGen task id) */
  draft_source_task_id?: string
}

export type MachgenTaskStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'

export interface MachgenTaskOutput {
  video?: string
  image?: string
  audio?: string
  [key: string]: string | undefined
}

export interface MachgenTaskMetadata {
  prompt?: string
  height?: number
  width?: number
  fps?: number
  duration_secs?: number
  [key: string]: any
}

export interface MachgenTaskStatusResponse {
  task_id: string
  status: MachgenTaskStatus
  metadata?: MachgenTaskMetadata
  task_output?: MachgenTaskOutput | null
  error_msg?: string | null
  generation_time_secs?: number | null
  active_generation_time_secs?: number | null
  upload_time_secs?: number | null
  queue_time_secs?: number | null
}

export interface MachgenSubmitResponse {
  task_id: string
  [key: string]: any
}

export interface MachgenUploadResponse {
  artifact_path: string
  duration_secs?: number | null
  fps?: number | null
  frame_count?: number | null
}

/** One entry of `GET /api/v0/models` (the models the account can use) */
export interface MachgenApiModel {
  model: string
  aliases?: string[]
  kind?: string
  surfaces?: { task_type: string; sizes?: any[]; [key: string]: any }[]
  [key: string]: any
}

export interface MachgenAccountResponse {
  account_id: string
  balance_micros: number
  autoreload_enabled: boolean
  pending_tasks: number
  running_tasks: number
}

export interface MachgenModelDef {
  id: string
  name: string
  category: string
  hosting: 'MachGen' | 'Partner'
  supportedTasks: MachgenTaskType[]
  supportsT2V?: boolean
  supportsI2V?: boolean
  supportsEndFrame?: boolean
  /** I2V accepts an end frame alone (`keyframe_indices: [-1]`) */
  supportsLoneEndFrame?: boolean
  /**
   * Draft-to-final flow: `draft: true` renders a 480p sample and a later request with
   * `draft_source_task_id` renders its 1080p final (billed separately at the 1080p rate)
   */
  supportsDraft?: boolean
  /** 480p only exists as a draft: a 480p request is sent with `draft: true` */
  draftOnly480p?: boolean
  /** The docs only list height, duration_secs and aspect_ratio: fps, audio and sampler fields are sent as null */
  bareVideoConfig?: boolean
  /** Billed seconds are the delivered length rounded up to whole seconds */
  billsWholeSeconds?: boolean
  /** Input video is billed at the output rate, each clip rounded up to a whole second */
  inputVideoSameRate?: boolean
  /** Reference limits for R2V / I2I, checked before submitting */
  maxImageRefs?: number
  maxVideoRefs?: number
  maxAudioRefs?: number
  /** The size list is per account: read from `GET /api/v0/models` (`surfaces[].sizes`), `allowedSizes` is the fallback */
  sizesFromApi?: boolean
  supportsR2V?: boolean
  supportsUpscale?: boolean
  /** Topaz upscale engines accepted by this model */
  upscaleEngines?: string[]
  supportsT2I?: boolean
  supportsI2I?: boolean
  supportsT2S?: boolean
  supportsT2D?: boolean
  supportsT2SFX?: boolean
  supportsT2M?: boolean
  supportsVideoRef?: boolean
  supportsAudioRef?: boolean
  allowedHeights?: number[]
  allowedAspectRatios?: string[]
  /** Aspect ratios the API accepts per task, overriding allowedAspectRatios (e.g. { I2V: ['adaptive'] }) */
  allowedAspectRatiosByTask?: Partial<Record<string, string[]>>
  allowedDurations?: number[]
  allowedSizes?: [number, number][]
  defaultFps?: number
  /** Frame rates the API accepts per task (e.g. { R2V: [30] }); a requested fps outside the list snaps to the nearest one */
  allowedFps?: Partial<Record<string, number[]>>
  defaultInferSteps?: number
  /** `costPerSecWithVideoInput`: rate billed on input + output seconds when a video ref is attached */
  prices?: { resolution: string; height?: number; costPerSec?: number; costPerSecWithVideoInput?: number; cost?: number }[]
}

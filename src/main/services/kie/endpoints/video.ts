import type { OpenfieldApiClient } from '../client'
import type { GenerateVideoParams } from '../types'
import { uploadFileBase64 } from './upload'
import { createTask } from './create-task'
import { getRawDb } from '../../../db'
import * as fs from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import { getFFmpeg } from '../../ffmpeg'
import { resolveAssetFileForUpload } from '../../asset-file'
import { pixverseV7Prompt } from '../../pixverse-v7'

const KIE_AUDIO_MIMES = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav'])

async function getAssetBase64(assetId: string): Promise<{ base64: string; mime: string } | null> {
  try {
    const file = await resolveAssetFileForUpload(assetId)
    if (file) {
      const buffer = await fs.readFile(file.path)
      return { base64: buffer.toString('base64'), mime: file.mime || 'image/png' }
    }
  } catch (err) {
    console.warn('[OF] Could not read asset from disk:', assetId, err)
  }
  return null
}

// Vidu Q4 reference audio is MP3 only
const MP3_ONLY_MIMES = new Set(['audio/mpeg', 'audio/mp3'])

async function ensureKieAudioRef(base64: string, mime: string, allowed: Set<string> = KIE_AUDIO_MIMES): Promise<{ base64: string; mime: string }> {
  if (allowed.has(mime)) return { base64, mime }
  console.log('[OF] Transcoding audio reference to mp3, mime:', mime)
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'openfield-audio-'))
  const inPath = path.join(tmpDir, 'input.bin')
  const outPath = path.join(tmpDir, 'output.mp3')
  await fs.writeFile(inPath, Buffer.from(base64, 'base64'))
  try {
    await getFFmpeg().extractAudio(inPath, outPath, 'mp3')
    const converted = await fs.readFile(outPath)
    return { base64: converted.toString('base64'), mime: 'audio/mpeg' }
  } finally {
    await getFFmpeg().cleanupTemp(tmpDir)
  }
}

/** Public http(s) URL as-is, else uploads the base64; undefined when the ref has neither */
async function uploadRef(
  client: OpenfieldApiClient,
  ref: { base64?: string; url?: string; mime?: string } | undefined,
  fallbackMime: string,
): Promise<string | undefined> {
  if (ref?.url && /^https?:/.test(ref.url)) return ref.url
  if (ref?.base64) return (await uploadFileBase64(client, ref.base64, ref.mime || fallbackMime)) || undefined
  return undefined
}

/**
 * Kling 4.0 on KIE rejects any @mention that is not an asset of the request. The composer tags
 * images as @image_N in the order they are attached; keyframe-to-video names them @first_frame /
 * @keyframe_N / @last_frame instead. `rename` maps a composer tag (e.g. "image_2") to its endpoint
 * name, or null when that asset is not sent; app element tokens (@element:Name) become plain text,
 * and every other @mention that is not a declared asset loses its @.
 */
function kling4Mentions(prompt: string, allowed: Set<string>, rename: (tag: string) => string | null = t => t): string {
  return prompt
    .replace(/@element:/gi, '')
    .replace(/(?<!\w)@([A-Za-z]\w*)/g, (_whole, tag: string) => {
      const mapped = rename(tag.toLowerCase())
      return mapped && allowed.has(mapped) ? `@${mapped}` : tag
    })
}

/**
 * Muse Video 2.0 cites references as @Image1 / @Video1 / @Audio1, case-sensitive and numbered from
 * 1 in array order. The composer writes @image1 / @image_1; this also accepts "@Image 1". App
 * element tokens (@element:Name) become plain text.
 */
function museVideoPrompt(prompt: unknown): string {
  return String(prompt || '')
    .replace(/@element:/gi, '')
    .replace(/@(image|video|audio)[_ ]?(\d+)\b/gi, (_m, kind: string, n: string) => `@${kind[0].toUpperCase()}${kind.slice(1).toLowerCase()}${n}`)
    .trim()
}

/** Attached images in order: imageRefs, else the single imageBase64 / imageUrl */
function imageInputsOf(params: GenerateVideoParams): { base64?: string; url?: string; mime?: string }[] {
  if (params.imageRefs?.length) return params.imageRefs
  if (params.imageBase64 || params.imageUrl) return [{ base64: params.imageBase64, url: params.imageUrl, mime: params.imageMime }]
  return []
}

/**
 * Video generation: builds the per-model input payload (Kling, PixVerse V6,
 * Seedance, OmniHuman, generic) and creates the task.
 */
export async function generateVideo(client: OpenfieldApiClient, params: GenerateVideoParams): Promise<string> {
  // Grok Upscale: upscales a previously completed KIE video task (task_id required)
  if (params.model === 'grok-imagine/upscale') {
    if (!params.taskId) throw new Error('Upscale requires the KIE task id of the source video')
    const input: Record<string, any> = { task_id: params.taskId }
    if (params.resolution === '720p' || params.resolution === '1080p') input.resolution = params.resolution
    return createTask(client, params.model, input)
  }

  // OmniHuman 1.5: audio-driven portrait animation (image_url + audio_url required)
  if (params.model === 'omnihuman-1-5') {
    const input: Record<string, any> = {}
    const image = params.imageRefs?.[0]?.base64 || params.imageBase64
    const audio = params.audioRefs?.[0]?.base64
    if (image) {
      console.log('[OF] Uploading portrait image for omnihuman, length:', image.length)
      const url = await uploadFileBase64(client, image, params.imageRefs?.[0]?.mime || params.imageMime || 'image/png')
      if (url) input.image_url = url
    }
    if (audio) {
      console.log('[OF] Uploading audio for omnihuman, length:', audio.length)
      const url = await uploadFileBase64(client, audio, params.audioRefs?.[0]?.mime || 'audio/mpeg')
      if (url) input.audio_url = url
    }
    if (params.resolution === '720' || params.resolution === '1080') input.output_resolution = params.resolution
    if (params.prompt) input.prompt = params.prompt
    return createTask(client, params.model, input)
  }

  // Seedance 2.5 draft → 1080p final: upgrades a draft made with bytedance/seedance-2-5 + draft: true.
  // Only the draft's KIE task id is sent (valid 7 days); prompt, refs and duration come from the draft.
  // Billed at the 1080p Seedance 2.5 rate, with or without video as the draft was.
  if (params.model === 'bytedance/seedance-2-5-draft' || (params.model === 'bytedance/seedance-2-5' && params.draftSourceTaskId)) {
    const draftTaskId = params.draftSourceTaskId || params.taskId
    if (!draftTaskId) throw new Error('El final 1080p de Seedance 2.5 necesita el task id KIE del draft')
    return createTask(client, 'bytedance/seedance-2-5-draft', {
      draft_task_id: draftTaskId,
      resolution: '1080p',
      output_format: 'mp4',
    })
  }

  // OmniHuman 2.0: one portrait (image_urls, single item) + driving audio (wav/mp3, 4–300 s), 720p
  if (params.model === 'omnihuman-2-0') {
    const image = imageInputsOf(params)[0] || (params.firstFrameBase64 || params.firstFrameUrl ? { base64: params.firstFrameBase64, url: params.firstFrameUrl } : undefined)
    const imageUrl = await uploadRef(client, image, 'image/png')
    if (!imageUrl) throw new Error('OmniHuman 2.0 necesita una imagen (retrato)')
    const audioRef = params.audioRefs?.[0]
    let audioUrl = audioRef?.audioUrl && /^https?:/.test(audioRef.audioUrl) ? audioRef.audioUrl : undefined
    if (!audioUrl && audioRef?.base64) {
      const audio = await ensureKieAudioRef(audioRef.base64, audioRef.mime || 'audio/mpeg')
      audioUrl = (await uploadFileBase64(client, audio.base64, audio.mime)) || undefined
    }
    if (!audioUrl) throw new Error('OmniHuman 2.0 necesita un audio (4–300 s)')
    const input: Record<string, any> = { image_urls: [imageUrl], audio_url: audioUrl, enable_watermark: false }
    if (params.prompt) input.prompt = params.prompt.slice(0, 300)
    return createTask(client, params.model, input)
  }

  // Gemini Omni Video: text/image/video-to-video with Omni voices and characters. No first/last
  // frame here, so FF/LF images join the image references. Slots: images + video × 2 + characters ≤ 7.
  if (params.model === 'gemini-omni-video') {
    const durStr = String(params.duration || 6)
    const omniInput: Record<string, any> = {
      prompt: params.prompt || '',
      duration: ['4', '6', '8', '10'].includes(durStr) ? durStr : '6',
    }
    if (params.aspectRatio) omniInput.aspect_ratio = params.aspectRatio === '9:16' ? '9:16' : '16:9'
    const res = String(params.resolution || '').toLowerCase()
    omniInput.resolution = res === '1080p' || res === '4k' ? res : '720p'

    const characterIds = (params.omniCharacterIds || []).filter(Boolean).slice(0, 3)
    const audioIds = (params.omniAudioIds || []).filter(Boolean).slice(0, 3)
    if (characterIds.length) omniInput.character_ids = characterIds
    if (audioIds.length) omniInput.audio_ids = audioIds

    const videoRef = params.videoRefs?.[0]
    const videoUrl = await uploadRef(client, videoRef, 'video/mp4')
    if (videoUrl) {
      // The model picks the output length with a video input; the clip is trimmed to ≤ 10 s
      const endSec = Math.min(10, Math.max(1, Math.round(Number(params.duration) || 10)))
      omniInput.video_list = [{ url: videoUrl, start: 0, ends: endSec }]
    }

    const imageSlots = Math.max(0, 7 - (videoUrl ? 2 : 0) - characterIds.length)
    const images = [
      ...(params.firstFrameBase64 || params.firstFrameUrl ? [{ base64: params.firstFrameBase64, url: params.firstFrameUrl }] : []),
      ...imageInputsOf(params),
      ...(params.lastFrameBase64 || params.lastFrameUrl ? [{ base64: params.lastFrameBase64, url: params.lastFrameUrl }] : []),
    ]
    const imageUrls: string[] = []
    for (const ref of images) {
      if (imageUrls.length >= imageSlots) break
      const url = await uploadRef(client, ref, 'image/png')
      if (url) imageUrls.push(url)
    }
    if (imageUrls.length) omniInput.image_urls = imageUrls
    return createTask(client, params.model, omniInput)
  }

  // Google Gemini Omni 1.1 Flash: multimodal video generation (text-to-video, FF/LF, image references, video input)
  if (params.model === 'google/gemini-omni-flash-1-1') {
    const actualModel = 'google/gemini-omni-flash-1-1'
    const omniInput: Record<string, any> = {
      prompt: params.prompt || '',
    }

    if (params.aspectRatio) {
      omniInput.aspect_ratio = params.aspectRatio === '9:16' ? '9:16' : '16:9'
    }
    if (params.resolution) {
      omniInput.resolution = params.resolution.toLowerCase()
    }

    // Check first/last frame mode:
    // first_frame_url is mutually exclusive with image_urls, video_list, audio_ids, character_ids
    const hasFirstFrame = !!(params.firstFrameBase64 || params.firstFrameUrl)
    if (hasFirstFrame) {
      let ffUrl = params.firstFrameUrl
      if (!ffUrl && params.firstFrameBase64) {
        ffUrl = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
      }
      if (ffUrl) {
        omniInput.first_frame_url = ffUrl
        // last_frame_url must be provided together with first_frame_url
        if (params.lastFrameBase64 || params.lastFrameUrl) {
          let lfUrl = params.lastFrameUrl
          if (!lfUrl && params.lastFrameBase64) {
            lfUrl = await uploadFileBase64(client, params.lastFrameBase64, 'image/png')
          }
          if (lfUrl) omniInput.last_frame_url = lfUrl
        }
      }
      const validDurations = ['4', '6', '8', '10']
      const durStr = String(params.duration || 6)
      omniInput.duration = validDurations.includes(durStr) ? durStr : '6'
    } else {
      // Check video input
      const videoRef = params.videoRefs?.[0]
      if (videoRef?.base64 || videoRef?.url) {
        let videoUrl = videoRef.url
        if (!videoUrl && videoRef.base64) {
          videoUrl = await uploadFileBase64(client, videoRef.base64, videoRef.mime || 'video/mp4')
        }
        if (videoUrl) {
          // Duration must not exceed 30s, end - start <= 10s
          const endSec = Math.min(10, Math.max(1, Math.round(Number(params.duration) || 10)))
          omniInput.video_list = [{
            url: videoUrl,
            start: 0,
            ends: endSec,
          }]
        }
      }

      // If no video input, duration is required (4 | 6 | 8 | 10)
      if (!omniInput.video_list || omniInput.video_list.length === 0) {
        const validDurations = ['4', '6', '8', '10']
        const durStr = String(params.duration || 6)
        omniInput.duration = validDurations.includes(durStr) ? durStr : '6'
      }

      // Image references (up to 7 images)
      const imageUrls: string[] = []
      if (params.imageRefs && params.imageRefs.length > 0) {
        for (const ref of params.imageRefs) {
          if (ref.base64) {
            const url = await uploadFileBase64(client, ref.base64, ref.mime || 'image/png')
            if (url) imageUrls.push(url)
          } else if (ref.url) {
            imageUrls.push(ref.url)
          }
        }
      } else if (params.imageBase64) {
        const url = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
        if (url) imageUrls.push(url)
      } else if (params.imageUrl) {
        imageUrls.push(params.imageUrl)
      }

      if (imageUrls.length > 0) {
        omniInput.image_urls = imageUrls.slice(0, 7)
      }

      // Omni voices and characters (createOmniAudio / createOmniCharacter); not allowed with first_frame_url
      const characterIds = (params.omniCharacterIds || []).filter(Boolean).slice(0, 3)
      const audioIds = (params.omniAudioIds || []).filter(Boolean).slice(0, 3)
      if (characterIds.length) omniInput.character_ids = characterIds
      if (audioIds.length) omniInput.audio_ids = audioIds
      // Same 7-slot budget as gemini-omni-video: images + video × 2 + characters
      if (omniInput.image_urls) {
        const imageSlots = Math.max(0, 7 - (omniInput.video_list?.length ? 2 : 0) - characterIds.length)
        omniInput.image_urls = omniInput.image_urls.slice(0, imageSlots)
        if (omniInput.image_urls.length === 0) delete omniInput.image_urls
      }
    }

    return createTask(client, actualModel, omniInput)
  }

  // HappyWan / HappyWan Prime (Wan 4.0, docs.kie.ai/market/happywan/video): one endpoint for
  // text-to-video, first / last frame, references (50 images, 10 videos, 10 audios, cited as
  // Image1 / Video1 / Audio1), editing and extension. The mode comes as an id suffix:
  // happywan/video/edit, happywan/video-prime/extend. 2–45 s; input + output video ≤ 90 s.
  if (params.model.startsWith('happywan/video')) {
    const mode = params.model.endsWith('/edit') ? 'edit' : params.model.endsWith('/extend') ? 'extend' : null
    const actualModel = mode ? params.model.slice(0, params.model.lastIndexOf('/')) : params.model
    const res = String(params.resolution || '720p').toUpperCase()
    const input: Record<string, any> = {
      resolution: ['480P', '720P', '1080P'].includes(res) ? res : '720P',
      audio: params.sound !== undefined ? !!params.sound : true,
    }
    const prompt = (params.prompt || '').trim()
    if (prompt) input.prompt = prompt
    const duration = Math.min(45, Math.max(2, Math.round(Number(params.duration) || 5)))
    const ratio = params.aspectRatio && ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(params.aspectRatio) ? params.aspectRatio : 'adaptive'

    const uploadAll = async (refs: { base64?: string; url?: string; mime?: string }[], mime: string, max: number) => {
      const urls: string[] = []
      for (const ref of refs) {
        const url = await uploadRef(client, ref, mime)
        if (url) urls.push(url)
      }
      return urls.slice(0, max)
    }
    const videoUrls = await uploadAll(params.videoRefs || [], 'video/mp4', 10)
    const audioUrls: string[] = []
    for (const ref of params.audioRefs || []) {
      if (ref.base64) {
        const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg')
        const url = await uploadFileBase64(client, audio.base64, audio.mime)
        if (url) audioUrls.push(url)
      } else if (ref.audioUrl) {
        audioUrls.push(ref.audioUrl)
      }
    }

    if (mode) {
      if (!videoUrls.length) throw new Error(`HappyWan ${mode === 'edit' ? 'Edit' : 'Extend'} necesita un video de origen.`)
      if (!prompt) throw new Error('HappyWan necesita un prompt para editar o extender un video.')
      input.reference_task_type = mode
      input.reference_video_urls = videoUrls
      // Edit and extend only take the adaptive ratio; edit also follows the source length
      input.aspect_ratio = 'adaptive'
      input.duration = mode === 'edit' ? -1 : duration
      if (mode === 'edit') {
        const imageUrls = await uploadAll(imageInputsOf(params), 'image/png', 50)
        if (imageUrls.length) input.reference_image_urls = imageUrls
        if (audioUrls.length) input.reference_audio_urls = audioUrls.slice(0, 10)
      }
      return createTask(client, actualModel, input)
    }

    input.duration = duration
    const firstFrame = await uploadRef(client, { base64: params.firstFrameBase64, url: params.firstFrameUrl }, 'image/png')
    const lastFrame = await uploadRef(client, { base64: params.lastFrameBase64, url: params.lastFrameUrl }, 'image/png')
    if (firstFrame || lastFrame) {
      // Frames cannot be combined with reference media
      if (firstFrame) input.first_frame_url = firstFrame
      if (lastFrame) input.last_frame_url = lastFrame
      input.aspect_ratio = ratio
      return createTask(client, actualModel, input)
    }
    const imageUrls = await uploadAll(imageInputsOf(params), 'image/png', 50)
    if (imageUrls.length) input.reference_image_urls = imageUrls
    if (videoUrls.length) input.reference_video_urls = videoUrls
    if (audioUrls.length) input.reference_audio_urls = audioUrls.slice(0, 10)
    const hasRefs = imageUrls.length > 0 || videoUrls.length > 0 || audioUrls.length > 0
    if (hasRefs) input.reference_task_type = 'reference'
    else if (!prompt) throw new Error('HappyWan necesita un prompt.')
    // "adaptive" has no media to follow in plain text-to-video
    input.aspect_ratio = !hasRefs && ratio === 'adaptive' ? '16:9' : ratio
    return createTask(client, actualModel, input)
  }

  // Wan 3.0: multimodal video generation (text-to-video, FF/LF, reference images/videos/audios)
  if (params.model === 'wan/3-0-video' || params.model === 'wan-3-0-video' || params.model === 'wan-3.0') {
    const actualModel = 'wan/3-0-video'
    const wanInput: Record<string, any> = {}
    if (params.prompt) wanInput.prompt = params.prompt

    // Resolution: 480P | 720P | 1080P (default 1080P)
    if (params.resolution) {
      const res = params.resolution.toUpperCase()
      wanInput.resolution = res === '480P' || res === '720P' || res === '1080P' ? res : '1080P'
    } else {
      wanInput.resolution = '1080P'
    }

    // Aspect ratio: adaptive | 16:9 | 4:3 | 1:1 | 3:4 | 9:16 (default adaptive)
    if (params.aspectRatio) {
      wanInput.aspect_ratio = params.aspectRatio
    } else {
      wanInput.aspect_ratio = 'adaptive'
    }

    // Duration: integer (default 5, range [2, 30])
    if (params.duration !== undefined) {
      wanInput.duration = typeof params.duration === 'string' ? parseInt(params.duration) : params.duration
    } else {
      wanInput.duration = 5
    }

    // Audio track: default true
    wanInput.audio = params.sound !== undefined ? !!params.sound : true

    // FF / LF Mode: mutually exclusive with reference_*_urls
    const hasFirstFrame = !!(params.firstFrameBase64 || params.firstFrameUrl)
    if (hasFirstFrame) {
      let ffUrl = params.firstFrameUrl
      if (!ffUrl && params.firstFrameBase64) {
        ffUrl = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
      }
      if (ffUrl) {
        wanInput.first_frame_url = ffUrl
        if (params.lastFrameBase64 || params.lastFrameUrl) {
          let lfUrl = params.lastFrameUrl
          if (!lfUrl && params.lastFrameBase64) {
            lfUrl = await uploadFileBase64(client, params.lastFrameBase64, 'image/png')
          }
          if (lfUrl) wanInput.last_frame_url = lfUrl
        }
      }
    } else {
      // Reference Images (up to 10)
      const refImageUrls: string[] = []
      if (params.imageRefs && params.imageRefs.length > 0) {
        for (const ref of params.imageRefs) {
          if (ref.base64) {
            const url = await uploadFileBase64(client, ref.base64, ref.mime || 'image/png')
            if (url) refImageUrls.push(url)
          } else if (ref.url) {
            refImageUrls.push(ref.url)
          }
        }
      } else if (params.imageBase64) {
        const url = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
        if (url) refImageUrls.push(url)
      } else if (params.imageUrl) {
        refImageUrls.push(params.imageUrl)
      }
      if (refImageUrls.length > 0) {
        wanInput.reference_image_urls = refImageUrls.slice(0, 10)
      }

      // Reference Videos (up to 5 clips)
      if (params.videoRefs && params.videoRefs.length > 0) {
        const refVideoUrls: string[] = []
        for (const ref of params.videoRefs) {
          if (ref.base64) {
            const url = await uploadFileBase64(client, ref.base64, ref.mime || 'video/mp4')
            if (url) refVideoUrls.push(url)
          } else if (ref.url) {
            refVideoUrls.push(ref.url)
          }
        }
        if (refVideoUrls.length > 0) {
          wanInput.reference_video_urls = refVideoUrls.slice(0, 5)
        }
      }

      // Reference Audios (up to 5 clips)
      if (params.audioRefs && params.audioRefs.length > 0) {
        const refAudioUrls: string[] = []
        for (const ref of params.audioRefs) {
          if (ref.base64) {
            const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg')
            const url = await uploadFileBase64(client, audio.base64, audio.mime)
            if (url) refAudioUrls.push(url)
          } else if (ref.audioUrl) {
            refAudioUrls.push(ref.audioUrl)
          }
        }
        if (refAudioUrls.length > 0) {
          wanInput.reference_audio_urls = refAudioUrls.slice(0, 5)
        }
      }
    }

    return createTask(client, actualModel, wanInput)
  }

  // Kling 4.0 / 4.0 Flash: keyframe-to-video (first frame, up to 8 keyframes, last frame; Flash
  // takes only the first frame and runs as text-to-video without it) or reference-to-video
  // (images/videos cited as @image_1 / @video_1; plain text-to-video without them).
  // Flash is 720p only, 3–20 s.
  if (
    params.model === 'kling-4.0/keyframe-to-video' || params.model === 'kling-4.0/reference-to-video' ||
    params.model === 'kling-4.0/flash-keyframe-to-video' || params.model === 'kling-4.0/flash-reference-to-video'
  ) {
    const isFlash = params.model.startsWith('kling-4.0/flash-')
    const imageInputs = imageInputsOf(params)
    const prompt = (params.prompt || '').trim()
    if (!prompt) throw new Error('Kling 4.0 necesita un prompt.')
    const klingInput: Record<string, any> = {
      prompt,
      duration: Math.min(isFlash ? 20 : 30, Math.max(3, Math.round(Number(params.duration) || 5))),
      resolution: !isFlash && String(params.resolution || '').toLowerCase() === '1080p' ? '1080p' : '720p',
    }
    const imageTag = (tag: string) => /^image_(\d+)$/.exec(tag)
    // Uploads that succeeded, with the composer's 1-based @image_N number of each
    const uploadImages = async () => {
      const out: { n: number; url: string }[] = []
      for (let i = 0; i < imageInputs.length; i++) {
        const url = await uploadRef(client, imageInputs[i], 'image/png')
        if (url) out.push({ n: i + 1, url })
      }
      return out
    }

    const firstFrame = await uploadRef(client, { base64: params.firstFrameBase64, url: params.firstFrameUrl }, 'image/png')
    if (params.model === 'kling-4.0/flash-keyframe-to-video') {
      if (params.lastFrameBase64 || params.lastFrameUrl) {
        throw new Error('Kling 4.0 Flash no admite último frame (solo el primero). Usa Kling 4.0 para FF + LF.')
      }
      const firstImage = firstFrame ? undefined : await uploadRef(client, imageInputs[0], 'image/png')
      const first = firstFrame || firstImage
      if (first) {
        klingInput.first_frame_url = first
      } else {
        // Text-to-video: the aspect ratio only applies without a first frame (no "auto" here)
        klingInput.aspect_ratio = params.aspectRatio && ['16:9', '9:16', '1:1', '21:9', '4:3', '3:4'].includes(params.aspectRatio) ? params.aspectRatio : '16:9'
      }
      klingInput.prompt = kling4Mentions(prompt, new Set(first ? ['first_frame'] : []),
        t => t === 'first_frame' ? t : firstImage && imageTag(t)?.[1] === '1' ? 'first_frame' : null)
      return createTask(client, params.model, klingInput)
    }
    if (params.model === 'kling-4.0/keyframe-to-video') {
      const frames = await uploadImages()
      const startImage = firstFrame ? undefined : frames.shift()
      klingInput.first_frame_url = firstFrame || startImage?.url
      if (!klingInput.first_frame_url) throw new Error('Kling 4.0 keyframes needs a first frame')
      const lastFrame = await uploadRef(client, { base64: params.lastFrameBase64, url: params.lastFrameUrl }, 'image/png')
      if (lastFrame) klingInput.last_frame_url = lastFrame
      // Frames (first + keyframes + last) allowed by duration: 3 s → 4 … 8 s → 9, 9 s or longer → 10
      const maxFrames = klingInput.duration >= 9 ? 10 : klingInput.duration + 1
      const maxKeyframes = Math.min(8, maxFrames - 1 - (lastFrame ? 1 : 0))
      const keyframes = maxKeyframes > 0 ? frames.slice(0, maxKeyframes) : []
      if (keyframes.length) klingInput.keyframe_urls = keyframes.map(f => f.url)
      // @image_N → the frame that image became; images left out lose their mention
      const allowed = new Set(['first_frame', ...keyframes.map((_, i) => `keyframe_${i + 1}`), ...(lastFrame ? ['last_frame'] : [])])
      klingInput.prompt = kling4Mentions(prompt, allowed, t => {
        const m = imageTag(t)
        if (!m) return t
        const n = Number(m[1])
        if (startImage?.n === n) return 'first_frame'
        const k = keyframes.findIndex(f => f.n === n)
        return k >= 0 ? `keyframe_${k + 1}` : null
      })
      return createTask(client, params.model, klingInput)
    }

    const imageUrls = (await uploadImages()).map(f => f.url).slice(0, 10)
    const videoUrls: string[] = []
    for (const ref of params.videoRefs || []) {
      const url = await uploadRef(client, ref, 'video/mp4')
      if (url) videoUrls.push(url)
    }
    if (imageUrls.length) klingInput.image_urls = imageUrls
    if (videoUrls.length) klingInput.video_urls = videoUrls.slice(0, 5)
    klingInput.prompt = kling4Mentions(prompt, new Set([
      ...imageUrls.map((_, i) => `image_${i + 1}`),
      ...videoUrls.slice(0, 5).map((_, i) => `video_${i + 1}`),
    ]))
    const hasRefs = imageUrls.length > 0 || videoUrls.length > 0
    const ratio = params.aspectRatio && ['auto', '16:9', '9:16', '1:1', '21:9', '4:3', '3:4'].includes(params.aspectRatio) ? params.aspectRatio : undefined
    klingInput.aspect_ratio = ratio && !(ratio === 'auto' && !hasRefs) ? ratio : hasRefs ? 'auto' : '16:9'
    return createTask(client, params.model, klingInput)
  }

  // Gemini Omni 1.2 Flash (docs.kie.ai/market/google/gemini-omni-flash-1-2): one model, the mode
  // follows the inputs. A video (video_list, ≤ 15 s) → editing: no duration, billed for the input
  // length. Else a first frame (+ last frame, 3–10 s) or text with up to 6 reference images
  // (3–15 s). Images + 2 per video ≤ 7. Audio is always generated; no Omni voices or characters.
  if (params.model === 'google/gemini-omni-flash-1-2') {
    const res = String(params.resolution || '').toLowerCase()
    const omniInput: Record<string, any> = {
      prompt: params.prompt || '',
      resolution: ['360p', '720p', '1080p', '4k'].includes(res) ? res : '720p',
      aspect_ratio: params.aspectRatio === '9:16' || params.aspectRatio === 'auto' ? params.aspectRatio : '16:9',
    }
    const ffRef = params.firstFrameBase64 || params.firstFrameUrl ? { base64: params.firstFrameBase64, url: params.firstFrameUrl } : undefined
    const lfRef = params.lastFrameBase64 || params.lastFrameUrl ? { base64: params.lastFrameBase64, url: params.lastFrameUrl } : undefined
    const videoUrl = await uploadRef(client, params.videoRefs?.[0], 'video/mp4')
    // Frames are exclusive with videos and reference images; a last frame needs a first frame
    const useFrames = !videoUrl && !!ffRef
    const refInputs = useFrames ? imageInputsOf(params) : [...(ffRef ? [ffRef] : []), ...imageInputsOf(params), ...(lfRef ? [lfRef] : [])]
    if (videoUrl) {
      omniInput.video_list = [videoUrl]
    } else {
      const maxDur = useFrames && lfRef ? 10 : 15
      omniInput.duration = Math.min(maxDur, Math.max(3, Math.round(Number(params.duration) || 8)))
    }
    if (useFrames) {
      omniInput.first_frame_url = await uploadRef(client, ffRef, 'image/png')
      const lastFrame = lfRef ? await uploadRef(client, lfRef, 'image/png') : undefined
      if (lastFrame) omniInput.last_frame_url = lastFrame
    } else {
      const slots = videoUrl ? 5 : 6
      const imageUrls: string[] = []
      for (const ref of refInputs) {
        if (imageUrls.length >= slots) break
        const url = await uploadRef(client, ref, 'image/png')
        if (url && !imageUrls.includes(url)) imageUrls.push(url)
      }
      if (imageUrls.length) omniInput.image_urls = imageUrls
    }
    return createTask(client, params.model, omniInput)
  }

  // PixVerse V6 Max (docs.kie.ai/market/pixverse/v6-max-*): text-to-video, or image-to-video with
  // exactly one image (the output follows its aspect ratio). 1–15 s, 360p–1080p in "quality",
  // optional audio. No last frame, references, negative prompt or storyboard.
  if (params.model === 'pixverse-v6-max/text-to-video' || params.model === 'pixverse-v6-max/image-to-video') {
    if (params.lastFrameBase64 || params.lastFrameUrl) {
      throw new Error('PixVerse V6 Max no admite último frame: usa solo una imagen inicial.')
    }
    const res = String(params.resolution || '').toLowerCase().replace('-audio', '')
    const pvInput: Record<string, any> = {
      prompt: params.prompt || '',
      quality: ['360p', '540p', '720p', '1080p'].includes(res) ? res : '720p',
      duration: Math.min(15, Math.max(1, Math.round(Number(params.duration) || 5))),
      generate_audio_switch: !!params.sound,
    }
    const image = (await uploadRef(client, { base64: params.firstFrameBase64, url: params.firstFrameUrl }, 'image/png'))
      || (await uploadRef(client, imageInputsOf(params)[0], 'image/png'))
    if (image) {
      pvInput.image_urls = [image]
      return createTask(client, 'pixverse-v6-max/image-to-video', pvInput)
    }
    const ratios = ['16:9', '4:3', '1:1', '3:4', '9:16', '2:3', '3:2', '21:9']
    pvInput.aspect_ratio = params.aspectRatio && ratios.includes(params.aspectRatio) ? params.aspectRatio : '16:9'
    return createTask(client, 'pixverse-v6-max/text-to-video', pvInput)
  }

  // PixVerse V7 (docs.kie.ai/market/pixverse/v7-*): 3–60 s, 480p/720p/1080p/2k in "quality",
  // optional audio (free). Text-to-video; image-to-video with one image (image_urls, the output
  // follows its ratio); Fusion / reference-to-video with up to 30 images, 5 videos and 5 audios,
  // named image1 / video1 / audio1 and cited as "@image1 " in the prompt. No last frame.
  if (params.model.startsWith('pixverse-v7/')) {
    if (params.lastFrameBase64 || params.lastFrameUrl) {
      throw new Error('PixVerse V7 no admite último fotograma: usa un primer fotograma o referencias.')
    }
    const res = String(params.resolution || '').toLowerCase().replace('-audio', '')
    const pvInput: Record<string, any> = {
      quality: ['480p', '720p', '1080p', '2k'].includes(res) ? res : '720p',
      duration: Math.min(60, Math.max(3, Math.round(Number(params.duration) || 5))),
      generate_audio_switch: !!params.sound,
    }
    const prompt = pixverseV7Prompt(params.prompt)
    const ratios = ['16:9', '4:3', '3:2', '21:9', '1:1', '9:16', '3:4', '2:3']
    const ffRef = params.firstFrameBase64 || params.firstFrameUrl ? { base64: params.firstFrameBase64, url: params.firstFrameUrl } : undefined

    if (params.model === 'pixverse-v7/image-to-video') {
      const image = (await uploadRef(client, ffRef, 'image/png')) || (await uploadRef(client, imageInputsOf(params)[0], 'image/png'))
      if (!image) throw new Error('PixVerse V7 Image-to-Video necesita un primer fotograma o una imagen.')
      pvInput.image_urls = [image]
      if (prompt) pvInput.prompt = prompt
      return createTask(client, params.model, pvInput)
    }

    if (params.model === 'pixverse-v7/reference-to-video') {
      const imageRefs = [...(ffRef ? [ffRef] : []), ...imageInputsOf(params)]
      if (imageRefs.length > 30) throw new Error('PixVerse V7 admite como máximo 30 imágenes de referencia.')
      if ((params.videoRefs?.length || 0) > 5 || (params.audioRefs?.length || 0) > 5) {
        throw new Error('PixVerse V7 admite como máximo 5 videos y 5 audios de referencia (30 s en total por tipo).')
      }
      const imageUrls: string[] = []
      for (const ref of imageRefs) {
        const url = await uploadRef(client, ref, 'image/png')
        if (url) imageUrls.push(url)
      }
      const videoUrls: string[] = []
      for (const ref of params.videoRefs || []) {
        const url = await uploadRef(client, ref, 'video/mp4')
        if (url) videoUrls.push(url)
      }
      const audioUrls: string[] = []
      for (const ref of params.audioRefs || []) {
        if (ref.base64) {
          const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg')
          const url = await uploadFileBase64(client, audio.base64, audio.mime)
          if (url) audioUrls.push(url)
        } else if (ref.audioUrl) {
          audioUrls.push(ref.audioUrl)
        }
      }
      if (!imageUrls.length && !videoUrls.length) throw new Error('PixVerse V7 Fusion necesita al menos una imagen o un video de referencia.')
      if (!prompt) throw new Error('PixVerse V7 Fusion necesita un prompt que cite las referencias (@image1, @video1, @audio1).')
      pvInput.prompt = prompt
      if (imageUrls.length) pvInput.image_references = imageUrls.map((image_url, i) => ({ image_url, ref_name: `image${i + 1}` }))
      if (videoUrls.length) pvInput.video_references = videoUrls.map((video_url, i) => ({ video_url, ref_name: `video${i + 1}` }))
      if (audioUrls.length) pvInput.audio_references = audioUrls.map((audio_url, i) => ({ audio_url, ref_name: `audio${i + 1}` }))
      // The documented examples send a fixed ratio; "auto" is not listed for KIE, so it falls back to 16:9
      pvInput.aspect_ratio = params.aspectRatio && ratios.includes(params.aspectRatio) ? params.aspectRatio : '16:9'
      return createTask(client, params.model, pvInput)
    }

    if (!prompt) throw new Error('PixVerse V7 necesita un prompt.')
    pvInput.prompt = prompt
    pvInput.aspect_ratio = params.aspectRatio && ratios.includes(params.aspectRatio) ? params.aspectRatio : '16:9'
    return createTask(client, 'pixverse-v7/text-to-video', pvInput)
  }

  // Muse Video 2.0 (Meta, docs.kie.ai/market/muse/video-2-0, 2026-12-19): one endpoint, 720p with
  // sound, 4–30 s (or -1 = the model decides). Up to 20 images, 5 videos (≤ 30 s in total) and
  // 5 audios, cited as @Image1 / @Video1 / @Audio1 in array order. No first / last frame fields:
  // image-to-video is a reference image plus the prompt. The renderer-only id muse/video-2-0/extend
  // sends the attached video as previous_video (the result is only the new clip). The input is
  // strict: images, aspect_ratio or watermark return 422.
  if (params.model === 'muse/video-2-0' || params.model === 'muse/video-2-0/extend') {
    const extend = params.model.endsWith('/extend')
    if (params.lastFrameBase64 || params.lastFrameUrl) {
      throw new Error('Muse Video 2 no admite último fotograma: usa imágenes de referencia y descríbelo en el prompt.')
    }
    const prompt = museVideoPrompt(params.prompt)
    if (!prompt) throw new Error('Muse Video 2 necesita un prompt.')
    if (prompt.length > 32000) throw new Error('El prompt de Muse Video 2 admite como máximo 32000 caracteres.')

    // The first frame goes after the attached images so the composer's @Image tags keep their numbers
    const ffRef = params.firstFrameBase64 || params.firstFrameUrl ? { base64: params.firstFrameBase64, url: params.firstFrameUrl } : undefined
    const imageRefs = [...imageInputsOf(params), ...(ffRef ? [ffRef] : [])]
    const videoRefs = params.videoRefs || []
    if (imageRefs.length > 20) throw new Error('Muse Video 2 admite como máximo 20 imágenes de referencia.')
    if ((params.audioRefs?.length || 0) > 5) throw new Error('Muse Video 2 admite como máximo 5 audios de referencia.')
    if (extend) {
      if (!videoRefs.length) throw new Error('Muse Video 2 Extend necesita el video que se va a continuar.')
      if (videoRefs.length > 1) throw new Error('Muse Video 2 Extend admite un solo video: el plano que se va a continuar.')
    } else if (videoRefs.length > 5) {
      throw new Error('Muse Video 2 admite como máximo 5 videos de referencia (30 s en total).')
    }

    const requested = Math.round(Number(params.duration))
    const ratio = params.aspectRatio === 'adaptive' ? 'auto' : params.aspectRatio
    const museInput: Record<string, any> = {
      prompt,
      ratio: ratio && ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'auto'].includes(ratio) ? ratio : '16:9',
      resolution: '720p',
      duration: requested === -1 ? -1 : Math.min(30, Math.max(4, requested || 10)),
    }

    const imageUrls: string[] = []
    for (const ref of imageRefs) {
      const url = await uploadRef(client, ref, 'image/png')
      if (url) imageUrls.push(url)
    }
    const videoUrls: string[] = []
    for (const ref of videoRefs) {
      const url = await uploadRef(client, ref, 'video/mp4')
      if (url) videoUrls.push(url)
    }
    const audioUrls: string[] = []
    for (const ref of params.audioRefs || []) {
      if (ref.base64) {
        const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg')
        const url = await uploadFileBase64(client, audio.base64, audio.mime)
        if (url) audioUrls.push(url)
      } else if (ref.audioUrl) {
        audioUrls.push(ref.audioUrl)
      }
    }
    if (imageUrls.length) museInput.reference_images = imageUrls
    if (audioUrls.length) museInput.reference_audios = audioUrls
    if (extend) {
      if (!videoUrls.length) throw new Error('Muse Video 2 Extend no pudo subir el video que se va a continuar.')
      museInput.previous_video = videoUrls[0]
    } else if (videoUrls.length) {
      museInput.reference_videos = videoUrls
    }
    return createTask(client, 'muse/video-2-0', museInput)
  }

  // Kling 4.5 Preview (docs.kie.ai/market/kling/v4-5-preview-text-to-video and
  // .../v4-5-preview-image-to-video, 2026-12-19): 3–45 s at 480p or 1080p, audio always on.
  // Text-to-video takes aspect_ratio; image-to-video takes a start frame (required) and an optional
  // end frame, and has no aspect_ratio. No reference media and no draft → final step: 480p is just
  // the cheaper resolution. The duration is always sent: without it KIE bills the length the prompt
  // states, or 30 s.
  if (params.model.startsWith('kling-4.5-preview/')) {
    if ((params.videoRefs?.length || 0) > 0 || (params.audioRefs?.length || 0) > 0) {
      throw new Error('Kling 4.5 Preview no admite videos ni audios de referencia.')
    }
    const res = String(params.resolution || '').toLowerCase()
    const klingInput: Record<string, any> = {
      // The composer may append "-audio" to the resolution of Kling models
      resolution: res.startsWith('480p') ? '480p' : '1080p',
      duration: Math.min(45, Math.max(3, Math.round(Number(params.duration) || 5))),
    }
    const prompt = (params.prompt || '').trim()
    const hasLastFrame = !!(params.lastFrameBase64 || params.lastFrameUrl)
    // A single attached image stands in for the start frame, as in the other image-to-video models
    const ffRef = params.firstFrameBase64 || params.firstFrameUrl
      ? { base64: params.firstFrameBase64, url: params.firstFrameUrl }
      : imageInputsOf(params)[0]

    if (params.model === 'kling-4.5-preview/image-to-video' || ffRef || hasLastFrame) {
      if (!ffRef) {
        throw new Error(hasLastFrame
          ? 'Kling 4.5 Preview no admite solo último fotograma: agrega también el primero.'
          : 'Kling 4.5 Preview Image-to-Video necesita un primer fotograma.')
      }
      const firstFrame = await uploadRef(client, ffRef, 'image/png')
      if (!firstFrame) throw new Error('Kling 4.5 Preview no pudo subir el primer fotograma.')
      klingInput.first_frame_url = firstFrame
      if (hasLastFrame) {
        const lastFrame = await uploadRef(client, { base64: params.lastFrameBase64, url: params.lastFrameUrl }, 'image/png')
        if (lastFrame) klingInput.last_frame_url = lastFrame
      }
      if (prompt) klingInput.prompt = prompt
      return createTask(client, 'kling-4.5-preview/image-to-video', klingInput)
    }

    if (!prompt) throw new Error('Kling 4.5 Preview necesita un prompt.')
    klingInput.prompt = prompt
    const ratio = params.aspectRatio
    klingInput.aspect_ratio = ratio && ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(ratio) ? ratio : 'auto'
    return createTask(client, 'kling-4.5-preview/text-to-video', klingInput)
  }

  // KIE Video Upscale (docs.kie.ai/market/kie/video-upscale): one public source video (≤ 50 MB,
  // ≤ 60 s, checked after download) fitted into a 1080P / 2K / 4K box. Length, fps and audio kept.
  if (params.model === 'video/upscale') {
    const videoUrl = await uploadRef(client, params.videoRefs?.[0], 'video/mp4')
    if (!videoUrl) throw new Error('KIE Video Upscale necesita un video de origen.')
    const res = String(params.resolution || '').toUpperCase()
    return createTask(client, params.model, { video_url: videoUrl, resolution: ['1080P', '2K', '4K'].includes(res) ? res : '2K' })
  }

  // Grok Imagine Video 1.5 Preview: image_urls is required (one image, cited as @image1); first and
  // last frame optional, first frame alone doubles as the image. 1–15 s, 480p/720p/1080p.
  // With a first frame, attached images after the first become mid-video keyframes (up to 4).
  if (params.model === 'grok-imagine-video-1-5-preview') {
    const firstFrame = await uploadRef(client, { base64: params.firstFrameBase64, url: params.firstFrameUrl }, 'image/png')
    const lastFrame = await uploadRef(client, { base64: params.lastFrameBase64, url: params.lastFrameUrl }, 'image/png')
    const grokImages = imageInputsOf(params)
    const image = (await uploadRef(client, grokImages[0], 'image/png')) || firstFrame
    if (!image) throw new Error('Grok Imagine Video 1.5 necesita una imagen o un primer frame')
    const res = String(params.resolution || '').toLowerCase()
    const grokInput: Record<string, any> = {
      prompt: params.prompt || '',
      image_urls: [image],
      resolution: res === '720p' || res === '1080p' ? res : '480p',
      duration: Math.min(15, Math.max(1, Math.round(Number(params.duration) || 8))),
      aspect_ratio: params.aspectRatio && ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', 'auto'].includes(params.aspectRatio) ? params.aspectRatio : 'auto',
    }
    if (firstFrame) grokInput.first_frame_url = firstFrame
    if (lastFrame) grokInput.last_frame_url = lastFrame
    if (params.sound !== undefined) grokInput.enable_audio = !!params.sound
    // Keyframes ({ url, timestamp_s }): whole seconds strictly inside the clip, ≥ 1/3 s apart.
    // Spread evenly; at most duration − 1 of them so every timestamp is a distinct second.
    if (firstFrame && grokImages.length > 1) {
      const dur: number = grokInput.duration
      const keyframeUrls: string[] = []
      for (const ref of grokImages.slice(1, 1 + Math.min(4, dur - 1))) {
        const url = await uploadRef(client, ref, 'image/png')
        if (url) keyframeUrls.push(url)
      }
      if (keyframeUrls.length) {
        grokInput.keyframes = keyframeUrls.map((url, i) => ({ url, timestamp_s: Math.round(((i + 1) * dur) / (keyframeUrls.length + 1)) }))
      }
    }
    return createTask(client, params.model, grokInput)
  }

  // Vidu Q4 Preview: image-to-video (first frame; output keeps its aspect ratio) or reference-to-video
  // (1–15 images, up to 3 MP3 voice clips of 3–12 s). No text-to-video. 3–16 s, 540p–4K.
  if (params.model === 'vidu-q4/image-to-video' || params.model === 'vidu-q4/reference-to-video') {
    if (params.lastFrameBase64 || params.lastFrameUrl) throw new Error('Vidu Q4 no admite último frame (solo el primero)')
    const res = String(params.resolution || '').toLowerCase()
    const viduInput: Record<string, any> = {
      duration: Math.min(16, Math.max(3, Math.round(Number(params.duration) || 5))),
      resolution: ['540p', '720p', '1080p', '2k', '4k'].includes(res) ? res : '720p',
      audio: params.sound !== undefined ? !!params.sound : true,
    }
    if (params.prompt) viduInput.prompt = params.prompt

    if (params.model === 'vidu-q4/image-to-video') {
      const first = (await uploadRef(client, { base64: params.firstFrameBase64, url: params.firstFrameUrl }, 'image/png'))
        || (await uploadRef(client, imageInputsOf(params)[0], 'image/png'))
      if (!first) throw new Error('Vidu Q4 image-to-video necesita una imagen o un primer frame')
      viduInput.image_url = first
      return createTask(client, params.model, viduInput)
    }

    if (!params.prompt) throw new Error('Vidu Q4 reference-to-video necesita un prompt')
    const refImages = [
      ...(params.firstFrameBase64 || params.firstFrameUrl ? [{ base64: params.firstFrameBase64, url: params.firstFrameUrl }] : []),
      ...imageInputsOf(params),
    ]
    const imageUrls: string[] = []
    for (const ref of refImages) {
      if (imageUrls.length >= 15) break
      const url = await uploadRef(client, ref, 'image/png')
      if (url) imageUrls.push(url)
    }
    if (imageUrls.length === 0) throw new Error('Vidu Q4 reference-to-video necesita al menos una imagen')
    viduInput.reference_image_urls = imageUrls
    const audioUrls: string[] = []
    for (const ref of (params.audioRefs || []).slice(0, 3)) {
      if (ref.audioUrl && /^https?:/.test(ref.audioUrl)) {
        audioUrls.push(ref.audioUrl)
      } else if (ref.base64) {
        const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg', MP3_ONLY_MIMES)
        const url = await uploadFileBase64(client, audio.base64, audio.mime)
        if (url) audioUrls.push(url)
      }
    }
    if (audioUrls.length) viduInput.reference_audio_urls = audioUrls
    viduInput.aspect_ratio = params.aspectRatio && ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(params.aspectRatio) ? params.aspectRatio : '16:9'
    return createTask(client, params.model, viduInput)
  }

  // Grok Imagine: single model routed by attachments — text-to-video, image-to-video or extend
  if (params.model === 'grok-imagine/text-to-video' || params.model === 'grok-imagine/image-to-video' || params.model === 'grok-imagine/extend') {
    const grokInput: Record<string, any> = { prompt: params.prompt, mode: 'normal' }
    if (params.aspectRatio) grokInput.aspect_ratio = params.aspectRatio
    if (params.resolution === '480p' || params.resolution === '720p' || params.resolution === '1080p') grokInput.resolution = params.resolution

    if (params.model === 'grok-imagine/extend') {
      // Extend requires the KIE task id of a previously generated KIE video. Resolve it from the
      // attached video ref's asset id when available.
      let kieTaskId = ''
      const videoRef = params.videoRefs?.[0]
      if (videoRef?.assetId) {
        try {
          const asset = getRawDb().prepare('SELECT * FROM assets WHERE id = ?').get(videoRef.assetId) as any
          if (asset?.taskId) {
            const db = getRawDb()
            const task = (db.prepare('SELECT * FROM tasks WHERE task_id = ?').get(asset.taskId) || db.prepare('SELECT * FROM openfield_tasks WHERE task_id = ?').get(asset.taskId)) as any
            kieTaskId = task?.openfieldTaskId || task?.openfield_task_id || task?.external_id || task?.kieTaskId || ''
          }
        } catch {}
      }
      if (!kieTaskId) {
        throw new Error('Extend solo funciona con videos generados por KIE.ai. Adjunta un video desde tu biblioteca.')
      }
      grokInput.task_id = kieTaskId
      grokInput.extend_at = '0'
      grokInput.extend_times = String(Number(params.duration) === 10 ? 10 : 6)
      delete grokInput.mode
      delete grokInput.aspect_ratio
    } else if (params.model === 'grok-imagine/image-to-video') {
      const urls: string[] = []
      if (params.imageRefs && params.imageRefs.length > 0) {
        for (const ref of params.imageRefs) {
          const url = await uploadFileBase64(client, ref.base64, ref.mime)
          if (url) urls.push(url)
        }
      } else if (params.imageBase64) {
        const url = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
        if (url) urls.push(url)
      }
      if (urls.length === 0) throw new Error('Image-to-video requires at least one image')
      // 1080p only supports a single image (multi-image + aspect_ratio need 480p/720p)
      if (grokInput.resolution === '1080p' && urls.length > 1) {
        throw new Error('1080p solo soporta una imagen de referencia. Usa 720p o 480p para múltiples referencias.')
      }
      grokInput.image_urls = urls.slice(0, 7)
      if (params.duration !== undefined) grokInput.duration = String(Number(params.duration) || 6)
    } else {
      if (params.duration !== undefined) grokInput.duration = Number(params.duration) || 6
    }
    return createTask(client, params.model, grokInput)
  }

  const input: Record<string, any> = { prompt: params.prompt }

  // MiniMax H3 (Hailuo 03): three KIE modes — text-to-video, image-to-video (FF/LF) and
  // reference-to-video (image/video/audio references, up to 9/3/3 files).
  const isMinimaxH3 = params.model.startsWith('minimax-h3/')
  if (isMinimaxH3) {
    const mmInput: Record<string, any> = { prompt: params.prompt }
    if (params.duration !== undefined) {
      mmInput.duration = typeof params.duration === 'string' ? parseInt(params.duration) : params.duration
    }
    if (params.resolution) {
      const resUpper = params.resolution.trim().toUpperCase()
      if (resUpper === '768P' || resUpper === '2K' || resUpper === '4K') {
        mmInput.resolution = resUpper
      } else if (resUpper === '768') {
        mmInput.resolution = '768P'
      } else {
        mmInput.resolution = params.resolution
      }
    }

    if (params.model === 'minimax-h3/text-to-video') {
      mmInput.aspect_ratio = params.aspectRatio && params.aspectRatio !== 'adaptive' ? params.aspectRatio : '16:9'
    } else if (params.model === 'minimax-h3/image-to-video') {
      if (params.firstFrameBase64) {
        const ffUrl = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
        if (ffUrl) mmInput.first_frame_url = ffUrl
      }
      if (params.lastFrameBase64) {
        const lfUrl = await uploadFileBase64(client, params.lastFrameBase64, 'image/png')
        if (lfUrl) mmInput.last_frame_url = lfUrl
      }
      if (!mmInput.first_frame_url && !mmInput.last_frame_url) {
        const startImage = params.imageRefs?.[0] || (params.imageBase64 ? { base64: params.imageBase64, mime: params.imageMime || 'image/png' } : null)
        if (startImage) {
          const url = await uploadFileBase64(client, startImage.base64, startImage.mime)
          if (url) mmInput.first_frame_url = url
        }
      }
      if (!mmInput.first_frame_url && !mmInput.last_frame_url) {
        throw new Error('MiniMax H3 image-to-video requiere una imagen o frames FF/LF')
      }
    } else if (params.model === 'minimax-h3/reference-to-video') {
      const refImageUrls: string[] = []
      if (params.imageRefs && params.imageRefs.length > 0) {
        for (const ref of params.imageRefs.slice(0, 9)) {
          const url = await uploadFileBase64(client, ref.base64, ref.mime)
          if (url) refImageUrls.push(url)
        }
      } else if (params.imageBase64) {
        const url = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
        if (url) refImageUrls.push(url)
      }
      if (refImageUrls.length > 0) mmInput.reference_image_urls = refImageUrls

      if (params.videoRefs && params.videoRefs.length > 0) {
        const refVideoUrls: string[] = []
        for (const ref of params.videoRefs.slice(0, 3)) {
          const url = await uploadFileBase64(client, ref.base64, ref.mime)
          if (url) refVideoUrls.push(url)
        }
        if (refVideoUrls.length > 0) mmInput.reference_video_urls = refVideoUrls
      }

      if (params.audioRefs && params.audioRefs.length > 0) {
        const refAudioUrls: string[] = []
        for (const ref of params.audioRefs.slice(0, 3)) {
          if (ref.base64) {
            const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg')
            const url = await uploadFileBase64(client, audio.base64, audio.mime)
            if (url) refAudioUrls.push(url)
          }
        }
        if (refAudioUrls.length > 0) mmInput.reference_audio_urls = refAudioUrls
      }

      if (!mmInput.reference_image_urls && !mmInput.reference_video_urls) {
        throw new Error('MiniMax H3 reference-to-video requiere al menos una imagen o video de referencia')
      }
      if (params.aspectRatio && params.aspectRatio !== 'adaptive') {
        mmInput.aspect_ratio = params.aspectRatio
      }
    }

    return createTask(client, params.model, mmInput)
  }


  const isKling = params.model.startsWith('kling')
  const isPixverseV6 = params.model.startsWith('pixverse-v6/')
  if (isKling) {
    if (params.duration !== undefined) input.duration = String(params.duration)
  } else if (isPixverseV6) {
    if (params.duration !== undefined) input.duration = typeof params.duration === 'string' ? parseInt(params.duration) : params.duration
  } else if (params.duration !== undefined) {
    input.duration = typeof params.duration === 'string' ? parseInt(params.duration) : params.duration
  }
  if (isPixverseV6) {
    if (params.model === 'pixverse-v6/text-to-video' || params.model === 'pixverse-v6/reference-to-video') {
      if (params.aspectRatio) input.aspect_ratio = params.aspectRatio
    }
  } else if (params.aspectRatio) {
    input.aspect_ratio = params.aspectRatio
  }
  if (isKling) {
    const res = params.resolution || 'std'
    input.mode = res.replace('-audio', '')
    if (params.sound) {
      input.sound = true
    } else {
      input.sound = false
    }

    // Multi-shot support
    if (params.multiShots && params.multiPrompt?.length) {
      input.multi_shots = true
      input.multi_prompt = params.multiPrompt.map(s => ({ prompt: s.prompt, duration: s.duration }))
    } else {
      input.multi_shots = false
    }

    // Kling i2v: use image_urls for reference/start image
    const urls: string[] = []

    // 1. Check direct HTTP URL
    if (params.firstFrameUrl && params.firstFrameUrl.startsWith('http')) {
      urls.push(params.firstFrameUrl)
    } else if (params.imageUrl && params.imageUrl.startsWith('http')) {
      urls.push(params.imageUrl)
    }

    // 2. Check imageRefs
    if (params.imageRefs && params.imageRefs.length > 0) {
      for (const ref of params.imageRefs) {
        let b64 = ref.base64
        let mime = ref.mime || 'image/png'
        if (!b64 && ref.assetId) {
          const assetData = await getAssetBase64(ref.assetId)
          if (assetData) {
            b64 = assetData.base64
            mime = assetData.mime || mime
          }
        }
        if (b64) {
          const url = await uploadFileBase64(client, b64, mime)
          if (url) urls.push(url)
        } else if (ref.url && ref.url.startsWith('http')) {
          urls.push(ref.url)
        }
      }
    }

    // 3. Check imageBase64 or firstFrameBase64 / firstFrameAssetId
    if (params.imageBase64) {
      const url = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
      if (url) urls.push(url)
    } else if (params.firstFrameBase64) {
      const url = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
      if (url) urls.push(url)
    } else if (params.firstFrameAssetId && urls.length === 0) {
      const assetData = await getAssetBase64(params.firstFrameAssetId)
      if (assetData) {
        const url = await uploadFileBase64(client, assetData.base64, assetData.mime || 'image/png')
        if (url) urls.push(url)
      }
    }

    if (urls.length > 0) {
      input.image_urls = urls
      input.first_frame_url = urls[0]
    }

    // Kling FF/LF frames
    if (params.firstFrameBase64 && !input.first_frame_url) {
      const ffUrl = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
      if (ffUrl) input.first_frame_url = ffUrl
    }
    if (params.lastFrameBase64) {
      const lfUrl = await uploadFileBase64(client, params.lastFrameBase64, 'image/png')
      if (lfUrl) input.last_frame_url = lfUrl
    }
  } else if (isPixverseV6) {
    if (params.resolution && ['360p', '540p', '720p', '1080p'].includes(params.resolution)) input.quality = params.resolution
    if (params.sound) {
      input.generate_audio_switch = true
    } else {
      input.generate_audio_switch = false
    }

    if (params.model === 'pixverse-v6/image-to-video') {
      // Image-to-video: FF/LF frames (PixVerse FF mode) or attached images, up to 2 (API limit)
      const urls: string[] = []
      const images: { base64: string; mime: string }[] = []
      if (params.firstFrameBase64) images.push({ base64: params.firstFrameBase64, mime: 'image/png' })
      if (params.lastFrameBase64) images.push({ base64: params.lastFrameBase64, mime: 'image/png' })
      if (params.imageRefs && params.imageRefs.length > 0) {
        for (const ref of params.imageRefs) {
          if (ref.base64) images.push({ base64: ref.base64, mime: ref.mime || 'image/png' })
        }
      } else if (params.imageBase64) {
        images.push({ base64: params.imageBase64, mime: params.imageMime || 'image/png' })
      }
      const seen = new Set<string>()
      for (const img of images) {
        if (seen.has(img.base64)) continue
        seen.add(img.base64)
        if (urls.length >= 2) break
        const url = await uploadFileBase64(client, img.base64, img.mime)
        if (url) urls.push(url)
      }
      if (urls.length > 0) input.image_urls = urls
    } else if (params.model === 'pixverse-v6/transition') {
      if (params.firstFrameBase64) {
        const ffUrl = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
        if (ffUrl) input.first_frame_image_url = ffUrl
      }
      if (params.lastFrameBase64) {
        const lfUrl = await uploadFileBase64(client, params.lastFrameBase64, 'image/png')
        if (lfUrl) input.last_frame_image_url = lfUrl
      }
    } else if (params.model === 'pixverse-v6/reference-to-video') {
      const imageRefsOut: { image_url: string; ref_name: string; type?: string }[] = []
      const allImages: { base64: string; mime: string; name?: string; refType?: string }[] = []
      if (params.imageBase64) allImages.push({ base64: params.imageBase64, mime: params.imageMime || 'image/png' })
      if (params.imageRefs) {
        for (const ref of params.imageRefs) {
          if (ref.base64) allImages.push({ base64: ref.base64, mime: ref.mime || 'image/png', name: ref.name, refType: ref.refType })
        }
      }
      for (let i = 0; i < allImages.length; i++) {
        const url = await uploadFileBase64(client, allImages[i].base64, allImages[i].mime)
        if (url) imageRefsOut.push({
          image_url: url,
          ref_name: allImages[i].name || `ref_${i}`,
          type: allImages[i].refType === 'background' ? 'background' : 'subject',
        })
      }
      if (imageRefsOut.length > 0) input.image_references = imageRefsOut
    }
  } else if (params.resolution) {
    input.resolution = params.resolution
  }

  const isSeedance = params.model.startsWith('bytedance/')

  // Upload and set first/last frame URLs (FF/LF mode) — skip for Kling and PixVerse V6 (handled above)
  if (!isKling && !isPixverseV6) {
    if (params.firstFrameBase64) {
      const ffUrl = await uploadFileBase64(client, params.firstFrameBase64, 'image/png')
      if (ffUrl) input.first_frame_url = ffUrl
    }
    if (params.lastFrameBase64) {
      const lfUrl = await uploadFileBase64(client, params.lastFrameBase64, 'image/png')
      if (lfUrl) input.last_frame_url = lfUrl
    }
  }

  // Upload and set reference image URLs
  if (isSeedance) {
    const refImageUrls: string[] = []
    if (params.imageRefs && params.imageRefs.length > 0) {
      for (const ref of params.imageRefs) {
        if (ref.base64) {
          const url = await uploadFileBase64(client, ref.base64, ref.mime || 'image/png')
          if (url) refImageUrls.push(url)
        }
      }
    } else if (params.imageBase64) {
      const url = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
      if (url) refImageUrls.push(url)
    }
    if (refImageUrls.length > 0) input.reference_image_urls = refImageUrls

    // Upload and set reference video URLs
    if (params.videoRefs && params.videoRefs.length > 0) {
      const refVideoUrls: string[] = []
      for (const ref of params.videoRefs) {
        if (ref.base64) {
          const url = await uploadFileBase64(client, ref.base64, ref.mime || 'video/mp4')
          if (url) refVideoUrls.push(url)
        }
      }
      if (refVideoUrls.length > 0) input.reference_video_urls = refVideoUrls
    }

    // Upload and set reference audio URLs
    if (params.audioRefs && params.audioRefs.length > 0) {
      const refAudioUrls: string[] = []
      for (const ref of params.audioRefs) {
        if (ref.base64) {
          const audio = await ensureKieAudioRef(ref.base64, ref.mime || 'audio/mpeg')
          const url = await uploadFileBase64(client, audio.base64, audio.mime)
          if (url) refAudioUrls.push(url)
        }
      }
      if (refAudioUrls.length > 0) input.reference_audio_urls = refAudioUrls
    }

    if (params.model === 'bytedance/seedance-2-5') {
      // Seedance 2.5 uses generate_audio (see KIE createTask schema)
      input.generate_audio = !!params.sound
      // Draft: a 480p sample billed at the 480p rate; its task id later feeds bytedance/seedance-2-5-draft
      if (params.draft === true) {
        input.draft = true
        input.resolution = '480p'
      }
    } else {
      input.sound = !!params.sound
    }
  } else if (!isKling && !isSeedance && !isPixverseV6) {
    // Non-Seedance, non-Kling, non-PixVerse models use image_urls
    const urls: string[] = []
    if (params.imageRefs && params.imageRefs.length > 0) {
      for (const ref of params.imageRefs) {
        if (ref.base64) {
          const url = await uploadFileBase64(client, ref.base64, ref.mime || 'image/png')
          if (url) urls.push(url)
        }
      }
    } else if (params.imageBase64) {
      const imageUrl = await uploadFileBase64(client, params.imageBase64, params.imageMime || 'image/png')
      if (imageUrl) urls.push(imageUrl)
    }
    if (urls.length > 0) input.image_urls = urls
  }

  return createTask(client, params.model, input)
}

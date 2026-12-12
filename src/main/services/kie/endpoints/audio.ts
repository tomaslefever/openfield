import type { OpenfieldApiClient } from '../client'
import type { GenerateAudioParams } from '../types'
import { createTask } from './create-task'
import { buildKieTtsInput, isKieTtsModel } from '../tts'
import { buildKieSunoInput, isKieSunoModel, KIE_SUNO_TASK_MODEL } from '../music'
import { buildKieSeedAudioInput, isKieSeedAudioModel } from '../seed-audio'
import { uploadFileBase64 } from './upload'

/**
 * Audio generation (TTS / music): builds the input payload and creates the task.
 */
export async function generateAudio(client: OpenfieldApiClient, params: GenerateAudioParams): Promise<string> {
  console.log('[OF] generateAudio:', { model: params.model, prompt: params.prompt?.substring(0, 50), duration: params.duration })

  if (isKieTtsModel(params.model)) {
    return createTask(client, params.model, buildKieTtsInput(params))
  }
  if (isKieSunoModel(params.model)) {
    return createTask(client, KIE_SUNO_TASK_MODEL, buildKieSunoInput(params))
  }
  if (isKieSeedAudioModel(params.model)) {
    // KIE only takes public URLs: local media is uploaded first
    const upload = async (refs: { base64?: string; url?: string; mime?: string }[] | undefined, fallbackMime: string, label: string) => {
      const urls: string[] = []
      for (const ref of refs || []) {
        if (ref?.url && /^https?:/.test(ref.url)) { urls.push(ref.url); continue }
        if (!ref?.base64) continue
        const url = await uploadFileBase64(client, ref.base64, ref.mime || fallbackMime)
        if (!url) throw new Error(`No se pudo subir ${label} a KIE.`)
        urls.push(url)
      }
      return urls
    }
    const imageRefs = params.imageRefs?.length
      ? params.imageRefs
      : params.imageBase64 ? [{ base64: params.imageBase64, mime: params.imageMime }] : []
    const media = {
      audios: await upload(params.audioRefs, 'audio/mpeg', 'el audio'),
      videos: await upload(params.videoRefs, 'video/mp4', 'el video'),
      images: await upload(imageRefs, 'image/png', 'la imagen'),
    }
    return createTask(client, params.model, buildKieSeedAudioInput(params, media))
  }

  const input: Record<string, any> = { prompt: params.prompt }
  if (params.duration !== undefined) {
    input.duration = typeof params.duration === 'string' ? parseInt(params.duration) : params.duration
  }

  return createTask(client, params.model, input)
}

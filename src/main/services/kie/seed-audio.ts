/**
 * Seed Audio 1.5 (ByteDance) on KIE: createTask input shapes of its four models.
 * Docs: https://docs.kie.ai/market/bytedance/seed-audio-1-5-text-to-audio
 *       https://docs.kie.ai/market/bytedance/seed-audio-1-5-video-to-audio
 *       https://docs.kie.ai/market/bytedance/seed-audio-1-5-video-dubbing
 *       https://docs.kie.ai/market/bytedance/seed-audio-1-5-audio-separation
 *
 * Each model rejects (422) the fields of the others, even empty, so every input is built
 * from scratch with only its own fields.
 */

export const KIE_SEED_AUDIO_T2A = 'bytedance/seed-audio-1-5-text-to-audio'
export const KIE_SEED_AUDIO_V2A = 'bytedance/seed-audio-1-5-video-to-audio'
export const KIE_SEED_AUDIO_DUBBING = 'bytedance/seed-audio-1-5-video-dubbing'
export const KIE_SEED_AUDIO_SEPARATION = 'bytedance/seed-audio-1-5-audio-separation'

const KIE_SEED_AUDIO_MODELS = [KIE_SEED_AUDIO_T2A, KIE_SEED_AUDIO_V2A, KIE_SEED_AUDIO_DUBBING, KIE_SEED_AUDIO_SEPARATION]

/** target_language of video dubbing / translation (the same 30 values on KIE and fal) */
export const SEED_AUDIO_LANGUAGES = [
  'zh', 'en', 'ja', 'ko', 'de', 'fr', 'pt-BR', 'th', 'id', 'vi', 'ms', 'fil', 'it', 'ru', 'nl', 'pl', 'tr', 'sv',
  'es-ES', 'es-MX', 'ar', 'pt-PT', 'fi', 'da', 'no', 'cs', 'hu', 'el', 'ro', 'hi',
]

export const SEED_AUDIO_MAX_PROMPT = 10000
export const SEED_AUDIO_MAX_REFERENCE_AUDIOS = 6

export function isKieSeedAudioModel(model: string): boolean {
  return KIE_SEED_AUDIO_MODELS.includes(model)
}

/** `es` / `pt` and wrong casing → the enum value; undefined when the language is not offered */
export function normalizeSeedAudioLanguage(value: unknown): string | undefined {
  const v = String(value || '').trim()
  if (!v) return undefined
  const alias: Record<string, string> = { es: 'es-ES', pt: 'pt-BR' }
  const wanted = (alias[v.toLowerCase()] || v).toLowerCase()
  return SEED_AUDIO_LANGUAGES.find(l => l.toLowerCase() === wanted)
}

export interface KieSeedAudioParams {
  model: string
  prompt?: string
  text?: string
  outputFormat?: string
  targetLanguage?: string
}

/** Public URLs of the media attached to the task, already uploaded by the caller */
export interface KieSeedAudioMedia {
  audios: string[]
  videos: string[]
  images: string[]
}

/** Builds the createTask `input` for a Seed Audio 1.5 model on KIE */
export function buildKieSeedAudioInput(params: KieSeedAudioParams, media: KieSeedAudioMedia): Record<string, any> {
  const prompt = (params.prompt || params.text || '').trim()
  if (prompt.length > SEED_AUDIO_MAX_PROMPT) {
    throw new Error(`Seed Audio 1.5 acepta hasta ${SEED_AUDIO_MAX_PROMPT.toLocaleString('es')} caracteres en el prompt.`)
  }
  const output_format = String(params.outputFormat || '').toLowerCase() === 'wav' ? 'wav' : 'mp3'
  const references = () => {
    if (media.audios.length > SEED_AUDIO_MAX_REFERENCE_AUDIOS) {
      throw new Error(`Seed Audio 1.5 admite como máximo ${SEED_AUDIO_MAX_REFERENCE_AUDIOS} audios de referencia.`)
    }
    return media.audios
  }

  switch (params.model) {
    case KIE_SEED_AUDIO_T2A: {
      if (!prompt) throw new Error('Seed Audio 1.5 requiere un prompt con el texto hablado entre comillas.')
      const audios = references()
      if (audios.length && media.images.length) {
        throw new Error('Seed Audio 1.5 acepta audios de referencia o una imagen, no ambos.')
      }
      const input: Record<string, any> = { prompt, output_format }
      if (audios.length) input.reference_audio_urls = audios
      else if (media.images[0]) input.reference_image_url = media.images[0]
      return input
    }
    case KIE_SEED_AUDIO_V2A: {
      if (!media.videos[0]) throw new Error('Seed Audio 1.5 Video to Audio requiere un video (MP4 o MOV, 4–360 s).')
      if (!prompt) throw new Error('Seed Audio 1.5 Video to Audio requiere un prompt con el texto hablado entre comillas.')
      const audios = references()
      const input: Record<string, any> = { video_url: media.videos[0], prompt, output_format }
      if (audios.length) input.reference_audio_urls = audios
      return input
    }
    case KIE_SEED_AUDIO_DUBBING: {
      if (!media.videos[0]) throw new Error('Seed Audio 1.5 Video Dubbing requiere un video con voz en chino o inglés.')
      const target_language = normalizeSeedAudioLanguage(params.targetLanguage)
      if (!target_language) {
        throw new Error(`Seed Audio 1.5 Video Dubbing requiere un idioma de destino: ${SEED_AUDIO_LANGUAGES.join(', ')}.`)
      }
      return { video_url: media.videos[0], target_language, output_format }
    }
    case KIE_SEED_AUDIO_SEPARATION: {
      if (!media.audios[0]) throw new Error('Seed Audio 1.5 Audio Separation requiere un audio (MP3 o WAV, 2–360 s).')
      const input: Record<string, any> = { audio_url: media.audios[0], output_format }
      if (prompt) input.prompt = prompt
      return input
    }
  }
  throw new Error(`Modelo Seed Audio de KIE no soportado: ${params.model}`)
}

import { resolveAssetFileForUpload } from './asset-file'
import { getFFmpeg } from './ffmpeg'

/** What a source video measures, for the endpoints whose input depends on it */
export interface SourceVideo {
  /** Shorter side in pixels (1080 for a 1080p clip, in either orientation) */
  shortSide?: number
  /** Pixels per frame */
  pixels?: number
  seconds?: number
}

/** FLUX takes sources up to 2560×1440 per frame */
const MAX_SOURCE_PIXELS = 2560 * 1440

/** Size and length of the first reference video; empty when it cannot be read */
export async function probeSourceVideo(payload: any): Promise<SourceVideo> {
  const ref = payload.videoRefs?.[0]
  if (!ref) return {}
  const file = await resolveAssetFileForUpload(ref.assetId).catch(() => null)
  const target = file?.path || ref.localPath || (/^https?:/.test(ref.url || '') ? ref.url : '')
  if (!target) return { seconds: Number(ref.duration) || undefined }
  try {
    const info = await getFFmpeg().probe(target)
    const video = info.streams.find(s => s.codecType === 'video')
    const sized = video?.width && video?.height ? { width: video.width, height: video.height } : null
    return {
      shortSide: sized ? Math.min(sized.width, sized.height) : undefined,
      pixels: sized ? sized.width * sized.height : undefined,
      seconds: video?.duration || info.duration || Number(ref.duration) || undefined,
    }
  } catch {
    return { seconds: Number(ref.duration) || undefined }
  }
}

/**
 * FLUX Video Upscaler V2 (fal and Replicate). Both take a factor, not a target size (precise up to
 * ×3, creative up to ×5; fal starts at ×1.5, Replicate at ×1 = refine at the same size), so it is
 * worked out from the source: the "resolution" option is the target ("4K", "4K Creative").
 */
export function fluxUpscaleParams(resolution: unknown, source: SourceVideo, minFactor: number): { upscale_factor: number; creativity: 0 | 1 } {
  if (source.seconds && source.seconds > 60.5) throw new Error('FLUX Video Upscaler acepta videos de hasta 60 segundos.')
  if (!source.shortSide) throw new Error('No se pudo leer el tamaño del video de origen para calcular el escalado.')
  if (source.pixels && source.pixels > MAX_SOURCE_PIXELS) throw new Error('FLUX Video Upscaler acepta videos de origen de hasta 2560×1440.')
  const option = String(resolution || '1080p').toLowerCase()
  const creative = option.includes('creative')
  const target = option.startsWith('4k') ? 2160 : option.startsWith('2k') ? 1440 : 1080
  const label = target === 2160 ? '4K' : target === 1440 ? '2K' : '1080p'
  const max = creative ? 5 : 3
  const factor = target / source.shortSide
  if (factor < minFactor) {
    throw new Error(minFactor > 1
      ? `FLUX Video Upscaler escala al menos ×${String(minFactor).replace('.', ',')}: un video de ${source.shortSide}p no se puede llevar a ${label}. Elige una resolución mayor.`
      : `El video de origen (${source.shortSide}p) ya supera ${label}. Elige una resolución mayor.`)
  }
  // "720p" clips are often 704 px high (×3.07 to 4K): up to 5% over the limit runs at the limit
  if (factor > max * 1.05) throw new Error(`FLUX Video Upscaler (${creative ? 'Creative' : 'Precise'}) escala hasta ×${max}: un video de ${source.shortSide}p no llega a ${label}. Elige una resolución menor${creative ? '' : ' o Creative'}.`)
  return { upscale_factor: Math.round(Math.min(factor, max) * 1000) / 1000, creativity: creative ? 1 : 0 }
}

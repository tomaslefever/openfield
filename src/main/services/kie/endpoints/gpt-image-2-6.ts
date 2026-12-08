/**
 * GPT Image 2.6 (KIE) optional input fields — docs.kie.ai/market/gpt/gpt-image-2-6-*.
 * The schemas are strict: a field a variant does not list, or one sent for the wrong output
 * format, is rejected. Flare and Sunburst take every option; Economy only takes `background`
 * and, without references, PNG or GIF output.
 */

export const GPT26_QUALITIES = ['low', 'medium', 'high', 'xhigh', 'max', 'auto'] as const
export const GPT26_BACKGROUNDS = ['auto', 'opaque', 'transparent'] as const
export const GPT26_COMPLEXITIES = ['low', 'medium', 'high'] as const
export const GPT26_MODERATIONS = ['auto', 'low'] as const
export const GPT26_FORMATS = ['png', 'jpeg', 'webp', 'gif', 'svg'] as const
export const GPT26_SVG_MODELS = ['gpt-6-sol', 'gpt-5.6-luna', 'gpt-5.6-terra'] as const
const ECONOMY_FRAME_COUNTS = ['auto', '4', '9', '16', '25', '36', '64'] as const

/** Payload keys (camelCase, like aspectRatio) the composer and MCP agents set */
export interface Gpt26Options {
  quality?: string
  background?: string
  complexity?: string
  moderation?: string
  /** png | jpeg (jpg) | webp | gif | svg */
  outputFormat?: string
  /** 0–100, JPEG / WebP only */
  outputCompression?: number | string
  /** Flare / Sunburst: 2–16. Economy: auto, 4, 9, 16, 25, 36 or 64 */
  frameCount?: number | string
  /** 20–2000 ms, rounded to 10 (Economy also takes "auto") */
  frameDurationMs?: number | string
  /** Flare / Sunburst text-to-image GIF frame size: "auto" or "WxH" */
  gifSize?: string
  /** SVG author model */
  svgModel?: string
}

/** A reference with this refType is sent as `mask_url` / `markup` instead of in `input_urls` */
export type Gpt26RefRole = 'mask' | 'markup'

export function gpt26RefRole(refType: unknown): Gpt26RefRole | null {
  const t = String(refType || '').toLowerCase()
  return t === 'mask' ? 'mask' : t === 'markup' ? 'markup' : null
}

export const isGpt26Economy = (model: string) => model.startsWith('gpt-image-2-6/economy-')

function pick<T extends string>(value: unknown, allowed: readonly T[], field: string): T | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const v = String(value).trim().toLowerCase()
  if (!(allowed as readonly string[]).includes(v)) {
    throw new Error(`GPT Image 2.6: ${field} "${value}" no es válido (${allowed.join(', ')}).`)
  }
  return v as T
}

function int(value: unknown, field: string, min: number, max: number): number | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const n = Number(value)
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`GPT Image 2.6: ${field} debe estar entre ${min} y ${max} (recibido "${value}").`)
  }
  return Math.round(n)
}

/** Frame duration: 20–2000 ms, rounded to the nearest 10 ms */
function frameDuration(value: unknown, allowAuto: boolean): number | 'auto' | undefined {
  if (allowAuto && String(value).toLowerCase() === 'auto') return 'auto'
  const n = int(value, 'frame_duration_ms', 20, 2000)
  return n === undefined ? undefined : Math.max(20, Math.round(n / 10) * 10)
}

/**
 * The optional fields for one GPT Image 2.6 model id (already routed to its -text-to-image or
 * -image-to-image variant). Fields that only apply to another output format are left out;
 * contradictory choices (transparent JPEG, GIF on Economy with references…) throw.
 */
export function gpt26Input(model: string, opts: Gpt26Options): Record<string, any> {
  const isEconomy = isGpt26Economy(model)
  const isEdit = model.endsWith('-image-to-image')
  const out: Record<string, any> = {}

  const rawFormat = String(opts.outputFormat ?? '').trim().toLowerCase()
  const format = pick(rawFormat === 'jpg' ? 'jpeg' : rawFormat, GPT26_FORMATS, 'output_format')
  if (format) {
    if (isEconomy) {
      const allowed = isEdit ? ['png'] : ['png', 'gif']
      if (!allowed.includes(format)) {
        throw new Error(isEdit
          ? 'GPT Image 2.6 Economy con imágenes de referencia solo genera PNG.'
          : 'GPT Image 2.6 Economy solo genera PNG o GIF.')
      }
    }
    out.output_format = format
  }
  const effectiveFormat = format || 'png'

  const background = pick(opts.background, GPT26_BACKGROUNDS, 'background')
  if (background) {
    // Text-to-image pages allow transparency on PNG / WebP; image-to-image pages add GIF
    const transparentOk = isEdit ? ['png', 'webp', 'gif'] : ['png', 'webp']
    if (background === 'transparent' && !transparentOk.includes(effectiveFormat)) {
      throw new Error(`GPT Image 2.6: el fondo transparente solo funciona con ${transparentOk.map(f => f.toUpperCase()).join(', ')}.`)
    }
    out.background = background
  }

  if (!isEconomy) {
    const quality = pick(opts.quality, GPT26_QUALITIES, 'quality')
    if (quality) out.quality = quality
    const complexity = pick(opts.complexity, GPT26_COMPLEXITIES, 'complexity')
    if (complexity) out.complexity = complexity
    const moderation = pick(opts.moderation, GPT26_MODERATIONS, 'moderation')
    if (moderation) out.moderation = moderation
    if (effectiveFormat === 'jpeg' || effectiveFormat === 'webp') {
      const compression = int(opts.outputCompression, 'output_compression', 0, 100)
      if (compression !== undefined) out.output_compression = compression
    }
  }

  if (effectiveFormat === 'gif') {
    if (isEconomy) {
      const count = opts.frameCount === undefined || opts.frameCount === null || opts.frameCount === ''
        ? undefined
        : pick(String(opts.frameCount), ECONOMY_FRAME_COUNTS, 'frame_count')
      if (count) out.frame_count = count
      const duration = frameDuration(opts.frameDurationMs, true)
      if (duration !== undefined) out.frame_duration_ms = duration
    } else {
      const count = int(opts.frameCount, 'frame_count', 2, 16)
      if (count !== undefined) out.frame_count = count
      const duration = frameDuration(opts.frameDurationMs, false)
      if (duration !== undefined) out.frame_duration_ms = duration
      const size = String(opts.gifSize ?? '').trim().toLowerCase()
      if (size && !isEdit) {
        if (size !== 'auto' && !/^\d{2,4}x\d{2,4}$/.test(size)) {
          throw new Error(`GPT Image 2.6: size "${opts.gifSize}" debe ser "auto" o ancho×alto, p. ej. 512x512.`)
        }
        out.size = size
      }
    }
  }

  if (effectiveFormat === 'svg' && !isEconomy) {
    const svgModel = pick(opts.svgModel, GPT26_SVG_MODELS, 'svg.model')
    if (svgModel) out.svg = { model: svgModel }
  }

  return out
}

/**
 * Layer engine for the Layers editor: every operation takes images in and gives images back, and
 * the editor keeps the document. Built around Nano Banana 3 (released 2026-12-08), on whichever
 * provider the user picks:
 *
 *   fal        native endpoints for everything: layer decomposition (3–6 registered full-canvas
 *              PNGs), object segmentation (up to 10 cutouts in place), masked edit, transparent
 *              backgrounds. fal.ai/models/google/nano-banana-3
 *   Replicate  one model with `transparent_background`. Decomposition and extraction are built
 *              from several edit calls (one per element), so layers can drift a few pixels.
 *   KIE        one task model per job (docs.kie.ai/market/google, 2026-12-14): `nano-banana-3`
 *              (generate / edit, `background`, `mask_url`), `nano-banana-3-segment` (up to 6
 *              cutouts, or a marked copy), `nano-banana-3-layer-decomposition` (3–6 layers) and
 *              `nano-banana-3-upscale` (2K / 4K / 8K). No SVG and no web search.
 *
 * fal also splits a picture with Ideogram 4.6 Layerize (`splitModel: 'ideogram'`): every distinct
 * object it finds, each cropped with its place on the canvas. fal.ai/models/ideogram/v4.6/layerize
 *
 * Upscaling (`upscale`) is one image in, the same picture out at 2K / 4K / 8K: fal `/upsample`
 * and KIE `nano-banana-3-upscale`.
 *
 * Nothing here goes through the task queue: results belong to a layer document, not the library.
 */
import { FalApiClient } from '../fal'
import { OpenfieldApiClient } from '../kie/client'
import { createTask } from '../kie/endpoints/create-task'
import { waitForCompletion } from '../kie/endpoints/task-detail'
import { uploadFileBase64 } from '../kie/endpoints/upload'
import { ReplicateApiClient } from '../replicate/client'
import { createPrediction, getPrediction } from '../replicate/endpoints/predictions'
import { uploadFile } from '../replicate/endpoints/files'
import { extractUrls } from '../task-queue'

export type LayerProvider = 'fal' | 'replicate' | 'kie'
export type LayerOp = 'generate' | 'edit' | 'decompose' | 'extract' | 'svg' | 'upscale'
export type UpscaleTier = '2K' | '4K' | '8K'

export interface LayerImage {
  base64: string
  mime: string
}

export interface LayerRequest {
  provider: LayerProvider
  op: LayerOp
  prompt?: string
  /** Source image: the layer to edit, or the picture to decompose / extract from */
  image?: LayerImage
  /** White = editable, black = kept. Same size as `image`. fal and KIE edit */
  mask?: LayerImage
  /** Extra reference images for generate / edit */
  references?: LayerImage[]
  /** Result with an alpha channel (a foreground layer) instead of a full opaque picture */
  transparent?: boolean
  /** decompose: number of layers (3–6), or one description per layer, background first */
  numLayers?: number
  layerDescriptions?: string[]
  /** decompose (fal): Ideogram 4.6 Layerize instead of Nano Banana 3. It picks the number of layers;
   *  `prompt` says what to separate */
  splitModel?: 'nano-banana' | 'ideogram'
  /** extract: what to cut out, one description per object (fal up to 10, KIE up to 6) */
  objects?: string[]
  /** extract (fal, KIE): a copy of `image` with bold red markup around the object to cut out */
  markedImage?: LayerImage
  /** upscale: target tier (default 2K). The result keeps the source's composition and ratio */
  resolution?: UpscaleTier
  /** generate / edit (fal): ground the picture on a Google search, for current facts */
  webSearch?: boolean
  /** edit: reframe to this aspect ratio instead of keeping the source's */
  aspectRatio?: string
  /** Canvas size: picks the resolution tier and, for generate, the aspect ratio */
  width: number
  height: number
}

/** Where a cropped layer goes, as fractions of the canvas; `rotation` in clockwise degrees */
export interface LayerPlacement {
  x: number
  y: number
  width: number
  height: number
  rotation: number
}

export interface LayerResult {
  images: LayerImage[]
  /** One per image when they come cropped (Ideogram); without it each image covers the whole canvas */
  placements?: LayerPlacement[]
  /** One label per image, when the operation knows what each one is */
  labels?: string[]
  /** svg: the layered, editable SVG file; `images[0]` is its flat preview */
  svg?: string
  /** Rough cost in USD: providers bill per token or do not publish a price */
  estimatedCost: number
}

export interface ProviderCapabilities {
  generate: boolean
  edit: boolean
  transparent: boolean
  mask: boolean
  /** native = one call that returns registered layers; composed = several edit calls */
  decompose: 'native' | 'composed' | false
  extract: 'native' | 'composed' | false
  /** Extraction from a mark drawn on the picture, not only from a description */
  marked: boolean
  /** Google Search grounding for generate / edit */
  webSearch: boolean
  /** Layered SVG output with live text */
  svg: boolean
  /** Same picture at 2K / 4K / 8K */
  upscale: boolean
  /** decompose also offers Ideogram 4.6 Layerize */
  ideogramSplit: boolean
  /** Most objects one extraction takes */
  maxObjects: number
}

export const LAYER_CAPABILITIES: Record<LayerProvider, ProviderCapabilities> = {
  fal: { generate: true, edit: true, transparent: true, mask: true, decompose: 'native', extract: 'native', marked: true, webSearch: true, svg: true, upscale: true, ideogramSplit: true, maxObjects: 10 },
  replicate: { generate: true, edit: true, transparent: true, mask: false, decompose: 'composed', extract: 'composed', marked: false, webSearch: false, svg: false, upscale: false, ideogramSplit: false, maxObjects: 10 },
  kie: { generate: true, edit: true, transparent: true, mask: true, decompose: 'native', extract: 'native', marked: true, webSearch: false, svg: false, upscale: true, ideogramSplit: false, maxObjects: 6 },
}

/**
 * $ per output image by tier. fal and Replicate are estimates (see models.ts); fal publishes no
 * price for /upsample, so it is assumed to cost what a generation at that tier does. KIE's card
 * (kie.ai/nano-banana-3: 4 / 6 / 9 / 18 credits) is applied to every endpoint, per output image.
 */
const PRICE: Record<LayerProvider, Record<string, number>> = {
  fal: { '1K': 0.040, '2K': 0.059, '4K': 0.133, '8K': 0.40 },
  replicate: { '1K': 0.034, '2K': 0.050, '4K': 0.113, '8K': 0.34 },
  kie: { '1K': 0.02, '2K': 0.03, '4K': 0.045, '8K': 0.09 },
}
/** Ideogram 4.6 Layerize: the picture with its background, plus each foreground layer; same at 1K and 2K */
const ideogramSplitCost = (foreground: number) => 0.04 + 0.03 * foreground
const UPSCALE_TIERS: UpscaleTier[] = ['2K', '4K', '8K']

const ASPECTS = ['21:9', '16:9', '3:2', '4:3', '5:4', '1:1', '4:5', '3:4', '2:3', '9:16']
const POLL_MS = 2500
const TIMEOUT_MS = 10 * 60 * 1000

export function resolutionTier(width: number, height: number): '1K' | '2K' | '4K' {
  const px = width * height
  if (px <= 1_300_000) return '1K'
  if (px <= 5_000_000) return '2K'
  return '4K'
}

export function nearestAspect(width: number, height: number): string {
  const target = Math.log(width / height)
  let best = '1:1'
  let bestDiff = Infinity
  for (const a of ASPECTS) {
    const [w, h] = a.split(':').map(Number)
    const diff = Math.abs(Math.log(w / h) - target)
    if (diff < bestDiff) { best = a; bestDiff = diff }
  }
  return best
}

/** Price tier of a request: the target for an upscale, the canvas size for everything else */
function priceTier(req: Pick<LayerRequest, 'op' | 'resolution' | 'width' | 'height'>): string {
  return req.op === 'upscale' ? (req.resolution || '2K') : resolutionTier(req.width, req.height)
}

export function estimateLayerCost(req: Pick<LayerRequest, 'provider' | 'op' | 'splitModel' | 'numLayers' | 'layerDescriptions' | 'objects' | 'resolution' | 'width' | 'height'>): number {
  // The model decides how many layers there are: 4 elements is a guess
  if (req.op === 'decompose' && req.splitModel === 'ideogram') return ideogramSplitCost(4)
  const unit = PRICE[req.provider][priceTier(req)]
  const caps = LAYER_CAPABILITIES[req.provider]
  let images = 1
  if (req.op === 'decompose') images = req.layerDescriptions?.length || req.numLayers || 4
  if (req.op === 'extract') {
    const n = Math.max(1, Math.min(caps.maxObjects, req.objects?.length || 1))
    // fal returns every cutout from one call but still bills each output image
    images = caps.extract ? n : 0
  }
  return Math.round(unit * images * 1000) / 1000
}

const dataUri = (img: LayerImage) => `data:${img.mime || 'image/png'};base64,${img.base64}`

async function download(url: string): Promise<LayerImage> {
  if (url.startsWith('data:')) {
    const m = /^data:([^;,]+)[^,]*,(.*)$/s.exec(url)
    if (!m) throw new Error('El proveedor devolvió una imagen ilegible.')
    return { mime: m[1], base64: m[2] }
  }
  const res = await fetch(url)
  if (!res.ok) throw new Error(`No se pudo descargar el resultado (${res.status}).`)
  const mime = (res.headers.get('content-type') || 'image/png').split(';')[0]
  return { mime, base64: Buffer.from(await res.arrayBuffer()).toString('base64') }
}

// ─── fal ──────────────────────────────────────────────────────────────────────

async function falRun(key: string, endpoint: string, input: Record<string, any>): Promise<any> {
  const client = new FalApiClient(key)
  const submitted = await client.submitRequest(endpoint, input)
  const urls = { statusUrl: submitted.status_url, responseUrl: submitted.response_url }
  const started = Date.now()
  while (true) {
    const status = await client.getRequestStatus(endpoint, submitted.request_id, urls)
    if (status.status === 'COMPLETED') break
    if ((status.status as string) === 'FAILED' || (status.status as string) === 'ERROR') throw new Error('fal no pudo completar la operación.')
    if (Date.now() - started > TIMEOUT_MS) {
      await client.cancelRequest(endpoint, submitted.request_id)
      throw new Error('fal tardó más de 10 minutos; la operación se canceló.')
    }
    await new Promise((r) => setTimeout(r, POLL_MS))
  }
  return client.getRequestResult(endpoint, submitted.request_id, urls)
}

async function runFal(key: string, req: LayerRequest): Promise<Omit<LayerResult, 'estimatedCost'>> {
  const base = 'google/nano-banana-3'
  const resolution = resolutionTier(req.width, req.height)
  if (req.op === 'upscale') {
    // fal.ai/models/google/nano-banana-3/upsample: 1–14 images in, one per input back
    const out = await falRun(key, `${base}/upsample`, { image_urls: [dataUri(req.image!)], resolution: req.resolution || '2K', output_format: 'png' })
    if (!out?.images?.[0]?.url) throw new Error('fal no devolvió la imagen escalada.')
    return { images: [await download(out.images[0].url)] }
  }
  if (req.op === 'decompose' && req.splitModel === 'ideogram') {
    const input: Record<string, any> = { image_url: dataUri(req.image!), resolution: resolution === '1K' ? '1K' : '2K' }
    if (req.prompt?.trim()) input.prompt = req.prompt.trim().slice(0, 2048)
    const out = await falRun(key, 'ideogram/v4.6/layerize', input)
    const layers: any[] = (out?.layers || []).filter((l: any) => l?.image?.url && l.box)
    if (!layers.length || !(out.width > 0 && out.height > 0)) throw new Error('fal no devolvió capas.')
    return {
      images: await Promise.all(layers.map((l) => download(l.image.url))),
      labels: layers.map((_l, i) => (i === 0 ? 'Fondo' : `Capa ${i}`)),
      placements: layers.map((l) => ({
        x: l.box.x / out.width, y: l.box.y / out.height,
        width: l.box.width / out.width, height: l.box.height / out.height,
        rotation: Number(l.rotation) || 0,
      })),
    }
  }
  if (req.op === 'decompose') {
    const input: Record<string, any> = { image_url: dataUri(req.image!), resolution, aspect_ratio: 'auto' }
    const descriptions = (req.layerDescriptions || []).map((d) => d.trim()).filter(Boolean)
    if (descriptions.length >= 3) input.layers = descriptions.slice(0, 6)
    else input.num_layers = Math.min(6, Math.max(3, req.numLayers || 4))
    if (req.prompt?.trim()) input.prompt = req.prompt.trim()
    const out = await falRun(key, `${base}/layer-decomposition`, input)
    const files: any[] = out?.layers || []
    if (!files.length) throw new Error('fal no devolvió capas.')
    return {
      images: await Promise.all(files.map((f) => download(f.url))),
      labels: files.map((_f, i) => (i === 0 ? 'Fondo' : descriptions[i] || `Capa ${i}`)),
    }
  }
  if (req.op === 'extract') {
    const objects = (req.objects || []).map((o) => o.trim()).filter(Boolean).slice(0, 10)
    const input: Record<string, any> = { image_url: dataUri(req.image!), resolution, aspect_ratio: 'auto', placement: 'original' }
    if (objects.length) input.objects = objects
    if (objects.length > 1) input.thinking_level = 'high'
    if (req.markedImage) input.marked_image_url = dataUri(req.markedImage)
    if (req.prompt?.trim()) input.prompt = req.prompt.trim()
    if (!objects.length && !input.prompt && !req.markedImage) throw new Error('Indica qué objeto extraer.')
    const out = await falRun(key, `${base}/segment`, input)
    const files: any[] = out?.images || []
    if (!files.length) throw new Error('fal no devolvió recortes.')
    return { images: await Promise.all(files.map((f) => download(f.url))), labels: files.map((_f, i) => objects[i] || `Recorte ${i + 1}`) }
  }
  if (req.op === 'svg') {
    const prompt = (req.prompt || '').trim()
    if (!prompt) throw new Error('Escribe un prompt.')
    const input: Record<string, any> = { prompt, resolution, aspect_ratio: nearestAspect(req.width, req.height) }
    const refs = (req.references || []).map(dataUri)
    if (refs.length) input.image_urls = refs.slice(0, 14)
    const out = await falRun(key, `${base}/svg-layering`, input)
    if (!out?.svg?.url) throw new Error('fal no devolvió el SVG.')
    const file = await download(out.svg.url)
    const svg = Buffer.from(file.base64, 'base64').toString('utf8')
    // Without a preview the SVG itself is the picture: the editor rasterizes it
    const preview = out.preview_image?.url ? await download(out.preview_image.url) : { mime: 'image/svg+xml', base64: file.base64 }
    return { images: [preview], svg }
  }
  const input: Record<string, any> = {
    prompt: (req.prompt || '').trim(),
    resolution,
    output_format: 'png',
    background: req.transparent ? 'transparent' : 'opaque',
    num_images: 1,
  }
  if (!input.prompt) throw new Error('Escribe un prompt.')
  if (req.webSearch) input.enable_web_search = true
  const refs = (req.references || []).map(dataUri)
  if (req.op === 'edit') {
    input.image_urls = [dataUri(req.image!), ...refs].slice(0, 14)
    input.aspect_ratio = req.aspectRatio || 'auto'
    if (req.mask) input.mask_url = dataUri(req.mask)
    const out = await falRun(key, `${base}/edit`, input)
    return { images: [await download(out?.images?.[0]?.url || '')] }
  }
  input.aspect_ratio = nearestAspect(req.width, req.height)
  if (refs.length) {
    input.image_urls = refs.slice(0, 14)
    const out = await falRun(key, `${base}/edit`, input)
    return { images: [await download(out?.images?.[0]?.url || '')] }
  }
  const out = await falRun(key, base, input)
  return { images: [await download(out?.images?.[0]?.url || '')] }
}

// ─── Replicate ────────────────────────────────────────────────────────────────

async function replicateImage(client: ReplicateApiClient, img: LayerImage): Promise<string> {
  const buffer = Buffer.from(img.base64, 'base64')
  // Small inputs travel inline; larger ones go through the files API
  if (buffer.length <= 900_000) return dataUri(img)
  return uploadFile(client, buffer, img.mime || 'image/png', 'layer.png')
}

async function replicateRun(client: ReplicateApiClient, input: Record<string, any>): Promise<LayerImage> {
  let prediction = await createPrediction(client, { model: 'google/nano-banana-3', input } as any)
  const started = Date.now()
  while (prediction.status !== 'succeeded') {
    if (prediction.status === 'failed' || prediction.status === 'canceled') throw new Error(`Replicate: ${prediction.error || 'la operación falló'}`)
    if (Date.now() - started > TIMEOUT_MS) throw new Error('Replicate tardó más de 10 minutos.')
    await new Promise((r) => setTimeout(r, POLL_MS))
    prediction = await getPrediction(client, prediction.id)
  }
  const url = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output
  if (!url) throw new Error('Replicate no devolvió una imagen.')
  return download(url)
}

/** A cutout that stays where the object was, so it lines up when stacked on the background */
const isolatePrompt = (what: string) =>
  `Isolate only this element on a fully transparent background: ${what}. Keep it at exactly the same position, size, perspective and appearance as in the input image. Remove everything else. Do not crop, move, rescale or redraw it.`

async function runReplicate(key: string, req: LayerRequest): Promise<Omit<LayerResult, 'estimatedCost'>> {
  const client = new ReplicateApiClient(key)
  const resolution = resolutionTier(req.width, req.height)
  const common = { resolution, output_format: 'png', thinking_level: 'high' }

  if (req.op === 'extract' || req.op === 'decompose') {
    const source = await replicateImage(client, req.image!)
    const described = (req.op === 'decompose' ? (req.layerDescriptions || []).slice(1) : req.objects || []).map((o) => o.trim()).filter(Boolean)
    if (!described.length) {
      throw new Error(req.op === 'decompose'
        ? 'En Replicate la descomposición necesita que describas cada capa (el fondo y al menos un elemento).'
        : 'Indica qué objeto extraer.')
    }
    const elements = described.slice(0, req.op === 'decompose' ? 5 : 10)
    const cutouts = await Promise.all(elements.map((what) =>
      replicateRun(client, { ...common, prompt: isolatePrompt(what), image_input: [source], aspect_ratio: 'match_input_image', transparent_background: true })))
    if (req.op === 'extract') return { images: cutouts, labels: elements }
    const background = await replicateRun(client, {
      ...common,
      prompt: `Remove these elements from the image and fill in what was behind them so the background looks complete and untouched: ${elements.join('; ')}. Keep everything else exactly as it is, at the same position and size.`,
      image_input: [source],
      aspect_ratio: 'match_input_image',
    })
    return { images: [background, ...cutouts], labels: ['Fondo', ...elements] }
  }

  const prompt = (req.prompt || '').trim()
  if (!prompt) throw new Error('Escribe un prompt.')
  const input: Record<string, any> = { ...common, prompt, transparent_background: !!req.transparent }
  const images: string[] = []
  if (req.op === 'edit') images.push(await replicateImage(client, req.image!))
  for (const ref of req.references || []) images.push(await replicateImage(client, ref))
  if (images.length) input.image_input = images.slice(0, 14)
  input.aspect_ratio = req.op === 'edit' ? (req.aspectRatio || 'match_input_image') : nearestAspect(req.width, req.height)
  return { images: [await replicateRun(client, input)] }
}

// ─── KIE ──────────────────────────────────────────────────────────────────────

async function kieUpload(client: OpenfieldApiClient, img: LayerImage): Promise<string> {
  const url = await uploadFileBase64(client, img.base64, img.mime || 'image/png')
  if (!url) throw new Error('KIE no pudo recibir la imagen de la capa.')
  return url
}

/** One KIE task; every Nano Banana 3 model lists its files in `resultJson.resultUrls`, in order */
async function kieRun(client: OpenfieldApiClient, model: string, input: Record<string, any>): Promise<LayerImage[]> {
  const taskId = await createTask(client, model, input)
  const detail: any = await Promise.race([
    waitForCompletion(client, taskId),
    new Promise((_r, reject) => setTimeout(() => reject(new Error('KIE tardó más de 10 minutos.')), TIMEOUT_MS)),
  ])
  const urls = extractUrls(detail.resultJson)
  if (!urls.length) throw new Error('KIE no devolvió una imagen.')
  return Promise.all(urls.map(download))
}

async function runKie(key: string, req: LayerRequest): Promise<Omit<LayerResult, 'estimatedCost'>> {
  const client = new OpenfieldApiClient(key)
  const resolution = resolutionTier(req.width, req.height)
  const prompt = (req.prompt || '').trim()

  if (req.op === 'upscale') {
    // No prompt: one PNG / JPEG (≤ 50 MB, ≤ 8192×8192 px in total) to 2K / 4K / 8K
    const images = await kieRun(client, 'nano-banana-3-upscale', { image_url: await kieUpload(client, req.image!), resolution: req.resolution || '2K', output_format: 'png' })
    return { images: images.slice(0, 1) }
  }
  if (req.op === 'extract') {
    const objects = (req.objects || []).map((o) => o.trim().slice(0, 200)).filter(Boolean).slice(0, 6)
    if (!objects.length && !req.markedImage) throw new Error('Indica qué objeto extraer.')
    const input: Record<string, any> = { image_url: await kieUpload(client, req.image!), placement: 'original', resolution }
    if (objects.length) input.objects = objects
    if (req.markedImage) input.marked_image_url = await kieUpload(client, req.markedImage)
    if (prompt) input.prompt = prompt.slice(0, 500)
    // One transparent PNG per item of `objects`, in order; one in all with only a marked copy
    const images = await kieRun(client, 'nano-banana-3-segment', input)
    return { images, labels: images.map((_img, i) => objects[i] || `Recorte ${i + 1}`) }
  }
  if (req.op === 'decompose') {
    const input: Record<string, any> = { image_url: await kieUpload(client, req.image!), resolution, aspect_ratio: 'auto' }
    const descriptions = (req.layerDescriptions || []).map((d) => d.trim().slice(0, 500)).filter(Boolean)
    // layer_prompts: background first, 3–6 items; otherwise a total count that includes the background
    if (descriptions.length >= 3) input.layer_prompts = descriptions.slice(0, 6)
    else input.num_layers = Math.min(6, Math.max(3, req.numLayers || 4))
    if (prompt) input.prompt = prompt.slice(0, 2000)
    const images = await kieRun(client, 'nano-banana-3-layer-decomposition', input)
    return { images, labels: images.map((_img, i) => (i === 0 ? 'Fondo' : descriptions[i] || `Capa ${i}`)) }
  }

  if (!prompt) throw new Error('Escribe un prompt.')
  const input: Record<string, any> = { prompt, resolution, output_format: 'png' }
  const masked = req.op === 'edit' && !!req.mask
  // With a mask the first image is the one edited, and 13 images fit instead of 14
  const sources = [...(req.op === 'edit' && req.image ? [req.image] : []), ...(req.references || [])].slice(0, masked ? 13 : 14)
  if (sources.length) {
    const urls: string[] = []
    for (const img of sources) urls.push(await kieUpload(client, img))
    input.image_input = urls
  }
  if (masked) {
    // mask_url needs aspect_ratio "auto" and cannot be combined with a forced background
    input.mask_url = await kieUpload(client, req.mask!)
    input.aspect_ratio = 'auto'
  } else {
    input.aspect_ratio = req.op === 'edit' ? (req.aspectRatio || 'auto') : nearestAspect(req.width, req.height)
    if (req.transparent) input.background = 'transparent'
  }
  return { images: (await kieRun(client, 'nano-banana-3', input)).slice(0, 1) }
}

// ─── Entry point ──────────────────────────────────────────────────────────────

export function validateLayerRequest(req: LayerRequest): void {
  const caps = LAYER_CAPABILITIES[req.provider]
  if (!caps) throw new Error(`Proveedor desconocido: ${req.provider}`)
  const name = req.provider === 'fal' ? 'fal' : req.provider === 'replicate' ? 'Replicate' : 'KIE'
  if (!(req.width > 0 && req.height > 0)) throw new Error('El lienzo no tiene tamaño.')
  if (req.op !== 'generate' && req.op !== 'svg' && !req.image?.base64) throw new Error('Falta la imagen de origen.')
  if (req.op === 'svg' && !caps.svg) throw new Error(`${name} no genera SVG por capas. Usa fal.`)
  if (req.op === 'upscale') {
    if (!caps.upscale) throw new Error(`${name} no escala imágenes con Nano Banana 3. Usa fal o KIE.`)
    if (req.resolution && !UPSCALE_TIERS.includes(req.resolution)) throw new Error('El escalado es a 2K, 4K u 8K.')
  }
  if (req.markedImage && !caps.marked) throw new Error(`${name} no extrae a partir de una marca. Usa fal o KIE.`)
  if (req.webSearch && !caps.webSearch) throw new Error(`${name} no ofrece búsqueda web para imágenes. Usa fal.`)
  if (req.op === 'decompose' && !caps.decompose) throw new Error(`${name} no puede descomponer una imagen en capas.`)
  if (req.splitModel === 'ideogram' && !caps.ideogramSplit) throw new Error(`${name} no ofrece Ideogram Layerize. Usa fal.`)
  if (req.op === 'extract' && !caps.extract) throw new Error(`${name} no puede extraer objetos con transparencia.`)
  if (req.transparent && !caps.transparent) throw new Error(`${name} no genera fondos transparentes.`)
  if (req.mask && !caps.mask) throw new Error(`${name} no admite edición con máscara. Usa fal o KIE.`)
}

export async function runLayerOp(keys: Partial<Record<LayerProvider, string>>, req: LayerRequest): Promise<LayerResult> {
  validateLayerRequest(req)
  const key = keys[req.provider]
  if (!key) throw new Error('Falta la API key de este proveedor. Agrégala en Providers.')
  const run = req.provider === 'fal' ? runFal : req.provider === 'replicate' ? runReplicate : runKie
  const result = await run(key, req)
  const images = result.images.filter((img) => img?.base64)
  if (!images.length) throw new Error('El proveedor no devolvió ninguna imagen.')
  const cost = req.op === 'decompose' && req.splitModel === 'ideogram'
    ? ideogramSplitCost(images.length - 1)
    : PRICE[req.provider][priceTier(req)] * images.length
  return { ...result, images, estimatedCost: Math.round(cost * 1000) / 1000 }
}

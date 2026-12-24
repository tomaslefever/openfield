/**
 * The Layers editor's document model and pixel helpers.
 *
 * Every layer holds a bitmap the size of the canvas plus a transform (offset and a scale around
 * the canvas centre). Models always receive and return full-canvas pictures, so a layer's
 * transform is baked into its pixels before it is sent, and the result replaces the bitmap with
 * the transform reset. That keeps layers registered with each other across edits.
 */

export type LayerProviderId = 'fal' | 'replicate' | 'kie'

export interface ProviderCaps {
  id: LayerProviderId
  configured: boolean
  generate: boolean
  edit: boolean
  transparent: boolean
  mask: boolean
  decompose: 'native' | 'composed' | false
  extract: 'native' | 'composed' | false
  marked: boolean
  webSearch: boolean
  svg: boolean
  /** Same picture at 2K / 4K / 8K */
  upscale: boolean
  /** decompose also offers Ideogram 4.6 Layerize */
  ideogramSplit: boolean
  /** Most objects one extraction takes */
  maxObjects: number
}

export interface Layer {
  id: string
  name: string
  visible: boolean
  opacity: number
  x: number
  y: number
  scale: number
  /** A full opaque picture (background) rather than an element with alpha */
  opaque: boolean
  /** Dragging does not move it. Unset: locked when opaque (a background), free otherwise */
  locked?: boolean
  prompt?: string
  /** A text layer: the bitmap is drawn from these and redrawn whenever they change */
  text?: TextProps
  canvas: HTMLCanvasElement
  /** Earlier bitmaps of this layer, newest last, for undo */
  history: HTMLCanvasElement[]
  /** Pixels changed since the last save */
  dirty: boolean
}

export interface LayerDoc {
  id: string
  name: string
  width: number
  height: number
  /** Bottom to top */
  layers: Layer[]
}

export interface TextProps {
  content: string
  font: string
  /** Pixels, in the viewport's own resolution */
  size: number
  color: string
  bold: boolean
  align: 'left' | 'center' | 'right'
}

/** A viewport on the Canvas: one generation, with its own pixel size and its own layers */
export interface Frame extends LayerDoc {
  /** Top-left corner on the infinite canvas, in world pixels */
  x: number
  y: number
  prompt?: string
  /** Waiting for its first image */
  pending?: boolean
}

export interface CanvasDoc {
  id: string
  name: string
  /** Workspace it was saved in; a document without one takes the workspace it is next saved from */
  workspaceId?: string
  frames: Frame[]
}

export const TEXT_FONTS = ['Inter Variable', 'Arial', 'Georgia', 'Times New Roman', 'Impact', 'Courier New', 'Verdana']
export const GEN_ASPECTS = ['1:1', '16:9', '9:16', '4:5', '3:4', '4:3', '3:2', '2:3', '21:9']
export type GenTier = '1K' | '2K' | '4K'

export const MAX_CANVAS_EDGE = 4096

/** Pixel size of a new viewport for an aspect ratio and a resolution tier (matches the engine's tiers) */
export function genSize(aspect: string, tier: GenTier): { width: number; height: number } {
  const [a, b] = aspect.split(':').map(Number)
  const ratio = a > 0 && b > 0 ? a / b : 1
  const area = tier === '1K' ? 1024 * 1024 : tier === '2K' ? 2048 * 2048 : 4096 * 4096
  let width = Math.sqrt(area * ratio)
  let height = width / ratio
  const k = Math.min(1, MAX_CANVAS_EDGE / Math.max(width, height))
  width *= k
  height *= k
  return { width: Math.round(width / 2) * 2, height: Math.round(height / 2) * 2 }
}

/** A text layer's bitmap: the lines centred vertically in the viewport, on a clear background */
export function renderText(text: TextProps, width: number, height: number): HTMLCanvasElement {
  const c = makeCanvas(width, height)
  const ctx = c.getContext('2d')!
  ctx.font = `${text.bold ? 700 : 400} ${text.size}px "${text.font}", sans-serif`
  ctx.fillStyle = text.color
  ctx.textAlign = text.align
  ctx.textBaseline = 'middle'
  const lines = text.content.split('\n')
  const lineHeight = text.size * 1.2
  const x = text.align === 'left' ? width * 0.06 : text.align === 'right' ? width * 0.94 : width / 2
  let y = height / 2 - ((lines.length - 1) * lineHeight) / 2
  for (const line of lines) { ctx.fillText(line, x, y); y += lineHeight }
  return c
}
const HISTORY_DEPTH = 4

/** $ per output image by resolution tier; mirrors src/main/services/layers/engine.ts */
const PRICE: Record<LayerProviderId, [number, number, number, number]> = {
  fal: [0.040, 0.059, 0.133, 0.40],
  replicate: [0.034, 0.050, 0.113, 0.34],
  kie: [0.02, 0.03, 0.045, 0.09],
}

export type UpscaleTier = '2K' | '4K' | '8K'
export const UPSCALE_TIERS: UpscaleTier[] = ['2K', '4K', '8K']

/** $ of one upscale to a tier (fal publishes no price for it: assumed equal to a generation) */
export function upscaleCost(provider: LayerProviderId, tier: UpscaleTier): number {
  return PRICE[provider][UPSCALE_TIERS.indexOf(tier) + 1]
}

export function imageCost(provider: LayerProviderId, width: number, height: number, images = 1): number {
  const px = width * height
  const tier = px <= 1_300_000 ? 0 : px <= 5_000_000 ? 1 : 2
  return PRICE[provider][tier] * images
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(width))
  c.height = Math.max(1, Math.round(height))
  return c
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    img.src = src
  })
}

/** Canvas size for a source image: its own size, scaled down if an edge passes the limit */
export function fitCanvasSize(width: number, height: number): { width: number; height: number } {
  const k = Math.min(1, MAX_CANVAS_EDGE / Math.max(width, height))
  return { width: Math.round(width * k), height: Math.round(height * k) }
}

/**
 * A model result as a layer bitmap: stretched to the canvas. Results come back at the model's own
 * pixel size for the same aspect ratio, so this is a plain resample, not a crop.
 */
export function toCanvasSize(img: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const c = makeCanvas(width, height)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)
  return c
}

/** Where a cropped layer goes, as fractions of the canvas (see the layer engine) */
export interface LayerPlacement { x: number; y: number; width: number; height: number; rotation: number }

/** A cropped layer drawn at its place on a clear canvas, turned around its own centre */
export function placeInCanvas(img: CanvasImageSource, at: LayerPlacement, width: number, height: number): HTMLCanvasElement {
  const c = makeCanvas(width, height)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const w = at.width * width
  const h = at.height * height
  ctx.translate(at.x * width + w / 2, at.y * height + h / 2)
  ctx.rotate((at.rotation * Math.PI) / 180)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  return c
}

/** Ideogram 4.6 Layerize picks the number of layers: price of a background and 4 elements */
export const IDEOGRAM_SPLIT_ESTIMATE = 0.16

/** An imported picture as a layer bitmap: fitted inside the canvas and centred, nothing cropped */
export function containInCanvas(img: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
  const c = makeCanvas(width, height)
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const k = Math.min(width / img.naturalWidth, height / img.naturalHeight, 1)
  const w = img.naturalWidth * k
  const h = img.naturalHeight * k
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h)
  return c
}

export function makeLayer(canvas: HTMLCanvasElement, name: string, extra: Partial<Layer> = {}): Layer {
  return { id: newId(), name, visible: true, opacity: 1, x: 0, y: 0, scale: 1, opaque: false, history: [], dirty: true, ...extra, canvas }
}

export function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, doc: Pick<LayerDoc, 'width' | 'height'>, withOpacity = true) {
  ctx.save()
  if (withOpacity) ctx.globalAlpha = layer.opacity
  ctx.translate(doc.width / 2 + layer.x, doc.height / 2 + layer.y)
  ctx.scale(layer.scale, layer.scale)
  ctx.drawImage(layer.canvas, -doc.width / 2, -doc.height / 2, doc.width, doc.height)
  ctx.restore()
}

/** The layer as the canvas shows it (offset and scale applied), at full opacity */
export function rasterizeLayer(layer: Layer, doc: Pick<LayerDoc, 'width' | 'height'>): HTMLCanvasElement {
  // A bitmap of another size (an undo across a viewport resize) is redrawn at the viewport's
  if (layer.x === 0 && layer.y === 0 && layer.scale === 1 && layer.canvas.width === doc.width && layer.canvas.height === doc.height) return layer.canvas
  const c = makeCanvas(doc.width, doc.height)
  drawLayer(c.getContext('2d')!, layer, doc, false)
  return c
}

const boundsCache = new WeakMap<HTMLCanvasElement, { x: number; y: number; w: number; h: number }>()

/** Box around a bitmap's non-transparent pixels, in bitmap coordinates (the whole bitmap if empty) */
export function contentBounds(canvas: HTMLCanvasElement): { x: number; y: number; w: number; h: number } {
  const cached = boundsCache.get(canvas)
  if (cached) return cached
  // Measured on a small copy: an outline does not need pixel accuracy
  const k = Math.min(1, 256 / Math.max(canvas.width, canvas.height))
  const small = makeCanvas(canvas.width * k, canvas.height * k)
  const ctx = small.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(canvas, 0, 0, small.width, small.height)
  const data = ctx.getImageData(0, 0, small.width, small.height).data
  let x0 = small.width, y0 = small.height, x1 = -1, y1 = -1
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      if (data[(y * small.width + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  const bounds = x1 < 0
    ? { x: 0, y: 0, w: canvas.width, h: canvas.height }
    : { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k }
  boundsCache.set(canvas, bounds)
  return bounds
}

export function flatten(doc: LayerDoc, background?: string): HTMLCanvasElement {
  const c = makeCanvas(doc.width, doc.height)
  const ctx = c.getContext('2d')!
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, doc.width, doc.height) }
  for (const layer of doc.layers) if (layer.visible) drawLayer(ctx, layer, doc)
  return c
}

/** Replaces a layer's pixels, keeping the old ones for undo and clearing the baked transform */
export function withNewPixels(layer: Layer, canvas: HTMLCanvasElement, extra: Partial<Layer> = {}): Layer {
  return { ...layer, ...extra, canvas, x: 0, y: 0, scale: 1, dirty: true, history: [...layer.history, layer.canvas].slice(-HISTORY_DEPTH) }
}

/** Whether a bitmap has any see-through pixel (checked on a small copy) */
export function hasAlpha(canvas: HTMLCanvasElement): boolean {
  const small = makeCanvas(96, 96)
  const ctx = small.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(canvas, 0, 0, 96, 96)
  const data = ctx.getImageData(0, 0, 96, 96).data
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true
  return false
}

/**
 * A viewport at a new pixel size, same picture: every layer is resampled and its offset scaled.
 * Text layers are redrawn at the new size, so they stay sharp and editable.
 */
export function resizeFrame<T extends LayerDoc>(frame: T, width: number, height: number): T {
  if (width === frame.width && height === frame.height) return frame
  const k = width / frame.width
  const layers = frame.layers.map((layer) => {
    const text = layer.text ? { ...layer.text, size: Math.max(1, Math.round(layer.text.size * k)) } : undefined
    const canvas = text ? renderText(text, width, height) : toCanvasSize(layer.canvas, width, height)
    return { ...layer, text, canvas, x: Math.round(layer.x * k), y: Math.round(layer.y * k), dirty: true }
  })
  return { ...frame, width, height, layers } as T
}

export function undoPixels(layer: Layer): Layer {
  const previous = layer.history[layer.history.length - 1]
  if (!previous) return layer
  return { ...layer, canvas: previous, history: layer.history.slice(0, -1), dirty: true }
}

/** Topmost visible layer with a non-transparent pixel at a canvas point */
export function layerAt(doc: LayerDoc, px: number, py: number): Layer | null {
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const layer = doc.layers[i]
    if (!layer.visible) continue
    const lx = (px - doc.width / 2 - layer.x) / layer.scale + doc.width / 2
    const ly = (py - doc.height / 2 - layer.y) / layer.scale + doc.height / 2
    if (lx < 0 || ly < 0 || lx >= doc.width || ly >= doc.height) continue
    const ctx = layer.canvas.getContext('2d', { willReadFrequently: true })!
    // The bitmap can differ from the viewport in size (it is drawn stretched to it)
    const bx = Math.min(layer.canvas.width - 1, Math.floor(lx * layer.canvas.width / doc.width))
    const by = Math.min(layer.canvas.height - 1, Math.floor(ly * layer.canvas.height / doc.height))
    if (ctx.getImageData(bx, by, 1, 1).data[3] > 12) return layer
  }
  return null
}

export function canvasToBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL('image/png').split(',')[1]
}

export function canvasToBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) { reject(new Error('No se pudo codificar la capa.')); return }
      resolve(new Uint8Array(await blob.arrayBuffer()))
    }, 'image/png')
  })
}

export async function bytesToCanvas(bytes: Uint8Array, width: number, height: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/png' }))
  try { return toCanvasSize(await loadImage(url), width, height) } finally { URL.revokeObjectURL(url) }
}

// ─── Export ───────────────────────────────────────────────────────────────────

/**
 * Layered PSD: one raster layer per layer, named, with its opacity and visibility, plus the
 * flattened preview Photoshop shows in file browsers. Opens with layers in Photoshop, Affinity,
 * Photopea, Krita and GIMP.
 */
export async function exportPsd(doc: LayerDoc): Promise<Uint8Array> {
  const { writePsd } = await import('ag-psd')
  const buffer = writePsd({
    width: doc.width,
    height: doc.height,
    canvas: flatten(doc),
    // ag-psd lists children bottom to top, like the document
    children: doc.layers.map((layer) => ({
      name: layer.name,
      left: 0,
      top: 0,
      canvas: rasterizeLayer(layer, doc),
      opacity: layer.opacity,
      hidden: !layer.visible,
      // Keep an opaque bottom picture as a normal layer, so it can be moved like the rest
      transparencyProtected: false,
    })),
  }, { noBackground: true })
  return new Uint8Array(buffer)
}

export interface PdfLayerInput {
  name: string
  visible: boolean
  opacity: number
  png: Uint8Array
}

/**
 * Layered PDF: each layer is its own image inside an optional-content group, which Illustrator,
 * Affinity and Acrobat list as layers. One page, 1 px = 1 pt. Layers come bottom to top.
 */
export async function buildLayeredPdf(name: string, width: number, height: number, layers: PdfLayerInput[]): Promise<Uint8Array> {
  const { PDFDocument, PDFName, PDFOperator, PDFOperatorNames, PDFHexString } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  pdf.setTitle(name)
  pdf.setCreator('Openfield')
  const page = pdf.addPage([width, height])
  const groups: any[] = []
  const hidden: any[] = []
  const properties = pdf.context.obj({})
  let index = 0
  for (const layer of layers) {
    const image = await pdf.embedPng(layer.png)
    const group = pdf.context.register(pdf.context.obj({ Type: 'OCG', Name: PDFHexString.fromText(layer.name || 'Capa') }))
    const key = `OC${index++}`
    properties.set(PDFName.of(key), group)
    groups.push(group)
    if (!layer.visible) hidden.push(group)
    page.pushOperators(PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [PDFName.of('OC'), PDFName.of(key)]))
    page.drawImage(image, { x: 0, y: 0, width, height, opacity: layer.opacity })
    page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent))
  }
  page.node.normalizedEntries().Resources.set(PDFName.of('Properties'), properties)
  pdf.catalog.set(PDFName.of('OCProperties'), pdf.context.obj({
    OCGs: groups,
    // Order lists layers top first, the way layer panels show them
    D: { Order: [...groups].reverse(), ON: groups.filter((g) => !hidden.includes(g)), OFF: hidden },
  }))
  // Plain cross-reference table: older PDF importers do not read object streams
  return pdf.save({ useObjectStreams: false })
}

export async function exportPdf(doc: LayerDoc): Promise<Uint8Array> {
  const layers: PdfLayerInput[] = []
  for (const layer of doc.layers) {
    layers.push({ name: layer.name, visible: layer.visible, opacity: layer.opacity, png: await canvasToBytes(rasterizeLayer(layer, doc)) })
  }
  return buildLayeredPdf(doc.name, doc.width, doc.height, layers)
}

export async function exportPng(doc: LayerDoc): Promise<Uint8Array> {
  return canvasToBytes(flatten(doc))
}

import {
  CREDITS_PER_DOLLAR, IMAGE_MODELS, VIDEO_MODELS, AUDIO_MODELS, SEEDANCE_DRAFT_RES,
  calcVideoCost, cleanModelName, findModelById, type ModelPricing,
} from './models'

/** Row of assets:generationCosts (GenerationCostRow in main/services/asset-manager.ts) */
export interface GenerationCostRow {
  id: string
  type: 'image' | 'video' | 'audio'
  modelUsed: string
  provider: string
  taskId: string | null
  creditsUsed: number
  costEstimate: number | null
  isArchived: boolean
  isDeleted: boolean
  params: {
    resolution?: string
    aspectRatio?: string
    duration?: number
    sound?: boolean
    draft?: boolean
    quality?: string
    pvMode?: string
    multiSceneSeconds?: number[]
    imageCount: number
    inputVideoSeconds: number
    audioRefSeconds: number
    wordCount: number
    unknownVideoSeconds: boolean
    unknownAudioSeconds: boolean
  }
}

/**
 * recorded  = credits stored when it finished
 * estimated = catalog price × its settings (providers that report no cost), as stored the first
 *             time it was priced or on the last recalculation
 * unknown   = no usable price
 */
export type CostSource = 'recorded' | 'estimated' | 'unknown'

export interface PricedGeneration extends GenerationCostRow {
  dollars: number
  source: CostSource
  /** Estimated without the length of a reference its price depends on */
  partial: boolean
  /** Groups every id and provider of the same model */
  modelKey: string
  modelName: string
}

export interface ModelCost {
  key: string
  name: string
  /** Stored ids behind this model, for the list filter */
  ids: string[]
  dollars: number
  count: number
}

export interface CostSummary {
  dollars: number
  count: number
  recorded: number
  estimated: number
  /** Generations with no usable price, not in the total */
  unknownCount: number
  /** Estimates missing the length of a reference */
  partialCount: number
  byType: Record<'image' | 'video', { dollars: number; count: number }>
}

const MODE_SUFFIX = /\/(t2v|i2v|fflf|ref|t2i|i2i|edit|extend|upscale)$/i

/** Catalog entry of a stored generation. Queues may store the id without its provider prefix or mode. */
function catalogModel(row: GenerationCostRow): ModelPricing | undefined {
  const models = row.type === 'video' ? VIDEO_MODELS : row.type === 'audio' ? AUDIO_MODELS : IMAGE_MODELS
  const provider = row.provider || 'kie'
  const id = row.modelUsed
  const base = id.replace(MODE_SUFFIX, '')
  const candidates = [id, `${provider}/${id}`, `${base}/t2v`, `${provider}/${base}/t2v`, base, `${provider}/${base}`]
  for (const candidate of candidates) {
    const model = findModelById(models, candidate, { provider })
    // Never price with another provider's rate
    if (model && (model.provider || 'kie') === provider) return model
  }
  return undefined
}

function estimateDollars(row: GenerationCostRow, model: ModelPricing): number {
  const p = row.params
  let resolution = p.draft && p.resolution === SEEDANCE_DRAFT_RES ? '480p' : p.resolution
  if (p.sound && resolution && model.prices.some((x) => x.resolution === `${resolution}-audio`)) resolution = `${resolution}-audio`
  return calcVideoCost(model, {
    resolution,
    aspectRatio: p.aspectRatio,
    requestedSeconds: p.duration,
    audioRefSeconds: p.audioRefSeconds,
    wordCount: p.wordCount,
    multiSceneSeconds: p.multiSceneSeconds,
    imageCount: p.imageCount,
    inputVideoSeconds: p.inputVideoSeconds,
    draft: p.draft,
    pvMode: p.pvMode,
    quality: p.quality,
  }).totalDollars
}

/** Whether a reference of unknown length would change the price (audio is free on most models) */
function missesRefLength(row: GenerationCostRow, model: ModelPricing, dollars: number): boolean {
  const p = row.params
  const withExtra = (extra: Partial<GenerationCostRow['params']>) => estimateDollars({ ...row, params: { ...p, ...extra } }, model)
  return (p.unknownVideoSeconds && withExtra({ inputVideoSeconds: p.inputVideoSeconds + 60 }) !== dollars)
    || (p.unknownAudioSeconds && withExtra({ audioRefSeconds: p.audioRefSeconds + 60 }) !== dollars)
}

/**
 * Prices every row. `labelOf` names the models the catalog no longer lists. Stored estimates are
 * kept unless `fresh`, which prices them again with today's rates.
 */
export function priceGenerations(rows: GenerationCostRow[], labelOf: (model: string) => string, fresh = false): PricedGeneration[] {
  const pricedTasks = new Set<string>()
  return rows.map((row) => {
    const model = catalogModel(row)
    const modelName = model ? cleanModelName(model.name) : labelOf(row.modelUsed)
    const named = { ...row, partial: false, modelName, modelKey: modelName.toLowerCase().replace(/[-\s]+/g, ' ') }
    // A task with several outputs is billed once; its recorded row comes first
    if (row.taskId) {
      if (pricedTasks.has(row.taskId)) return { ...named, dollars: 0, source: 'recorded' as const }
      pricedTasks.add(row.taskId)
    }
    if (row.creditsUsed > 0) return { ...named, dollars: row.creditsUsed / CREDITS_PER_DOLLAR, source: 'recorded' as const }
    // Without a task it was not generated by a queue (e.g. a Canvas export): no settings to price
    const today = model && row.taskId ? estimateDollars(row, model) : 0
    // A model that left the catalog keeps the last cost it had
    const dollars = fresh ? today || row.costEstimate || 0 : row.costEstimate || today
    return dollars > 0
      ? { ...named, dollars, source: 'estimated' as const, partial: today > 0 && missesRefLength(row, model!, today) }
      : { ...named, dollars: 0, source: 'unknown' as const }
  })
}

export function summarizeCosts(items: PricedGeneration[]): CostSummary {
  const out: CostSummary = {
    dollars: 0, count: items.length, recorded: 0, estimated: 0, unknownCount: 0, partialCount: 0,
    byType: { image: { dollars: 0, count: 0 }, video: { dollars: 0, count: 0 } },
  }
  for (const g of items) {
    out.dollars += g.dollars
    if (g.source === 'recorded') out.recorded += g.dollars
    else if (g.source === 'estimated') {
      out.estimated += g.dollars
      if (g.partial) out.partialCount++
    } else out.unknownCount++
    if (g.type === 'image' || g.type === 'video') {
      out.byType[g.type].dollars += g.dollars
      out.byType[g.type].count++
    }
  }
  return out
}

/** Models used, most expensive first */
export function costsByModel(items: PricedGeneration[]): ModelCost[] {
  const map = new Map<string, ModelCost>()
  for (const g of items) {
    let entry = map.get(g.modelKey)
    if (!entry) {
      entry = { key: g.modelKey, name: g.modelName || '—', ids: [], dollars: 0, count: 0 }
      map.set(g.modelKey, entry)
    }
    entry.dollars += g.dollars
    entry.count++
    if (!entry.ids.includes(g.modelUsed)) entry.ids.push(g.modelUsed)
  }
  return [...map.values()].sort((a, b) => b.dollars - a.dollars || b.count - a.count)
}

export function formatUsd(n: number): string {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 0.1 ? 3 : 2 })}`
}

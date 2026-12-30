import * as fs from 'fs'
import * as fsp from 'fs/promises'
import * as os from 'os'
import * as path from 'path'
import * as crypto from 'crypto'
import { getRawDb } from '../../db'
import { getAssetManager } from '../asset-manager'
import { resolveAssetFile, runFfmpeg } from '../asset-file'
import { getActiveWorkspaceId, getWorkspace, listWorkspaces, ensureWorkspaceDirs, workspaceAssetsDir } from '../workspace-service'
import { getProviderQueue } from '../task-recovery'
import { normalizeProvider, routeModelToProvider, type QueueProvider } from '../provider-router'
import { notifyAssetsChanged, notifyAssetUpdated } from '../../ipc/assets'
import { requireCreationGuidance, requireSkill, requireVoiceSkill } from './library-gate'
import { IMAGE_MODELS } from '../kie/models'
import { pVideo2Kind, routePVideo2Model } from '../pruna/inputs'
import { KIE_SEED_AUDIO_T2A, KIE_SEED_AUDIO_V2A, KIE_SEED_AUDIO_DUBBING, KIE_SEED_AUDIO_SEPARATION, SEED_AUDIO_LANGUAGES, normalizeSeedAudioLanguage } from '../kie/seed-audio'
import { BYTEPLUS_SEED_AUDIO_MODEL, generateBytePlusSeedAudio } from '../byteplus-seed-audio'
import { SEED_AUDIO_MARKUP } from '../voice-tags'
// Each queue registers itself as a recoverable provider when its module loads
import '../task-queue'
import '../fal-queue'
import '../higgsfield-queue'
import '../machgen-queue'
import '../replicate-queue'
import '../apimart-queue'
import '../kling-queue'
import '../pruna-queue'
import { MODEL_CONFIRMATION_PROP, requireVideoModelConfirmation } from './video-confirmation'
import {
  type McpTool,
  ToolInputError,
  ToolContent,
  READ_ONLY,
  DESTRUCTIVE,
  EDIT,
  GENERATE,
  CREATE,
  str,
  num,
  optStr,
} from './types'

// ─── Asset helpers ─────────────────────────────────────────────────────────────
// Rows come back camelCased from the DB wrapper (model_used → modelUsed).

/** model_used values of assets that were added by the user, not generated */
const NON_GENERATED_MODELS = ['upload', 'ref', 'import']

const TERMINAL_TASK_STATUSES = ['completed', 'failed', 'cancelled']

/** Single-asset fields of a generation payload, by the role they play */
const FRAME_KEYS: Record<string, string> = {
  imageAssetId: 'input_image',
  firstFrameAssetId: 'start_frame',
  lastFrameAssetId: 'end_frame',
  audioAssetId: 'input_audio',
}
const REF_LIST_KEYS: Record<string, string> = {
  imageRefs: 'image_reference',
  imageRefEntries: 'image_reference',
  videoRefs: 'video_reference',
  audioRefs: 'audio_reference',
}
/** Ids and timings of a previous run: resubmitting with them would resume/relink the old job */
const RUNTIME_KEYS = [
  'kieTaskId', 'requestId', 'predictionId', 'externalId',
  'generationTimeSeconds', 'generationTimeMs', 'generationTime', 'costTime',
  'sceneId', 'transitionId',
  'draftSourceTaskId', 'draftFinalTaskId', 'draftFinalAssetId', 'draftFinalError',
]

function parseJson(text: any): any {
  if (!text || typeof text !== 'string') return null
  try { return JSON.parse(text) } catch { return null }
}

function truncate(text: any, max: number): string {
  const s = typeof text === 'string' ? text : ''
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

/** `latest` → the most recent generated asset of the active workspace. */
function resolveAssetId(id: string): string {
  if (id !== 'latest') return id
  const row = getRawDb().prepare(
    `SELECT id FROM assets WHERE workspace_id = ? AND (is_archived = 0 OR is_archived IS NULL)
     AND model_used NOT IN ('upload', 'ref', 'import') ORDER BY created_at DESC LIMIT 1`,
  ).get(getActiveWorkspaceId()) as any
  if (!row) throw new ToolInputError('There are no generations in the active workspace yet')
  return row.id
}

export function requireAsset(id: string): any {
  const resolved = resolveAssetId(id)
  const asset = getAssetManager().getAsset(resolved) as any
  if (!asset) throw new ToolInputError(`Asset '${id}' not found. Use list_assets to find asset ids.`)
  return asset
}

function getTaskRow(taskId?: string | null): any {
  if (!taskId) return null
  return getRawDb().prepare('SELECT * FROM tasks WHERE task_id = ?').get(taskId) || null
}

function assetState(asset: any): { status: 'ready' | 'pending' | 'failed'; error?: string; localPath: string | null } {
  const filePath: string = asset.filePath || ''
  if (filePath.startsWith('__error__')) {
    return { status: 'failed', error: filePath.replace(/^__error__:?/, '') || 'Generation failed', localPath: null }
  }
  const file = resolveAssetFile(asset.id)
  if (file) return { status: 'ready', localPath: file.path }
  const task = getTaskRow(asset.taskId)
  if (task && (task.status === 'failed' || task.status === 'cancelled')) {
    return { status: 'failed', error: task.errorMessage || `Task ${task.status}`, localPath: null }
  }
  if (filePath.startsWith('http') && (!task || task.status === 'completed')) return { status: 'ready', localPath: null }
  return { status: 'pending', localPath: null }
}

function isGenerated(asset: any): boolean {
  return Boolean(asset.taskId) || !NON_GENERATED_MODELS.includes(asset.modelUsed)
}

interface ReferenceInfo {
  role: string
  assetId: string | null
  refType?: string
  name?: string
  mime?: string
  url?: string
  available?: boolean
}

/** Every media input of a generation payload (frames + reference lists), deduplicated. */
function extractReferences(payload: any, checkAvailability = true): ReferenceInfo[] {
  if (!payload || typeof payload !== 'object') return []
  const refs: ReferenceInfo[] = []
  const seen = new Set<string>()
  const push = (ref: ReferenceInfo) => {
    const key = `${ref.role}:${ref.assetId || ref.url || ref.name}`
    if (seen.has(key)) return
    seen.add(key)
    if (checkAvailability) ref.available = ref.assetId ? Boolean(resolveAssetFile(ref.assetId)) : Boolean(ref.url)
    refs.push(ref)
  }
  for (const [key, role] of Object.entries(FRAME_KEYS)) {
    if (typeof payload[key] === 'string' && payload[key]) push({ role, assetId: payload[key] })
  }
  for (const [key, role] of Object.entries(REF_LIST_KEYS)) {
    if (!Array.isArray(payload[key])) continue
    for (const r of payload[key]) {
      if (!r || typeof r !== 'object') continue
      const url = typeof r.url === 'string' && r.url.startsWith('http') ? r.url : undefined
      if (!r.assetId && !url) continue // inline media that was never persisted: not reusable
      push({ role, assetId: r.assetId || null, refType: r.refType, name: r.name, mime: r.mime, url })
    }
  }
  return refs
}

interface Generation {
  provider: QueueProvider
  type: string
  payload: any
}

/**
 * The parameters a generation was submitted with. tasks.payload is the most complete copy
 * (refs keep their urls); assets.parameters back-fills asset ids persisted after enqueue.
 */
function loadGeneration(asset: any): Generation | null {
  if (!isGenerated(asset)) return null
  const task = getTaskRow(asset.taskId)
  const params = parseJson(asset.parameters) || {}
  const payload = parseJson(task?.payload) || { ...params }

  for (const key of Object.keys(FRAME_KEYS)) {
    if (!payload[key] && params[key]) payload[key] = params[key]
  }
  for (const key of Object.keys(REF_LIST_KEYS)) {
    if (!Array.isArray(params[key])) continue
    if (!Array.isArray(payload[key])) { payload[key] = params[key]; continue }
    payload[key].forEach((r: any, i: number) => {
      if (r && typeof r === 'object' && !r.assetId && params[key][i]?.assetId) r.assetId = params[key][i].assetId
    })
  }

  if (!payload.model) payload.model = asset.modelUsed
  if (payload.prompt === undefined && asset.prompt) payload.prompt = asset.prompt
  const provider = normalizeProvider(task?.provider) || normalizeProvider(asset.provider) || routeModelToProvider(payload.model)
  return { provider, type: task?.type || asset.type, payload }
}

/**
 * Copy of a stored payload ready to submit again: run ids dropped, redacted base64 removed
 * (the queues re-hydrate media from the asset ids), refs that can no longer be loaded dropped.
 */
function prepareForResubmit(payload: any): { payload: any; droppedRefs: number } {
  const out = JSON.parse(JSON.stringify(payload || {}))
  for (const key of RUNTIME_KEYS) delete out[key]
  for (const key of ['imageBase64', 'firstFrameBase64', 'lastFrameBase64', 'audioBase64']) {
    if (!out[key]) delete out[key]
  }
  let droppedRefs = 0
  for (const key of Object.keys(REF_LIST_KEYS)) {
    if (!Array.isArray(out[key])) continue
    out[key] = out[key].filter((r: any) => {
      if (!r || typeof r !== 'object') return false
      if (!r.base64) delete r.base64
      const usable = Boolean(r.base64) || (r.assetId && resolveAssetFile(r.assetId)) || (typeof r.url === 'string' && r.url.startsWith('http'))
      if (!usable) droppedRefs++
      return usable
    })
    if (out[key].length === 0) delete out[key]
  }
  for (const key of Object.keys(FRAME_KEYS)) {
    if (out[key] && !resolveAssetFile(out[key])) { delete out[key]; droppedRefs++ }
  }
  return { payload: out, droppedRefs }
}

/** Reference-list entry for an existing asset, in the shape the composer sends. */
function referenceEntry(asset: any): { list: 'imageRefs' | 'videoRefs' | 'audioRefs'; entry: any } {
  const file = resolveAssetFile(asset.id)
  if (!file) {
    const state = assetState(asset)
    throw new ToolInputError(`Asset '${asset.id}' cannot be used as a reference: it is ${state.status}${state.error ? ` (${state.error})` : ''}`)
  }
  const mime = asset.mimeType || file.mime || undefined
  if (asset.type === 'video') {
    return { list: 'videoRefs', entry: { assetId: asset.id, mime, name: asset.fileName, localPath: file.path, ...(asset.duration ? { duration: asset.duration } : {}) } }
  }
  if (asset.type === 'audio') {
    return { list: 'audioRefs', entry: { assetId: asset.id, mime, ...(asset.duration ? { duration: asset.duration } : {}) } }
  }
  return { list: 'imageRefs', entry: { assetId: asset.id, mime, name: asset.fileName, refType: 'image' } }
}

function addReferences(payload: any, assetIds: string[]): string[] {
  const added: string[] = []
  for (const id of assetIds) {
    const asset = requireAsset(id)
    const { list, entry } = referenceEntry(asset)
    payload[list] = Array.isArray(payload[list]) ? payload[list] : []
    if (payload[list].some((r: any) => r?.assetId === asset.id)) continue
    payload[list].push(entry)
    added.push(asset.id)
  }
  return added
}

/** GPT Image 2.6 (KIE) option keys, shown in an asset's generation settings */
const GPT26_SETTING_KEYS = ['outputFormat', 'background', 'complexity', 'moderation', 'outputCompression', 'frameCount', 'frameDurationMs', 'gifSize', 'svgModel']

const GPT26_EXTRA_PARAMS_DESC = 'GPT Image 2.6 on KIE (gpt-image-2-6/*) takes: quality (low|medium|high|xhigh|max|auto, default medium; price scales with it), ' +
  'outputFormat (png|jpeg|webp|gif|svg), background (auto|opaque|transparent; transparent needs png/webp, or gif with references), ' +
  'complexity (low|medium|high), moderation (auto|low), outputCompression (0-100, jpeg/webp), ' +
  'frameCount (gif: 2-16) and frameDurationMs (gif: 20-2000), gifSize (gif without references: "auto" or "WxH"), svgModel (svg: gpt-5.6-luna|gpt-5.6-terra|gpt-6-sol). ' +
  'Economy only takes background and outputFormat png or gif (png with references; gif frameCount auto|4|9|16|25|36|64). ' +
  'GPT Image 2.6 on APIMart (apimart/gpt-image-2.6-*) takes: quality (low|medium|high|xhigh|max, default high; price scales with it, max ≈ 4× high), ' +
  'complexity (low|medium|high, default high: how much the model plans before drawing; no extra fee) and moderation (auto|low).'

/**
 * GPT Image 2.6 Flare / Sunburst edit: the mask / markup image rides in imageRefs with that
 * refType (the KIE builder sends it as mask_url / markup), after the image it edits.
 */
function addGpt26RoleRefs(payload: any, model: string, args: Record<string, any>): void {
  const roles = ([['mask_asset_id', 'mask'], ['markup_asset_id', 'markup']] as const).filter(([arg]) => args[arg])
  if (roles.length === 0) return
  // Nano Banana 3 on KIE takes a mask too (mask_url: PNG, white = edited), but no markup
  const nb3Mask = model === 'nano-banana-3' && roles.length === 1 && roles[0][1] === 'mask'
  if (!nb3Mask && !/^gpt-image-2-6\/(flare|sunburst)-/.test(model)) {
    throw new ToolInputError('mask_asset_id / markup_asset_id only work with GPT Image 2.6 Flare or Sunburst on KIE (gpt-image-2-6/flare-* or gpt-image-2-6/sunburst-*); mask_asset_id also with nano-banana-3 (KIE)')
  }
  if (roles.length > 1) throw new ToolInputError('Pass either mask_asset_id or markup_asset_id, not both')
  const [arg, role] = roles[0]
  const asset = requireAsset(str(args[arg]))
  const { list, entry } = referenceEntry(asset)
  if (list !== 'imageRefs') throw new ToolInputError(`${arg} must be an image asset`)
  const refs: any[] = (Array.isArray(payload.imageRefs) ? payload.imageRefs : []).filter((r: any) => r?.assetId !== asset.id)
  if (!refs.some((r: any) => r?.refType !== 'mask' && r?.refType !== 'markup')) {
    throw new ToolInputError(`${arg} needs the image to edit: pass it first in reference_asset_ids`)
  }
  payload.imageRefs = [...refs.filter((r: any) => r?.refType !== 'mask' && r?.refType !== 'markup'), { ...entry, refType: role }]
}

function removeReferences(payload: any, assetIds: string[]): void {
  const ids = new Set(assetIds.map(resolveAssetId))
  for (const key of Object.keys(REF_LIST_KEYS)) {
    if (Array.isArray(payload[key])) payload[key] = payload[key].filter((r: any) => !ids.has(r?.assetId))
  }
  for (const key of Object.keys(FRAME_KEYS)) {
    if (ids.has(payload[key])) delete payload[key]
  }
}

function setFrame(payload: any, key: 'firstFrameAssetId' | 'lastFrameAssetId', assetId: string): void {
  const asset = requireAsset(assetId)
  if (asset.type !== 'image') throw new ToolInputError(`Frame '${assetId}' must be an image asset`)
  referenceEntry(asset) // availability check
  payload[key] = asset.id
}

/**
 * Same model-family switch the composer makes (t2iId → i2iId) when images are attached,
 * for the KIE ids that follow the "-text-to-image" / "-image-to-image" naming.
 */
function modelForReferences(model: string, type: string, payload: any): string {
  if (type !== 'image' || !Array.isArray(payload.imageRefs) || payload.imageRefs.length === 0) return model
  if (!model.endsWith('text-to-image')) return model
  const candidate = model.replace(/text-to-image$/, 'image-to-image')
  return IMAGE_MODELS.some(m => m.id === candidate) ? candidate : model
}

/** Replicate models whose queue builder takes every image (mirrors REPLICATE_ALL_IMAGES in PromptComposer) */
const REPLICATE_ALL_IMAGES = new Set(['kwaivgi/kling-v4.0', 'replicate/minimax/h3-lite', 'replicate/minimax/h3-highspeed', 'openai/gpt-image-2.6-flare', 'openai/gpt-image-2.6-sunburst', 'black-forest-labs/flux-3-image', 'black-forest-labs/flux-3.1-image', 'replicate/black-forest-labs/flux-3.1-image-fast', 'ideogram-ai/ideogram-4-5', 'ideogram-ai/ideogram-4-5-precise-edit', 'krea/krea-3', 'pixverse/pixverse-v7', 'replicate/bytedance/seedance-2.6', 'replicate/bytedance/seedance-2.6-flash'])

/** Provider-specific payload shape the renderer produces before sending. */
function adaptPayloadForProvider(provider: QueueProvider, type: string, payload: any): void {
  payload.type = type
  if (!payload.mode) payload.mode = type
  // P-Video 2 Pro (Pruna or Replicate) with references runs its -reference variant, which
  // takes the reference lists as they are
  if (pVideo2Kind(payload.model)) payload.model = routePVideo2Model(payload.model, payload)
  // Replicate takes a single input image instead of a reference list, except the models that take them all
  if (provider === 'replicate' && pVideo2Kind(payload.model) !== 'p-video-2-pro-reference' && !REPLICATE_ALL_IMAGES.has(payload.model) && Array.isArray(payload.imageRefs) && payload.imageRefs.length > 0) {
    const [first] = payload.imageRefs
    if (!payload.imageAssetId && first.assetId) {
      payload.imageAssetId = first.assetId
      payload.imageMime = first.mime
    }
    delete payload.imageRefs
  }
  // The composer omits provider for KIE and names it for every other queue
  if (provider === 'openfield') delete payload.provider
  else payload.provider = provider
}

const PROVIDER_LABEL: Record<QueueProvider, string> = {
  openfield: 'Kie.ai', fal: 'fal.ai', higgsfield: 'Higgsfield', machgen: 'MachGen', replicate: 'Replicate', apimart: 'APIMart', klingai: 'Kling AI', pruna: 'Pruna',
}

function safeNotify(fn: () => void): void {
  try { fn() } catch {}
}

async function enqueueVariants(provider: QueueProvider, type: string, payload: any, count: number) {
  const queue = getProviderQueue(provider)
  if (!queue) {
    throw new ToolInputError(`${PROVIDER_LABEL[provider]} is not configured: add its API key in Openfield → Settings → Providers`)
  }
  const tasks: Array<{ taskId: string; assetId: string | null }> = []
  for (let i = 0; i < count; i++) {
    // Queues mutate the payload they receive (asset persistence), so each variant gets its own copy
    const taskId = await queue.enqueue(type, JSON.parse(JSON.stringify(payload)))
    const placeholder = getRawDb().prepare('SELECT id FROM assets WHERE task_id = ? ORDER BY created_at ASC LIMIT 1').get(taskId) as any
    tasks.push({ taskId, assetId: placeholder?.id || null })
  }
  safeNotify(notifyAssetsChanged)
  return tasks
}

function summarizeAsset(asset: any) {
  const state = assetState(asset)
  const generation = isGenerated(asset) ? (parseJson(asset.parameters) || {}) : null
  return {
    id: asset.id,
    type: asset.type,
    status: state.status,
    ...(state.error ? { error: state.error } : {}),
    origin: isGenerated(asset) ? 'generated' : asset.modelUsed,
    model: isGenerated(asset) ? asset.modelUsed : null,
    provider: asset.provider || null,
    prompt: truncate(asset.prompt, 240),
    referenceCount: generation ? extractReferences(generation, false).length : 0,
    favorite: Boolean(asset.isFavorite),
    archived: Boolean(asset.isArchived),
    tags: asset.tags ? String(asset.tags).split(',').filter(Boolean) : [],
    taskId: asset.taskId || null,
    // recorded = what the provider charged; estimated = catalog price stored by the app
    costUsd: Number(asset.creditsUsed) > 0 ? Math.round((Number(asset.creditsUsed) / 200) * 10000) / 10000 : asset.costEstimate ?? null,
    costSource: Number(asset.creditsUsed) > 0 ? 'recorded' : asset.costEstimate != null ? 'estimated' : null,
    createdAt: asset.createdAt ? new Date(asset.createdAt).toISOString() : null,
  }
}

function assetDetails(asset: any) {
  const state = assetState(asset)
  const generation = loadGeneration(asset)
  const p = generation?.payload || {}
  return {
    ...summarizeAsset(asset),
    prompt: asset.prompt || p.prompt || '',
    mimeType: asset.mimeType,
    fileName: asset.fileName,
    localPath: state.localPath,
    width: asset.width ?? null,
    height: asset.height ?? null,
    duration: asset.duration ?? null,
    generation: generation
      ? {
          provider: generation.provider,
          type: generation.type,
          model: p.model,
          settings: Object.fromEntries(
            ['aspectRatio', 'resolution', 'duration', 'fps', 'sound', 'draft', 'quality', 'negativePrompt', ...GPT26_SETTING_KEYS]
              .filter(k => p[k] !== undefined && p[k] !== '')
              .map(k => [k, p[k]]),
          ),
          references: extractReferences(p),
        }
      : null,
  }
}

// ─── Previews ──────────────────────────────────────────────────────────────────

const PREVIEW_MIN = 128
const PREVIEW_MAX = 1024

/** Small JPEG of an image, or of a video's first second, through ffmpeg (handles WebP too). */
async function renderPreview(srcPath: string, isVideo: boolean, size: number): Promise<string> {
  const out = path.join(os.tmpdir(), `openfield-mcp-preview-${crypto.randomUUID()}.jpg`)
  const scale = `scale='min(${size},iw)':'min(${size},ih)':force_original_aspect_ratio=decrease`
  const run = (seek: boolean) =>
    runFfmpeg(['-y', ...(seek ? ['-ss', '0.5'] : []), '-i', srcPath, '-frames:v', '1', '-vf', scale, '-q:v', '5', out])
  try {
    try {
      await run(isVideo)
    } catch (err) {
      if (!isVideo) throw err
      await run(false) // clips shorter than the seek point
    }
    return (await fsp.readFile(out)).toString('base64')
  } finally {
    fsp.unlink(out).catch(() => {})
  }
}

async function buildPreview(assetIds: string[], size: number, heading?: string): Promise<ToolContent> {
  const content: any[] = []
  const items: any[] = []
  if (heading) content.push({ type: 'text', text: heading })

  for (let i = 0; i < assetIds.length; i++) {
    const index = i + 1
    let asset: any
    try {
      asset = requireAsset(assetIds[i])
    } catch (err: any) {
      content.push({ type: 'text', text: `#${index} · ${assetIds[i]} — ${err.message}` })
      items.push({ index, assetId: assetIds[i], status: 'missing' })
      continue
    }
    const state = assetState(asset)
    const label = `#${index} · asset ${asset.id} · ${asset.type}${asset.modelUsed && isGenerated(asset) ? ` · ${asset.modelUsed}` : ''}`
    const prompt = truncate(asset.prompt, 160)
    items.push({ index, assetId: asset.id, type: asset.type, status: state.status, model: asset.modelUsed, prompt })

    if (state.status !== 'ready' || !state.localPath) {
      content.push({ type: 'text', text: `${label} — ${state.status}${state.error ? `: ${state.error}` : ''}` })
      continue
    }
    if (asset.type === 'audio') {
      content.push({ type: 'text', text: `${label} — audio, no visual preview (${state.localPath})` })
      continue
    }
    try {
      const data = await renderPreview(state.localPath, asset.type === 'video', size)
      content.push({ type: 'text', text: prompt ? `${label}\n"${prompt}"` : label })
      content.push({ type: 'image', data, mimeType: 'image/jpeg' })
    } catch (err: any) {
      content.push({ type: 'text', text: `${label} — preview failed: ${err?.message || err}` })
    }
  }
  return new ToolContent(content, { items })
}

// ─── Tasks ─────────────────────────────────────────────────────────────────────

function taskSnapshot(taskId: string) {
  const task = getTaskRow(taskId)
  if (!task) return { taskId, status: 'not_found', assetId: null, error: null }
  const asset = getRawDb().prepare('SELECT id FROM assets WHERE task_id = ? ORDER BY created_at ASC LIMIT 1').get(taskId) as any
  return {
    taskId,
    status: task.status as string,
    progress: task.progress ?? 0,
    assetId: task.resultAssetId || asset?.id || null,
    error: task.errorMessage || null,
  }
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

// ─── Seed Audio 1.5 ────────────────────────────────────────────────────────────
// Model id and list price (USD per second of output; per track on stem separation outside KIE)
// per provider and mode. Keep in sync with the provider catalogs and docs/MODELOS_NUEVOS_2026-11.md.

type SeedAudioMode = 'text_to_audio' | 'video_to_audio' | 'video_translation' | 'stem_separation'
type SeedAudioProvider = 'kie' | 'fal' | 'apimart' | 'byteplus'
type SeedAudioRoute = { model: string; usdPerSecond: number; task?: 'generate' | 'dubbing' | 'separate' }

const SEED_AUDIO_PROVIDER_LABEL: Record<SeedAudioProvider, string> = {
  kie: 'Kie.ai', fal: 'fal.ai', apimart: 'APIMart', byteplus: 'BytePlus ModelArk',
}

// Output sample rates the fal, APIMart and BytePlus queues forward; KIE has no such field
const SEED_AUDIO_SAMPLE_RATES = [8000, 16000, 24000, 32000, 44100, 48000]

const SEED_AUDIO_ROUTES: Record<SeedAudioProvider, Record<SeedAudioMode, SeedAudioRoute>> = {
  kie: {
    text_to_audio: { model: KIE_SEED_AUDIO_T2A, usdPerSecond: 0.00225 },
    video_to_audio: { model: KIE_SEED_AUDIO_V2A, usdPerSecond: 0.0135 },
    video_translation: { model: KIE_SEED_AUDIO_DUBBING, usdPerSecond: 0.009 },
    stem_separation: { model: KIE_SEED_AUDIO_SEPARATION, usdPerSecond: 0.00075 },
  },
  // fal names the modes differently: its video-dubbing is prompt + video → audio
  fal: {
    text_to_audio: { model: 'bytedance/seed-audio-1.5/text-to-audio', usdPerSecond: 0.15 / 60 },
    video_to_audio: { model: 'bytedance/seed-audio-1.5/video-dubbing', usdPerSecond: 0.6 / 60 },
    video_translation: { model: 'bytedance/seed-audio-1.5/video-translation', usdPerSecond: 0.9 / 60 },
    stem_separation: { model: 'bytedance/seed-audio-1.5/stem-separation', usdPerSecond: 0.05 / 60 },
  },
  apimart: {
    text_to_audio: { model: 'apimart/seed-audio-1.5', usdPerSecond: 0.15 / 60, task: 'generate' },
    video_to_audio: { model: 'apimart/seed-audio-1.5', usdPerSecond: 0.9 / 60, task: 'generate' },
    video_translation: { model: 'apimart/seed-audio-1.5', usdPerSecond: 0.6 / 60, task: 'dubbing' },
    stem_separation: { model: 'apimart/seed-audio-1.5', usdPerSecond: 0.05 / 60, task: 'separate' },
  },
  byteplus: {
    text_to_audio: { model: BYTEPLUS_SEED_AUDIO_MODEL, usdPerSecond: 0.15 / 60, task: 'generate' },
    video_to_audio: { model: BYTEPLUS_SEED_AUDIO_MODEL, usdPerSecond: 0.9 / 60, task: 'generate' },
    video_translation: { model: BYTEPLUS_SEED_AUDIO_MODEL, usdPerSecond: 0.6 / 60, task: 'dubbing' },
    stem_separation: { model: BYTEPLUS_SEED_AUDIO_MODEL, usdPerSecond: 0.05 / 60, task: 'separate' },
  },
}

// ─── Tools ─────────────────────────────────────────────────────────────────────

const ASSET_ID_DESC = 'Asset id (from list_assets / get_task), or "latest" for the most recent generation'
const IMPORTABLE = /\.(png|jpe?g|webp|gif|mp4|webm|mov|mp3|wav|ogg)$/i

export function getGenerationTools(): McpTool[] {
  return [
    {
      name: 'list_assets',
      title: 'List assets',
      description: 'List the generations and imported media of the active workspace, newest first, with status (ready/pending/failed), model, prompt and how many references each generation used. Use it to resolve "the previous image", "the last 4 videos", etc.',
      inputSchema: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['image', 'video', 'audio'] },
          search: { type: 'string', description: 'Text matched against prompt, file name, model and tags' },
          model: { type: 'string', description: 'Exact model id' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Assets having all these tags' },
          favorites_only: { type: 'boolean' },
          archived: { type: 'boolean', description: 'true lists only archived assets (default: only non-archived)' },
          generated_only: { type: 'boolean', description: 'Exclude uploads/imported references (default true)' },
          limit: { type: 'number', minimum: 1, description: 'Default 12, max 50' },
          offset: { type: 'number', minimum: 0 },
        },
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => {
        const limit = Math.min(Math.max(Math.floor(num(args.limit, 12)), 1), 50)
        const offset = Math.max(Math.floor(num(args.offset, 0)), 0)
        const { assets, total } = getAssetManager().queryAssets({
          type: optStr(args.type) as any,
          search: optStr(args.search),
          modelUsed: optStr(args.model),
          tags: Array.isArray(args.tags) && args.tags.length > 0 ? args.tags : undefined,
          isFavorite: args.favorites_only ? true : undefined,
          isArchived: args.archived === true ? true : undefined,
          generatedOnly: args.generated_only !== false,
          limit,
          offset,
        })
        return { total, offset, count: assets.length, assets: (assets as any[]).map(summarizeAsset) }
      },
    },
    {
      name: 'get_asset',
      title: 'Get asset',
      description: 'Get one asset in detail: status, local file path, and for generations the provider, model, settings and every reference it used (input image, start/end frames, image/video/audio references) with their asset ids — ready to reuse in generate or recreate_generation.',
      inputSchema: {
        type: 'object',
        properties: { asset_id: { type: 'string', description: ASSET_ID_DESC } },
        required: ['asset_id'],
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => ({ asset: assetDetails(requireAsset(str(args.asset_id))) }),
    },
    {
      name: 'preview_assets',
      title: 'Preview assets',
      description: 'Show 1–8 images or videos (first frame) side by side, numbered #1..#N, so the user can compare and pick one — e.g. to choose which variant to use as a reference. Pending or failed assets are reported as text.',
      inputSchema: {
        type: 'object',
        properties: {
          asset_ids: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'Up to 8 asset ids ("latest" allowed)' },
          size: { type: 'number', minimum: PREVIEW_MIN, description: `Longest side in px. Default 512, max ${PREVIEW_MAX}` },
        },
        required: ['asset_ids'],
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => {
        const ids: string[] = args.asset_ids
        if (ids.length > 8) throw new ToolInputError('preview_assets takes at most 8 asset ids')
        return buildPreview(ids, Math.min(Math.floor(num(args.size, 512)), PREVIEW_MAX))
      },
    },
    {
      name: 'generate',
      title: 'Generate image or video',
      description: [
        'Queue a new image or video generation (uses API credits), like the Playground composer.',
        'Write the prompt from a prompt-library template (search_prompt_library → get_library_prompt) adapted to the brief; without a recent library check the first call is refused once with the closest templates.',
        'Read the skill of the model or piece first with get_skill (Seedance → seedance-2-5-prompt-writer, HappyWan → happywan-prompt-writer, lip-sync or avatar → avatar-creator; UGC, storyboard, film, shorts, motion design → their own); otherwise the first call is refused once with the skill to read.',
        'References: pass existing asset ids in reference_asset_ids (images, videos or audio), and/or reuse_references_from to copy every reference and frame of a previous generation ("use the references of the previous image" → reuse_references_from: "latest").',
        'count > 1 queues that many independent variants (e.g. 4 to let the user choose one; then wait_for_tasks with preview: true).',
        'Returns task ids and placeholder asset ids; poll get_task or call wait_for_tasks.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          model: { type: 'string', description: 'Model id from get_service_models. With image references, a "-text-to-image" KIE model is switched to its "-image-to-image" variant automatically.' },
          type: { type: 'string', enum: ['image', 'video'], description: 'Default image' },
          provider: { type: 'string', enum: ['kie', 'fal', 'replicate', 'machgen', 'apimart', 'higgsfield', 'klingai', 'pruna'], description: 'Optional; inferred from the model id. Pass it when the model came from that service\'s catalog.' },
          aspect_ratio: { type: 'string', description: 'e.g. 1:1, 16:9, 9:16, 4:3, 3:4, 21:9. Seedance 2.5 (MachGen) with a start/end frame only accepts adaptive (the frame sets the framing); any other value is replaced by adaptive.' },
          resolution: { type: 'string', description: 'e.g. 1K, 2K, 4K (image) or 720p, 1080p (video)' },
          duration: { type: 'number', minimum: 1, description: 'Video seconds' },
          reference_asset_ids: { type: 'array', items: { type: 'string' }, description: 'Existing assets to attach as references. Videos with characters (preferred): the validated first frame first, then the character sheet, location and objects; with no start/end frame, MachGen video models run in reference mode (R2V).' },
          reuse_references_from: { type: 'string', description: 'Copy all references and frames of this generation (asset id or "latest")' },
          start_frame_asset_id: { type: 'string', description: 'Video: image asset pinned as the first frame (image-to-video). Allowed; for character videos prefer passing the frame in reference_asset_ids.' },
          end_frame_asset_id: { type: 'string', description: 'Video: image asset used as last frame' },
          count: { type: 'number', minimum: 1, description: 'Variants to queue, 1–4. Default 1' },
          extra_params: { type: 'object', description: 'Advanced provider fields merged into the payload as-is (e.g. {"sound": true, "fps": 24}). Nano Banana 3 on APIMart (gemini-nano-banana-3) takes thinking_level (minimal|medium|high, default medium) and media_resolution (low|medium|high|ultra_high). Nano Banana 3 on KIE (nano-banana-3) takes outputFormat (png|jpeg|webp), background (transparent|opaque) and videoUrl (public YouTube link or MP4/MOV/WebM URL, <= 100 MB, <= 10 min); nano-banana-3-upscale takes the first reference, resolution 2K|4K|8K and outputFormat. ' + GPT26_EXTRA_PARAMS_DESC },
          mask_asset_id: { type: 'string', description: 'GPT Image 2.6 Flare / Sunburst (KIE) edit: inpaint mask image (PNG; transparent = area to edit) for the first reference in reference_asset_ids. Not with markup_asset_id, nor with GIF/SVG output. Also Nano Banana 3 on KIE (nano-banana-3): black-and-white PNG the size of the first reference, WHITE = area to edit; forces aspect ratio auto, not with a video reference.' },
          markup_asset_id: { type: 'string', description: 'GPT Image 2.6 Flare / Sunburst (KIE) edit: transparent PNG with drawn instructions, overlaid on the first reference in reference_asset_ids. Not with mask_asset_id.' },
          user_model_confirmation: MODEL_CONFIRMATION_PROP,
        },
        required: ['prompt', 'model'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const type = str(args.type, 'image')
        if (type === 'video') requireVideoModelConfirmation(args, str(args.model), 'this video')
        requireCreationGuidance(str(args.prompt), type === 'video' ? 'video' : 'image', str(args.model), optStr(args.aspect_ratio))
        const count = Math.floor(num(args.count, 1))
        if (count > 4) throw new ToolInputError('count must be between 1 and 4')
        const provider = routeModelToProvider(str(args.model), optStr(args.provider))

        let payload: any = {}
        let droppedRefs = 0
        if (args.reuse_references_from) {
          const source = requireAsset(str(args.reuse_references_from))
          const gen = loadGeneration(source)
          if (!gen) throw new ToolInputError(`Asset '${source.id}' is not a generation, so it has no references to reuse. Use it in reference_asset_ids instead.`)
          const prepared = prepareForResubmit(gen.payload)
          droppedRefs = prepared.droppedRefs
          for (const key of [...Object.keys(FRAME_KEYS), ...Object.keys(REF_LIST_KEYS)]) {
            if (prepared.payload[key] !== undefined) payload[key] = prepared.payload[key]
          }
        }
        if (Array.isArray(args.reference_asset_ids)) addReferences(payload, args.reference_asset_ids)
        if (args.start_frame_asset_id) setFrame(payload, 'firstFrameAssetId', str(args.start_frame_asset_id))
        if (args.end_frame_asset_id) setFrame(payload, 'lastFrameAssetId', str(args.end_frame_asset_id))
        addGpt26RoleRefs(payload, str(args.model), args)

        if (args.extra_params && typeof args.extra_params === 'object') payload = { ...payload, ...args.extra_params }
        // References without a start/end frame mean reference mode (the preferred route for
        // character videos). The MachGen queue otherwise turns attached images into an
        // image-to-video run and pins the first one as the start frame.
        if (
          provider === 'machgen' && type === 'video' && payload.inputMode === undefined &&
          !payload.firstFrameAssetId && !payload.lastFrameAssetId &&
          Array.isArray(payload.imageRefs) && payload.imageRefs.length > 0
        ) {
          payload.inputMode = 'ref'
        }
        payload.prompt = str(args.prompt)
        payload.model = modelForReferences(str(args.model), type, payload)
        if (args.aspect_ratio) payload.aspectRatio = str(args.aspect_ratio)
        if (args.resolution) payload.resolution = str(args.resolution)
        if (args.duration !== undefined) payload.duration = num(args.duration)
        adaptPayloadForProvider(provider, type, payload)

        const tasks = await enqueueVariants(provider, type, payload, count)
        return {
          provider: PROVIDER_LABEL[provider],
          model: payload.model,
          ...(payload.model !== args.model ? { note: `Switched to ${payload.model} because image references were attached` } : {}),
          type,
          references: extractReferences(payload),
          ...(droppedRefs ? { droppedReferences: droppedRefs } : {}),
          tasks,
          next: 'Call wait_for_tasks with these task ids (preview: true to show the results).',
        }
      },
    },
    {
      name: 'recreate_generation',
      title: 'Recreate generation',
      description: 'Queue a generation again with the exact settings and references of an existing one, like the Playground "Recreate" button (uses API credits). Any field you pass overrides the original — e.g. a new prompt with the same references, another model, or extra/removed references. count > 1 queues several variants.',
      inputSchema: {
        type: 'object',
        properties: {
          asset_id: { type: 'string', description: ASSET_ID_DESC },
          prompt: { type: 'string', description: 'Replaces the original prompt' },
          model: { type: 'string', description: 'Replaces the model (the provider is re-inferred)' },
          provider: { type: 'string', enum: ['kie', 'fal', 'replicate', 'machgen', 'apimart', 'higgsfield', 'klingai', 'pruna'] },
          aspect_ratio: { type: 'string' },
          resolution: { type: 'string' },
          duration: { type: 'number', minimum: 1 },
          add_reference_asset_ids: { type: 'array', items: { type: 'string' } },
          remove_reference_asset_ids: { type: 'array', items: { type: 'string' } },
          keep_references: { type: 'boolean', description: 'false drops every original reference and frame (default true)' },
          count: { type: 'number', minimum: 1, description: 'Variants to queue, 1–4. Default 1' },
          user_model_confirmation: MODEL_CONFIRMATION_PROP,
        },
        required: ['asset_id'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const count = Math.floor(num(args.count, 1))
        if (count > 4) throw new ToolInputError('count must be between 1 and 4')
        const source = requireAsset(str(args.asset_id))
        const gen = loadGeneration(source)
        if (!gen) throw new ToolInputError(`Asset '${source.id}' was ${source.modelUsed === 'upload' ? 'uploaded' : 'imported'}, not generated — there is nothing to recreate`)
        if (gen.type === 'video') requireVideoModelConfirmation(args, str(args.model, gen.payload?.model), 'recreating this video')
        // A new prompt or model is new writing; an exact repeat is not
        if (args.prompt !== undefined || args.model) requireSkill(str(args.prompt, gen.payload?.prompt), str(args.model, gen.payload?.model))

        const { payload, droppedRefs } = prepareForResubmit(gen.payload)
        if (args.keep_references === false) removeReferences(payload, extractReferences(payload, false).map(r => r.assetId!).filter(Boolean))
        if (Array.isArray(args.remove_reference_asset_ids)) removeReferences(payload, args.remove_reference_asset_ids)
        if (Array.isArray(args.add_reference_asset_ids)) addReferences(payload, args.add_reference_asset_ids)

        let provider = gen.provider
        if (args.model || args.provider) {
          payload.model = str(args.model, payload.model)
          provider = routeModelToProvider(payload.model, optStr(args.provider))
        }
        if (args.prompt !== undefined) payload.prompt = str(args.prompt)
        if (args.aspect_ratio) payload.aspectRatio = str(args.aspect_ratio)
        if (args.resolution) payload.resolution = str(args.resolution)
        if (args.duration !== undefined) payload.duration = num(args.duration)
        const requestedModel = payload.model
        payload.model = modelForReferences(payload.model, gen.type, payload)
        adaptPayloadForProvider(provider, gen.type, payload)

        const tasks = await enqueueVariants(provider, gen.type, payload, count)
        return {
          recreatedFrom: source.id,
          provider: PROVIDER_LABEL[provider],
          model: payload.model,
          ...(payload.model !== requestedModel ? { note: `Switched to ${payload.model} because image references were attached` } : {}),
          type: gen.type,
          prompt: truncate(payload.prompt, 240),
          references: extractReferences(payload),
          ...(droppedRefs ? { droppedReferences: droppedRefs, warning: `${droppedRefs} original reference(s) are no longer on disk and were left out` } : {}),
          tasks,
          next: 'Call wait_for_tasks with these task ids (preview: true to show the results).',
        }
      },
    },
    {
      name: 'wait_for_tasks',
      title: 'Wait for tasks',
      description: 'Wait until generation tasks finish (completed, failed or cancelled) or the timeout passes, then report each task\'s status and result asset id. With preview: true, finished images/videos are shown numbered so the user can pick one.',
      inputSchema: {
        type: 'object',
        properties: {
          task_ids: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'Up to 8 task ids' },
          timeout_seconds: { type: 'number', minimum: 1, description: 'Default 60, max 240. Call again if tasks are still running.' },
          preview: { type: 'boolean', description: 'Show the finished results as images (default false)' },
          preview_size: { type: 'number', minimum: PREVIEW_MIN, description: 'Default 512' },
        },
        required: ['task_ids'],
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => {
        const ids: string[] = args.task_ids
        if (ids.length > 8) throw new ToolInputError('wait_for_tasks takes at most 8 task ids')
        const deadline = Date.now() + Math.min(num(args.timeout_seconds, 60), 240) * 1000
        let snapshots = ids.map(taskSnapshot)
        const finished = () => snapshots.every(s => TERMINAL_TASK_STATUSES.includes(s.status) || s.status === 'not_found')
        while (!finished() && Date.now() < deadline) {
          await sleep(2000)
          snapshots = ids.map(taskSnapshot)
        }
        const result = {
          done: finished(),
          tasks: snapshots,
          ...(finished() ? {} : { next: 'Some tasks are still running — call wait_for_tasks again.' }),
        }
        if (!args.preview) return result

        const ready = snapshots.filter(s => s.status === 'completed' && s.assetId).map(s => s.assetId as string)
        if (ready.length === 0) return result
        const preview = await buildPreview(ready, Math.min(Math.floor(num(args.preview_size, 512)), PREVIEW_MAX),
          `${ready.length} of ${snapshots.length} task(s) completed${result.done ? '' : ' (others still running)'}:`)
        return new ToolContent(preview.content, { ...result, previews: preview.structured?.items })
      },
    },
    {
      name: 'update_assets',
      title: 'Update assets',
      description: 'Favorite/unfavorite, tag or archive/unarchive one or more assets. The open library updates immediately.',
      inputSchema: {
        type: 'object',
        properties: {
          asset_ids: { type: 'array', items: { type: 'string' }, minItems: 1 },
          favorite: { type: 'boolean' },
          tags: { type: 'array', items: { type: 'string' }, description: 'Replaces all tags' },
          add_tags: { type: 'array', items: { type: 'string' }, description: 'Adds tags, keeping the existing ones' },
          archived: { type: 'boolean', description: 'Archive (true) or restore (false)' },
        },
        required: ['asset_ids'],
        additionalProperties: false,
      },
      annotations: EDIT,
      handler: async (args) => {
        if (args.favorite === undefined && !args.tags && !args.add_tags && args.archived === undefined) {
          throw new ToolInputError('Nothing to update: pass favorite, tags, add_tags or archived')
        }
        const am = getAssetManager()
        const ids = (args.asset_ids as string[]).map(id => requireAsset(id).id)
        for (const id of ids) {
          const asset = am.getAsset(id) as any
          if (args.favorite !== undefined && Boolean(asset.isFavorite) !== args.favorite) am.toggleFavorite(id)
          if (Array.isArray(args.tags)) am.updateTags(id, args.tags.map((t: string) => t.trim()).filter(Boolean))
        }
        if (Array.isArray(args.add_tags)) am.addTagsMultiple(ids, args.add_tags)
        if (args.archived !== undefined) am.archiveAssets(ids, args.archived)

        const updated = ids.map(id => am.getAsset(id))
        for (const asset of updated) safeNotify(() => notifyAssetUpdated(asset))
        if (args.archived !== undefined) safeNotify(notifyAssetsChanged)
        return { updated: updated.map(summarizeAsset) }
      },
    },
    {
      name: 'delete_assets',
      title: 'Delete assets',
      description: 'Remove assets from the library. By default they are archived (restorable with update_assets archived: false); permanent: true deletes the records and their files for good.',
      inputSchema: {
        type: 'object',
        properties: {
          asset_ids: { type: 'array', items: { type: 'string' }, minItems: 1 },
          permanent: { type: 'boolean', description: 'Delete files permanently instead of archiving (default false)' },
        },
        required: ['asset_ids'],
        additionalProperties: false,
      },
      annotations: DESTRUCTIVE,
      handler: async (args) => {
        const am = getAssetManager()
        const ids = (args.asset_ids as string[]).map(id => requireAsset(id).id)
        const count = args.permanent === true ? am.deleteAssets(ids) : am.archiveAssets(ids, true)
        safeNotify(notifyAssetsChanged)
        return args.permanent === true ? { deleted: count, assetIds: ids } : { archived: count, assetIds: ids, restore: 'update_assets with archived: false' }
      },
    },
    {
      name: 'move_assets',
      title: 'Move assets to another workspace',
      description: 'Move assets (generations, imports, references) from their workspace to another one, keeping the same asset ids, prompts, tags and generation data; their files move to the target workspace folder. Assets already there are skipped. Pass the target as a workspace id or its exact name (see list_workspaces).',
      inputSchema: {
        type: 'object',
        properties: {
          asset_ids: { type: 'array', items: { type: 'string' }, minItems: 1 },
          target_workspace: { type: 'string', description: 'Workspace id or exact name' },
        },
        required: ['asset_ids', 'target_workspace'],
        additionalProperties: false,
      },
      annotations: EDIT,
      handler: async (args) => {
        const ref = str(args.target_workspace).trim()
        const byName = listWorkspaces().filter(w => w.name.trim().toLowerCase() === ref.toLowerCase())
        if (!getWorkspace(ref) && byName.length > 1) {
          throw new ToolInputError(`${byName.length} workspaces are named '${ref}': pass the workspace id instead`)
        }
        const target = getWorkspace(ref) || byName[0]
        if (!target) throw new ToolInputError(`Workspace '${ref}' not found. Use list_workspaces to find workspace ids.`)

        const am = getAssetManager()
        const assets = (args.asset_ids as string[]).map(id => requireAsset(id))
        const pending = assets.filter(a => assetState(a).status === 'pending')
        if (pending.length) {
          throw new ToolInputError(`Still generating, wait for them before moving: ${pending.map(a => a.id).join(', ')}`)
        }
        const alreadyThere = assets.filter(a => (a.workspaceId || getActiveWorkspaceId()) === target.id).map(a => a.id)
        const ids = assets.map(a => a.id).filter(id => !alreadyThere.includes(id))
        await ensureWorkspaceDirs(target.id)
        const { moved } = ids.length ? await am.moveAssetsToWorkspace(ids, target.id) : { moved: 0 }
        safeNotify(notifyAssetsChanged)
        // A file that could not be relocated keeps its old path: the asset still works, but say so
        const filesLeftBehind = ids.filter(id => {
          const file = resolveAssetFile(id)
          return file && !path.resolve(file.path).startsWith(path.resolve(workspaceAssetsDir(target.id)))
        })
        return {
          moved,
          target: { id: target.id, name: target.name },
          assetIds: ids,
          ...(alreadyThere.length ? { alreadyInTarget: alreadyThere } : {}),
          ...(filesLeftBehind.length ? { filesLeftInOldFolder: filesLeftBehind } : {}),
        }
      },
    },
    {
      name: 'sfx_generate',
      title: 'Generate sound effects (Mirelo SFX 2.1)',
      description: 'Sound effects and ambience with Mirelo SFX 2.1 on fal.ai, into the library. Modes: text_to_audio (from a prompt), video_to_audio (a soundtrack that follows the events and timing of a video, as an audio asset; best for the Timeline) and video_to_video (the same video back with that soundtrack). For a video the prompt is optional: name off-screen sounds or an ambience bed the picture does not show. Not for music or speech. $0.020 per second of sound in stereo, $0.015 in mono, per variant; estimate_only: true returns the cost without generating.',
      inputSchema: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['text_to_audio', 'video_to_audio', 'video_to_video'], description: 'Default text_to_audio' },
          prompt: { type: 'string', description: 'Up to 2,000 characters. Required for text_to_audio' },
          negative_prompt: { type: 'string', description: 'Sounds to keep out, comma separated (e.g. "music, voices")' },
          video_asset_id: { type: 'string', description: 'Source video (at least 1 s; the first 600 s get sound), for the video modes' },
          duration: { type: 'number', minimum: 0.1, description: 'text_to_audio: seconds, up to 600. Default 10. With a video the length is the video\'s' },
          preserve_speech: { type: 'boolean', description: 'Video modes: keep the speech of the source video. Default true; false returns effects only' },
          mono: { type: 'boolean', description: 'Mono instead of stereo (cheaper). Default false' },
          count: { type: 'number', minimum: 1, description: 'Variants to queue, 1–4, each billed. Default 1' },
          estimate_only: { type: 'boolean', description: 'Only return the estimated cost; nothing is generated or charged' },
        },
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const mode = str(args.mode, 'text_to_audio')
        const endpoint = ({ text_to_audio: 'text-to-audio', video_to_audio: 'video-to-audio', video_to_video: 'video-to-video' } as Record<string, string>)[mode]
        if (!endpoint) throw new ToolInputError(`Unknown mode '${mode}'`)
        const prompt = str(args.prompt, '').trim()
        if (prompt.length > 2000) throw new ToolInputError('prompt takes at most 2,000 characters')
        const count = Math.floor(num(args.count, 1))
        if (count < 1 || count > 4) throw new ToolInputError('count must be between 1 and 4')
        const mono = args.mono === true
        const type = mode === 'video_to_video' ? 'video' : 'audio'
        const payload: any = { model: `mirelo-ai/sfx2.1/${endpoint}${mono ? '/mono' : ''}`, prompt }
        // The audio library files effects with music, like the ElevenLabs ones (never as a voice)
        if (type === 'audio') payload.kind = 'music'
        if (args.negative_prompt) payload.negativePrompt = str(args.negative_prompt)
        let seconds: number | null
        if (mode === 'text_to_audio') {
          if (!prompt) throw new ToolInputError('text_to_audio needs a prompt')
          seconds = Math.min(600, num(args.duration, 10))
          payload.duration = seconds
        } else {
          const video = requireAsset(str(args.video_asset_id))
          const { list, entry } = referenceEntry(video)
          if (list !== 'videoRefs') throw new ToolInputError('video_asset_id must be a video asset')
          payload.videoRefs = [entry]
          payload.preserveSpeech = args.preserve_speech !== false
          seconds = Number(video.duration) ? Math.min(600, Number(video.duration)) : null
        }
        const usdPerSecond = mono ? 0.015 : 0.02
        const estimate = {
          usdPerSecond,
          ...(seconds ? { seconds: Math.round(seconds * 10) / 10, estimatedUsd: Math.round(seconds * usdPerSecond * count * 10000) / 10000 } : {}),
        }
        if (args.estimate_only === true) {
          return { provider: PROVIDER_LABEL.fal, model: payload.model, mode, ...estimate, note: 'Nothing was generated. Call again without estimate_only to run it.' }
        }
        adaptPayloadForProvider('fal', type, payload)
        const tasks = await enqueueVariants('fal', type, payload, count)
        return { provider: PROVIDER_LABEL.fal, model: payload.model, mode, ...estimate, references: extractReferences(payload), tasks, next: 'Call wait_for_tasks with these task ids.' }
      },
    },
    {
      name: 'seed_audio_generate',
      title: 'Seed Audio 1.5 (ByteDance)',
      description: 'ByteDance Seed Audio 1.5 on Kie.ai, fal.ai, APIMart or BytePlus ModelArk, into the library as audio assets. Modes: text_to_audio (speech, sound effects and ambience from a prompt; put spoken words in quotes; up to 6 reference audios of 2–30 s clone voices, named "Audio 1", "Audio 2"… in the prompt, or one reference image sets the scene), video_to_audio (a video + prompt → a matching audio track), video_translation (a video spoken in Chinese or English → dubbed into target_language; fal, APIMart and BytePlus also return the dubbed video) and stem_separation (one audio → one asset per track: voice, music, effects). Billed per second of output; estimate_only: true returns the rate and, when the length is known, the estimated cost without generating. kie, fal and apimart queue a task (wait_for_tasks); byteplus answers in the same call (dubbing takes around 10 minutes) and only takes videos as public URLs. ' + SEED_AUDIO_MARKUP + ' Voices and spoken lines: read get_skill("consistent-voices") first (voice master as the reference of every line); without it the first text_to_audio call is refused once. Only text_to_audio on APIMart (with reference audio, WAV and sample_rate) has been run live: check the first result of any other mode or provider.',
      inputSchema: {
        type: 'object',
        properties: {
          mode: { type: 'string', enum: ['text_to_audio', 'video_to_audio', 'video_translation', 'stem_separation'], description: 'Default text_to_audio' },
          provider: { type: 'string', enum: ['kie', 'fal', 'apimart', 'byteplus'], description: 'Default kie' },
          prompt: { type: 'string', description: 'Up to 10,000 characters. Required for text_to_audio and video_to_audio; optional for stem_separation (which tracks to split)' },
          reference_audio_asset_ids: { type: 'array', items: { type: 'string' }, description: 'Up to 6 audio assets (2–30 s each) used as voice / sound references' },
          reference_image_asset_id: { type: 'string', description: 'text_to_audio only, instead of reference audios' },
          video_asset_id: { type: 'string', description: 'Video for video_to_audio / video_translation' },
          video_url: { type: 'string', description: 'Public https URL of the video, instead of video_asset_id (the only form BytePlus takes)' },
          audio_asset_id: { type: 'string', description: 'Audio to split, for stem_separation (2–360 s)' },
          target_language: { type: 'string', description: `For video_translation: ${SEED_AUDIO_LANGUAGES.join(', ')}` },
          output_format: { type: 'string', enum: ['mp3', 'wav'], description: 'Default mp3' },
          sample_rate: { type: 'number', enum: SEED_AUDIO_SAMPLE_RATES, description: 'Output sample rate in Hz (fal, APIMart, BytePlus; ignored by KIE). Default: the provider\'s own' },
          speed: { type: 'number', minimum: 0.5, description: '0.5..2 (fal, APIMart, BytePlus; ignored by KIE)' },
          pitch: { type: 'number', description: '-12..12 semitones (fal, APIMart, BytePlus; ignored by KIE)' },
          estimate_only: { type: 'boolean', description: 'Only return the price and estimated cost; nothing is generated or charged' },
        },
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const mode = str(args.mode, 'text_to_audio') as SeedAudioMode
        const providerKey = str(args.provider, 'kie') as SeedAudioProvider
        const route = SEED_AUDIO_ROUTES[providerKey]?.[mode]
        if (!route) throw new ToolInputError(`Seed Audio 1.5: unknown mode '${mode}' or provider '${providerKey}'`)
        const prompt = str(args.prompt, '').trim()
        if ((mode === 'text_to_audio' || mode === 'video_to_audio') && !prompt) throw new ToolInputError(`${mode} needs a prompt`)

        const payload: any = { model: route.model, prompt, outputFormat: str(args.output_format, 'mp3') }
        // Spoken output counts as a voice for the Timeline's autoducking; separated stems do not
        if (mode !== 'stem_separation') payload.kind = 'voice'
        if (route.task) payload.seedAudioTask = route.task
        if (args.sample_rate !== undefined) {
          const sampleRate = num(args.sample_rate)
          if (!SEED_AUDIO_SAMPLE_RATES.includes(sampleRate)) throw new ToolInputError(`sample_rate must be one of ${SEED_AUDIO_SAMPLE_RATES.join(', ')}`)
          payload.sampleRate = sampleRate
        }
        if (args.speed !== undefined) payload.speed = num(args.speed)
        if (args.pitch !== undefined) payload.pitch = num(args.pitch)
        let seconds: number | null = null

        if (mode === 'stem_separation') {
          const audio = requireAsset(str(args.audio_asset_id))
          const { list, entry } = referenceEntry(audio)
          if (list !== 'audioRefs') throw new ToolInputError('audio_asset_id must be an audio asset')
          payload.audioRefs = [entry]
          seconds = Number(audio.duration) || null
        } else {
          const refIds: string[] = Array.isArray(args.reference_audio_asset_ids) ? args.reference_audio_asset_ids : []
          if (refIds.length > 6) throw new ToolInputError('Seed Audio 1.5 takes at most 6 reference audios')
          if (refIds.length && mode === 'video_translation') throw new ToolInputError('video_translation takes no reference audios')
          for (const id of refIds) {
            const { list, entry } = referenceEntry(requireAsset(id))
            if (list !== 'audioRefs') throw new ToolInputError(`Reference '${id}' is not an audio asset`)
            payload.audioRefs = [...(payload.audioRefs || []), entry]
          }
          if (args.reference_image_asset_id) {
            if (mode !== 'text_to_audio' || refIds.length) throw new ToolInputError('reference_image_asset_id only works with text_to_audio and without reference audios')
            const { list, entry } = referenceEntry(requireAsset(str(args.reference_image_asset_id)))
            if (list !== 'imageRefs') throw new ToolInputError('reference_image_asset_id must be an image asset')
            payload.imageRefs = [entry]
          }
        }
        if (mode === 'video_to_audio' || mode === 'video_translation') {
          const url = optStr(args.video_url)
          if (url) {
            if (!/^https:\/\//i.test(url)) throw new ToolInputError('video_url must be a public https URL')
            payload.videoRefs = [{ url, mime: 'video/mp4' }]
          } else {
            if (providerKey === 'byteplus') throw new ToolInputError('BytePlus only takes the video as a public https URL: pass video_url')
            const video = requireAsset(str(args.video_asset_id))
            const { list, entry } = referenceEntry(video)
            if (list !== 'videoRefs') throw new ToolInputError('video_asset_id must be a video asset')
            payload.videoRefs = [entry]
            seconds = Number(video.duration) || null
          }
        }
        if (mode === 'video_translation') {
          const language = normalizeSeedAudioLanguage(args.target_language)
          if (!language) throw new ToolInputError(`video_translation needs target_language: ${SEED_AUDIO_LANGUAGES.join(', ')}`)
          payload.targetLanguage = language
        }

        const estimate = {
          usdPerMinute: Math.round(route.usdPerSecond * 60 * 10000) / 10000,
          billing: mode === 'stem_separation' && providerKey !== 'kie' ? 'per minute of each track returned' : 'per minute of output',
          ...(seconds ? { inputSeconds: Math.round(seconds * 10) / 10, estimatedUsd: Math.round(seconds * route.usdPerSecond * 10000) / 10000 } : {}),
        }
        if (args.estimate_only === true) {
          return { provider: SEED_AUDIO_PROVIDER_LABEL[providerKey], model: route.model, mode, ...estimate, note: 'Nothing was generated. Call again without estimate_only to run it.' }
        }
        // A voice from a prompt stays the same only with the method of its skill
        if (mode === 'text_to_audio') requireVoiceSkill()

        if (providerKey === 'byteplus') {
          const result = await generateBytePlusSeedAudio(payload)
          safeNotify(notifyAssetsChanged)
          return { provider: SEED_AUDIO_PROVIDER_LABEL.byteplus, model: route.model, mode, ...result }
        }
        const provider: QueueProvider = providerKey === 'kie' ? 'openfield' : providerKey
        adaptPayloadForProvider(provider, 'audio', payload)
        const tasks = await enqueueVariants(provider, 'audio', payload, 1)
        return {
          provider: PROVIDER_LABEL[provider],
          model: route.model,
          mode,
          ...estimate,
          references: extractReferences(payload),
          tasks,
          next: 'Call wait_for_tasks with these task ids.',
        }
      },
    },
    {
      name: 'import_asset',
      title: 'Import file',
      description: 'Import a local image, video or audio file into the active workspace library, e.g. to use it as a reference. Returns the new asset id.',
      inputSchema: {
        type: 'object',
        properties: {
          file_path: { type: 'string', description: 'Absolute path of a .png/.jpg/.webp/.gif/.mp4/.webm/.mov/.mp3/.wav/.ogg file' },
        },
        required: ['file_path'],
        additionalProperties: false,
      },
      annotations: CREATE,
      handler: async (args) => {
        const filePath = str(args.file_path)
        if (!path.isAbsolute(filePath)) throw new ToolInputError('file_path must be absolute')
        if (!IMPORTABLE.test(filePath)) throw new ToolInputError('Unsupported file type: use png, jpg, webp, gif, mp4, webm, mov, mp3, wav or ogg')
        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) throw new ToolInputError(`File not found: ${filePath}`)
        const type = /\.(mp4|webm|mov)$/i.test(filePath) ? 'video' : /\.(mp3|wav|ogg)$/i.test(filePath) ? 'audio' : 'image'
        const imported = await getAssetManager().importFile(filePath, type)
        safeNotify(notifyAssetsChanged)
        return { asset: summarizeAsset(getAssetManager().getAsset(imported.id)) }
      },
    },
  ]
}

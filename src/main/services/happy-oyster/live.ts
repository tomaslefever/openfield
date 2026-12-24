import crypto from 'crypto'
import fs from 'fs/promises'
import { getRawDb } from '../../db'
import { readSetting } from '../../ipc/helpers'
import { ensurePlayableVideo } from '../asset-manager'
import { falRun, uploadToFal } from '../voice-clone-service'
import { getActiveWorkspaceId, workspaceAssetSubDir } from '../workspace-service'

/**
 * Happy Oyster 1.5 (Alibaba) through fal: an interactive world explored live
 * (fal.ai/models/alibaba/happy-oyster-1-5, read 2026-12-23).
 *
 *   1. /worlds/create   prompt + landscape first frame → a world, reusable for any number of travels
 *   2. /session         charges the chosen length and returns a single-use ticket and a temporary token
 *   3. the renderer enters with Alibaba's own web SDK (lib/happy-oyster-live.ts); the video goes
 *      straight from Alibaba to the app, not through fal
 *   4. /travels/end and /travels/artifacts   the recording, which lands in the library
 *
 * The fal key stays in this process. Billing: $0.008556 per world and $0.034224/s at 480p
 * (×1.5 at 720p), charged upfront by /session: ending early gives nothing back.
 */

const ENDPOINT = 'alibaba/happy-oyster-1-5'
export const HAPPY_OYSTER_WORLD_USD = 0.008556
export const HAPPY_OYSTER_SECOND_USD = { '480p': 0.034224, '720p': 0.051336 } as const

export type OysterResolution = keyof typeof HAPPY_OYSTER_SECOND_USD
export type OysterPerspective = 'first_person' | 'third_person'

export interface OysterWorld {
  id: string
  workspaceId: string
  prompt: string
  perspective: OysterPerspective
  resolution: OysterResolution
  status: 'generating' | 'ready' | 'failed'
  imageUrl: string
  error?: string
  createdAt: number
}

export interface OysterSession {
  worldId: string
  ticket: string
  token: string
  /** Host alone: the SDK rejects a scheme or a path */
  apiHost: string
  model: string
  seconds: number
  resolution: string
  costUsd: number
  /** Epoch ms until which the paid ticket can still be used */
  expiresAt: number
}

/** A travel whose recording is not in the library yet; survives closing the app */
export interface OysterTravel {
  id: string
  worldId: string
  workspaceId: string
  prompt: string
  resolution: string
  seconds: number
  costUsd: number
  startedAt: number
}

const WORLDS_KEY = 'happyOysterWorlds'
const TRAVELS_KEY = 'happyOysterTravels'
const MAX_WORLDS = 200

function writeSetting(key: string, value: unknown) {
  const raw = getRawDb()
  raw.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
  ).run(key, JSON.stringify(value), Date.now())
  raw.save()
}

function readList<T>(key: string): T[] {
  const value = readSetting(key)
  return Array.isArray(value) ? value : []
}

const allWorlds = () => readList<OysterWorld>(WORLDS_KEY)
const allTravels = () => readList<OysterTravel>(TRAVELS_KEY)

function saveWorld(world: OysterWorld) {
  writeSetting(WORLDS_KEY, [world, ...allWorlds().filter((w) => w.id !== world.id)].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_WORLDS))
}

async function call<T = any>(path: string, input: Record<string, any>, timeoutMs = 60_000): Promise<T> {
  try {
    return await falRun<T>(`${ENDPOINT}${path}`, input, timeoutMs)
  } catch (err: any) {
    if (err?.falLocked) throw new Error('Tu saldo de fal.ai se agotó y fal bloqueó la cuenta. Recarga en fal.ai/dashboard/billing.')
    throw err
  }
}

export function listWorlds(): OysterWorld[] {
  const ws = getActiveWorkspaceId()
  return allWorlds().filter((w) => w.workspaceId === ws)
}

/** Forgets the world here; fal offers no call to delete it on its side. */
export function removeWorld(id: string) {
  writeSetting(WORLDS_KEY, allWorlds().filter((w) => w.id !== id))
}

export async function createWorld(input: { prompt: string; image: string; perspective?: string; resolution?: string }): Promise<OysterWorld> {
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw new Error('Describe el mundo antes de crearlo.')
  if (prompt.length > 2000) throw new Error('La descripción supera los 2000 caracteres que admite Happy Oyster.')
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/s.exec(input.image || '')
  if (!match) throw new Error('El mundo necesita una imagen inicial en JPG, PNG o WebP.')
  const workspaceId = getActiveWorkspaceId()
  const perspective: OysterPerspective = input.perspective === 'third_person' ? 'third_person' : 'first_person'
  const resolution: OysterResolution = input.resolution === '720p' ? '720p' : '480p'
  const imageUrl = await uploadToFal(Buffer.from(match[2], 'base64'), match[1], `world.${match[1].split('/')[1].replace('jpeg', 'jpg')}`)
  // fal itself waits up to 120 s for the world to be ready
  const out = await call('/worlds/create', { prompt, image_url: imageUrl, perspective, resolution }, 180_000)
  if (!out?.encrypted_world_id) throw new Error('fal no devolvió el identificador del mundo.')
  const world: OysterWorld = {
    id: String(out.encrypted_world_id),
    workspaceId,
    prompt,
    perspective,
    resolution,
    status: worldStatus(out.status),
    imageUrl: out.first_frame?.url || imageUrl,
    error: out.error_message || out.error_code || undefined,
    createdAt: Date.now(),
  }
  saveWorld(world)
  return world
}

function worldStatus(status: unknown): OysterWorld['status'] {
  return status === 'ready' || status === 'failed' ? status : 'generating'
}

export async function refreshWorld(id: string): Promise<OysterWorld> {
  if (!allWorlds().some((w) => w.id === id)) throw new Error('Ese mundo ya no está en la lista.')
  const out = await call('/worlds/build-status', { encrypted_world_id: id })
  // Read again: the list may have changed while fal answered
  const world = allWorlds().find((w) => w.id === id)
  if (!world) throw new Error('Ese mundo ya no está en la lista.')
  const next: OysterWorld = {
    ...world,
    status: worldStatus(out?.status),
    imageUrl: out?.first_frame?.url || world.imageUrl,
    error: out?.error_message || out?.error_code || undefined,
  }
  saveWorld(next)
  return next
}

/** `api_base_url` comes as a URL; the SDK wants its host alone. */
export function hostOf(apiBaseUrl: unknown): string {
  const text = String(apiBaseUrl || '').trim()
  if (!text) throw new Error('fal no devolvió el servidor de la sesión.')
  const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`)
  if (url.protocol !== 'https:') throw new Error('fal devolvió un servidor sin https para la sesión.')
  return url.host
}

/** Charges the whole length. The renderer calls it only after the SDK has loaded. */
export async function startSession(worldId: string, seconds: number): Promise<OysterSession> {
  const world = allWorlds().find((w) => w.id === worldId)
  if (!world) throw new Error('Ese mundo ya no está en la lista.')
  if (world.status !== 'ready') throw new Error('El mundo todavía no está listo.')
  const length = Math.round(Number(seconds))
  if (!Number.isFinite(length) || length < 60 || length > 600) throw new Error('El viaje dura entre 60 y 600 segundos.')
  const askedAt = Date.now()
  const out = await call('/session', { encrypted_world_id: worldId, max_experience_time_sec: length, token_expire_seconds: 1800 })
  if (!out?.ticket || !out?.token || !out?.model) throw new Error('fal no devolvió el ticket de la sesión.')
  const resolution: OysterResolution = out.resolution === '720p' || out.resolution === '480p' ? out.resolution : world.resolution
  const billed = Number(out.max_experience_time_sec) || length
  const validFor = Math.min(Number(out.ticket_expires_in) || 60, Number(out.token_expires_in) || 1800)
  return {
    worldId,
    ticket: String(out.ticket),
    token: String(out.token),
    apiHost: hostOf(out.api_base_url),
    model: String(out.model),
    seconds: billed,
    resolution,
    costUsd: billed * HAPPY_OYSTER_SECOND_USD[resolution],
    expiresAt: askedAt + validFor * 1000,
  }
}

/** Written down as soon as the travel has an id, so its recording is not lost if the app closes. */
export function registerTravel(input: { id: string; worldId: string; seconds: number; resolution: string; costUsd: number }) {
  if (!input?.id) throw new Error('El viaje no tiene identificador.')
  if (allTravels().some((t) => t.id === input.id)) return
  const world = allWorlds().find((w) => w.id === input.worldId)
  const travel: OysterTravel = {
    id: String(input.id),
    worldId: String(input.worldId),
    workspaceId: world?.workspaceId || getActiveWorkspaceId(),
    prompt: world?.prompt || '',
    resolution: String(input.resolution),
    seconds: Number(input.seconds) || 0,
    costUsd: Number(input.costUsd) || 0,
    startedAt: Date.now(),
  }
  writeSetting(TRAVELS_KEY, [travel, ...allTravels()])
}

export function listTravels(): OysterTravel[] {
  const ws = getActiveWorkspaceId()
  return allTravels().filter((t) => t.workspaceId === ws)
}

export function forgetTravel(id: string) {
  writeSetting(TRAVELS_KEY, allTravels().filter((t) => t.id !== id))
}

export async function instruct(travelId: string, content: string): Promise<boolean> {
  const text = String(content || '').trim()
  if (!text) throw new Error('Escribe una instrucción.')
  if (text.length > 2000) throw new Error('La instrucción supera los 2000 caracteres.')
  const out = await call('/travels/instruct', { encrypted_travel_id: travelId, content: text })
  return out?.accepted !== false
}

/** The SDK already ends the travel; this covers the cases where it could not. */
export async function endTravel(travelId: string): Promise<void> {
  try { await call('/travels/end', { encrypted_travel_id: travelId }, 20_000) } catch { /* already ended */ }
}

/** The clean recording first; the others only when it does not exist. */
export function pickRecording(out: any): { url: string; durationSec?: number } | 'processing' | 'unavailable' {
  const variants = [out?.original, out?.with_instruction, out?.with_watermark, out?.with_instruction_and_watermark].filter(Boolean)
  const state = (v: any) => (v.video?.url && v.status !== 'processing' ? 'ready' : v.status)
  for (const variant of variants) {
    if (state(variant) === 'ready') return variant.video?.url ? { url: variant.video.url, durationSec: variant.duration_sec ?? undefined } : 'processing'
    // A better variant still being composed is worth the wait
    if (state(variant) === 'processing') return 'processing'
  }
  return out?.compose_status === 'ready' && variants.length ? 'unavailable' : 'processing'
}

const saving = new Map<string, Promise<{ status: 'processing' | 'unavailable' | 'saved'; assetId?: string }>>()

/** One look at the recording: saves it to the library when it is ready. */
export function collectRecording(travelId: string) {
  let job = saving.get(travelId)
  if (!job) {
    job = collect(travelId).finally(() => saving.delete(travelId))
    saving.set(travelId, job)
  }
  return job
}

async function collect(travelId: string): Promise<{ status: 'processing' | 'unavailable' | 'saved'; assetId?: string }> {
  const travel = allTravels().find((t) => t.id === travelId)
  if (!travel) return { status: 'unavailable' }
  const found = pickRecording(await call('/travels/artifacts', { encrypted_travel_id: travelId }))
  if (typeof found === 'string') return { status: found }

  const res = await fetch(found.url, { signal: AbortSignal.timeout(300_000) })
  if (!res.ok) throw new Error(`No se pudo descargar la grabación (HTTP ${res.status}).`)
  const assetId = crypto.randomUUID()
  const dir = workspaceAssetSubDir('video', travel.workspaceId)
  const fileName = `${assetId}.mp4`
  const localPath = `${dir}/${fileName}`
  await fs.mkdir(dir, { recursive: true })
  const buffer = Buffer.from(await res.arrayBuffer())
  await fs.writeFile(localPath, buffer)
  let size = buffer.length
  try { size = (await ensurePlayableVideo(localPath)).size } catch { /* kept as it came */ }

  const raw = getRawDb()
  const now = Date.now()
  const parameters = { model: ENDPOINT, resolution: travel.resolution, duration: found.durationSec ?? travel.seconds, billedSeconds: travel.seconds, costUsd: travel.costUsd }
  raw.prepare(
    `INSERT INTO assets (id, type, file_path, local_path, file_name, mime_type, model_used, provider, prompt, parameters, file_size, credits_used, task_id, workspace_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(assetId, 'video', found.url, localPath, fileName, 'video/mp4', ENDPOINT, 'fal', travel.prompt, JSON.stringify(parameters), size, 0, null, travel.workspaceId, now, now)
  forgetTravel(travelId)
  return { status: 'saved', assetId }
}

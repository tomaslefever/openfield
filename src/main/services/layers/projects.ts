/**
 * Layer documents on disk: one folder per project under <userData>/layers, holding
 * `project.json` and one PNG per layer. Kept out of the library on purpose: a layer is a working
 * piece, and only what the user exports or saves becomes an asset.
 */
import * as fs from 'fs/promises'
import * as path from 'path'
import { getUserDataDir } from '../../db'

export interface StoredLayer {
  id: string
  name: string
  visible: boolean
  opacity: number
  x: number
  y: number
  scale: number
  /** Opaque full picture (a background) rather than an element with alpha */
  opaque?: boolean
  /** Dragging does not move it (unset: locked when opaque) */
  locked?: boolean
  /** Last prompt that produced or edited the layer, for "regenerate" */
  prompt?: string
}

export interface StoredProject {
  id: string
  name: string
  width: number
  height: number
  /** Bottom to top */
  layers: StoredLayer[]
  provider?: string
  /** 'canvas' for documents of the Canvas page (several viewports); absent for the Layers editor's */
  kind?: string
  /** Workspace the document belongs to; absent = shown in every workspace */
  workspaceId?: string
  updatedAt: number
}

const ID = /^[a-z0-9-]{6,64}$/i

function layersRoot(): string {
  return path.join(getUserDataDir(), 'layers')
}

function projectDir(id: string): string {
  if (!ID.test(id)) throw new Error('Id de proyecto no válido.')
  return path.join(layersRoot(), id)
}

function layerFile(projectId: string, layerId: string): string {
  if (!ID.test(layerId)) throw new Error('Id de capa no válido.')
  return path.join(projectDir(projectId), `${layerId}.png`)
}

export async function listLayerProjects(): Promise<Omit<StoredProject, 'layers'>[]> {
  let entries: string[] = []
  try { entries = await fs.readdir(layersRoot()) } catch { return [] }
  const projects: Omit<StoredProject, 'layers'>[] = []
  for (const id of entries) {
    if (!ID.test(id)) continue
    try {
      const p: StoredProject = JSON.parse(await fs.readFile(path.join(layersRoot(), id, 'project.json'), 'utf8'))
      projects.push({ id: p.id, name: p.name, width: p.width, height: p.height, provider: p.provider, kind: p.kind, workspaceId: p.workspaceId, updatedAt: p.updatedAt })
    } catch {}
  }
  return projects.sort((a, b) => b.updatedAt - a.updatedAt)
}

/**
 * Saves the document. `pixels` carries only the layers whose image changed since the last save;
 * PNGs of layers no longer in the document are removed.
 */
export async function saveLayerProject(project: StoredProject, pixels: Record<string, Uint8Array>): Promise<void> {
  const dir = projectDir(project.id)
  await fs.mkdir(dir, { recursive: true })
  for (const [layerId, bytes] of Object.entries(pixels)) {
    await fs.writeFile(layerFile(project.id, layerId), Buffer.from(bytes))
  }
  const keep = new Set(project.layers.map((l) => `${l.id}.png`))
  for (const file of await fs.readdir(dir)) {
    if (file.endsWith('.png') && !keep.has(file)) await fs.rm(path.join(dir, file), { force: true })
  }
  const stored: StoredProject = { ...project, updatedAt: Date.now() }
  const tmp = path.join(dir, 'project.json.tmp')
  await fs.writeFile(tmp, JSON.stringify(stored, null, 2), 'utf8')
  await fs.rename(tmp, path.join(dir, 'project.json'))
}

export async function loadLayerProject(id: string): Promise<{ project: StoredProject; pixels: Record<string, Uint8Array> }> {
  const dir = projectDir(id)
  const project: StoredProject = JSON.parse(await fs.readFile(path.join(dir, 'project.json'), 'utf8'))
  const pixels: Record<string, Uint8Array> = {}
  const present: StoredLayer[] = []
  for (const layer of project.layers) {
    try {
      pixels[layer.id] = await fs.readFile(layerFile(id, layer.id))
      present.push(layer)
    } catch {} // a layer whose PNG is gone is dropped rather than shown empty
  }
  return { project: { ...project, layers: present }, pixels }
}

export async function deleteLayerProject(id: string): Promise<void> {
  await fs.rm(projectDir(id), { recursive: true, force: true })
}

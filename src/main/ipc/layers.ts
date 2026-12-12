import { BrowserWindow, dialog } from 'electron'
import * as fs from 'fs/promises'
import type { IpcContext } from './context'
import { readSetting } from './helpers'
import { LAYER_CAPABILITIES, estimateLayerCost, runLayerOp, type LayerProvider, type LayerRequest } from '../services/layers/engine'
import { deleteLayerProject, listLayerProjects, loadLayerProject, saveLayerProject } from '../services/layers/projects'

const EXPORT_FILTERS: Record<string, { name: string; extensions: string[] }> = {
  psd: { name: 'Photoshop', extensions: ['psd'] },
  pdf: { name: 'PDF', extensions: ['pdf'] },
  png: { name: 'PNG', extensions: ['png'] },
  gif: { name: 'GIF', extensions: ['gif'] },
  svg: { name: 'SVG', extensions: ['svg'] },
}

function providerKeys(): Partial<Record<LayerProvider, string>> {
  return {
    fal: readSetting('falApiKey') || undefined,
    replicate: readSetting('replicateApiKey') || undefined,
    kie: readSetting('openfieldApiKey') || readSetting('kieApiKey') || undefined,
  }
}

export function registerLayersHandlers({ handle }: IpcContext) {
  handle('layers:capabilities', () => {
    const keys = providerKeys()
    return (Object.keys(LAYER_CAPABILITIES) as LayerProvider[]).map((id) => ({ id, configured: !!keys[id], ...LAYER_CAPABILITIES[id] }))
  })
  handle('layers:estimate', (_e, req: LayerRequest) => estimateLayerCost(req))
  handle('layers:run', async (_e, req: LayerRequest) => runLayerOp(providerKeys(), req))

  handle('layers:projects:list', () => listLayerProjects())
  handle('layers:projects:load', (_e, id: string) => loadLayerProject(String(id)))
  handle('layers:projects:save', (_e, project: any, pixels: Record<string, Uint8Array>) => saveLayerProject(project, pixels || {}))
  handle('layers:projects:delete', (_e, id: string) => deleteLayerProject(String(id)))

  /** Asks where to save an exported file and writes it; returns the path, or null if cancelled */
  handle('layers:export', async (event, format: string, defaultName: string, bytes: Uint8Array) => {
    const filter = EXPORT_FILTERS[format]
    if (!filter) throw new Error(`Formato de exportación no soportado: ${format}`)
    const win = BrowserWindow.fromWebContents(event.sender)
    const safe = String(defaultName || 'capas').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80) || 'capas'
    const result = await dialog.showSaveDialog(win!, { defaultPath: `${safe}.${filter.extensions[0]}`, filters: [filter] })
    if (result.canceled || !result.filePath) return null
    await fs.writeFile(result.filePath, Buffer.from(bytes))
    return result.filePath
  })
}

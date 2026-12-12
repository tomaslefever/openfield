import type { IpcContext } from './context'
import { readSetting } from './helpers'
import { createAvatarLive, createEditingLive, getLiveRecording, getLiveStatus, recaptionEditing } from '../services/vidu/live'

function requireViduKey(): string {
  const key = readSetting('viduApiKey')
  if (!key) throw new Error('Falta la API key de Vidu. Agrégala en Providers → Vidu.')
  return key
}

export function registerViduHandlers({ handle }: IpcContext) {
  handle('vidu:live:createAvatar', async (_e, input) => createAvatarLive(requireViduKey(), input || {}))
  handle('vidu:live:createEditing', async (_e, input) => createEditingLive(requireViduKey(), input || {}))
  handle('vidu:live:recaption', async (_e, prompt: string, images?: string[]) => recaptionEditing(requireViduKey(), String(prompt || ''), images || []))
  handle('vidu:live:status', async (_e, liveId: string) => getLiveStatus(requireViduKey(), String(liveId)))
  handle('vidu:live:recording', async (_e, liveId: string) => getLiveRecording(requireViduKey(), String(liveId)))
}

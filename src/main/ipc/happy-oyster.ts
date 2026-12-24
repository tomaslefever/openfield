import type { IpcContext } from './context'
import { notifyAssetsChanged } from './assets'
import {
  collectRecording, createWorld, endTravel, forgetTravel, instruct, listTravels, listWorlds,
  refreshWorld, registerTravel, removeWorld, startSession,
} from '../services/happy-oyster/live'

export function registerHappyOysterHandlers({ handle }: IpcContext) {
  handle('oyster:worlds:list', () => listWorlds())
  handle('oyster:worlds:create', (_e, input) => createWorld(input || {}))
  handle('oyster:worlds:refresh', (_e, id: string) => refreshWorld(String(id)))
  handle('oyster:worlds:remove', (_e, id: string) => removeWorld(String(id)))
  handle('oyster:session', (_e, worldId: string, seconds: number) => startSession(String(worldId), Number(seconds)))
  handle('oyster:travels:list', () => listTravels())
  handle('oyster:travels:register', (_e, input) => registerTravel(input))
  handle('oyster:travels:forget', (_e, id: string) => forgetTravel(String(id)))
  handle('oyster:travels:instruct', (_e, id: string, content: string) => instruct(String(id), content))
  handle('oyster:travels:end', (_e, id: string) => endTravel(String(id)))
  handle('oyster:travels:collect', async (_e, id: string) => {
    const result = await collectRecording(String(id))
    if (result.status === 'saved') notifyAssetsChanged()
    return result
  })
}

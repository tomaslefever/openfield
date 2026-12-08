import type { IpcContext } from './context'
import { notifyAssetsChanged } from './assets'
import {
  CLONE_LANGUAGES,
  USD_PER_1K_CHARS,
  createClonedVoice,
  deleteClonedVoice,
  getClonedVoice,
  hasAnyCloneKey,
  listCloneEngines,
  listClonedVoices,
  readReference,
  recloneVoice,
  synthesizeClonedSpeech,
  transcribeReference,
  updateClonedVoice,
} from '../services/voice-clone-service'

/**
 * Voice Studio → "Clonar voz": cloned voices on fal Qwen3-TTS, Replicate Qwen3-TTS, ElevenLabs
 * Instant Voice Cloning or BytePlus Seed TTS 3.0 (services/voice-clone-service.ts)
 */
export function registerVoiceCloneHandlers(ctx: IpcContext) {
  const { handle } = ctx

  handle('voiceClone:info', async () => ({
    configured: hasAnyCloneKey(),
    languages: CLONE_LANGUAGES,
    usdPer1kChars: USD_PER_1K_CHARS,
    engines: await listCloneEngines(),
  }))
  handle('voiceClone:list', () => listClonedVoices())
  handle('voiceClone:transcribe', (_e, params) => transcribeReference(params))
  handle('voiceClone:create', (_e, params) => createClonedVoice(params))
  handle('voiceClone:update', (_e, id: string, patch) => updateClonedVoice(id, patch || {}))
  handle('voiceClone:delete', (_e, id: string) => deleteClonedVoice(id))
  handle('voiceClone:reference', (_e, id: string) => readReference(id))
  handle('voiceClone:reclone', async (_e, id: string) => { await recloneVoice(id); return true })

  handle('voiceClone:generate', async (event, params: { voiceId: string; text: string; language?: string; instructions?: string }) => {
    const sender = event.sender
    let via = ''
    try { via = ` (${getClonedVoice(params.voiceId).providerLabel})` } catch {}
    sender.send('local:audio:progress', { status: 'generating', message: `Generando con tu voz clonada${via}...`, pct: 40 })
    try {
      const result = await synthesizeClonedSpeech({ ...params, source: 'voice-studio' })
      sender.send('local:audio:progress', { status: 'completed', message: 'Audio generado', pct: 100 })
      try { notifyAssetsChanged() } catch {}
      return result
    } catch (err: any) {
      sender.send('local:audio:error', { message: err?.message || String(err) })
      throw err
    }
  })
}

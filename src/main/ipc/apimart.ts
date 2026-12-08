import type { IpcContext } from './context'
import { readSetting } from './helpers'
import { getApimartQueue } from '../services/apimart-queue'
import { APIMART_MODELS, ApimartApiClient, getApimartModel } from '../services/apimart'
import { updateDraftAssetFlags, rebuildDraftFinalFlags } from '../services/draft-final'

export function requireApimartKey(): string {
  const key = readSetting('apimartApiKey')
  if (!key) throw new Error('APIMart API key not configured. Add it in Settings → Providers.')
  return key
}

/** APIMart keeps a Seedance 2.5 draft for 3 days; after that its final is refused */
const DRAFT_VALID_MS = 3 * 24 * 60 * 60 * 1000

export function registerApimartHandlers({ raw, handle }: IpcContext) {
  const enqueueGeneration = async (event: any, params: any) => {
    const apiKey = requireApimartKey()
    const queue = getApimartQueue(apiKey)
    if (!params?.model || typeof params.model !== 'string' || !params.model.trim()) {
      throw new Error('No se especificó un modelo para la generación con APIMart.')
    }
    const model = getApimartModel(params?.model)
    const isImage =
      params?.type === 'image' ||
      params?.mode === 'image' ||
      model?.type === 'image' ||
      model?.supportedTasks.some((t) => ['T2I', 'I2I'].includes(t))

    const type = params?.type || (params?.mode === 'image' ? 'image' : isImage ? 'image' : 'video')
    const taskId = await queue.enqueue(type, params)
    const sender = event.sender

    const cleanup = () => {
      queue.off('task:progress', onProgress)
      queue.off('task:completed', onComplete)
      queue.off('task:failed', onFailed)
    }

    const onProgress = (p: any) => {
      if (p.taskId === taskId) sender.send('apimart:task:progress', p)
    }
    const onComplete = (p: any) => {
      if (p.taskId === taskId) {
        sender.send('apimart:task:completed', p)
        cleanup()
      }
    }
    const onFailed = (p: any) => {
      if (p.taskId === taskId) {
        sender.send('apimart:task:failed', p)
        cleanup()
      }
    }

    queue.on('task:progress', onProgress)
    queue.on('task:completed', onComplete)
    queue.on('task:failed', onFailed)

    return taskId
  }

  handle('apimart:generate', (event, params) => enqueueGeneration(event, params))

  rebuildDraftFinalFlags('apimart')

  // Seedance 2.5 draft → 1080p or 4K final: a new task (and a new asset) that sends only the
  // draft's APIMart task id; prompt, references, duration, ratio, seed and audio come from the
  // draft. A draft gets one final, tracked by flags on the draft asset (see draft-final.ts).
  handle('apimart:finalizeDraft', async (event, assetId: string, resolution?: string) => {
    const finalRes = String(resolution || '').toLowerCase() === '4k' ? '4k' : '1080p'
    const draftAsset = raw.prepare('SELECT parameters, task_id FROM assets WHERE id = ?').get(assetId) as any
    let flags: any = {}
    try { flags = JSON.parse(draftAsset?.parameters || '{}') } catch {}
    if (flags.draftFinalAssetId) throw new Error('Este draft ya tiene su final.')
    if (flags.draftFinalTaskId) {
      const running = raw.prepare('SELECT status FROM tasks WHERE task_id = ?').get(flags.draftFinalTaskId) as any
      if (running && running.status !== 'failed' && running.status !== 'cancelled') {
        throw new Error('El final de este draft ya está en proceso.')
      }
    }
    const task = draftAsset?.taskId ? raw.prepare('SELECT * FROM tasks WHERE task_id = ?').get(draftAsset.taskId) as any : null
    if (!task || task.provider !== 'apimart') throw new Error('No se encontró la tarea APIMart de este draft.')
    if (task.status !== 'completed') throw new Error('El draft todavía no está completado.')
    const sourceTaskId = task.requestId || task.externalId
    let payload: any = {}
    try { payload = typeof task.payload === 'string' ? JSON.parse(task.payload) : (task.payload || {}) } catch {}
    if (!payload.draft || !sourceTaskId || getApimartModel(payload.model)?.builder !== 'seedance-2.5') {
      throw new Error('Este asset no es un draft de Seedance 2.5 (APIMart).')
    }
    if (Date.now() - Number(task.createdAt || 0) > DRAFT_VALID_MS) {
      throw new Error('Este draft venció: APIMart lo guarda 3 días. Genera uno nuevo.')
    }
    const finalParams = { ...payload, draft: false, draftSourceTaskId: sourceTaskId, resolution: finalRes }
    const finalTaskId = await enqueueGeneration(event, finalParams)
    updateDraftAssetFlags('apimart', sourceTaskId, { draftFinalTaskId: finalTaskId, draftFinalAssetId: null, draftFinalError: null, draftFinalResolution: finalRes })
    return finalTaskId
  })

  handle('apimart:task:status', (_e, taskId: string) => {
    return raw.prepare('SELECT * FROM tasks WHERE task_id = ?').get(taskId)
  })

  handle('apimart:task:cancel', (_e, taskId: string) => {
    const apiKey = requireApimartKey()
    return getApimartQueue(apiKey).cancelTask(taskId)
  })

  handle('apimart:models:list', () => APIMART_MODELS)

  handle('apimart:account', async () => {
    const apiKey = requireApimartKey()
    return new ApimartApiClient(apiKey).getBalance()
  })
}

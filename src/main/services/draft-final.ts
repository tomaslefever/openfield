import { getRawDb } from '../db'

/**
 * Seedance 2.5 drafts (MachGen, APIMart): the draft asset records its final in its parameters
 * (`draftFinalTaskId`, then `draftFinalAssetId` once completed) so it can be marked and never
 * finalized twice. `sourceTaskId` is the draft's task id at the provider (request_id).
 */
export function updateDraftAssetFlags(provider: string, sourceTaskId: string, patch: Record<string, any>) {
  try {
    const raw = getRawDb()
    const draftTask = raw.prepare('SELECT task_id FROM tasks WHERE provider = ? AND (request_id = ? OR external_id = ?) LIMIT 1').get(provider, sourceTaskId, sourceTaskId) as any
    if (!draftTask?.taskId) return
    const asset = raw.prepare('SELECT id, parameters FROM assets WHERE task_id = ? ORDER BY created_at ASC LIMIT 1').get(draftTask.taskId) as any
    if (!asset) return
    let params: any = {}
    try { params = JSON.parse(asset.parameters || '{}') } catch {}
    raw.prepare('UPDATE assets SET parameters = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify({ ...params, ...patch }), Date.now(), asset.id)
  } catch (err: any) {
    console.warn(`[draft-final] Could not update ${provider} draft asset:`, err?.message)
  }
}

/** A final that failed or was cancelled: release its draft so the final can be retried. */
export function releaseDraftOfFinal(provider: string, task: any, reason: string) {
  try {
    const payload = typeof task?.payload === 'string' ? JSON.parse(task.payload) : (task?.payload || {})
    if (payload?.draftSourceTaskId) {
      updateDraftAssetFlags(provider, String(payload.draftSourceTaskId), { draftFinalTaskId: null, draftFinalAssetId: null, draftFinalError: reason })
    }
  } catch {}
}

/**
 * Rebuilds each draft's final flags from its finals, oldest first so the latest one wins:
 * completed → linked, failed/cancelled → released (retryable), in progress → locked. Idempotent.
 */
export function rebuildDraftFinalFlags(provider: string) {
  try {
    const raw = getRawDb()
    const finals = raw.prepare(`SELECT task_id, status, result_asset_id, error_message, payload FROM tasks WHERE provider = ? AND payload LIKE '%"draftSourceTaskId":"%' ORDER BY created_at ASC`).all(provider) as any[]
    for (const f of finals) {
      let src: string | undefined
      try { src = JSON.parse(f.payload || '{}').draftSourceTaskId } catch {}
      if (!src) continue
      if (f.status === 'completed' && f.resultAssetId) {
        updateDraftAssetFlags(provider, src, { draftFinalTaskId: f.taskId, draftFinalAssetId: f.resultAssetId, draftFinalError: null })
      } else if (f.status === 'failed' || f.status === 'cancelled') {
        updateDraftAssetFlags(provider, src, { draftFinalTaskId: null, draftFinalAssetId: null, draftFinalError: f.errorMessage || 'Final failed' })
      } else {
        updateDraftAssetFlags(provider, src, { draftFinalTaskId: f.taskId, draftFinalAssetId: null })
      }
    }
  } catch {}
}

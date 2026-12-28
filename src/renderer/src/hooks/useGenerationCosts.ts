import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspaceStore } from '../stores/workspace-store'
import { priceGenerations, type PricedGeneration } from '../lib/generation-cost'

const REFRESH_DELAY_MS = 300
const REFRESH_EVENTS = [
  'assets:changed', 'assets:updated',
  ...['openfield', 'replicate', 'fal', 'machgen', 'higgsfield', 'apimart', 'kling'].map((p) => `${p}:task:completed`),
]

interface Options {
  types: ('image' | 'video')[]
  search?: string
  isFavorite?: boolean
  aspectRatio?: string | null
  enabled: boolean
  /** Names the models the catalog no longer lists */
  labelOf: (model: string) => string
}

/** Stores the estimated costs so they survive price changes. Without `overwrite`, only the missing ones. */
async function saveEstimates(items: PricedGeneration[], overwrite: boolean) {
  const changed = items.filter((g) => g.source === 'estimated' && (overwrite ? g.dollars !== g.costEstimate : g.costEstimate == null))
  if (changed.length === 0) return
  await (window as any).electronAPI.assets.saveCostEstimates(
    changed.map(({ id, taskId, isDeleted, dollars }) => ({ id, taskId, isDeleted, dollars })), overwrite)
}

/**
 * Every generation behind the current filters with its price. Unlike usePagedAssets it is never
 * paginated, and it includes archived and deleted generations (flagged). `items` is null until
 * the first load of the workspace.
 */
export function useGenerationCosts({ types, search, isFavorite, aspectRatio, enabled, labelOf }: Options) {
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeId)
  const [items, setItems] = useState<PricedGeneration[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [recalculating, setRecalculating] = useState(false)
  const requestRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const typesKey = types.join(',')
  const query = useMemo(() => ({
    types: typesKey.split(','),
    search: search || undefined,
    ...(isFavorite ? { isFavorite: true } : {}),
    ...(aspectRatio ? { aspectRatio } : {}),
  }), [typesKey, search, isFavorite, aspectRatio])

  const load = useCallback(async () => {
    const request = ++requestRef.current
    try {
      const rows = await (window as any).electronAPI.assets.generationCosts(query)
      if (request !== requestRef.current) return
      const priced = priceGenerations(rows, labelOf)
      setItems(priced)
      setFailed(false)
      saveEstimates(priced, false).catch((err) => console.error('[useGenerationCosts] Failed to store costs:', err))
    } catch (err) {
      console.error('[useGenerationCosts] Failed to load costs:', err)
      if (request === requestRef.current) setFailed(true)
    }
  }, [query, labelOf])

  const loadRef = useRef(load)
  loadRef.current = load
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  /** Coalesces bursts: typing, several generations finishing together, bulk actions */
  const refresh = useCallback(() => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => { if (enabledRef.current) loadRef.current() }, REFRESH_DELAY_MS)
  }, [])

  /** Prices the estimates of the whole workspace again with today's rates, whatever the filters */
  const recalculate = useCallback(async () => {
    setRecalculating(true)
    try {
      const rows = await (window as any).electronAPI.assets.generationCosts({ types: ['image', 'video'] })
      await saveEstimates(priceGenerations(rows, labelOf, true), true)
      await loadRef.current()
    } finally {
      setRecalculating(false)
    }
  }, [labelOf])

  // Another workspace's total must never stay on screen
  useEffect(() => {
    requestRef.current++
    setItems(null)
  }, [activeWorkspaceId])

  useEffect(() => {
    // Drop any answer still in flight for the previous filters
    requestRef.current++
    if (enabled) refresh()
  }, [load, enabled, activeWorkspaceId, refresh])

  useEffect(() => {
    const api = (window as any).electronAPI
    const unsubs = REFRESH_EVENTS.map((event) => api?.on?.(event, refresh))
    return () => {
      clearTimeout(timerRef.current)
      unsubs.forEach((unsub) => unsub?.())
    }
  }, [refresh])

  return { items, failed, refresh, recalculate, recalculating }
}

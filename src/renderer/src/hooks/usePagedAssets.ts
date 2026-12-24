import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspaceStore } from '../stores/workspace-store'

export interface PagedAssetsOptions {
  type?: 'image' | 'video' | 'audio'
  types?: ('image' | 'video' | 'audio')[]
  search?: string
  isFavorite?: boolean
  isArchived?: boolean
  aspectRatio?: string | null
  pageSize?: number
  excludeUploads?: boolean
  generatedOnly?: boolean
  importedOnly?: boolean
  modelsUsed?: string[]
}

// Paginated + lazily loaded asset list. Attach `sentinelRef` to a div rendered after
// the grid; a new page (pageSize items) is fetched when it becomes visible.
export function usePagedAssets({ type, types, search, isFavorite, isArchived, aspectRatio, pageSize = 20, excludeUploads = false, generatedOnly = false, importedOnly = false, modelsUsed }: PagedAssetsOptions) {
  const [assets, setAssets] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [initialLoading, setInitialLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const busyRef = useRef(false)
  const pageRef = useRef(0)
  const reqRef = useRef(0)
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeId)

  // Stabilize `types` array so unmemoized or newly allocated caller arrays don't cause infinite re-render loops
  const typesKey = types && types.length > 0 ? [...types].sort().join(',') : ''
  const memoizedTypes = useMemo(() => types, [typesKey])

  const modelsKey = modelsUsed ? [...modelsUsed].sort().join('|') : ''
  const memoizedModels = useMemo(() => modelsUsed, [modelsKey])

  const fetchPage = useCallback(async (pageNum: number, append: boolean) => {
    if (busyRef.current) return
    const reqId = ++reqRef.current
    busyRef.current = true
    if (append) setLoadingMore(true)
    else setInitialLoading(true)
    try {
      const api = (window as any).electronAPI
      const res = await api?.assets.list({
        type,
        ...(memoizedTypes && memoizedTypes.length > 0 ? { types: memoizedTypes } : {}),
        search: search || undefined,
        ...(isFavorite ? { isFavorite: true } : {}),
        ...(isArchived !== undefined ? { isArchived } : {}),
        ...(aspectRatio ? { aspectRatio } : {}),
        limit: pageSize,
        offset: pageNum * pageSize,
        excludeUploads,
        ...(generatedOnly ? { generatedOnly: true } : {}),
        ...(importedOnly ? { importedOnly: true } : {}),
        ...(memoizedModels ? { modelsUsed: memoizedModels } : {}),
      })
      if (reqRef.current !== reqId) return
      const items = Array.isArray(res?.assets) ? res.assets : []
      const count = res?.total || 0
      setAssets(prev => append ? [...prev, ...items] : items)
      setTotal(count)
      setHasMore((pageNum + 1) * pageSize < count)
    } catch (err) {
      console.error('[usePagedAssets] Failed to load assets:', err)
      if (reqRef.current !== reqId) return
      if (!append) setHasMore(false)
    } finally {
      if (reqRef.current === reqId) {
        busyRef.current = false
        if (append) setLoadingMore(false)
        else setInitialLoading(false)
      }
    }
  }, [type, typesKey, search, isFavorite, isArchived, aspectRatio, pageSize, excludeUploads, generatedOnly, importedOnly, memoizedModels])

  const reset = useCallback(() => {
    reqRef.current++
    busyRef.current = false
    pageRef.current = 0
    setAssets([])
    setTotal(0)
    setHasMore(true)
    fetchPage(0, false)
  }, [fetchPage])

  const loadMore = useCallback(() => {
    if (busyRef.current) return
    const next = pageRef.current + 1
    pageRef.current = next
    fetchPage(next, true)
  }, [fetchPage])

  // Patch a single asset in place without refetching the list. When the favorites
  // or archived filter is active and the asset status changes, it is removed instead.
  const updateAsset = useCallback((updated: any) => {
    if (!updated?.id) return
    if (isFavorite && !updated.isFavorite) setTotal(t => Math.max(0, t - 1))
    if (isArchived === true && !updated.isArchived) setTotal(t => Math.max(0, t - 1))
    if (!isArchived && updated.isArchived) setTotal(t => Math.max(0, t - 1))
    setAssets(prev => {
      const idx = prev.findIndex(a => a.id === updated.id)
      if (idx < 0) return prev
      const next = prev.slice()
      if (isFavorite && !updated.isFavorite) next.splice(idx, 1)
      else if (isArchived === true && !updated.isArchived) next.splice(idx, 1)
      else if (!isArchived && updated.isArchived) next.splice(idx, 1)
      else next[idx] = updated
      return next
    })
  }, [isFavorite, isArchived])

  // Remove assets from the list in-place (no refetch) — used after moving
  // assets to another workspace so the grid reflows without a reload.
  const removeAssets = useCallback((ids: string[]) => {
    const idSet = new Set(ids)
    setAssets(prev => prev.filter(a => !idSet.has(a.id)))
    setTotal(t => Math.max(0, t - ids.length))
  }, [])

  useEffect(() => {
    reset()
  }, [reset, activeWorkspaceId])

  // Refresh when assets change structurally (imports, drops, deletes)
  const resetRef = useRef(reset)
  resetRef.current = reset
  const updateAssetRef = useRef(updateAsset)
  updateAssetRef.current = updateAsset

  useEffect(() => {
    const api = (window as any).electronAPI
    if (!api?.on) return
    const unsubChanged = api.on('assets:changed', () => resetRef.current())
    const unsubUpdated = api.on('assets:updated', (asset: any) => updateAssetRef.current(asset))
    return () => {
      try { unsubChanged?.() } catch {}
      try { unsubUpdated?.() } catch {}
    }
  }, [])

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some(e => e.isIntersecting)) loadMore()
      },
      { rootMargin: '600px 0px' }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [loadMore, hasMore, assets.length])

  return { assets, total, hasMore, initialLoading, loadingMore, sentinelRef, reset, loadMore, updateAsset, removeAssets }
}

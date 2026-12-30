import { useCallback, useMemo, useRef, useState } from 'react'
import { useVoicePlayer } from './voice-player'
import { useVoicePlaybackPrefs } from './voice-playback'

/**
 * What a list of voice generations needs, shared by the Generate and Clone tabs: the one player
 * the rows play in, the playback options, and save / favorite / delete on a generation.
 */
export function useVoiceHistory({ assets, loading }: { assets: any[]; loading: boolean }) {
  const [playback, setPlayback] = useVoicePlaybackPrefs()
  const [savingId, setSavingId] = useState<string | null>(null)
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set())

  // Every refresh empties the list for a moment: the last one stays on screen until the new page lands
  const lastAssetsRef = useRef<any[]>([])
  if (!loading || assets.length > 0) lastAssetsRef.current = assets
  const shownAssets = useMemo(
    () => (hiddenIds.size ? lastAssetsRef.current.filter((a) => !hiddenIds.has(a.id)) : lastAssetsRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, loading, hiddenIds],
  )
  const player = useVoicePlayer({ assets: shownAssets, loading, playback })

  const onSaveAs = useCallback(async (asset: any) => {
    setSavingId(asset.id)
    try {
      await (window as any).electronAPI?.assets.saveAs(asset.id)
    } catch (err) {
      console.error('Save as failed:', err)
    } finally {
      setSavingId(null)
    }
  }, [])

  const onFavorite = useCallback(async (asset: any) => {
    try {
      await (window as any).electronAPI?.assets.toggleFavorite(asset.id)
    } catch (err) {
      console.error('Toggle favorite failed:', err)
    }
  }, [])

  // The list rows are memoized: the handlers stay stable and read the player through a ref
  const playerRef = useRef(player)
  playerRef.current = player
  const onDelete = useCallback(async (asset: any) => {
    if (playerRef.current.loadedId === asset.id) playerRef.current.close()
    setHiddenIds((prev) => new Set(prev).add(asset.id))
    try {
      await (window as any).electronAPI?.assets.delete(asset.id)
    } catch (err) {
      console.error('Delete failed:', err)
      setHiddenIds((prev) => { const next = new Set(prev); next.delete(asset.id); return next })
    }
  }, [])

  return { assets: shownAssets, player, playback, setPlayback, savingId, onSaveAs, onFavorite, onDelete }
}

export type VoiceHistory = ReturnType<typeof useVoiceHistory>

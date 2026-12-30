import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { srcUrl } from '../../services/file-url'
import { useWorkspaceStore } from '../../stores/workspace-store'
import type { VoicePlaybackPrefs } from './voice-playback'

export const voiceAssetSrc = (asset: any) => srcUrl(asset?.localPath || asset?.filePath)
const tsOf = (value: any) => (value ? new Date(value).getTime() : 0)

/** Playback position, kept outside React state so only what draws the progress re-renders */
interface TimeStore {
  get: () => number
  set: (value: number) => void
  subscribe: (listener: () => void) => () => void
}

function createTimeStore(): TimeStore {
  let value = 0
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next) => {
      if (next === value) return
      value = next
      listeners.forEach((l) => l())
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

export interface VoicePlayer {
  /** Spread on the single hidden <audio> of the view */
  audioProps: React.AudioHTMLAttributes<HTMLAudioElement> & { ref: React.RefObject<HTMLAudioElement | null> }
  /** The generation sitting in the player (playing or not) */
  current: any | null
  loadedId: string | null
  isPlaying: boolean
  duration: number
  time: TimeStore
  toggle: (asset: any) => void
  play: (asset: any) => void
  seek: (asset: any, frac: number) => void
  /** Empty the player */
  close: () => void
}

/** Current position of the player, for the components that draw it */
export function usePlayerTime(player: VoicePlayer): number {
  return useSyncExternalStore(player.time.subscribe, player.time.get)
}

/**
 * One player for the Voice Studio list. A generation that lands on top of the list is put in the
 * player; it only starts by itself with `autoplayNew`, and the list only goes on to the next
 * track with `continuous` (both opt-in).
 */
export function useVoicePlayer({ assets, loading, playback }: {
  assets: any[]
  /** The list is being (re)fetched: nothing in it is "new" yet */
  loading: boolean
  playback: VoicePlaybackPrefs
}): VoicePlayer {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [loaded, setLoaded] = useState<any | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const time = useMemo(createTimeStore, [])
  const pendingSeekRef = useRef<number | null>(null)

  const loadedId: string | null = loaded?.id ?? null
  // The list carries the fresh copy of the asset (favorite flag); the snapshot covers a refetch
  const current = useMemo(() => (loadedId ? assets.find((a) => a.id === loadedId) || loaded : null), [assets, loaded, loadedId])

  const live = useRef({ loadedId, isPlaying, assets, playback })
  live.current = { loadedId, isPlaying, assets, playback }

  const load = useCallback((asset: any) => {
    const el = audioRef.current
    const src = voiceAssetSrc(asset)
    if (!el || !src) return false
    if (el.dataset.id !== asset.id) {
      el.src = src
      el.dataset.id = asset.id
      setLoaded(asset)
      setDuration(0)
      time.set(0)
    }
    return true
  }, [time])

  const play = useCallback((asset: any) => {
    if (load(asset)) audioRef.current?.play().catch(() => {})
  }, [load])

  const toggle = useCallback((asset: any) => {
    const el = audioRef.current
    if (!el) return
    if (live.current.loadedId === asset.id && live.current.isPlaying) el.pause()
    else play(asset)
  }, [play])

  const seek = useCallback((asset: any, frac: number) => {
    const el = audioRef.current
    if (!el || !load(asset)) return
    if (el.duration && isFinite(el.duration)) {
      el.currentTime = frac * el.duration
      time.set(el.currentTime)
    } else {
      pendingSeekRef.current = frac
    }
  }, [load, time])

  const close = useCallback(() => {
    const el = audioRef.current
    if (el) {
      el.pause()
      el.removeAttribute('src')
      delete el.dataset.id
    }
    setLoaded(null)
    setDuration(0)
    time.set(0)
  }, [time])

  // Smooth progress while playing (timeupdate alone is ~4 Hz)
  useEffect(() => {
    if (!isPlaying) return
    let raf = 0
    const tick = () => {
      const el = audioRef.current
      if (el) time.set(el.currentTime)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [isPlaying, time])

  // A new generation goes into the player; it plays by itself only if the user asked for that
  const workspaceId = useWorkspaceStore((s) => s.activeId)
  const knownRef = useRef<Set<string> | null>(null)
  useEffect(() => { knownRef.current = null }, [workspaceId])
  useEffect(() => {
    if (loading) return
    if (!knownRef.current) {
      knownRef.current = new Set(assets.map((a) => a.id))
      return
    }
    const known = knownRef.current
    const first = assets[0]
    const isNew = !!first && !known.has(first.id)
    for (const a of assets) known.add(a.id)
    if (!isNew || Date.now() - tsOf(first.createdAt) > 10 * 60_000) return
    if (live.current.playback.autoplayNew) play(first)
    else if (!live.current.isPlaying) load(first)
  }, [assets, loading, play, load])

  const audioProps = useMemo<VoicePlayer['audioProps']>(() => ({
    ref: audioRef,
    onPlay: () => setIsPlaying(true),
    onPause: () => setIsPlaying(false),
    onEnded: () => {
      setIsPlaying(false)
      const { playback: prefs, assets: list, loadedId: id } = live.current
      if (!prefs.continuous) return
      const i = list.findIndex((a) => a.id === id)
      const next = i >= 0 ? list[i + 1] : undefined
      if (next) play(next)
    },
    onTimeUpdate: (e) => time.set(e.currentTarget.currentTime),
    onLoadedMetadata: (e) => {
      const el = e.currentTarget
      setDuration(isFinite(el.duration) ? el.duration : 0)
      if (pendingSeekRef.current != null && isFinite(el.duration)) {
        el.currentTime = pendingSeekRef.current * el.duration
        time.set(el.currentTime)
      }
      pendingSeekRef.current = null
    },
  }), [play, time])

  return { audioProps, current, loadedId, isPlaying, duration, time, toggle, play, seek, close }
}

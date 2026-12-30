import { useCallback, useEffect, useState } from 'react'

/**
 * Playback preferences of the Voice Studio lists, remembered between sessions.
 * Both are off by default: nothing plays unless the user presses play.
 */
export interface VoicePlaybackPrefs {
  /** Play a generation as soon as it lands in the list */
  autoplayNew: boolean
  /** When a clip ends, go on with the next one in the list */
  continuous: boolean
}

const KEY = 'openfield-voice-playback'
const EVENT = 'openfield:voice-playback'
const DEFAULTS: VoicePlaybackPrefs = { autoplayNew: false, continuous: false }

function read(): VoicePlaybackPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}
    return { autoplayNew: !!raw.autoplayNew, continuous: !!raw.continuous }
  } catch {
    return DEFAULTS
  }
}

export function useVoicePlaybackPrefs(): [VoicePlaybackPrefs, (patch: Partial<VoicePlaybackPrefs>) => void] {
  const [prefs, setPrefs] = useState<VoicePlaybackPrefs>(read)

  // Every list on screen follows the same switches
  useEffect(() => {
    const sync = () => setPrefs(read())
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [])

  const update = useCallback((patch: Partial<VoicePlaybackPrefs>) => {
    const next = { ...read(), ...patch }
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
    setPrefs(next)
    window.dispatchEvent(new Event(EVENT))
  }, [])

  return [prefs, update]
}

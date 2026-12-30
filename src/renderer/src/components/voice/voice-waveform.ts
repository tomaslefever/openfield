import { useEffect, useState } from 'react'

// ── Waveform peaks (decoded once per file, cached for the session) ──────────

export interface WaveformData { peaks: number[]; duration: number }

const waveformCache = new Map<string, WaveformData>()
const keyOf = (src: string, bars: number) => `${bars}|${src}`

// A list decodes many files: one decoding context for all of them, two files at a time
let decodeCtx: OfflineAudioContext | null = null
const queue: (() => Promise<void>)[] = []
let running = 0
const MAX_PARALLEL = 2

function pump() {
  while (running < MAX_PARALLEL && queue.length) {
    const job = queue.shift()!
    running++
    job().finally(() => { running--; pump() })
  }
}

function decodePeaks(src: string, bars: number): Promise<WaveformData> {
  return new Promise((resolve, reject) => {
    queue.push(async () => {
      try {
        decodeCtx ||= new OfflineAudioContext(1, 1, 44100)
        const res = await fetch(src)
        const audio = await decodeCtx.decodeAudioData(await res.arrayBuffer())
        const channel = audio.getChannelData(0)
        const block = Math.max(1, Math.floor(channel.length / bars))
        const step = Math.max(1, Math.floor(block / 256))
        const raw: number[] = []
        for (let i = 0; i < bars; i++) {
          let sum = 0
          let n = 0
          for (let j = i * block; j < Math.min(channel.length, (i + 1) * block); j += step) {
            sum += channel[j] * channel[j]
            n++
          }
          raw.push(n ? Math.sqrt(sum / n) : 0)
        }
        const max = Math.max(...raw, 1e-4)
        resolve({ peaks: raw.map((v) => Math.pow(v / max, 0.8)), duration: audio.duration })
      } catch (err) {
        reject(err)
      }
    })
    pump()
  })
}

/** Peaks of an audio file. `enabled` lets a long list wait until the row is on screen. */
export function useWaveform(src: string | undefined, bars: number, enabled = true) {
  const [data, setData] = useState<WaveformData | null>(() => (src ? waveformCache.get(keyOf(src, bars)) || null : null))
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
    if (!src) { setData(null); return }
    const key = keyOf(src, bars)
    const cached = waveformCache.get(key)
    if (cached) { setData(cached); return }
    setData(null)
    if (!enabled) return
    let cancelled = false
    decodePeaks(src, bars)
      .then((entry) => {
        waveformCache.set(key, entry)
        if (!cancelled) setData(entry)
      })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [src, bars, enabled])

  return { data, failed }
}

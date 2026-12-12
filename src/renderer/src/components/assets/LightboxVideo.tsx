import { useCallback, useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'

const RATES = [0.5, 1, 1.5, 2]

/** Transport control on the black media stage (white-on-black, per the media rule) */
const CTRL_BTN = 'h-8 min-w-8 px-1.5 rounded-lg inline-flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors text-xs font-emphasis tabular-nums'

function formatTime(secs: number) {
  if (!Number.isFinite(secs) || secs < 0) secs = 0
  const m = Math.floor(secs / 60)
  const s = Math.floor(secs % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Video player of the asset lightbox: the clip fills the stage and the transport sits under it
 * (scrub bar, play/pause, speed, mute, time, fullscreen). Autoplays with sound, falling back to muted.
 * Keys: Space play/pause, M mute, F fullscreen.
 */
export function LightboxVideo({ src }: { src?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const scrubbing = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(1)
  const [rateOpen, setRateOpen] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const v = videoRef.current
    if (!v || !src) return
    let cancelled = false
    v.muted = false
    setMuted(false)
    setTime(0)
    const tryPlay = () => {
      v.play().catch(() => {
        if (cancelled) return
        // Autoplay with sound blocked: fall back to muted autoplay
        v.muted = true
        setMuted(true)
        v.play().catch(() => { /* still blocked, user can press play */ })
      })
    }
    if (v.readyState >= 2) tryPlay()
    else v.addEventListener('loadeddata', tryPlay, { once: true })
    return () => { cancelled = true; v.removeEventListener('loadeddata', tryPlay) }
  }, [src])

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = rate
  }, [rate, src])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }, [])

  const toggleMute = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    setMuted(v.muted)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else wrapRef.current?.requestFullscreen().catch(() => {})
  }, [])

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === wrapRef.current)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.isContentEditable)) return
      if (e.key === ' ') { e.preventDefault(); togglePlay() }
      else if (e.key === 'm' || e.key === 'M') toggleMute()
      else if (e.key === 'f' || e.key === 'F') toggleFullscreen()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [togglePlay, toggleMute, toggleFullscreen])

  const seekTo = (clientX: number) => {
    const v = videoRef.current
    const bar = barRef.current
    if (!v || !bar || !Number.isFinite(v.duration) || v.duration <= 0) return
    const rect = bar.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    v.currentTime = ratio * v.duration
    setTime(v.currentTime)
  }

  if (!src) return null
  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0

  return (
    <div ref={wrapRef} className="absolute inset-0 flex flex-col bg-transparent [&:fullscreen]:bg-black">
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 pb-1" onClick={(e) => { if (e.target === e.currentTarget) togglePlay() }}>
        <video
          ref={videoRef}
          key={src}
          src={src}
          className="max-w-full max-h-full object-contain rounded-lg cursor-pointer"
          autoPlay
          loop
          playsInline
          preload="auto"
          muted={muted}
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => { if (!scrubbing.current) setTime(e.currentTarget.currentTime) }}
          onLoadedMetadata={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
          onDurationChange={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        />
      </div>

      <div className="flex-shrink-0 px-4 pb-3 pt-1" onClick={(e) => e.stopPropagation()}>
        {/* Scrub bar */}
        <div
          ref={barRef}
          role="slider"
          aria-label="Posición del video"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${formatTime(time)} de ${formatTime(duration)}`}
          tabIndex={0}
          className="group/bar h-4 flex items-center cursor-pointer touch-none outline-none"
          onPointerDown={(e) => { scrubbing.current = true; e.currentTarget.setPointerCapture(e.pointerId); seekTo(e.clientX) }}
          onPointerMove={(e) => { if (scrubbing.current) seekTo(e.clientX) }}
          onPointerUp={(e) => { scrubbing.current = false; e.currentTarget.releasePointerCapture(e.pointerId) }}
          onPointerCancel={() => { scrubbing.current = false }}
          onKeyDown={(e) => {
            const v = videoRef.current
            if (!v || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
            // Arrows on the focused bar scrub instead of changing asset
            e.preventDefault(); e.stopPropagation()
            v.currentTime = Math.min(v.duration || 0, Math.max(0, v.currentTime + (e.key === 'ArrowRight' ? 1 : -1)))
          }}
        >
          <div className="relative w-full h-1 rounded-full bg-white/20 group-hover/bar:h-1.5 group-focus-visible/bar:h-1.5 transition-[height]">
            <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${progress}%` }} />
            <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow opacity-0 group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100 transition-opacity" style={{ left: `${progress}%` }} />
          </div>
        </div>

        <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={togglePlay} className={CTRL_BTN} title={playing ? 'Pausar (Espacio)' : 'Reproducir (Espacio)'} aria-label={playing ? 'Pausar' : 'Reproducir'}>
              {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            </button>
            {/* In fullscreen the menu's portal is outside the fullscreen element, so the button cycles speeds instead */}
            <Popover open={rateOpen && !fullscreen} onOpenChange={(o) => {
              if (!fullscreen) setRateOpen(o)
              else if (o) setRate(r => RATES[(RATES.indexOf(r) + 1) % RATES.length])
            }}>
              <PopoverTrigger asChild>
                <button type="button" className={CTRL_BTN} title="Velocidad de reproducción" aria-label={`Velocidad de reproducción: ${rate}×`}>{rate}×</button>
              </PopoverTrigger>
              <PopoverContent side="top" align="start" className="w-28 p-1.5">
                <p className="eyebrow px-2.5 pt-1 pb-1">Velocidad</p>
                <ul role="menu" className="space-y-0.5">
                  {RATES.map(r => (
                    <li key={r}>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={r === rate}
                        onClick={() => { setRate(r); setRateOpen(false) }}
                        className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs tabular-nums transition-colors hover:bg-surface-soft ${r === rate ? 'text-ink font-emphasis bg-surface-soft' : 'text-ink-muted'}`}
                      >
                        {r}×
                      </button>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>
            <button type="button" onClick={toggleMute} className={CTRL_BTN} title={muted ? 'Activar sonido (M)' : 'Silenciar (M)'} aria-label={muted ? 'Activar sonido' : 'Silenciar'} aria-pressed={muted}>
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
          </div>
          <span className="text-xs font-emphasis text-white/80 tabular-nums">{formatTime(time)} / {formatTime(duration)}</span>
          <div className="flex items-center justify-end">
            <button type="button" onClick={toggleFullscreen} className={CTRL_BTN} title={fullscreen ? 'Salir de pantalla completa (F)' : 'Pantalla completa (F)'} aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}>
              {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

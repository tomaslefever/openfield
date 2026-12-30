import { useEffect, useRef, useState } from 'react'
import { Play, Pause, X } from 'lucide-react'
import { formatTime } from '../../lib/wav'
import { WaveformBars } from './VoiceWaveform'
import { useWaveform } from './voice-waveform'
import { usePlayerTime, voiceAssetSrc, type VoicePlayer } from './voice-player'

/** Bar counts the waveform may take: one bar needs about 5 px, and a few fixed steps keep the decode cache small */
const BAR_STEPS = [140, 100, 72, 48, 32]

/**
 * The generation in the player, as one slim line (the view puts it in a card above the controls):
 * play/pause and the waveform to seek on. Everything else about a generation (id, reuse, download…) lives in the history.
 */
export function VoiceMiniPlayer({ player, label }: {
  player: VoicePlayer
  /** Who says it, for the tooltip */
  label: string
}) {
  const asset = player.current
  const time = usePlayerTime(player)
  // As many bars as fit: in a narrow window a fixed count would squeeze them to nothing
  const trackRef = useRef<HTMLDivElement>(null)
  const [bars, setBars] = useState(BAR_STEPS[1])
  const shown = !!asset
  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const fit = () => setBars(BAR_STEPS.find((n) => n * 5 <= el.clientWidth) ?? BAR_STEPS[BAR_STEPS.length - 1])
    fit()
    const obs = new ResizeObserver(fit)
    obs.observe(el)
    return () => obs.disconnect()
  }, [shown])
  const { data, failed } = useWaveform(voiceAssetSrc(asset), bars, shown)
  if (!asset) return null

  const dur = player.duration || data?.duration || Number(asset.duration) || 0
  const progress = dur ? Math.min(1, time / dur) : 0
  const what = [label, asset.prompt].filter(Boolean).join(' · ')

  return (
    <div className="flex items-center gap-3 pl-2 pr-3.5 py-2 animate-in fade-in duration-200" title={what}>
      <button
        onClick={() => player.toggle(asset)}
        title={player.isPlaying ? 'Pausar' : 'Reproducir'}
        aria-label={player.isPlaying ? 'Pausar' : 'Reproducir'}
        className="size-8 rounded-full flex items-center justify-center flex-shrink-0 bg-accent-500 hover:bg-accent-400 text-on-accent transition-all active:scale-95"
      >
        {player.isPlaying ? <Pause size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" className="ml-0.5" />}
      </button>
      <div ref={trackRef} className="flex-1 min-w-0">
        <WaveformBars data={data} failed={failed} bars={bars} progress={progress} onSeek={(f) => player.seek(asset, f)} className="h-7 w-full" />
      </div>
      <span className="flex-shrink-0 text-[10px] font-mono tabular-nums text-surface-500">
        {formatTime(time)} / {dur ? formatTime(dur) : '--:--'}
      </span>
    </div>
  )
}

/**
 * The player as the tabs show it: a card above the composer, with a corner button that closes the
 * player only (the generation stays in the history). Nothing is drawn while no audio is loaded.
 */
export function VoicePlayerCard({ player, label, className = '' }: { player: VoicePlayer; label: string; className?: string }) {
  if (!player.current) return null
  return (
    <div className={`relative flex-shrink-0 rounded-2xl border border-surface-800 bg-sidebar/90 shadow-soft ${className}`}>
      <VoiceMiniPlayer player={player} label={label} />
      <button
        onClick={player.close}
        title="Cerrar el reproductor"
        aria-label="Cerrar el reproductor"
        className="absolute -top-2 -right-2 size-5 rounded-full flex items-center justify-center border border-surface-700 bg-surface-900 text-surface-400 hover:text-surface-100 hover:border-surface-500 shadow-soft transition-colors"
      >
        <X size={11} />
      </button>
    </div>
  )
}

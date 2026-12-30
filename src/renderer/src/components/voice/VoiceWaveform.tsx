import { useMemo, useState } from 'react'
import type { WaveformData } from './voice-waveform'

/** The bars themselves: click or drag-free seek, hover preview of the seek point */
export function WaveformBars({ data, failed, bars, progress, onSeek, className = 'h-16' }: {
  data: WaveformData | null
  failed?: boolean
  bars: number
  progress: number
  onSeek: (frac: number) => void
  className?: string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const skeleton = useMemo(() => Array.from({ length: bars }, (_, i) => 0.25 + 0.35 * Math.abs(Math.sin(i * 0.7))), [bars])
  const peaks = data?.peaks || skeleton
  const frac = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Posición de reproducción"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      onClick={(e) => { e.stopPropagation(); onSeek(frac(e)) }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); onSeek(Math.max(0, progress - 0.05)) }
        else if (e.key === 'ArrowRight') { e.preventDefault(); onSeek(Math.min(1, progress + 0.05)) }
      }}
      onMouseMove={(e) => setHover(frac(e))}
      onMouseLeave={() => setHover(null)}
      className={`relative flex items-center gap-[2px] cursor-pointer select-none rounded-md ${className}`}
    >
      {peaks.map((p, i) => {
        const pos = (i + 0.5) / peaks.length
        const played = pos <= progress
        const hovered = hover != null && pos <= hover && !played
        return (
          <span
            key={i}
            className={`flex-1 min-w-0 rounded-full transition-colors duration-150 ${
              !data ? (failed ? 'bg-surface-700/50' : 'bg-surface-700/60 animate-pulse') :
              played ? 'bg-accent-400' : hovered ? 'bg-accent-400/40' : 'bg-surface-600/70'
            }`}
            style={{ height: `${Math.max(6, p * 100)}%` }}
          />
        )
      })}
    </div>
  )
}

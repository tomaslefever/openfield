import { useEffect, useState } from 'react'
import { Check, Copy, Trash2 } from 'lucide-react'
import { copyText } from '../../lib/clipboard'

/** Round icon action of a generation (list rows and player) */
export const VOICE_ACTION = 'size-7 rounded-full flex items-center justify-center flex-shrink-0 text-surface-500 hover:text-surface-100 hover:bg-surface-800/80 transition-colors disabled:opacity-40'

/** The asset id of a generation, abbreviated: one click copies the whole id (agents and the MCP take it) */
export function VoiceIdChip({ id, className = '' }: { id: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={async (e) => {
        e.stopPropagation()
        if (!(await copyText(id))) return
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      }}
      title={`Copiar ID · ${id}`}
      aria-label="Copiar ID del audio"
      className={`flex-shrink-0 flex items-center gap-1 h-5 pl-1.5 pr-2 rounded-md border font-mono text-[10px] transition-colors ${
        copied
          ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
          : 'border-surface-800 text-surface-500 hover:text-surface-100 hover:border-surface-600'
      } ${className}`}
    >
      {copied ? <Check size={10} /> : <Copy size={10} />}
      {copied ? 'Copiado' : id.length > 13 ? `${id.slice(0, 8)}…` : id}
    </button>
  )
}

/** Trash button that asks once: the first click arms it, the second deletes */
export function VoiceDeleteButton({ onDelete }: { onDelete: () => void }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3500)
    return () => clearTimeout(t)
  }, [armed])

  if (armed) {
    return (
      <button
        onClick={(e) => { e.stopPropagation(); setArmed(false); onDelete() }}
        onBlur={() => setArmed(false)}
        autoFocus
        className="h-7 px-2.5 rounded-pill flex-shrink-0 text-[11px] font-medium bg-red-500/90 hover:bg-red-500 text-white transition-colors"
      >
        ¿Eliminar?
      </button>
    )
  }
  return (
    <button
      onClick={(e) => { e.stopPropagation(); setArmed(true) }}
      title="Eliminar"
      aria-label="Eliminar"
      className={`${VOICE_ACTION} hover:!text-red-600 dark:hover:!text-red-400`}
    >
      <Trash2 size={13} />
    </button>
  )
}

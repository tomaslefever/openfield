import type { ReactNode } from 'react'
import { Tags } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CHIP, POPUP } from './voice-ui'
import { voiceTagLabel, type VoiceTag, type VoiceTagDialect } from './voice-tags'

/**
 * "Etiquetas" chip of the voice composers: the inline tags the current model reads, grouped, one
 * click to drop each into the text. `note` adds a line under the usage hint.
 */
export function VoiceTagPicker({ dialect, onInsert, note }: {
  dialect: VoiceTagDialect
  onInsert: (tag: VoiceTag) => void
  note?: ReactNode
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className={CHIP} title="Insertar etiquetas de expresión en el texto"><Tags size={12} className="text-surface-400" /> Etiquetas</button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" sideOffset={6} className={`${POPUP} w-[340px] p-3`}>
        <div className="max-h-[360px] overflow-y-auto space-y-2.5">
          {dialect.groups.map((g) => (
            <div key={g.group}>
              <p className="eyebrow mb-1.5">{g.group}</p>
              <div className="flex flex-wrap gap-1">
                {g.tags.map((t) => {
                  const label = voiceTagLabel(t)
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => onInsert(t)}
                      className="h-6 px-2 rounded-md border border-surface-700 font-mono text-[10px] text-surface-300 hover:text-ink hover:border-surface-600 hover:bg-surface-800/60 transition-colors"
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <p className="text-[10px] leading-relaxed text-surface-500">
            {dialect.hint}
            {note}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  )
}

import { libraryConsultedWithin, markLibraryConsulted, searchLibraryPrompts, type PromptKind } from '../prompt-library'
import { ToolInputError } from './types'
import { skillNotice, voiceSkillNotice } from './skill-gate'

/** How long one look at the prompt library covers the generations that follow */
const LIBRARY_CHECK_WINDOW_MS = 45 * 60 * 1000

/**
 * Agents must look at the prompt library before generating. The first generation without a
 * recent search_prompt_library / get_library_prompt call is refused once, with the closest
 * matches for its prompt; that refusal counts as the look, so calling again goes through
 * (for when the user dictated the exact prompt or nothing in the library fits).
 */
function libraryNotice(prompt: string, kind: PromptKind, model?: string): string | null {
  if (libraryConsultedWithin(LIBRARY_CHECK_WINDOW_MS)) return null
  markLibraryConsulted()
  let matches = searchLibraryPrompts({ query: prompt, kind, model, limit: 5 })
  // A model no template is tagged for (or an unknown id) must not hide the whole library
  if (!matches.length && model) matches = searchLibraryPrompts({ query: prompt, kind, limit: 5 })
  const list = matches.length
    ? matches.map((m) => `- ${m.id} · ${m.name} [${m.types.join(', ')}] — ${m.description}`).join('\n')
    : '(no close match for this prompt; try search_prompt_library with the kind of piece, e.g. "character sheet" or "ads")'
  return (
    'Check Openfield\'s prompt library first. Its templates are tuned for quality and consistency per model.\n' +
    `Closest library prompts for this request:\n${list}\n` +
    'Open one with get_library_prompt (variables to fill it, show_references to see the target look), adapt it to the brief and call generate with the adapted prompt.'
  )
}

/** Skill of the model or piece, plus the library: everything pending goes in a single refusal */
export function requireCreationGuidance(prompt: string, kind: PromptKind, model?: string, aspect?: string) {
  refuse([skillNotice(prompt, model, kind, aspect), libraryNotice(prompt, kind, model)])
}

/** Only the skill check, for tools that reuse a scene or an earlier generation */
export function requireSkill(prompt: string, model?: string) {
  refuse([skillNotice(prompt, model)])
}

/** Voices made from a prompt (Seed Audio): the voice skill first */
export function requireVoiceSkill() {
  refuse([voiceSkillNotice()])
}

function refuse(notices: Array<string | null>) {
  const pending = notices.filter(Boolean)
  if (!pending.length) return
  throw new ToolInputError(
    `Not generated yet.\n${pending.join('\n\n')}\n` +
    'If the user dictated this exact prompt or nothing here fits, call again unchanged and it will go through.'
  )
}

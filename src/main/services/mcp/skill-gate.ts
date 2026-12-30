import type { SkillId } from './skills'

/**
 * Agents must work with the skill of the model or piece at hand. generate and its siblings call
 * skillNotice(): when the model has its own prompt skill, or the prompt is clearly one kind of
 * piece and no skill was read, the call is refused once with the skill to read. The refusal
 * counts as a warning, so a repeated call goes through (e.g. the user dictated the prompt).
 */

/** How long reading a skill (or being warned about it) covers the generations that follow */
const SKILL_WINDOW_MS = 45 * 60 * 1000

const readAt = new Map<SkillId, number>()
const warnedAt = new Map<SkillId, number>()

/** Called whenever an agent reads a skill over MCP (tool, resource or prompt) */
export function markSkillRead(id: SkillId) {
  readAt.set(id, Date.now())
}

const within = (map: Map<SkillId, number>, id: SkillId) => Date.now() - (map.get(id) ?? -Infinity) < SKILL_WINDOW_MS

/** Models whose prompts have their own method */
const MODEL_SKILLS: Array<{ test: RegExp; skill: SkillId }> = [
  { test: /seedance/i, skill: 'seedance-2-5-prompt-writer' },
  { test: /happy-?\s?wan/i, skill: 'happywan-prompt-writer' },
  { test: /lip-?sync|omnihuman|fabric-|video-(2-pro-)?avatar/i, skill: 'avatar-creator' },
]

/** Shown with the model catalogs, so the agent sees it while choosing */
export const MODEL_SKILL_GUIDE = {
  Seedance: 'seedance-2-5-prompt-writer',
  'HappyWan / Wan 4.0': 'happywan-prompt-writer',
  'Lip-sync, OmniHuman, Fabric and avatar models': 'avatar-creator',
  'Seed Audio 1.5 (voices, narration, dialogue lines)': 'consistent-voices',
} satisfies Record<string, SkillId>

/** The skill that governs prompts for a model id or name, if there is one */
export function skillForModel(model: string | undefined): SkillId | undefined {
  return model ? MODEL_SKILLS.find((m) => m.test.test(model))?.skill : undefined
}

/** Kinds of piece recognizable in a prompt or brief (English or Spanish, accents removed) */
const PIECE_SKILLS: Array<{ test: RegExp; skill: SkillId }> = [
  { test: /\bugc\b|\bselfie\b|front[- ]camera|unboxing|testimonial/, skill: 'ugc-reel-creator' },
  { test: /talking head|lip[- ]?sync|spokesperson|\bavatar\b/, skill: 'avatar-creator' },
  { test: /micro-?drama|short drama|cliffhanger/, skill: 'short-drama-screenwriter' },
  { test: /animated short|cartoon short|corto animado|gr[ea]y-?box|blocky/, skill: 'animated-shorts' },
  { test: /motion (design|graphics)|kinetic typ|ui animation/, skill: 'motion-design' },
  { test: /\bexplainer\b|video explicativo/, skill: 'explainer-video' },
  { test: /storyboard|shot list|lista de planos/, skill: 'storyboard' },
  { test: /\bfpv\b|drone (dive|shot)|dolly zoom|whip pan|chase cam|bullet time|crash zoom/, skill: 'camera-moves' },
  { test: /character sheet|hoja de personaje|lookbook|fashion film|film location|locacion|fitting sheet|\bcinematic\b|cinematografic|short film|cortometraje|colossal|monumental/, skill: 'film-production' },
]

export function skillsForPiece(text: string): SkillId[] {
  const t = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return PIECE_SKILLS.filter((p) => p.test.test(t)).map((p) => p.skill)
}

/**
 * Seed Audio has no saved voices and no seed: a voice only stays the same through the method of
 * its skill. Refuses a voice generation once until the skill was read (or the warning was seen).
 */
export function voiceSkillNotice(): string | null {
  const id: SkillId = 'consistent-voices'
  if (within(readAt, id) || within(warnedAt, id)) return null
  warnedAt.set(id, Date.now())
  return `A Seed Audio voice keeps its timbre only through a voice master used as the audio reference of every line: read get_skill("${id}") and follow it (voice file, master, lines by reference, and a delivery tag on every generation for its intention and acting).`
}

/** Tall formats where a wide scene comes back rotated, squeezed or stacked */
const VERTICAL_ASPECTS = new Set(['9:16', '1:2'])

/** Vertical stills have a framing method of their own, on top of the skill of the model or piece */
function verticalNotice(kind?: 'image' | 'video', aspect?: string): string | null {
  const id: SkillId = 'vertical-framing'
  if (kind !== 'image' || !aspect || !VERTICAL_ASPECTS.has(aspect.trim())) return null
  if (within(readAt, id) || within(warnedAt, id)) return null
  warnedAt.set(id, Date.now())
  return `A ${aspect} still needs its own framing: read get_skill("${id}") and write the frame as a slice with its four edges, not as a wide scene made to fit.`
}

/** What the agent still has to read before generating, or null when it can go ahead */
export function skillNotice(prompt: string, model?: string, kind?: 'image' | 'video', aspect?: string): string | null {
  const notices = [pieceNotice(prompt, model, kind), verticalNotice(kind, aspect)].filter(Boolean)
  return notices.length ? notices.join(' ') : null
}

function pieceNotice(prompt: string, model?: string, kind?: 'image' | 'video'): string | null {
  const forModel = skillForModel(model)
  if (forModel && !within(readAt, forModel) && !within(warnedAt, forModel)) {
    warnedAt.set(forModel, Date.now())
    return `The model "${model}" has its own prompt skill: read get_skill("${forModel}") and rewrite the prompt with its method.`
  }
  // Any skill read recently means the agent already chose a method for this piece
  if ([...readAt.keys()].some((id) => id !== 'vertical-framing' && id !== 'consistent-voices' && within(readAt, id))) return null
  const pieces = skillsForPiece(prompt).filter((id) => id !== forModel).slice(0, 2)
  // A still that is no other kind of piece is directed with the general image skill
  if (!pieces.length && kind === 'image') pieces.push('image-director')
  if (!pieces.length || pieces.some((id) => within(warnedAt, id))) return null
  for (const id of pieces) warnedAt.set(id, Date.now())
  return `This looks like a piece Openfield has a method for: read ${pieces.map((id) => `get_skill("${id}")`).join(' and ')} and follow it before generating.`
}

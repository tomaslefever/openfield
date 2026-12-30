import type { BuiltinPrompt } from './types'
import { IMAGE_RESEARCH_PROMPTS } from './research-image'
import { VIDEO_RESEARCH_PROMPTS } from './research-video'
import { STUDIO_PROMPTS } from './research-studio'
import { GUIDE_PROMPTS } from './research-guides'

/**
 * Templates distilled from prompting guides and community collections. The library sorts them by
 * the day they were added, newest first (builtin.ts); this is the order inside one day.
 */
export const RESEARCH_PROMPTS: BuiltinPrompt[] = [...GUIDE_PROMPTS, ...IMAGE_RESEARCH_PROMPTS, ...VIDEO_RESEARCH_PROMPTS, ...STUDIO_PROMPTS]

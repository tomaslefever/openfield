/**
 * Design preview only (see mock-electron-api.ts): Openfield's real built-in templates, so the
 * Prompt Library can be looked at in a plain browser. Their covers are served by Vite from
 * resources/prompt-library at the repo root. Never part of a production bundle.
 */
import { BUILTIN_PROMPTS } from '../../../main/services/prompt-library/builtin'
import { PROMPT_CATEGORIES, MODEL_TAGS, PROMPT_TYPES } from '../../../main/services/prompt-library/types'

export function mockBuiltinPrompts() {
  return BUILTIN_PROMPTS.map((p) => ({
    id: p.id,
    source: 'openfield' as const,
    name: p.name,
    kind: p.kind,
    category: p.category,
    description: p.description,
    tags: p.tags,
    models: p.models,
    types: p.types,
    prompt: p.template,
    variables: p.variables,
    guidance: p.guidance,
    aspectRatios: p.aspectRatios,
    durationSeconds: p.durationSeconds,
    references: (p.references || []).filter((r) => r.file).map((r) => ({
      name: r.file!,
      type: 'image' as const,
      url: `${location.origin}/resources/prompt-library/${r.file}`,
      caption: r.caption,
      credit: r.credit,
      sourceUrl: r.sourceUrl,
      license: r.license,
      date: r.date,
    })),
    sources: p.sources || [],
    review: { status: 'pending' as const, note: '' },
    addedAt: p.addedAt,
  }))
}

export function mockPromptTaxonomy() {
  return { categories: PROMPT_CATEGORIES, models: MODEL_TAGS, types: PROMPT_TYPES }
}

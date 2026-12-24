import { listProviderBalances } from '../../ipc/balances'
import { type McpTool, ToolInputError, READ_ONLY, optStr } from './types'

/*
 * The balance of the user's provider accounts, as the app's own balance panel reads it: an agent
 * can check what is left before queuing generations, and compare it after to see what they cost.
 */

export function getAccountTools(): McpTool[] {
  return [
    {
      name: 'provider_balances',
      title: 'Provider balances',
      description: "What is left on the user's provider accounts, for every provider with an API key in the app: USD for APIMart, fal.ai, MachGen, DeepSeek and OpenRouter, credits for KIE.ai. Providers without a balance endpoint (Replicate, ElevenLabs, Higgsfield, Kling, Pruna, OpenAI, Anthropic, Gemini) only report that the key works, with the page where the user sees the balance. Pass provider to read one. Read it before and after a batch to get what the batch really cost: list prices can differ from what the provider charges.",
      inputSchema: {
        type: 'object',
        properties: {
          provider: { type: 'string', description: "One provider id: apimart, fal, kie, machgen, replicate, elevenlabs, higgsfield, klingai, pruna, deepseek, openrouter, openai, anthropic, gemini. Default: all with a key." },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY, openWorldHint: true },
      handler: async (args) => {
        const provider = optStr(args.provider)?.toLowerCase()
        const all = await listProviderBalances()
        const picked = provider ? all.filter((b) => b.provider === provider) : all
        if (provider && !picked.length) {
          throw new ToolInputError(`No answer from '${provider}': it has no API key in the app, or the key was rejected. Providers with a key: ${all.map((b) => b.provider).join(', ') || 'none'}.`)
        }
        return {
          checkedAt: new Date().toISOString(),
          count: picked.length,
          balances: picked.map((b) => ({
            provider: b.provider,
            name: b.label,
            ...(b.kind === 'dollars' ? { balanceUsd: b.value } : b.kind === 'credits' ? { credits: b.value } : { status: b.value }),
            ...(b.url ? { url: b.url } : {}),
          })),
        }
      },
    },
  ]
}

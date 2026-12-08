import type { ReplicateApiClient } from '../client'

/**
 * POST /files (multipart `content`)
 * Uploads a file and returns the URL predictions accept as input (urls.get). Replicate
 * recommends this over data URIs for anything larger than 1 MB.
 */
export async function uploadFile(client: ReplicateApiClient, buffer: Buffer, mime: string, fileName: string): Promise<string> {
  const form = new FormData()
  form.append('content', new Blob([new Uint8Array(buffer)], { type: mime }), fileName)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 300_000)
  try {
    // No Content-Type header: fetch sets the multipart boundary itself
    const res = await fetch(`${client.baseUrl}/files`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${client.apiKey}` },
      body: form,
      signal: controller.signal,
    })
    const body: any = await res.json().catch(() => null)
    if (!res.ok) throw new Error(`Replicate file upload failed (${res.status}): ${body?.detail || body?.error || res.statusText}`)
    const url = body?.urls?.get
    if (!url) throw new Error('Replicate returned no file URL')
    return url
  } finally {
    clearTimeout(timeoutId)
  }
}

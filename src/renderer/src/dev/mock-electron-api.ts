/**
 * Design preview only. When the renderer is opened in a plain browser (Vite dev server, no Electron
 * preload), there is no `window.electronAPI` and every screen is empty. This installs a stand-in that
 * answers with sample data so the interface can be looked at and screenshotted. It never runs inside
 * Electron (the preload defines the real API first) and never in a production build.
 *
 * The sample media lives in docs/brand/mock and is served by Vite from the repo root.
 */

const MEDIA = `${location.origin}/docs/brand/mock`
const DAY = 86_400_000
const now = Date.now()

const workspaces = [
  { id: 'ws-promo', name: 'Openfield Promo', color: '#d4351a', images: 6, videos: 4, still: 'still6.jpg', unseen: 2, age: 0.1 },
  { id: 'ws-chase', name: 'Megacity chase', color: '#3b82f6', images: 12, videos: 8, still: 'still4.jpg', unseen: 0, age: 1 },
  { id: 'ws-sheets', name: 'Character sheets', color: '#10b981', images: 9, videos: 0, still: 'still1.jpg', unseen: 0, age: 3 },
  { id: 'ws-tests', name: 'Model tests', color: '#f59e0b', images: 3, videos: 2, still: 'still9.jpg', unseen: 0, age: 9 },
].map((w) => ({
  id: w.id, name: w.name, color: w.color, config: {}, isArchived: false,
  createdAt: now - 30 * DAY, updatedAt: now - w.age * DAY, lastGeneratedAt: now - w.age * DAY,
  stats: { totalAssets: w.images + w.videos, images: w.images, videos: w.videos, audio: 0 },
  lastImageUrl: `${MEDIA}/${w.still}`, unseenCount: w.unseen,
}))

interface Sample {
  type: 'image' | 'video'
  file: string
  model: string
  provider: string
  prompt: string
  /** Dollars the provider reported; 0 = no recorded cost, the UI estimates it */
  dollars: number
  duration?: number
  resolution?: string
  archived?: boolean
  deleted?: boolean
}

const samples: Sample[] = [
  { type: 'video', file: 'clip1.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'Slow motion: the courier jumps the gap between two towers on the hover bike', dollars: 0.06, duration: 5, resolution: '720p' },
  { type: 'video', file: 'clip2.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'One continuous chase through the megacity, drone close behind', dollars: 0.18, duration: 15, resolution: '720p' },
  { type: 'image', file: 'still1.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'Close-up of the courier, eyes behind the visor, rooftop ledge at dusk', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still2.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'High angle over the ledge, the city falling away below', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still3.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'Hover bike threading the lower streets, neon signage', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still4.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'The chase from behind, laundry lines between the blocks', dollars: 0.04, resolution: '2K' },
  { type: 'video', file: 'clip1.mp4', model: 'bytedance/seedance-2-5', provider: 'kie', prompt: 'The mothership breaks through the cloud layer', dollars: 0, duration: 5, resolution: '720p' },
  { type: 'image', file: 'still5.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'Cloud bank with the mothership silhouette', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still6.jpg', model: 'apimart/gemini-nano-banana-2.1', provider: 'apimart', prompt: 'The jump, frozen mid-air', dollars: 0.04, resolution: '2K' },
  { type: 'image', file: 'still7.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'Control panel, gloved hand reaching in', dollars: 0.03, resolution: '2K' },
  { type: 'image', file: 'still8.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'Drone claw closing on the tail of the bike', dollars: 0.03, resolution: '2K' },
  { type: 'image', file: 'still9.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'The mothership bay, seen from the bike', dollars: 0.03, resolution: '2K' },
  { type: 'image', file: 'still10.jpg', model: 'nano-banana-2-1', provider: 'kie', prompt: 'Courier facing the mothership', dollars: 0.03, resolution: '2K' },
  { type: 'video', file: 'clip2.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'Earlier take of the chase (archived)', dollars: 0.18, duration: 15, resolution: '720p', archived: true },
  { type: 'video', file: 'clip1.mp4', model: 'apimart/muse-video-2-ext', provider: 'apimart', prompt: 'Failed framing test (deleted)', dollars: 0.12, duration: 10, resolution: '720p', deleted: true },
]

const CREDITS_PER_DOLLAR = 200
const mediaAssets = samples.map((s, i) => ({
  id: `asset-${i + 1}`,
  type: s.type,
  status: 'completed',
  workspaceId: 'ws-promo',
  filePath: `${MEDIA}/${s.file}`,
  localPath: `${MEDIA}/${s.file}`,
  thumbnailPath: s.type === 'video' ? `${MEDIA}/still${(i % 10) + 1}.jpg` : `${MEDIA}/${s.file}`,
  prompt: s.prompt,
  modelUsed: s.model,
  provider: s.provider,
  taskId: `task-${i + 1}`,
  width: 1280,
  height: 720,
  aspectRatio: '16:9',
  duration: s.duration ?? null,
  fileSize: s.type === 'video' ? 4_200_000 : 380_000,
  creditsUsed: Math.round(s.dollars * CREDITS_PER_DOLLAR),
  createdAt: now - i * 0.21 * DAY,
  seenAt: i < 2 ? null : now,
  isFavorite: i === 1 || i === 5,
  isArchived: !!s.archived,
  isDeleted: !!s.deleted,
  tags: i % 3 === 0 ? ['promo'] : [],
  parameters: { resolution: s.resolution, aspectRatio: '16:9', duration: s.duration },
}))

// ── Voice Studio samples: no audio files in the repo, so each clip is synthesized here ──

/** A few seconds of voice-like sound (syllable bursts over a gliding buzz) as a WAV data URL */
function sampleVoiceClip(seed: number, seconds: number): string {
  const rate = 8000
  const n = Math.floor(rate * seconds)
  let state = seed >>> 0
  const rnd = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const pcm = new Int16Array(n)
  const f0 = 110 + rnd() * 90
  let i = Math.floor(rate * 0.15)
  let phase = 0
  while (i < n - rate * 0.2) {
    const len = Math.floor(rate * (0.11 + rnd() * 0.22))
    const loud = 0.12 + rnd() * 0.2
    const pitch = f0 * (0.85 + rnd() * 0.4)
    const formant = 2 + Math.floor(rnd() * 4)
    for (let j = 0; j < len && i + j < n; j++) {
      const env = Math.sin((Math.PI * j) / len) ** 0.7
      phase += (2 * Math.PI * pitch * (1 - 0.1 * (j / len))) / rate
      const v = Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.35 * Math.sin(formant * phase) + 0.08 * (rnd() - 0.5)
      pcm[i + j] = Math.round(32767 * loud * env * v * 0.6)
    }
    // A longer pause now and then, like the end of a phrase
    i += len + Math.floor(rate * (rnd() < 0.18 ? 0.35 + rnd() * 0.3 : 0.02 + rnd() * 0.06))
  }
  const bytes = new Uint8Array(44 + n * 2)
  const view = new DataView(bytes.buffer)
  const tag = (at: number, text: string) => { for (let k = 0; k < text.length; k++) bytes[at + k] = text.charCodeAt(k) }
  tag(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); tag(8, 'WAVE'); tag(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true)
  tag(36, 'data'); view.setUint32(40, n * 2, true)
  for (let k = 0; k < n; k++) view.setInt16(44 + k * 2, pcm[k], true)
  let binary = ''
  for (let k = 0; k < bytes.length; k += 0x8000) binary += String.fromCharCode(...bytes.subarray(k, k + 0x8000))
  return `data:audio/wav;base64,${btoa(binary)}`
}

const sampleVoices = [
  { id: 'vx-valentina-01', label: 'Valentina', detail: 'Narradora cálida · español latino', gender: 'female', language: 'es', accent: 'latin american' },
  { id: 'vx-mateo-02', label: 'Mateo', detail: 'Locutor grave · español latino', gender: 'male', language: 'es', accent: 'latin american' },
  { id: 'vx-june-03', label: 'June', detail: 'Bright, conversational · US English', gender: 'female', language: 'en', accent: 'american' },
]

interface VoiceSample {
  id: string
  model: string
  provider: string
  prompt: string
  seconds: number
  /** Days ago */
  age: number
  params: Record<string, any>
  favorite?: boolean
}

const voiceSamples: VoiceSample[] = [
  {
    id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', model: 'elevenlabs:vx-valentina-01', provider: 'elevenlabs', seconds: 9, age: 0.002,
    prompt: 'Hay ciudades que no duermen. Y hay otras que apenas respiran, esperando que alguien vuelva a mirarlas.',
    params: { engine: 'elevenlabs', voiceId: 'vx-valentina-01', model: 'eleven_multilingual_v3', speed: 1, stability: 0.5, similarityBoost: 0.75, style: 0 },
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440000', model: 'elevenlabs:vx-mateo-02', provider: 'elevenlabs', seconds: 5, age: 0.01, favorite: true,
    prompt: '[whispers] No hagas ruido. [pause] Están justo detrás de la puerta.',
    params: { engine: 'elevenlabs', voiceId: 'vx-mateo-02', model: 'eleven_multilingual_v3', speed: 0.9, stability: 0.35, similarityBoost: 0.8, style: 0.2 },
  },
  {
    id: '9b2f1d5e-3c4a-4f6b-8e7d-0a1b2c3d4e5f', model: 'apimart/seed-audio-1.5', provider: 'apimart', seconds: 12, age: 0.06,
    prompt: 'Una narradora chilena de unos cuarenta años cuenta, con calma y cercanía: «La primera vez que vi el mar tenía nueve años. Mi abuela me llevó de la mano hasta la orilla y me dijo que el agua guardaba todos los nombres».',
    params: { engine: 'apimart', model: 'apimart/seed-audio-1.5', speed: 1, outputFormat: 'wav', audioRefs: [{ assetId: '6ba7b810-9dad-11d1-80b4-00c04fd430c8', mime: 'audio/wav', name: 'narradora_master.wav', duration: 14 }] },
  },
  {
    id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', model: 'elevenlabs:vc:vx-june-03', provider: 'elevenlabs', seconds: 7, age: 1.1,
    prompt: '',
    params: { engine: 'elevenlabs', mode: 'voicechanger', voiceId: 'vx-june-03' },
  },
  {
    id: '1b4e28ba-2fa1-11d2-883f-0016d3cca427', model: 'elevenlabs:vx-june-03', provider: 'elevenlabs', seconds: 6, age: 1.2,
    prompt: 'Openfield 0.1.26 is out. New skills for models and pieces, thirty-four new prompts, and a sharper upscaler.',
    params: { engine: 'elevenlabs', voiceId: 'vx-june-03', model: 'eleven_turbo_v2_5', speed: 1.1, stability: 0.6, similarityBoost: 0.7, style: 0 },
  },
  {
    id: '6ba7b810-9dad-11d1-80b4-00c04fd430c8', model: 'elevenlabs:vx-valentina-01', provider: 'elevenlabs', seconds: 14, age: 4.3,
    prompt: 'Escena 3. Interior, cocina, madrugada.\n\nElla deja la taza sobre la mesa sin mirarlo. Afuera empieza a llover, primero despacio, después como si alguien hubiera abierto una llave en el cielo.\n\n— No vine a pedirte nada — dice —. Vine a devolverte lo que dejaste.\n\nÉl no contesta. Mira la caja, la cinta adhesiva amarillenta, su propia letra de hace veinte años.',
    params: { engine: 'elevenlabs', voiceId: 'vx-valentina-01', model: 'eleven_multilingual_v3', speed: 1, stability: 0.5, similarityBoost: 0.75, style: 0.1 },
  },
]

const voiceAssets = voiceSamples.map((s, i) => {
  const clip = sampleVoiceClip(101 + i * 37, s.seconds)
  return {
    id: s.id,
    type: 'audio',
    status: 'completed',
    workspaceId: 'ws-promo',
    filePath: clip,
    localPath: clip,
    thumbnailPath: null,
    prompt: s.prompt,
    modelUsed: s.model,
    provider: s.provider,
    taskId: `task-voice-${i + 1}`,
    duration: s.seconds,
    fileSize: 16_000 * s.seconds,
    creditsUsed: 0,
    createdAt: now - s.age * DAY,
    seenAt: now,
    isFavorite: !!s.favorite,
    isArchived: false,
    isDeleted: false,
    tags: [],
    parameters: { kind: 'voice', provider: s.provider, ...s.params },
  }
})

// ── Cloned voices and the lines spoken with them ──
const clonedVoices: any[] = [
  { id: 'cv-narradora', name: 'Narradora Mini Cleep', provider: 'apimart', engine: 'apimart-seedaudio', engineLabel: 'Seed Audio 1.5', providerLabel: 'APIMart', usdPer1kChars: 0.12, canReclone: false, language: 'Spanish', referenceText: 'La primera vez que vi el mar tenía nueve años.', referenceSeconds: 22.4, hasEmbedding: true, createdAt: now - 3 * DAY, deleted: false },
  { id: 'cv-locutor', name: 'Locutor promo', provider: 'fal', engine: 'fal-qwen3', engineLabel: 'Qwen3-TTS 1.7B', providerLabel: 'fal.ai', usdPer1kChars: 0.09, canReclone: true, language: 'Spanish', referenceText: 'Openfield cero punto uno punto veintiséis ya está disponible.', referenceSeconds: 11.8, hasEmbedding: true, createdAt: now - 6 * DAY, deleted: false },
]

function cloneLine(voice: any, text: string, createdAt: number, instructions?: string) {
  const seconds = Math.min(14, Math.max(3, Math.round(text.split(/\s+/).length / 2.5)))
  const clip = sampleVoiceClip(createdAt % 100000, seconds)
  return {
    ...voiceAssets[0], id: crypto.randomUUID(), filePath: clip, localPath: clip, prompt: text,
    modelUsed: voice.engine, provider: voice.provider, taskId: `task-clone-${createdAt}`, duration: seconds,
    createdAt, isFavorite: false,
    parameters: { kind: 'voice', provider: voice.provider, cloneEngine: voice.engine, clonedVoiceId: voice.id, clonedVoiceName: voice.name, ...(instructions ? { instructions } : {}) },
  }
}

const cloneLines = [
  cloneLine(clonedVoices[0], 'Santiago, 1907. Nadie en la casa de calle Dieciocho sabía todavía lo que la carta iba a cambiar.', now - 0.02 * DAY, 'Calm, close to the listener'),
  cloneLine(clonedVoices[1], 'Nuevo en Openfield: skills para modelos y piezas, treinta y cuatro prompts y un upscaler más fino.', now - 0.3 * DAY),
  cloneLine(clonedVoices[0], 'Capítulo dos. La mujer de negro.', now - 1.2 * DAY),
]

// Newest first, as the library returns them
const assets: any[] = [...mediaAssets, ...[...voiceAssets, ...cloneLines].sort((a, b) => b.createdAt - a.createdAt)]
/** The Playground and the hub only list pictures and clips */
const VISUAL = ['image', 'video']

const visible = (q: any = {}) => assets.filter((a) =>
  !a.isDeleted
  && a.isArchived === !!q.isArchived
  && (!q.types?.length || q.types.includes(a.type))
  && (!q.type || q.type === a.type)
  && (!q.isFavorite || a.isFavorite)
  && (!q.search || a.prompt.toLowerCase().includes(String(q.search).toLowerCase())))

const costRows = (q: any = {}) => assets
  .filter((a) => (q.types?.length ? q.types : VISUAL).includes(a.type) && (!q.isFavorite || a.isFavorite))
  .map((a) => ({
    id: a.id, type: a.type, modelUsed: a.modelUsed, provider: a.provider, taskId: a.taskId,
    creditsUsed: a.creditsUsed, costEstimate: null, isArchived: a.isArchived, isDeleted: a.isDeleted,
    params: {
      resolution: a.parameters.resolution, aspectRatio: '16:9', duration: a.parameters.duration,
      imageCount: 0, inputVideoSeconds: 0, audioRefSeconds: 0, wordCount: 0,
      unknownVideoSeconds: false, unknownAudioSeconds: false,
    },
  }))

const balances = [
  { provider: 'apimart', label: 'APIMart', kind: 'dollars', value: 18.42 },
  { provider: 'kie', label: 'KIE', kind: 'credits', value: 3400 },
  { provider: 'fal', label: 'fal', kind: 'dollars', value: 6.1 },
  { provider: 'machgen', label: 'MachGen', kind: 'account', value: 'OK' },
]

const sampleSettings = { apimartApiKey: 'sample-key', machgenApiKey: 'sample-key', openfieldApiKey: 'sample-key', falApiKey: 'sample-key', elevenlabsApiKey: 'sample-key' }

let activeId: string | null = null

const known: Record<string, Record<string, (...args: any[]) => any>> = {
  workspaces: {
    list: () => workspaces,
    get: (id: string) => workspaces.find((w) => w.id === id) ?? null,
    getActive: () => workspaces.find((w) => w.id === activeId) ?? null,
    getDefault: () => workspaces[0],
    setActive: (id: string) => { activeId = id; return workspaces.find((w) => w.id === id) ?? null },
    create: (name: string, color?: string) => {
      const ws = { ...workspaces[0], id: `ws-${Date.now()}`, name, color: color || '#d4351a', stats: { totalAssets: 0, images: 0, videos: 0, audio: 0 }, lastImageUrl: undefined as any, unseenCount: 0, createdAt: Date.now(), updatedAt: Date.now(), lastGeneratedAt: undefined as any }
      workspaces.unshift(ws)
      return ws
    },
  },
  assets: {
    list: (q: any = {}) => {
      const all = visible(q)
      const offset = q.offset || 0
      return { assets: all.slice(offset, offset + (q.limit || all.length)), total: all.length }
    },
    generationCosts: (q: any) => costRows(q),
    saveCostEstimates: () => 0,
    get: (id: string) => assets.find((a) => a.id === id) ?? null,
    // The sample clips are data URLs: hand their bytes back the way the app reads a file
    readBase64: (ids: string[] = []) => ids.flatMap((id) => {
      const m = /^data:([^;]+);base64,(.*)$/.exec(String(assets.find((a) => a.id === id)?.localPath || ''))
      return m ? [{ id, mime: m[1], base64: m[2] }] : []
    }),
    recent: (limit = 12) => visible({ types: VISUAL }).slice(0, limit),
    tags: () => ['promo'],
    stats: () => ({ totalAssets: 13, images: 10, videos: 3, audio: 0 }),
    scanOrphans: () => ({ count: 0, files: [] }),
    toggleFavorite: (id: string) => {
      const a = assets.find((x) => x.id === id)
      if (a) a.isFavorite = !a.isFavorite
      window.dispatchEvent(new Event('openfield:mock-assets-changed'))
      return a ?? null
    },
    delete: (id: string) => {
      const a = assets.find((x) => x.id === id)
      if (a) a.isDeleted = true
      window.dispatchEvent(new Event('openfield:mock-assets-changed'))
      return true
    },
  },
  // Cloned voices: two samples, their lines, and a generate that lands a clip after a moment
  voiceClone: {
    info: () => ({
      configured: true, usdPer1kChars: 0.09, elevenDefaultModel: 'eleven_multilingual_v3',
      languages: ['Auto', 'Spanish', 'English', 'Portuguese', 'French'],
      engines: [
        { id: 'apimart-seedaudio', label: 'Seed Audio 1.5', provider: 'apimart', providerLabel: 'APIMart', cloneUsd: 0, usdPer1kChars: 0.12, priceLabel: 'clonar sin costo · $0.12 / 1.000 car.', needsTranscript: false, maxSeconds: 30, minSeconds: 2, idealLength: '10–25 s', note: 'La referencia viaja con cada línea.', available: true },
        { id: 'fal-qwen3', label: 'Qwen3-TTS 1.7B', provider: 'fal', providerLabel: 'fal.ai', cloneUsd: 0.001, usdPer1kChars: 0.09, priceLabel: 'clonar < $0.01 · $0.09 / 1.000 car.', needsTranscript: true, maxSeconds: 30, idealLength: '5–20 s', note: 'Necesita la transcripción exacta del audio.', available: true },
        { id: 'elevenlabs-ivc', label: 'Clonación instantánea', provider: 'elevenlabs', providerLabel: 'ElevenLabs', cloneUsd: 0, usdPer1kChars: 0.3, priceLabel: 'incluida en el plan', needsTranscript: false, maxSeconds: 120, idealLength: '30 s a 2 min', note: '', available: false, reason: 'el plan actual no incluye clonación' },
      ],
    }),
    list: () => clonedVoices.filter((v) => !v.deleted),
    generations: () => assets.filter((a) => a.parameters?.clonedVoiceId && !a.isDeleted),
    reference: () => {
      const m = /^data:([^;]+);base64,(.*)$/.exec(sampleVoiceClip(7, 12))
      return m ? { mime: m[1], base64: m[2] } : null
    },
    transcribe: async () => ({ text: 'La primera vez que vi el mar tenía nueve años.' }),
    create: async (p: any = {}) => {
      await new Promise((done) => setTimeout(done, 1500))
      const voice = { ...clonedVoices[0], id: crypto.randomUUID(), name: p.name || 'Voz nueva', referenceText: p.referenceText || '', createdAt: Date.now(), deleted: false }
      clonedVoices.unshift(voice)
      return voice
    },
    reclone: async () => true,
    delete: (id: string) => {
      const v = clonedVoices.find((x) => x.id === id)
      if (v) v.deleted = true
      return true
    },
    generate: async (p: any = {}) => {
      await new Promise((done) => setTimeout(done, 2500))
      const voice = clonedVoices.find((v) => v.id === p.voiceId) || clonedVoices[0]
      const asset = cloneLine(voice, String(p.text || ''), Date.now(), p.instructions)
      assets.unshift(asset)
      window.dispatchEvent(new Event('openfield:mock-assets-changed'))
      return asset
    },
  },
  elevenlabs: {
    // Generate works on the samples too: a synthesized clip lands on top of the list after a moment
    generate: async (p: any = {}) => {
      await new Promise((done) => setTimeout(done, 2500))
      const seconds = Math.min(14, Math.max(3, Math.round(String(p.prompt || '').split(/\s+/).length / 2.5)))
      const clip = sampleVoiceClip(Date.now() % 100000, seconds)
      const asset = {
        ...voiceAssets[0], id: crypto.randomUUID(), filePath: clip, localPath: clip, prompt: p.prompt || '',
        modelUsed: `elevenlabs:${p.voiceId}`, taskId: `task-voice-${Date.now()}`, duration: seconds,
        createdAt: Date.now(), isFavorite: false,
        parameters: { kind: 'voice', provider: 'elevenlabs', engine: 'elevenlabs', ...p },
      }
      assets.unshift(asset)
      return asset
    },
    voices: () => ({ voices: sampleVoices, hasMore: false }),
    models: () => [
      { id: 'eleven_multilingual_v3', label: 'Eleven v3', detail: 'El más expresivo, 70+ idiomas' },
      { id: 'eleven_turbo_v2_5', label: 'Eleven Turbo v2.5', detail: 'Rápido y barato' },
    ],
  },
  // The real built-in templates, loaded on demand (see mock-prompts.ts)
  prompts: {
    builtin: async () => (await import('./mock-prompts')).mockBuiltinPrompts(),
    taxonomy: async () => (await import('./mock-prompts')).mockPromptTaxonomy(),
  },
  balances: { list: () => balances },
  // Not real keys: just enough for the app to treat these providers as configured
  settings: { get: (key: string) => (sampleSettings as any)[key] ?? null, getAll: () => sampleSettings, set: () => true },
  tasks: { list: () => [], reconcile: () => null },
}

const LIST_LIKE = /^(list|recent|tags|search|history|voices|models|all)/i

/** A namespace: known answers, and a harmless default for everything else */
const namespace = (name: string) => new Proxy((() => Promise.resolve(null)) as any, {
  get(_target, key) {
    if (typeof key !== 'string' || key === 'then') return undefined
    const fn = known[name]?.[key]
    return async (...args: any[]) => (fn ? fn(...args) : LIST_LIKE.test(key) ? [] : null)
  },
})

export function installMockElectronApi(): void {
  const w = window as any
  if (w.electronAPI) return
  const top: Record<string, any> = {
    // Only the list refresh is wired: favorites and deletes of the samples show up at once
    on: (channel: string, handler: () => void) => {
      if (channel !== 'assets:changed') return () => {}
      window.addEventListener('openfield:mock-assets-changed', handler)
      return () => window.removeEventListener('openfield:mock-assets-changed', handler)
    },
    off: () => {},
    once: () => () => {},
    removeAllListeners: () => {},
    platform: 'win32',
    isMock: true,
  }
  w.electronAPI = new Proxy(top, {
    get(target, key) {
      if (typeof key !== 'string') return undefined
      return key in target ? target[key] : (target[key] = namespace(key))
    },
  })
  console.info('[dev] No Electron API here: the interface is running on sample data (src/renderer/src/dev/mock-electron-api.ts)')
}

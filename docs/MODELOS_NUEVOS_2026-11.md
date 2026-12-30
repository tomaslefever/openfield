# Modelos nuevos para Openfield, por plataforma (relevado 2026-11-05)

## Cómo leer este documento

**Acciones:**
- **CORREGIR**: el ID o el precio actual está mal.
- **RETIRAR**: el modelo está apagado o va a apagarse.
- **REEMPLAZAR**: hay una versión nueva que sustituye a una que ya tenemos.
- **AGREGAR**: modelo nuevo en esa plataforma.
- **+MODO**: modo nuevo (i2v, ref, edit, extend…) de un modelo que ya integramos.
- **VERIFICAR**: no confirmado en página oficial; hay que probarlo con una sola generación antes de integrarlo.

**Prioridad:**
- **P0**: urgente o roto.
- **P1**: recomendado.
- **P2**: útil.
- **P3**: nicho u opcional.

**Precios:** los que publica cada plataforma, en USD. En KIE 1 crédito ≈ $0.005; en APIMart 1 crédito ≈ $0.10 (nivel Gold).

**Fuentes:** páginas oficiales de cada plataforma (catálogos, docs, pricing, changelogs) y, para las fechas de lanzamiento, prensa marcada (2ª).

---

## 1. KIE (api.kie.ai)

| P | Acción | Modelo | Model id / endpoint | Precio | Detalle |
|---|---|---|---|---|---|
| P0 | RETIRAR | Sora 2 (KIE) | `sora-2` | — | OpenAI apagó la Videos API el 24-sep-2026 |
| P0 | VERIFICAR / RETIRAR | Imagen 4 Fast | `imagen4-fast` | — | Google apagó Imagen 4 en Gemini API el 17-ago. Probar si KIE todavía responde |
| P1 | +MODO | **Kling 4.0 Flash** | `kling-4.0/flash-reference-to-video`, `kling-4.0/flash-keyframe-to-video` | 17 cr/s ($0.085); 11.3 cr/s ($0.0565) con video de entrada | 720p, 3–20 s, audio nativo. Unos 40% más barato que Kling 4.0 |
| P1 | +MODO | Kling 4.0 Keyframe | `kling/v4-keyframe-to-video` (sv) | no publicado | Hoy solo tenemos la variante reference-to-video |
| P1 | REEMPLAZAR | **GPT Image 2.6** Flare / Sunburst / Economy (sustituye a 2.5) | `gpt-image-2-6/{flare,sunburst}-{text-to-image,image-to-image}`, `gpt-image-2-6/economy-text-to-image` | desde 6 cr ($0.03); Economy 5 cr ($0.025) | OpenAI lo anunció el 4-nov. Genera SVG y GIF; "50% más rápido" |
| P1 | REEMPLAZAR | **OmniHuman 2.0** (sustituye a 1.5) | `omnihuman-2-0` | 14 cr/s ($0.07) | Imagen + audio de 4–300 s, 720p. La mitad del precio de la 1.5 (27 cr/s) |
| P1 | AGREGAR | **Seedance 2.5 Draft** | `bytedance/seedance-2-5-draft` | tarifa de 480p (28 cr/s) | Borrador 480p y luego final 1080p con `draft_task_id` (válido 7 días). Es el flujo de Landking |
| P1 | AGREGAR | **Gemini Omni Video + Character + Audio** | `gemini-omni-video`; `/api/v1/omni/character/create`, `/omni/audio/create` | desde 63 cr ($0.315) por video; crear personaje o voz es gratis | Hasta 7 refs, voces y personajes que se mantienen entre tomas, 720p/1080p/4K |
| P1 | AGREGAR | **Vidu Q4 Preview** | `vidu-q4/image-to-video`, `vidu-q4/reference-to-video` | 540p $0.036/s · 720p $0.076 · 1080p $0.096 · 4K $0.312 | Hasta 15 imágenes + 3 audios, 3–16 s, 4K nativo |
| P1 | AGREGAR | **FLUX 3 Klein** | `flux-3/klein-text-to-image`, `flux-3/klein-edit-image` | $0.008 (1K) / $0.0125 (2K) / $0.0325 (4K) | Pesos abiertos, edición con 1–10 refs |
| P1 | REEMPLAZAR | **Grok Imagine Video 1.5 Preview** (sustituye a Grok Imagine) | `grok-imagine-video-1-5-preview` | 480p $0.012/s · 720p $0.0225/s | i2v, loop, 7 refs, keyframes, hasta 1080p. La ficha tiene precios contradictorios a 720p |
| P2 | AGREGAR | Nemotron 3.5 Transcribe | `nemotron-3-5-transcribe` | $0.0015/min | STT barato para autocaptions; alternativa a whisper-1 |
| P2 | +MODO | MiniMax H3 i2v / ref | `minimax-h3/image-to-video`, `minimax-h3/reference-to-video` | — | Hoy solo tenemos t2v |
| P2 | REEMPLAZAR | PixVerse V6 Max (sustituye a V6) | `pixverse-v6-max/{text,image}-to-video` | 1080p $0.088/s; $0.112/s con audio | Tier de calidad |
| P2 | +MODO | Wan 3.0 Video Prime | `wan/3-0-video-prime` | 480p $0.061/s · 720p $0.126 · 1080p $0.252 | 2–30 s, refs de img/video/audio |
| P2 | AGREGAR | HappyHorse 1.1 | `happyhorse-1-1/{text-to-video,reference-to-video}` | 720p $0.1125/s · 1080p $0.145/s | — |
| P2 | AGREGAR | ElevenLabs V3 Text-to-Dialogue | `elevenlabs/text-to-dialogue-v3` | $0.07 por 1.000 caracteres | Diálogo multi-voz (The Transition) |
| P2 | AGREGAR | InfiniteTalk | `/market/...` | 3 cr/s ($0.015) | Lipsync muy barato |
| P2 | AGREGAR | Seedream 5.0 Flash + Layer Decomposition | `seedream/5-flash-text-to-image`, `seedream/5-pro-layer-decomposition` | desde $0.016 | Separa la imagen en capas transparentes |
| P2 | AGREGAR | Kling 3.0 Motion Control | `/market/...` | 22.7 cr/s ($0.11) | Motion transfer |
| P3 | REEMPLAZAR | Hailuo 2.3 Pro/Std (sustituye a Hailuo 02 Pro) | `hailuo/2-3-image-to-video-pro` | desde $0.15 por video | — |
| P3 | REEMPLAZAR | Qwen Image 3.0 Pro (sustituye a Qwen Image 3) | `qwen3-pro/*` (sv) | — | Mejor con texto denso |
| P3 | AGREGAR | Gemini 3.8 Flash-Lite TTS | `google/gemini-3-8-flash-lite-tts` (sv) | $0.35 por M tokens | — |
| P3 | AGREGAR | Topaz Image/Video, Grok Upscale, Recraft Crisp Upscale | `topaz/*`, `grok-imagine/upscale`, `recraft/crisp-upscale` | Topaz video $0.04/s; Crisp $0.0025 | Upscales |
| P3 | AGREGAR | Kling AI Avatar, Volcengine Lip Sync, Wan 2.2 Animate | `/market/...` | Avatar 10.1 cr/s; lipsync 8 cr/s | — |
| P3 | +MODO | Suno: Persona, Custom Voice, Stems, MIDI, Cover, Mashup | `/suno-api/*` | — | Ya tenemos Suno V6 |

## 2. fal (fal.ai)

| P | Acción | Modelo | Endpoint | Precio | Detalle |
|---|---|---|---|---|---|
| P0 | CORREGIR precio | FLUX 3 Max | `blackforestlabs/flux-3-max/*` | **desde el 8-nov: 720p $0.17/s, 1080p $0.29/s** | La promo ($0.0425 / $0.0725) termina el 7-nov. Sigue sin probar en vivo. Esquema releído el 16-dic: suma `resolution` 2K ($0.40/s) y 4K ($0.80/s), escaladas desde 720p, y `reasoning_level` (low / high) |
| P0 | CORREGIR id | Seedance 2.5 (Fal) | hoy `fal-ai/bytedance/seedance-2-5` (404) → `bytedance/seedance-2.5/us/{text-to-video,image-to-video,reference-to-video}` | 480p $0.2205/s · 720p $0.473 · 1080p $1.164 | Los precios coinciden; el ID no. Hasta 30 s |
| P0 | CORREGIR id y precio | Wan 3.0 Video (Fal) | hoy `fal-ai/wan/v3/*` (404) → `alibaba/wan-3.0/{text,image}-to-video` | 480p $0.05/s · 720p $0.10 · 1080p $0.20 | El catálogo cobra $0.05/s a 720p; el precio real es el doble |
| P1 | VERIFICAR id | Gemini TTS, xAI TTS, Sonilo, CassetteAI | `fal-ai/gemini-tts` → `fal-ai/gemini-3.1-flash-tts`; `fal-ai/xai-tts` → `xai/tts/v1`; `fal-ai/sonilo` → `sonilo/v1.1/text-to-music`; `fal-ai/cassette-ai` → `cassetteai/music-generator` | — | fal muestra otros IDs (sv) |
| P1 | +MODO | **Kling 4.0 Flash** | `kling/v4/flash/{text-to-video,image-to-video,reference-to-video,video-to-video}` | 720p $0.094/s; $0.063/s con video de referencia | 3–20 s, solo 720p |
| P1 | REEMPLAZAR | **GPT Image 2.6** Flare/Sunburst (y 2.5), sustituye a GPT Image 2 (Fal) | `openai/gpt-image-2.6/{flare,sunburst}/{text-to-image,edit}` | por tokens; 2.5 Flare 1024²: low $0.006 … max $0.21 | — |
| P1 | REEMPLAZAR | **FLUX 3 Image + Edit** (sustituye a FLUX.1 dev/schnell/pro/Kontext) | `blackforestlabs/flux-3/text-to-image`, `/edit-image` | $0.048 a 1 MP | 1–10 refs, hasta 4K |
| P1 | REEMPLAZAR | **Ideogram 4.5 + Edit** (sustituye a Ideogram v2 y v2 Turbo) | `ideogram/v4.5`, `ideogram/v4.5/edit` | low $0.03 / med $0.06 / high $0.22 | Mejor tipografía, 4 refs |
| P1 | AGREGAR | **Krea 3** | `krea/v3/text-to-image` | $0.025/MP | Estética top |
| P1 | AGREGAR | **H3 Max Relight** | `minimax/h3-max/relight` | 480p $0.05/s … 2K $0.32/s | Re-ilumina un video conservando movimiento y audio. Ninguna otra plataforma de la app lo tiene |
| P1 | AGREGAR | **Sync-3** (sustituye a lipsync-2-pro) | `fal-ai/sync-lipsync/v3`, `/v3/image-to-video` | $8/min | Lipsync 4K |
| P1 | AGREGAR | **Lyria 3.5** | `google/lyria-3.5` | $0.10 por generación | — |
| P1 | AGREGAR | **ByteDance Video Upscaler** | `fal-ai/bytedance-upscaler/upscale/video` | 1080p $0.0072/s … 4K $0.0288/s (Pro ×10; 60 fps ×2) | El upscale a 4K más barato |
| P2 | +MODO | H3 Max: i2v, extend, Director | `minimax/h3-max/{image-to-video,extend-video,director,reference-director}` | Director $0.08/s, mínimo $4.80 | Hoy tenemos t2v y ref |
| P2 | AGREGAR | H3 Max Lip Sync | `minimax/h3-max/lip-sync/image-to-video` | $0.05–0.32/s | Avatar parlante hasta 2K |
| P2 | AGREGAR | H3 Max Recast | `minimax/h3-max/recast` | 768p $0.30/s · 1080p $0.45/s | Reemplaza personas conservando cámara y audio |
| P2 | REEMPLAZAR | LTX 2.5 Fast (sustituye a LTX-Video 2B y HunyuanVideo) | `lightricks/ltx-2.5/image-to-video/fast` | 720p $0.09/s … 4K $0.30/s, con audio | — |
| P2 | AGREGAR | Grok Imagine Video 1.5 | `xai/grok-imagine-video/v1.5/{text,image,reference}-to-video`, `xai/grok-imagine-video/{extend-video,edit-video}` | 480p $0.08/s · 720p $0.14 · 1080p $0.25 | — |
| P2 | +MODO | Kling 3.0 Turbo Pro | `fal-ai/kling-video/v3/turbo/pro/{text,image}-to-video` | 1080p $0.14/s | — |
| P2 | AGREGAR | Seedream 5.0 Pro / Flash / Lite + layerize | `bytedance/seedream/v5/{pro,flash,lite}/{text-to-image,edit}`, `/pro/layerize` | Pro $0.0675–0.135 | No tenemos Seedream en fal |
| P2 | REEMPLAZAR | Fibo 2.0 (sustituye a Bria FIBO) | `bria/fibo-2/generate`, `/edit` | $0.04–0.06 | — |
| P2 | AGREGAR | Ideogram Vector | `ideogram/vector/{text-to-vector,image-to-vector}` | $0.13–0.32 | SVG editable |
| P2 | AGREGAR | MiniMax Speech 2.8 HD/Turbo + voice-clone | `fal-ai/minimax/speech-2.8-hd`, `-turbo`, `fal-ai/minimax/voice-clone` | HD $0.10 por 1.000 caracteres | — |
| P2 | REEMPLAZAR | ElevenLabs Music v2.5 (sustituye a ElevenLabs Music) | `fal-ai/elevenlabs/music/v2.5` | $0.60/min | — |
| P2 | REEMPLAZAR | Stable Audio 3 Medium (sustituye a Stable Audio Open) | `stable-audio-3/medium/text-to-audio` | $0.0376 por audio | Hasta 6 min |
| P3 | AGREGAR | Wan 3.0 Prime, HappyHorse 1.1, Qwen Image 3 | `alibaba/wan-3.0-prime/image-to-video`, `alibaba/happy-horse/v1.1/*`, `alibaba/qwen-image-3/text-to-image` | $0.068–0.28/s · $0.14–0.18/s · $0.04–0.075 | — |
| P3 | REEMPLAZAR | MiniMax Music 2.6 (sustituye a Music 2.0) | `fal-ai/minimax-music/v2.6` | — | — |
| P3 | AGREGAR | ElevenLabs v3, Qwen3-TTS, Seed Audio 1.0 | `fal-ai/elevenlabs/tts/eleven-v3`, `fal-ai/qwen-3-tts/*`, `bytedance/seed-audio-1.0` | Seed $0.1875/min | — |
| P3 | AGREGAR | Mureka v9.5, ACE-Step | `fal-ai/mureka/v9.5/generate/*`, `fal-ai/ace-step/prompt-to-audio` | ACE $0.0002/s | — |
| P3 | AGREGAR | HeyGen v3 Lipsync, Avatar V, VEED Lipsync v2 | `fal-ai/heygen/v3/lipsync/*`, `fal-ai/heygen/avatar5/digital-twin`, `veed/lipsync/v2` | $0.10/s · $0.10/s · $0.07/s | — |
| P3 | AGREGAR | Topaz Video, FLUX Video Upscale, SeedVR2 | `topaz/upscale/video/*`, `blackforestlabs/flux-video-upscale`, `fal-ai/seedvr/upscale/*` | FLUX $0.084–0.474/s | — |

## 3. Replicate (api.replicate.com)

| P | Acción | Modelo | Model id | Precio | Detalle |
|---|---|---|---|---|---|
| P1 | VERIFICAR id | Kling 3.0 / Kling 1.5 Pro | hoy `kling-ai/kling-video-3.0`, `kling-ai/kling-v1.5-pro` → el dueño oficial es `kwaivgi` (`kwaivgi/kling-v3-video`) | — | Puede que hoy fallen (sv) |
| P1 | REEMPLAZAR | **Kling 4.0** (sustituye a Kling 1.5 Pro; agregar junto a 3.0) | `kwaivgi/kling-v4.0` | 720p $0.157/s · 1080p $0.235/s; con video de entrada $0.094 / $0.141 | 3–30 s, 10 keyframes, refs, edición, 21:9 |
| P1 | REEMPLAZAR | **MiniMax H3 Lite / Highspeed** (sustituye a MiniMax Video-01) | `minimax/h3-lite`, `minimax/h3-highspeed` | Lite $0.025–0.04/s; Highspeed $0.06/s; −50% hasta fin de año | t2v, i2v, ref |
| P1 | REEMPLAZAR | **P-Video 2 Pro Avatar** (sustituye a P-Video Avatar) | `prunaai/p-video-2-pro-avatar` | por segundo según resolución | O integrarlo directo en Pruna (ver sección 7) |
| P1 | +MODO | **Veo 3.1 Lite / Fast** | `google/veo-3.1-lite`, `google/veo-3.1-fast` | Lite $0.05/s (720p) · $0.08/s (1080p) | Veo con audio a un tercio del precio |
| P1 | REEMPLAZAR | **GPT Image 2.6** Flare / Sunburst | `openai/gpt-image-2.6-flare`, `-sunburst` | no visible | Creado el 4-nov |
| P1 | REEMPLAZAR | **FLUX 3 Image** (sustituye a FLUX.1 Dev/Schnell/1.1 Pro) | `black-forest-labs/flux-3-image` | no visible | — |
| P1 | REEMPLAZAR | **Ideogram 4.5** + precise-edit (sustituye a Ideogram v2 y v2 Turbo) | `ideogram-ai/ideogram-4-5`, `ideogram-ai/ideogram-4-5-precise-edit` | no visible | — |
| P1 | AGREGAR | **Krea 3** | `krea/krea-3` | 1K $0.03–0.05 · 2K $0.06–0.08 | Edición regional, 8 imágenes |
| P2 | REEMPLAZAR | Imagen 4 / Ultra / Fast (sustituye a Imagen 3) | `google/imagen-4`, `-ultra`, `-fast` | — | Verificar que sigue vivo (Google apagó Imagen 4 en Gemini API) |
| P2 | REEMPLAZAR | Recraft V4.1 (+ pro, svg) (sustituye a Recraft V3) | `recraft-ai/recraft-v4.1` | — | — |
| P2 | REEMPLAZAR | Wan 3 / Wan 3 Prime (sustituye a Wan 2.1) | `alibaba/wan-3`, `alibaba/wan-3-prime` | — | Hasta 30 s |
| P2 | REEMPLAZAR | LTX 2.5 Fast (sustituye a LTX-Video) | `lightricks/ltx-2.5-fast` | — | Hasta 20 s, 4K, audio |
| P2 | REEMPLAZAR | Gemini 3.8 Flash TTS (sustituye a 3.1) | `google/gemini-3.8-flash-tts`, `-lite-tts` | — | 30 voces, 2 hablantes |
| P2 | REEMPLAZAR | Lyria 3 Pro (sustituye a Lyria 3) | `google/lyria-3-pro` | — | Canciones de ~3 min (Lyria 3 hace 30 s) |
| P2 | REEMPLAZAR | Inworld Realtime TTS 2 (sustituye a Inworld TTS) | `inworld/realtime-tts-2` | — | — |
| P2 | AGREGAR | PixVerse V6 Max | `pixverse/pixverse-v6-max` | 1080p $0.22/s; $0.28/s con audio | — |
| P2 | AGREGAR | Runway Aleph 2 | `runwayml/aleph-2` | early access | Edición de video v2v |
| P2 | AGREGAR | Seedance 2.5 | `bytedance/seedance-2.5` | no visible | t2v, i2v, ref, edit, extend |
| P3 | AGREGAR | Luma Ray 3.2 | `luma/ray-3.2` | — | HDR y export EXR |
| P3 | AGREGAR | Grok Video 1.5 (+ r2v, extensión) | `xai/grok-imagine-video-1.5`, `xai/grok-imagine-r2v`, `xai/grok-imagine-video-extension` | — | — |
| P3 | AGREGAR | MiniMax Speech 2.8, Chatterbox, Qwen3-TTS (sustituyen a F5, XTTS y Kokoro) | `minimax/speech-2.8-hd`, `resemble-ai/chatterbox`, `qwen/qwen3-tts` | — | TTS modernos |
| P3 | AGREGAR | Familia Pruna (animate / edit / replace / upscale / reference) | `prunaai/p-video-*` | — | Mejor directo en Pruna |
| P3 | AGREGAR | Upscalers de video | `topazlabs/video-upscale`, `bytedance/video-upscaler`, `bria/video-increase-resolution` | — | Alternativas a Crystal Upscaler |

## 4. APIMart (api.apimart.ai)

| P | Acción | Modelo | Model id | Precio | Detalle |
|---|---|---|---|---|---|
| P0 | RETIRAR | Sora 2 (APIMart) | `sora-2` | — | API apagada el 24-sep |
| P0 | VERIFICAR / RETIRAR | Imagen 4.0 (APIMart) | `imagen-4.0-apimart` | — | Apagado en Gemini API el 17-ago |
| P1 | VERIFICAR / REEMPLAZAR | VEO 3 → Veo 3.1 fast / quality / lite | `veo3.1-fast-official`, `veo3.1-quality-official`, `veo3.1-lite-ext` | fast $0.064/s · quality $0.16/s · lite $0.07 por video | Confirmar a qué apunta nuestro `veo3` |
| P1 | VERIFICAR | Nano Banana 2 (APIMart) | `gemini-3.1-flash-image-preview-official` | — | Google lo deprecó el 6-oct |
| P1 | REEMPLAZAR | **Kling V4** (sustituye a Kling v3 y 3.0 Turbo) | `kling-v4` | 720p $0.14/s · 1080p $0.21/s; con video de entrada $0.084 / $0.126 | t2v, i2v + 8 keyframes, ref img/video/audio, **edit, extend**, 3–30 s |
| P1 | REEMPLAZAR | **Gemini Omni 1.2 Flash** (sustituye a 1.1 Flash) | `gemini-omni-1.2-flash` | no publicado | auto/t2v/i2v/ref/edit/extend, hasta 4K. Lanzamiento (sv) |
| P1 | AGREGAR | **Vidu Q4 Preview** | `viduq4-preview` | 540p $0.045/s · 1080p $0.10 · 4K $0.33 | Más barato que KIE salvo a 4K |
| P1 | AGREGAR | **FLUX 3 Image** / **Klein** | `flux-3-image`, `flux-3-image-klein` | $0.038 (1K) … $0.486 (4K); Klein $0.0064 | — |
| P1 | AGREGAR | **Lyria 3.5 / 3 Pro** (Flow Music) | `model: flowmusic`, `version: "lyria-3.5"` | ~$0.06 por generación | Letra, extend, cover, stems, hasta 240 s |
| P1 | AGREGAR | **Nano Banana 2.1** official / ext | `gemini-nano-banana-2.1`, `gemini-nano-banana-2.1-ext` | ext $0.012 | La NB 2.1 más barata |
| P1 | REEMPLAZAR | MiniMax H3 Max (además de H3) | `MiniMax-H3-Max` | 480p $0.038/s · 768p $0.057 · 1080p $0.128 | También `MiniMax-H3-Regeneration` y `MiniMax-H3-Context-IR` |
| P2 | REEMPLAZAR | Grok Imagine Video 1.5 official / ext | `grok-imagine-video-1.5`, `grok-imagine-1.5-video-ext` | official $0.064–0.20/s; ext ~$0.01/s | — |
| P2 | REEMPLAZAR | HappyHorse 1.1 (sustituye a 1.0) | `happyhorse-1.1` | 720p $0.13/s · 1080p $0.172 | Lipsync en 7 idiomas |
| P2 | REEMPLAZAR | PixVerse V6 Max | `pixverse-v6-max` | 1080p $0.078/s; $0.10/s con audio | Más barato que en KIE |
| P2 | +MODO | Wan 3.0 Prime | `wan3.0-video-prime` | 480p $0.051/s · 720p $0.103 · 1080p $0.206 | — |
| P2 | +MODO | Seedance 2.0 Face + Private Avatar | `seedance-2.0-face`; `POST /v1/seedance2/private-avatar` | $0.06/s | Caras reales aprobadas para personajes recurrentes (sv) |
| P2 | AGREGAR | MAI-Image 2.6 / 2.6 Flash / 2.7 | `mai-image-2.6`, `mai-image-2.6-flash`, `mai-image-2.7` | $0.031; Flash $0.016; 2.7 sin precio | 2.7 es top en edición |
| P2 | AGREGAR | Hy-Image 3.5 Preview | `hy-image-v3.5-preview` | $0.019 (1K–2K) · $0.026 (4K) | — |
| P2 | AGREGAR | Qwen Image 3.0 Pro | `qwen-image-3.0-pro` | $0.029–0.057 | — |
| P2 | VERIFICAR | GPT Image 2.6 | `gpt-image-2.6-flare`, `-sunburst` | ~$0.02 a 1K | APIMart lo marca "not yet live" |
| P2 | VERIFICAR | Seedream 5.5 | `seedream-5.5` | no publicado | ByteDance no lo anunció |
| P3 | +MODO | Wan 2.7 R2V / VideoEdit | `wan2.7-r2v`, `wan2.7-videoedit` | $0.066/s | — |
| P3 | +MODO | Hailuo 2.3 Fast, SkyReels V4 Fast | `MiniMax-Hailuo-2.3-Fast`, `skyreels-v4-fast` | $0.025/s · $0.064/s | — |
| P3 | AGREGAR | Muse Video Ext / Muse Image Ext | `muse-video-ext`, `muse-image-ext` | $0.024 por clip de 10 s · $0.0048 | Fabricante desconocido (sv) |
| P3 | AGREGAR | Midjourney | `midjourney` | $0.045 | No es oficial: riesgo |
| P3 | AGREGAR | FLUX 2 Max/Pro/Flex, Kontext Max, Z-Image Turbo, Wan 2.7 Image | `flux-2-max`, … | $0.01–0.064 | — |
| P3 | AGREGAR | Suno V6 | `suno` | — | Segunda vía para Suno (hoy solo en KIE) |

## 5. MachGen (api.machgen.ai)

| P | Acción | Modelo | Model id | Precio | Detalle |
|---|---|---|---|---|---|
| P1 | AGREGAR | **MiniMax H3 Omni** | ficha `machgen/minimax-h3-omni`; ID de API (sv) | $0.02/s (480p y 768p) | t2v, i2v, r2v (9 imágenes + 3 videos + 3 audios), 1–15 s, audio estéreo |
| P1 | REEMPLAZAR | **ElevenLabs v4** (sustituye a Eleven-v3) | ficha `elevenlabs/eleven-v4`; ID (sv) | $0.001 por carácter | TTS y diálogo de hasta 10 voces |
| P2 | AGREGAR | YuE2 | `YuE2-3B`, tarea `T2M` (verificado) | $0.10 por canción | Con letra o instrumental, ~6 min, FLAC |
| P2 | AGREGAR | Vidu-Upscale-Pro | ID (sv) | 1080p $0.059/s · 4K $0.236 · 8K $0.942 | Más barato que Topaz |
| P2 | VERIFICAR | Vidu-Q4-Preview | ya integrado | $0.045/s | Salió de /models (sigue en /docs). Confirmar que funciona |
| P3 | REEMPLAZAR | Kling Video 4.0 (sustituye a Kling-v3 y o3) | ID (sv; la ficha da 404) | 720p $0.157/s · 1080p $0.235 | Más caro que en KIE o APIMart |
| P3 | AGREGAR | Vidu S1 | API LiveSession | $0.009/s | Avatar en tiempo real; no encaja con generación por lotes |

## 6. Higgsfield (api.higgsfield.ai)

| P | Acción | Modelo | Endpoint | Precio de lista | Detalle |
|---|---|---|---|---|---|
| P1 | +MODO | **Seedance 2.5 i2v / ref / edit / extend** | `/bytedance/seedance-2.5/{image-to-video,reference-to-video,video-edit,video-extend}` | t2v/i2v $0.145/s; ref/edit/extend $0.174/s | Hoy solo tenemos t2v |
| P1 | +MODO | **Kling 3.0 Pro / 4K / Turbo** + i2v | `/kling-video/v3.0/{pro,4k,std}/{text,image}-to-video`, `/kling-video/v3.0-turbo/*` | Pro $0.084/s · 4K $0.21 · Turbo $0.07 · Std $0.063 | Hoy solo tenemos Std t2v |
| P1 | AGREGAR | **HappyHorse 1.1** | `/alibaba/happy-horse/v1.1/{text,image,reference}-to-video` | $0.09/s a 1080p | Más barato que en MachGen ($0.132) |
| P1 | VERIFICAR | **Kling 4.0 / 4.0 Flash** | (sv; la ficha de docs da 404) | desde $0.094/s | Tiene precio en la API pero no documentación |
| P2 | +MODO | MiniMax H3 i2v/ref; Wan 3.0 i2v/ref | `/minimax/h3/{image,reference}-to-video`, `/alibaba/wan-3.0/{image,reference}-to-video` | H3 $0.065/s (2K) | — |
| P2 | +MODO | Genjutsu Object Swap / Restyle | `/higgsfield/genjutsu/object-swap/v1.0`, `/restyle/v1.0` | Genjutsu desde $0.318/s; Lite desde $0.05/s | — |
| P2 | AGREGAR | Kling 3.0 / 2.6 Motion Control | `/kling-video/v3/motion-control/{std,pro}`, `/kling-video/motion-control/{std,pro}` | sin publicar | Motion transfer |
| P2 | AGREGAR | Kling O3 / Omni | `/kling-video/o3/{first-last-frame,image-reference,video-reference,video-edit}` | sin publicar | — |
| P2 | AGREGAR | Grok Imagine Video 1.5 | `/xai/grok-imagine-video/v1.5/reference-to-video` | sin publicar | — |
| P2 | AGREGAR | Cinema Studio 4.0 | `/higgsfield/cinema-studio/4.0` | sin publicar | Propio de Higgsfield |
| P2 | +MODO | Qwen Image 3 Edit | `/alibaba/qwen-image-3/edit` | sin publicar | Hoy solo tenemos t2i |
| P2 | AGREGAR | Soul ID (entrenar personaje) | `/v1/custom-references` | — | Personajes recurrentes |
| P3 | AGREGAR | Ads Studio | `/higgsfield/ads-studio/v1.0` | — | 1–8 anuncios a partir de un brief |
| P3 | +MODO | Recraft V4.1 Pro / Utility | `/recraft/v4.1/utility/text-to-image` | — | — |
| P3 | AGREGAR | LTX-2.5, Wan 2.7/2.6, PixVerse V6, Hailuo 2.3 | `/lightricks/ltx-2.5/*`, … | — | Ya los tenemos en otras plataformas |

**Solo en la web de Higgsfield, sin API (no integrables):** Intone (lipsync, 30-oct), Ideogram 4.5 y Precise Edit, Ideogram Vector, FLUX 3 Image, Nano Banana 2.1, Seedream 5.0, GPT Image 2.5, MiniMax H3 Max, Gemini Omni 1.1, FLUX 3 Video Upscaler, Eleven v4, Shorts, Mangaka, Content Factory, Relight.

## 7. Pruna (api.pruna.ai)

| P | Acción | Modelo | Model id | Precio | Detalle |
|---|---|---|---|---|---|
| P1 | AGREGAR | **p-video-2-pro-reference** | `p-video-2-pro-reference` | $0.015/s (480p, modo cost) … $0.115/s (4K, modo speed); mínimo $0.075 | r2v sobre H3: 9 imágenes + 3 videos + 3 audios, 5–15 s |
| P1 | AGREGAR | **p-video-2-pro-avatar** | `p-video-2-pro-avatar` | 480p $0.02/s · 1080p $0.06 · 4K $0.12 | Retrato + audio o guion con TTS (español), hasta 3 min |
| P2 | AGREGAR | p-video-edit | `p-video-edit` | $0.045/s; draft $0.025 | Edición por texto, 4 refs |
| P2 | AGREGAR | p-video-upscale | `p-video-upscale` | $0.01–0.16/s | Hasta 4K a 60 fps |
| P2 | AGREGAR | p-video-animate / p-video-replace | `p-video-animate`, `p-video-replace` | $0.03/s (720p) · $0.06/s (1080p) | Motion transfer y swap de personaje |
| P2 | AGREGAR | p-image / p-image-edit | `p-image`, `p-image-edit` | $0.005 / $0.010 | Imagen en menos de 1 s |
| P3 | AGREGAR | p-image-ideogram, p-image-upscale, p-image-try-on, trainers | — | $0.003–0.12 | — |

## 8. Kling AI directo (api-singapore.klingai.com)

| P | Acción | Modelo | Detalle |
|---|---|---|---|
| P1 | +MODO | **Kling 4.0 Flash** (t2v, i2v, omni) | GA 4-nov; 720p, 3–20 s, 10 imágenes + 5 videos de referencia. ~$0.094/s (sv) |
| P2 | +MODO | Kling 3.0 Omni, 3.0/2.6 Motion Control | En la API nueva desde jul-2026 (sv). El sitio de Kling no se pudo leer (requiere JS) |

## 9. ElevenLabs directo

| P | Acción | Modelo / feature | Endpoint | Detalle |
|---|---|---|---|---|
| P1 | AGREGAR | **SFX v3** | `eleven_text_to_sound_v3` | 2-nov; varios sonidos por escena, loop, 30 s, WAV. Reemplaza SFX v2 (se elimina el 1-mar-2027) |
| P1 | AGREGAR | **Video to Music** | Video to Music API | 19-oct; musicaliza hasta 10 videos, `add_sfx`, `separate_tracks`. Para Montage |
| P1 | +MODO | **Eleven v4 Turbo** | `eleven_v4_turbo` | ~100 ms |
| P2 | +MODO | `audio_effects` en TTS y Dialogue | `GET /v1/audio-effects/catalog` | Reverb, distancia, ambiente, paneo |
| P2 | +MODO | Text to Dialogue con continuidad | `previous_text` / `future_text` | — |
| P2 | AGREGAR | Dubbing v2 | `/v1/dubbing/project` | Más de 90 idiomas, WebVTT |
| P2 | AGREGAR | Voice Changer | `POST /v1/voice-changer/{voice_id}` | Reemplaza `/v1/speech-to-speech/` |
| P3 | +MODO | PVC sobre v4 + `clone_strength`; Music Finetunes | — | — |

## 10. OpenAI directo

| P | Acción | Modelo | Detalle |
|---|---|---|---|
| P1 | REEMPLAZAR | `whisper-1` → **`gpt-transcribe`** | Whisper se apaga el 26-feb-2027 |
| P3 | AGREGAR | GPT Image 2.5 / 2.6 directo (calidades `xhigh` / `max`, fondo transparente) | Ya lo tenemos por terceros, más barato |
| — | — | TTS | `tts-1` y `gpt-4o-mini-tts` se apagan el 6-ene-2027; no hay TTS nuevo |

## 11. Plataformas nuevas (no integradas hoy)

| P | Plataforma | Modelo | Detalle |
|---|---|---|---|
| P2 | xAI API directa | Grok Imagine Video 1.5 Lite | $0.02/s con audio. Solo existe en xAI |
| P2 | Gemini API directa | Lyria 3.5, Gemini 3.5 Transcribe, clonación de voz en Gemini 3.8 TTS | Lyria $0.08 por canción. La clonación usa una muestra de 30 s |
| P3 | Pika API | Pika H3 Flex | Desde $0.01/s, 12 refs, 4K |

## Sin novedades confirmadas (jul–nov 2026)

Veo 4, Imagen 5, Nano Banana 3, Seedance 3, Runway Gen-5, Luma Ray 4, PixVerse V7, Recraft V5.

## Estado de integración P1 (2026-11-05)

Integrado en código, sin probar en vivo (ninguna generación pagada):

- **KIE**: GPT Image 2.6 (Flare/Sunburst/Economy), FLUX 3 Klein, Kling 4.0 Flash, Grok Imagine Video 1.5 (exige imagen), Seedance 2.5 draft + 1080p, Gemini Omni Video, OmniHuman 2.0, Vidu Q4.
- **fal**: Kling 4.0 Flash (+ Edit), MiniMax H3 Max Relight, Sync-3 Lipsync, ByteDance Video Upscaler, GPT Image 2.6 Flare/Sunburst, FLUX 3, Ideogram 4.5, Krea 3, Gemini 3.1 Flash TTS, Lyria 3.5. IDs nuevos de xAI TTS, CassetteAI y Sonilo (los viejos quedan como alias).
- **Replicate**: Kling 3.0 en `kwaivgi/kling-v3-video` (precios corregidos), Kling 4.0, MiniMax H3 Lite/Highspeed, Veo 3.1 Lite/Fast, P-Video 2 Pro Avatar, GPT Image 2.6, FLUX 3, Ideogram 4.5 (+ Precise Edit), Krea 3. **Kling 1.5 Pro eliminado** (404).
- **APIMart**: Kling V4 (+ Edit/Extend), Vidu Q4, Veo 3.1 Fast/Quality oficiales (reemplazan "VEO 3", id no documentado), MiniMax H3 Max, FLUX 3 / Klein, Nano Banana 2.1 (+ Ext), Lyria 3.5. Referencias de video/audio solo como URL pública.
- **Higgsfield**: Kling 3.0 Pro/4K/Turbo, HappyHorse 1.1, Seedance 2.5 Edit/Extend; fix de `output_format` en i2v/ref.
- **Pruna**: P-Video 2 Pro Avatar.
- **Kling AI**: Kling 4.0 Flash; precio de Kling 4.0 corregido a $0.157 / $0.235.
- **ElevenLabs**: Eleven v4 Turbo, Video to Music (MCP).

Bloqueado o descartado: `whisper-1` → `gpt-transcribe` (sin timestamps ni traducción), Gemini Omni 1.2 Flash en APIMart (sin docs), MiniMax H3 Omni y Eleven v4 en MachGen (sin docs), Kling 4.0 en Higgsfield (sin docs).

### Actualización 2026-11-06: GPT Image 2.6

- **APIMart**: GPT Image 2.6 Flare y Sunburst integrados (`gpt-image-2.6-flare`, `gpt-image-2.6-sunburst`), ya disponibles. Se cobran por tokens (salida de imagen 240 créditos por 1M, unos $24, 20% bajo OpenAI). Openfield envía `quality: "high"`; con `auto` APIMart reserva al precio de `max` y la calidad varía. Las variantes `-ext` aparecen en las páginas del modelo pero no están documentadas: no se ofrecen.
- **KIE**: Flare y Sunburst pasaron a cobrar por tokens ($27 por 1M de salida). El precio por imagen se corrigió de $0.03 / $0.05 / $0.08 (copiado de la 2.5) a $0.117 / $0.45 / $0.90 en 1K / 2K / 4K, estimado en calidad alta. Estimado en calidad alta hasta confirmarlo con una generación real (ver 2026-11-27: KIE ya acepta `quality`).
- Precios estimados desde los tokens de OpenAI en calidad alta (1K ≈ $0.13, 2K ≈ $0.50, 4K ≈ $1.00 a precio de lista): KIE × 0.9, APIMart × 0.8. Ojo: en calidad baja y media la 2.6 consume 4,2× y 3,3× los tokens de salida de la 2.5.

### Actualización 2026-11-10: correo de KIE

Integrados en KIE, sin probar en vivo:

- **Gemini Omni 1.2 Flash** (`google/gemini-omni-flash-1-2`): por segundo, 360p $0.02, 720p $0.045, 1080p $0.05, 4K $0.11. Un solo modelo que elige el modo por las entradas: texto con hasta 6 imágenes de referencia o primer frame (3–15 s), primer + último frame (3–10 s), o edición con un video (≤ 15 s, se cobra el largo del video, sin duración). Audio siempre activo; no acepta voces ni personajes Omni. Ojo: la página de KIE aún dice "Not Live" en el README, aunque el formulario, la API y el correo ya lo anuncian.
- **PixVerse V6 Max** (`pixverse-v6-max/text-to-video`, `/image-to-video`): 1–15 s, 360p–1080p en el campo `quality`, audio opcional (`generate_audio_switch`). Imagen a video con una sola imagen, que define la relación de aspecto. Sin último frame ni referencias.
- **KIE Video Upscale** (`video/upscale`): 1080P / 2K / 4K a $0.0075 / $0.015 / $0.03 por segundo del clip. Video público de hasta 50 MB y 60 s; mantiene duración, fps y audio.
- **Grok Imagine Video 1.5**: fotogramas intermedios (`keyframes`, hasta 4, `{ url, timestamp_s }`). Con primer frame, las imágenes adjuntas después de la primera se reparten en segundos enteros dentro del clip. 1080p confirmado a 8 créditos/s.
- Ya estaban y el correo confirma sus precios: GPT Image 2.6, Kling 4.0, Kling 4.0 Flash, OmniHuman 2.0, FLUX 3 Klein.
- No se integró: Nemotron 3.5 Transcribe (candidato para subtítulos automáticos), Kimi K3.1 Pro, GPT-6.1 Terra, covers de Suno por id y pistas a WAV.

### Actualización 2026-11-27: opciones de GPT Image 2.6 en KIE

KIE publicó el esquema completo (docs.kie.ai/market/gpt/gpt-image-2-6-*). El composer muestra los controles al elegir un GPT Image 2.6 de KIE, y los agentes los pasan por `extra_params`. Sin probar en vivo.

- **Flare / Sunburst**: `quality` (low, medium, high, xhigh, max, auto; por defecto medium), `output_format` (png, jpeg, webp, gif, svg), `background` (auto, opaque, transparent), `complexity`, `moderation`, `output_compression` (solo JPEG/WebP), GIF con `frame_count` 2–16 y `frame_duration_ms`, SVG con `svg.model`. En edición, `mask_url` o `markup`: en el composer se elige en «Más» qué imagen adjunta es la máscara o el markup; por MCP, `mask_asset_id` / `markup_asset_id`.
- **Economy**: solo `background` y salida PNG o GIF (con referencias, solo PNG).
- El precio estimado de Flare/Sunburst se escala por calidad con las proporciones de Replicate para el mismo modelo (low 0,39×, medium 0,7×, high 1×, xhigh y auto 1,95×, max 3,9×). Antes la app no mandaba calidad y KIE usaba medium.
- Los resultados se guardan con su formato real (JPEG, WebP, GIF, SVG). Un GIF o SVG nunca se convierte a WebP, y tampoco un formato pedido a propósito.

### Actualización 2026-11-27: precios de Seedance 2.5

Revisados en la página de cada proveedor. Precio por segundo de salida, sin video de entrada (480p / 720p / 1080p):

| Proveedor | 480p | 720p | 1080p | Antes (1080p) | Notas |
|---|---|---|---|---|---|
| APIMart (Gold) | $0,0961 | $0,216 | **$0,5346** | $0,45 | Platinum/Diamond ≈ $0,4811. Con video: $0,0576 / $0,1296 / $0,3192 sobre entrada + salida |
| MachGen | $0,103 | $0,231 | $0,569 | $0,59 | Con video: $0,061 / $0,138 / $0,34, mínimo 5/3 × la salida |
| Higgsfield | $0,1177 | $0,2647 | $0,6518 | ≈$1,04 (estimado por tokens) | Ya no cobra por tokens: tarifa × segundos. Con referencias: $0,1387 / $0,3264 / $0,7858. Edit/Extend igual que referencias |
| KIE | $0,14 | $0,315 | $0,79 | sin cambio | 4K $1,255 (no ofrecido en la app). Bonos de +10% en recargas grandes |
| fal | $0,2205 | $0,473 | $1,164 | sin cambio | Con video ≈ × 0,598. Promo Black Friday de créditos hasta el 1-dic |

Todos aceptan hasta 30 s por clip. Un clip de 20 s en 1080p cuesta $10,69 en APIMart, $11,38 en MachGen, $13,04 en Higgsfield, $15,80 en KIE y $23,28 en fal.

### Actualización 2026-11-28: Seedance 2.5 y MAGI-2 en APIMart

**Seedance 2.5 (APIMart)** revisado contra docs.apimart.ai/es/api-reference/videos/seedance-2-5/generation. Antes usaba el payload genérico y tenía estos fallos:

- Mandaba `model: "seedance-2-5"`; la API documenta `seedance-2.5`.
- No mandaba `resolution`: todo salía a 720p (el default) aunque la app cobrara 1080p.
- Primer y último fotograma iban como imágenes de referencia sueltas, sin rol.
- Los videos y audios de referencia no se enviaban.
- El audio nativo quedaba apagado si no venía el switch (la API lo activa por defecto).

Ahora tiene builder propio: `size` (con `adaptive`, obligatorio en primer/último fotograma, edit y extend), `resolution` 480p/720p/1080p/**4k**, 4–30 s, `generate_audio`, `image_urls` o `image_with_roles`, `video_urls`, `audio_urls`, `seed`. Las etiquetas `@image1` / `@video1` / `@audio1` del compositor se mandan como `@图片1` / `@视频1` / `@音频1`. Con `/edit` o `/extend` en el id se declara `omni_reference_task_type`. 4K: $0,8609/s ($0,5277/s con video de entrada). Draft (agregado el mismo día, como en MachGen): la opción «Draft 480p» manda `draft: true` a 480p; en la ficha del asset, «Generar final 1080p» o «Generar final 4K» crea una tarea nueva con solo `draft_task_id` y `resolution` (lo demás se hereda; reenviarlo da 400). APIMart guarda el draft 3 días, y la app rechaza antes el final de un draft vencido. Si el canal del draft no soporta 4K, APIMart responde 400 sin cobrar y se puede pedir el 1080p. Falta: `return_last_frame` y la variante Flash (`seedance-2-5-flash`, 480p/720p, $0,1419/s).

**MAGI-2 (Sand AI)** agregado (`magi-2`). Siempre 1080p, 4–30 s, audio nativo, $0,08/s (Gold) en todos los modos, con o sin audio. Texto a video, primer + último fotograma (`first_frame_image` / `last_frame_image`) o referencias (10 imágenes, 5 videos y 5 audios de 30 s en total). Rechaza `negative_prompt`, `watermark`, edit y extend. Los fotogramas no se combinan con referencias.

**Subida de video y audio**: APIMart ya tiene `/v1/uploads/videos` (50 MB) y `/v1/uploads/audios` (15 MB). Los videos y audios de referencia locales se suben ahí (`retention_days=3`, el nivel gratis) en vez de exigir una URL pública. Afecta a todos los builders de APIMart (Kling V4, MiniMax H3 Max, Vidu Q4, Seedance 2.5, MAGI-2).

Probado en vivo el 2026-11-28 (workspace KIA Regional, una imagen de referencia, 5 s, 16:9): MAGI-2 salió en 1920×1080 a 25 fps con audio, en unos 5,5 min; Seedance 2.5 salió en 854×480 a 24 fps con audio, en unos 3,3 min, y APIMart aceptó la etiqueta `@图片1`. Sin probar todavía: primer/último fotograma, referencias de video o audio (y su subida), 4K, edit y extend.

Pendiente (resuelto el 2026-11-29, ver abajo): Seedance 2.0 en APIMart tenía los mismos fallos.

### Actualización 2026-11-29: catálogo APIMart completo

Se revisaron todos los modelos de APIMart contra su página en docs.apimart.ai y la lista en vivo (`GET /v1/models`). Los precios son la columna Gold de apimart.ai/model/<slug>.

**Qué estaba mal.** Todos los modelos sin builder propio usaban un payload genérico. Ese payload:

- mandaba ids que no existen;
- no mandaba `resolution`;
- mezclaba fotogramas con referencias;
- no enviaba videos ni audios.

Además, el id de tarea solo se leía de `data[0].task_id`. Ahora también se lee de la forma unificada `data.id` (HTTP 202).

**Ahora cada modelo tiene su builder** (`src/main/services/apimart-queue.ts`, `buildModelRequest`). Solo manda los campos que documenta su página. El payload genérico se eliminó: un modelo sin builder falla con un mensaje claro.

Para todos los builders:

- Una sola imagen adjunta es el primer fotograma.
- Varias imágenes son referencias.
- El switch FF/LF manda primer y último fotograma explícitos.
- Los videos y audios locales se suben a APIMart.
- Los errores de validación salen en español antes de enviar nada.

**Ids corregidos:**

| Modelo | Antes | Ahora |
|---|---|---|
| Seedance 2.0 | `seedance-2-0` | `seedance-2.0` |
| Seedream 5.0 Lite | `seedream-5-lite` | `seedream-5-0-lite` |
| Hailuo 2.3 | `minimax-hailuo-2.3` | `MiniMax-Hailuo-2.3` |
| MiniMax H3 | `minimax-h3` | `MiniMax-H3` |
| SkyReels V4 | `skyreels-v4` | `skyreels-v4-fast` |
| Wan 3.0 | `wan3.0` | `wan3.0-video` |
| Vidu Q3 Pro | `vidu-q3-pro` | `viduq3-pro` |
| Vidu Q3 Turbo | `vidu-q3-turbo` | `viduq3-turbo` |
| Vidu Q3 | `vidu-q3` | `viduq3` |

Se quitó «Veo 3» (`veo3` no existe; quedan Veo 3.1 Fast y Quality oficiales).

**Builders nuevos y sus reglas:**

- **Imágenes** (`image-basic`): Nano Banana 2 y Pro, Imagen 4, GPT Image 2 y 2.5 Ext, Seedream 4.5 / 5.0 Lite / Pro / Flash, Qwen Image 3.0.
  - GPT Image 2 va en minúsculas (`1k`/`2k`/`4k`).
  - En Seedream 4.5 y 5.0 Lite, `auto` exige imágenes de entrada.
- **Grok Imagine 2.0 Ext** (`grok-image`): ahora también imagen a imagen. «2K» se manda como `resolution: "quality"`.
- **Seedance 2.0**: referencias (9 imágenes, 3 videos, 3 audios) o fotogramas con `image_with_roles`. No se pueden combinar.
- **Hailuo 2.3**: sin aspecto ni último fotograma. 10 s solo en 768p.
- **FLUX 3 Video**: las imágenes son fotogramas clave en orden. Un video se continúa.
- **SkyReels V4 Fast**: fotogramas, o referencias Omni (`ref_images` y `ref_videos`). Las etiquetas `@image1` / `@video1` se agregan al prompt si faltan.
- **HappyHorse 1.0**: primer fotograma, o 1–9 referencias.
- **Wan 3.0**: fotogramas o referencias (10 imágenes, 5 videos, 5 audios). Las etiquetas van como `图1` / `视频1` / `音频1`.
- **Wan 2.7**: con referencias pasa a `wan2.7-r2v` («image 1» / «video 1»). El audio es solo música de fondo en texto a video.
- **Kling 2.6 / v3** (`mode` std/pro/4k):
  - Primer y último fotograma.
  - En 2.6 el audio solo va en 1080p y nunca con último fotograma.
  - En 2.6 el último fotograma exige 1080p.
- **Kling v3 Omni / O1**: referencias con `<<<image_N>>>`, fotogramas con `image_with_roles` y un video `feature` en `video_list`.
- **Kling 3.0 Turbo**: solo primer fotograma.
- **Vidu Q3 Pro / Turbo**: texto, primer fotograma, o primer + último fotograma.
- **Vidu Q3** (`viduq3`): solo referencias, 1–7 imágenes. Se renombró a «Vidu Q3 Referencias».
- **Grok Imagine Video**: 480p/720p. Un video se edita.
- **Pixverse v6**:
  - Una imagen es imagen a video.
  - Primer + último fotograma da 5 u 8 s.
  - 2–7 imágenes van como `img_references`.
  - Un video se extiende con `extend_from_task_id`, solo si salió de Pixverse v6 en APIMart.
- **Gemini Omni 1.1 Flash Ext**: duración 4/6/8/10. Acepta 1 imagen como fotograma, o 1 o 3 como referencias (2 da error).
- **Gemini Omni 1.1 Flash y Flash Preview**: sin campo de duración (clips de 10 s). Un video se edita.

**Precios (Gold, por segundo salvo imágenes):**

| Modelo | Precio |
|---|---|
| Seedance 2.0 | $0,066 / $0,142 / $0,3544 / $0,722 (480p–4K); con video $0,04 / $0,0858 / $0,2157 / $0,4443 sobre entrada + salida |
| Hailuo 2.3 | $0,0488 / $0,072 |
| H3 | $0,0571 / $0,0914; las imágenes después de la quinta cuestan $0,0229 cada una |
| FLUX 3 Video | $0,136 / $0,232 |
| SkyReels V4 Fast | $0,064 / $0,088 / $0,22 |
| HappyHorse | $0,13 / $0,23 |
| Wan 3.0 | $0,0329 / $0,0658 / $0,1315 |
| Wan 2.7 | $0,0664 / $0,1096 |
| Kling 2.6 | $0,0368 / $0,0625; 1080p con audio $0,125 |
| Kling v3 | $0,0672 / $0,0896 / $0,4286; con audio $0,1008 / $0,1344 |
| Kling 3.0 Turbo | $0,1144 / $0,1432 |
| Kling v3 Omni | $0,0672 / $0,0896 / $0,4286; con audio $0,0896 / $0,112 |
| Kling O1 | $0,0672 / $0,0896 |
| Vidu Q3 Pro | $0,056 / $0,12 / $0,128 |
| Vidu Q3 Turbo | $0,032 / $0,048 / $0,056 |
| Vidu Q3 | $0,04 / $0,08 / $0,10 |
| Grok Imagine Video | $0,04 / $0,056 |
| Pixverse v6 | $0,016 / $0,024 / $0,032 / $0,064; con audio $0,024 / $0,032 / $0,04 / $0,08 |
| Gemini Omni 1.1 Flash Ext | por generación según duración: 360p $0,15–0,225; 720p/1080p $0,25–0,40; 4K $0,75–0,90; con video $0,04 / $0,08 / $0,24 por segundo de entrada |
| Gemini Omni 1.1 Flash | $0,0296 / $0,088 / $0,132 / $0,264 |
| Imágenes | GPT Image 2 desde $0,0085; Seedream 4.5 $0,026; Seedream 5.0 Lite $0,028; Qwen 3.0 $0,0206; Grok 2.0 Ext $0,015; Nano Banana 2 $0,0536–0,1208; Nano Banana Pro $0,02–0,03 |

Las filas `-audio` de APIMart se aplican solas con el switch de sonido (`PromptComposer`, `effectiveResolution`).

**Sin verificar o sin modelar:**

- Ninguno de estos builders se probó en vivo.
- La lista en vivo muestra `Omni-Flash-Ext`, pero la documentación exige `gemini-omni-1.1-flash-ext`. Se dejó el de la documentación.
- Imagen 4.0 no tiene página de documentación propia. Usa los campos comunes de imagen.
- No se modelan en el costo estimado:
  - FLUX 3 Video con video ($0,328 / $0,424 por s).
  - Kling Omni/O1 con video ($0,1008 / $0,1344 por s).
  - SkyReels con video de referencia ($0,12 / $0,16 / $0,40 por s).
- Variantes no agregadas:
  - Seedance 2.0 Fast / Mini.
  - Seedance 2.5 Flash.
  - HappyHorse 1.1.
  - Seedream 5.5.
  - Gemini Omni 1.2 Flash.
  - Veo 3.1 Fast/Quality/Lite no oficiales.

### Actualización 2026-12-01: Seed TTS 3.0 (BytePlus) como 4.º motor de clonación

Voice Studio → Clonar voz suma **Seed TTS 3.0 · BytePlus** (`byteplus-seedtts3`) junto a fal Qwen3-TTS, Replicate Qwen3-TTS y ElevenLabs IVC. Va por la API directa de BytePlus, no por un agregador. Documentación: `docs.byteplus.com/en/docs/byteplusvoice` (registro de voz, HTTP streaming, audio tags, idiomas).

**Configuración:** Providers → BytePlus, setting `byteplusApiKey`. La key se crea en la consola de BytePlus (Settings → API Keys) y viaja en la cabecera `X-Api-Key`.

**Clonar** (`POST https://voice.ap-southeast-1.bytepluses.com/api/v3/tts/voice_clone`):

- La referencia se convierte con ffmpeg a WAV mono de 24 kHz y 16 bits. BytePlus no acepta webm ni flac. Un clip de 60 s pesa unos 2,8 MB; el máximo es 10 MB.
- La referencia debe durar entre 10 y 60 s; lo ideal es 14–30 s. El panel y main lo validan.
- Sin ID de consola se crea una voz post-pago: `speaker_id: "custom_speaker_id"` y `custom_speaker_id: "openfield-<12 hex>"`. Ese formato cumple la regex de BytePlus.
- Con un ID de la consola (`S_…`, campo opcional del formulario) se entrena ese espacio. Cada ID admite hasta 15 entrenamientos.
- `language` es el id de idioma de clonación: es 3, en 1, pt 5, fr 7, de 6, it 9, ja 2, ko 8, zh 0, ru 12. «Automático» no se admite, porque el valor por defecto de la API sería chino.
- La transcripción es opcional. Si existe, va en `extra_params.prompt_text`.
- El `speaker_id` devuelto se guarda en `cloned_voices.embedding_url`, igual que el `voice_id` de ElevenLabs.

**Generar** (`POST …/api/v3/text-to-speech/{speaker_id}/streaming`):

- Cuerpo: `{ text, model_id: "dola-seed-tts-3.0", language_code }`. `language_code` es `es`, `en`… o `auto`.
- El estilo opcional va en `voice_settings.instructions: ["Warm and natural"]`.
- La respuesta llega en líneas JSON. Los fragmentos base64 de los eventos `audio` se unen en un mp3; un evento `error` se muestra como error.
- El asset queda con `model_used = dola-seed-tts-3.0`. Contiene «tts», así que el Timeline lo trata como voz para el autoducking.
- En el panel, una voz Seed TTS muestra botones para insertar etiquetas en el cursor y un campo «Estilo».
  - Etiquetas de emoción y forma de hablar: `[whispering]`, `[excited]`, `[sarcastic]`, `[slow]`…
  - Etiquetas de sonido: `[laughs]`, `[sighs]`, `[clears throat]`…
  - Las etiquetas van en inglés y cuentan como caracteres.
- MCP `cloned_voice_generate` acepta `instructions`. `cloned_voice_list` informa `audioTags: true`.

**Costos:**

- $0,02 por 1.000 caracteres (pago por uso, $20 por millón).
- Cada voz post-pago cuesta $2 una sola vez, cobrados en la primera síntesis.
- Al activar BytePlus se reciben 20.000 caracteres y 10 voces gratis.
- Una voz post-pago que solo se registra y no se usa se borra a los 7 días.
- Borrar la voz en Openfield no la borra en BytePlus; se gestiona en su consola.

**Sin verificar:**

- Nada se probó en vivo; solo hay una prueba offline de los cuerpos, el WAV y el parseo del stream.
- No se sabe si las voces de prueba de la cuenta se usan con `custom_speaker_id` o requieren un ID `S_…` de la consola.
- No se sabe si una respuesta de `voice_clone` puede llegar con un estado de entrenamiento distinto de 2/4. Solo se rechaza el 0.
- No se probó `output_format`; se omite y el formato se detecta por los bytes, que por defecto deberían ser mp3.

## HappyWan / Wan 4.0 (Alibaba, 2026-12-07)

HappyWan es Wan 4.0, el modelo que en la Arena de Higgsfield figuraba como «Black Falcon». Genera de 2 a 45 s en 480p, 720p o 1080p, con audio nativo, y acepta hasta 50 imágenes, 10 videos y 10 audios de referencia. Tiene dos niveles: estándar y Prime.

| Proveedor | IDs | $/s 480p / 720p / 1080p | Video de entrada |
|---|---|---|---|
| KIE | `happywan/video`, `happywan/video-prime` (+ `/edit`, `/extend`) | 0,05 / 0,10 / 0,20 · Prime 0,068 / 0,14 / 0,28 | misma tarifa · Prime 0,0408 / 0,084 / 0,168 |
| fal | `alibaba/happy-wan/[prime/]{text-to-video,image-to-video,reference-to-video,edit-video,extend-video}` | igual que KIE, con 50 % de descuento hasta 2026-12-14 00:00 UTC | igual que KIE |
| APIMart | `happywan`, `happywan-prime` (+ `/edit`, `/extend`) | 0,0429 / 0,0857 / 0,1714 · Prime 0,0643 / 0,1286 / 0,2571 | misma tarifa · Prime 0,0386 / 0,0771 / 0,1543, tope 45 s |
| MachGen | `HappyWan`, `HappyWan-Prime` | 0,043 / 0,085 / 0,17 · Prime 0,058 / 0,119 / 0,238 (promoción) | sin documentar |

- Replicate, Higgsfield y Kling AI no lo ofrecen por API al 2026-12-07.
- Los sufijos `/edit` y `/extend` son internos de Openfield: en KIE se traducen a `reference_task_type`, en APIMart a `omni_reference_task_type` con `video_urls`, y en fal son endpoints propios.
- Etiquetas de referencia en el prompt: `Image1`/`Video1`/`Audio1` en KIE, `Image 1` en fal y `图1`/`视频1`/`音频1` en APIMart (Openfield las reescribe).
- El descuento de fal se desactiva solo en la app al llegar la fecha (`HAPPYWAN_FAL_PROMO_ACTIVE`).

**Sin verificar:**

- No se hizo ninguna generación en vivo; solo typecheck y una prueba offline de costos.
- MachGen solo publica el modelo en su página de precios: resoluciones, duraciones, proporciones y modos (T2V/I2V/R2V) se asumieron iguales a los de Alibaba. No se cobra video de entrada en la estimación.
- MachGen lista además Kling-v4, Gemini-Omni-1.2-Flash, MiniMax-H3-MultiMax y Seedance-2.5-Flash solo en precios, sin documentación de parámetros; no se integraron.

## Nano Banana 3 (Google, 2026-12-08)

Genera y edita en 1K, 2K, 4K y 8K, con fondo transparente y hasta 14 imágenes de referencia.

| Proveedor | ID | 1K / 2K / 4K / 8K | Notas |
|---|---|---|---|
| KIE | `nano-banana-3` | $0,02 / $0,03 / $0,045 / $0,09 | Referencias en `image_input`; mismos campos que la 2.1 |
| fal | `google/nano-banana-3` (+ `/edit`) | ≈ $0,040 / $0,059 / $0,133 / $0,40 | Cobra por tokens ($35,294 por millón de tokens de imagen); el precio es una estimación |
| Replicate | `google/nano-banana-3` | ≈ $0,034 / $0,050 / $0,113 / $0,34 | No publica precio; se usa la tarifa de lista de Google |

- APIMart y MachGen no lo ofrecen al 2026-12-09.
- No se exponen todavía fondo transparente, capas SVG, segmentación ni upscale (endpoints propios en fal).
- Sin generaciones en vivo.

## Vidu S3 en tiempo real: modalidad Livestream (2026-12-09)

Vidu S3 (Shengshu) solo está en la API propia de Vidu, así que se agregó Vidu como proveedor (`viduApiKey`, Providers → Vidu) y una página nueva, **Livestream**, con dos modos:

- **Avatar** (`POST /live/s_avatar/realtime`): un personaje creado desde una imagen que conversa por voz. Se le puede escribir e interrumpir. 1,5 créditos/s ≈ $0,45 por minuto.
- **Edición en vivo** (`POST /live/v1/streams`): la cámara transformada según un prompt y hasta 2 imágenes (`<Image1>`, `<Image2>`). El prompt se puede cambiar durante la transmisión. 1 crédito/s ≈ $0,30 por minuto.

**Cómo funciona:**

- El proceso principal crea la sesión con la API key (`src/main/services/vidu/live.ts`). La key nunca llega a la ventana.
- La ventana abre el WebSocket de control con el `client_secret` de la sesión y entra a la sala de video con el SDK web de Alibaba ARTC (`aliyun-rtc-sdk`), el proveedor por defecto de Vidu (`src/renderer/src/lib/vidu-live.ts`).
- Ambos modos mandan `model: "vidu-s3"`; sin ese campo Vidu usa S2.
- La sesión se corta si no recibe señal en 15 s, y también al salir de la página.

**Sin verificar:**

- No se probó con una cuenta real: no hay API key de Vidu configurada. Solo typecheck, compilación y una prueba offline del servicio.
- La documentación da dos formas de cabecera (`Token vda_…` y la key sola). Se usa la documentada para cada modo y se reintenta con la otra ante un 401.
- No se sabe si el SDK de ARTC funciona dentro de Electron empaquetado, ni si ARTC está habilitado para cuentas fuera de China (Vidu responde 503 si no).
- El SDK de ARTC incluye telemetría propia de Alibaba.
- Las sesiones no se guardan en la biblioteca ni se graban todavía. Tampoco hay herramientas MCP ni las versiones offline (archivo de video) de Avatar y Edición.

## Layers: editor por capas sobre Nano Banana 3 (2026-12-09)

Página nueva **Layers** (barra lateral). Un documento es un lienzo con capas apiladas; cada operación
manda imágenes del tamaño del lienzo al modelo y recibe imágenes del mismo encuadre, así las capas
quedan registradas entre sí.

| Función | fal | Replicate | KIE |
|---|---|---|---|
| Generar capa / editar capa con prompt | sí | sí | sí (solo opaco) |
| Capa con fondo transparente | sí (`background: transparent`) | sí (`transparent_background`) | no |
| Editar solo una zona pintada (máscara) | sí (`mask_url`) | no | no |
| Descomponer en capas | nativo (`/layer-decomposition`, 3–6 capas) | compuesto: 1 edición por elemento + 1 para el fondo | no |
| Extraer objetos a capas | nativo (`/segment`, hasta 10) | compuesto: 1 edición por objeto | no |

- Código: `src/main/services/layers/engine.ts` (operaciones por proveedor), `projects.ts` (proyectos en
  `<userData>/layers/<id>/project.json` + un PNG por capa), `src/main/ipc/layers.ts`,
  `src/renderer/src/pages/LayersPage.tsx`, `src/renderer/src/lib/layers-doc.ts`.
- Las operaciones no pasan por la cola de tareas ni crean assets: solo lo que se exporta o se guarda
  en la biblioteca sale del editor.
- Exportación: **PSD con capas** (`ag-psd`: nombre, opacidad y visibilidad por capa), **PDF con capas**
  (`pdf-lib`: una imagen por capa dentro de un grupo de contenido opcional), PNG aplanado y guardar en
  la biblioteca.
- Costos mostrados en la interfaz: estimados por imagen de salida y por tramo 1K/2K/4K (fal y
  Replicate facturan por tokens o no publican precio).
- **Sin probar contra los proveedores reales.** Verificado con `fetch` simulado (cuerpos de las
  peticiones) y con la página corriendo en un navegador con un proveedor falso.
- Pendiente para una segunda etapa: capas SVG (`/svg-layering`), mapas de profundidad
  (`/dense-perception`), reescalado (`/upsample`), texto editable y deshacer global.

## FLUX 3.1 Image (Black Forest Labs, 2026-12-03)

Modelo de generación y edición de imagen de BFL, con dos modos (`quality` y `fast`), hasta 4K
(16,8 MP) y hasta 10 imágenes de referencia sin costo extra. No existe FLUX 3.1 Max, Pro, Flex,
Klein ni Kontext: la familia 3.1 es **FLUX 3.1 Image** (3-dic) y **FLUX 3.1 Video** (9-dic).
Precios y esquemas leídos el 2026-12-10.

| Proveedor | ID | 1K | 2K | 4K | Fuente |
|---|---|---|---|---|---|
| fal, quality | `blackforestlabs/flux-3.1/text-to-image`, `/edit-image` | $0.03 | $0.06 | $0.28 | fal.ai/models/blackforestlabs/flux-3.1/text-to-image |
| fal, fast | `blackforestlabs/flux-3.1/fast/text-to-image`, `/fast/edit-image` | $0.015 | $0.04 | $0.11 | fal.ai/models/blackforestlabs/flux-3.1/fast/text-to-image |
| Replicate, quality | `black-forest-labs/flux-3.1-image` (`mode: quality`) | $0.03 | $0.06 | $0.28 | replicate.com/black-forest-labs/flux-3.1-image |
| Replicate, fast | el mismo modelo con `mode: fast` | $0.015 | $0.04 | $0.11 | replicate.com/black-forest-labs/flux-3.1-image |

- Los dos proveedores cobran el precio de lista de BFL (bfl.ai/pricing), por imagen de salida y
  solo según la resolución. BFL tiene 50% de descuento hasta el 17-dic en su propia API; ni fal ni
  Replicate lo muestran, así que la app usa el precio de lista.
- Tramos de BFL y Replicate: 1K ≈ 1 MP, 1.5K ≈ 2 MP, 2K ≈ 4 MP, 2.5K ≈ 8 MP, 3.5K ≈ 12 MP,
  4K ≈ 16 MP. Los tramos intermedios cuestan $0.042 / $0.13 / $0.203 (quality) y $0.024 / $0.066 /
  $0.089 (fast); la app solo ofrece 1K, 2K y 4K.
- **fal**: `resolution` `1k` / `2k` / `4k`, `aspect_ratio` `auto` + 14 proporciones (21:9 a 1:2),
  `image_urls` (1–10) en los endpoints de edición. Sin `seed`, sin `num_images` y sin máscara.
  Reutiliza el constructor de FLUX 3 (`buildFlux3ImageInput` en `fal-queue.ts`).
- **Replicate**: un solo modelo; con imágenes en `images` (hasta 10) la petición es una edición.
  En la app son dos entradas: «FLUX 3.1» y «FLUX 3.1 Fast»
  (`replicate/black-forest-labs/flux-3.1-image-fast`, mismo modelo con `mode: fast`).
  Constructor `buildFlux31ImageInput` en `replicate-queue.ts`.
- En la app: cuatro entradas en el selector de imagen (FLUX 3.1 y FLUX 3.1 Fast, en fal y en
  Replicate) y dos filas en el comparador de precios.
- **No integrado**: KIE, APIMart y MachGen no listan FLUX 3.1 en sus páginas de modelos, precios
  ni documentación al 2026-12-10 (KIE solo tiene FLUX 3 Klein; APIMart FLUX 3 Image / Klein /
  Video; MachGen solo FLUX.2 Dev).
- **No cableado**: máscara (`mask`), cajas de composición (`bounding_boxes`), `grounding` (solo
  Replicate y BFL), tramos intermedios y tamaños exactos en píxeles.
- **Sin probar en vivo.** No se hizo ninguna generación de pago; los cuerpos de las peticiones
  salen de los esquemas publicados.

## FLUX 3.1 Video (Black Forest Labs, 2026-12-09)

Video de 5–20 s a 24 fps con audio sincronizado, hasta 4K. Integrado solo en **fal**; precios y
esquemas leídos el 2026-12-10 en fal.ai/models/blackforestlabs/flux-3.1/*.

| Endpoint (fal) | 720p | 1080p | 1440p | 4K |
|---|---|---|---|---|
| `blackforestlabs/flux-3.1/text-to-video`, `/image-to-video` | $0.12/s | $0.22/s | $0.28/s | $0.41/s |
| `blackforestlabs/flux-3.1/reference-to-video` | $0.13/s | $0.23/s | $0.30/s | $0.44/s |

- Son los precios de lista del modo `quality` de BFL (bfl.ai/pricing). BFL tiene además un modo
  `fast` ($0.10 / $0.20 / $0.26 / $0.39 por s) y 50% de descuento hasta el 23-dic en su propia
  API; fal no expone ninguno de los dos.
- En la app es una sola entrada, «FLUX 3.1 Video (Fal)», que elige el endpoint según lo adjunto:
  nada → texto a video; un primer fotograma o una sola imagen → imagen a video; varias imágenes,
  un video o un audio → referencias (1–8 en total, citadas en el prompt como «image 1», «video 1»,
  «audio 1»).
- El costo mostrado es el de texto / imagen a video; con referencias fal cobra entre $0.01 y $0.03
  más por segundo (fila de abajo). Las referencias no se cobran aparte.
- Parámetros: `duration` entero 5–20, `resolution` `720p` / `1080p` / `1440p` / `2160p` (la app
  manda `2160p` para 4K), `aspect_ratio` `auto` + 8 proporciones (21:9 a 9:21). No hay último
  fotograma ni opción de video sin audio; la app rechaza la petición si se adjunta un último
  fotograma. Constructor `buildFlux31VideoInput` en `fal-queue.ts`.
- **Otros proveedores (2026-12-10)**: Replicate no lo tiene (`black-forest-labs/flux-3.1-video`
  da 404; solo FLUX 3.1 Image y el video FLUX 3). KIE, APIMart, MachGen y Higgsfield no lo listan
  en sus páginas de modelos ni documentación.
- **Sin probar en vivo.**

## Kandinsky Video SR 2.0 e Image SR 2.0 en fal (2026-12-10)

Dos upscalers nuevos, solo en fal. Reconstruyen detalle y textura manteniendo la composición.

| Modelo | ID | Opciones | Precio |
|---|---|---|---|
| Kandinsky Video SR 2.0 | `kandinsky/video-sr/v2` | ×2 / ×2.25 / ×4 | $0,0003 por megapíxel de salida (ancho × alto × cuadros). Origen 720p: ≈ $0,027 / $0,034 / $0,106 por segundo |
| Kandinsky Image SR 2.0 | `kandinsky/image-sr/v2` | ×4 / ×2 / ×1 (restaurar) | $0,001 por megapíxel de salida, redondeado hacia arriba. Origen 1K: $0,016 / $0,004 / $0,001 |

- El factor se elige en el selector de resolución (`2x`, `2.25x`, `4x`).
- Video: un solo video de origen; fal lo remuestrea a 24 fps y lo recorta a 15 s (361 cuadros). Conserva el audio. También aparece en el botón **Upscale** del detalle de un video.
- Imagen: una imagen de origen; el lado mayor de la salida llega a 8192 px. `creativity` (0 fiel – 8 creativo, 4 por defecto) solo se puede pasar por payload/MCP; no tiene control en la interfaz.
- El costo mostrado es una estimación: depende del tamaño real del origen (un video 1080p cuesta 2,25 veces lo indicado).
- Sin generaciones en vivo.

## Layers: funciones de Nano Banana 3 al estilo del editor de Gemini (2026-12-10)

Tomado del editor de Gemini y de lo que la API de fal expone. Sin probar contra un proveedor real.

- **Plantillas** sobre el compositor (Mini yo, Ensamblaje, Flash directo, Ángulo picado, Contrapicado, Estilo urbano, Sticker, Figura, Infografía, Foto de producto) y **«Crear tu propio estilo»** (se guarda en `localStorage`, clave `layers:templates`). En Nueva se aplican a las fotos adjuntas con «+»; en Editar, a la capa elegida («cambiar estilo»). Lo que se escribe se suma como instrucción. `lib/layers-templates.ts`.
- **Formato de salida** en Nueva: Imagen / GIF / SVG.
  - **GIF**: la API no devuelve animaciones. Se pide una hoja de sprites (4, 9 o 16 fotogramas en cuadrícula) en una sola imagen, se corta y se codifica en local con `gifenc` (máx. 720 px, 4–12 fps). Se exporta, se guarda en la biblioteca o se pasan los fotogramas a capas. Cuesta una imagen.
  - **SVG** (solo fal, `/svg-layering`): archivo con texto editable; la vista previa queda como capa.
- **Extraer marcando en el lienzo** (solo fal): lo pintado se convierte en un recuadro rojo sobre una copia de la capa y se envía como `marked_image_url` a `/segment`.
- **Borrador**: en Editar, «Pintar zona» → «Borrar lo pintado» (edición con máscara y prompt fijo).
- **Color**: selector de color en Editar; recolorea con el hex exacto lo que se escriba (o el sujeto principal).
- **Adaptar a otro formato**: clic en las dimensiones del proyecto; aplana, reencuadra con `aspect_ratio` y abre un proyecto nuevo.
- **Comparar**: mantener pulsado para ver la capa antes del último cambio.
- **Web**: `enable_web_search` en generar/editar (solo fal).

No incluido: propuesta automática de elementos (función de la app de Gemini, sin endpoint), `/upsample` a 4K/8K, `thinking_level`, video desde la imagen.

## Seed Audio 1.5 (ByteDance, 2026-12-10)

Modelo de audio de ByteDance / Seed: voz, efectos y ambiente desde un solo prompt (el texto hablado va
entre comillas), con hasta 6 audios de referencia de 2–30 s para clonar voces. Tiene cuatro modos:
texto a audio, video a audio, doblaje de video a otro idioma y separación en pistas. Salida de hasta
6 minutos. Datos leídos de las páginas oficiales el 2026-12-10. **Nada se probó en vivo**: no se hizo
ninguna llamada a los proveedores.

### Qué proveedor lo tiene

| Proveedor | ¿Lo ofrece? | Cómo se llama | Tipo de API |
|---|---|---|---|
| KIE | Sí | 4 modelos `bytedance/seed-audio-1-5-*` en `POST /api/v1/jobs/createTask` | Cola (tarea + consulta) |
| fal | Sí | 4 endpoints `bytedance/seed-audio-1.5/*` | Cola |
| APIMart | Sí | `seed-audio-1.5` en `POST /v1/audios/generations`, con `task_type` | Cola (`GET /v1/tasks/{id}`) |
| BytePlus ModelArk | Sí | `dola-seed-audio-1-5-261128` en `POST /api/v3/contents/generations` | Síncrona (el doblaje tarda unos 10 min) |
| Replicate | No | La página del modelo da 404 | — |
| MachGen | No | No aparece en su lista de modelos ni en su documentación | — |

Volcengine (China) lo publica como `doubao-seed-audio-1-5-261128`; no se integró porque la app no
tiene ese proveedor.

### Precio de lista (USD por minuto de audio generado)

| Modo | KIE | fal | APIMart (Gold) | BytePlus |
|---|---|---|---|---|
| Texto a audio (con o sin audios / imagen de referencia) | $0,135 (0,45 cr/s) | $0,15 | $0,15 | $0,15 |
| Video a audio (video + prompt → pista de audio) | $0,81 (2,7 cr/s) | $0,60 | $0,90 | $0,90 |
| Doblaje de video a otro idioma | $0,54 (1,8 cr/s) | $0,90 | $0,60 | $0,60 |
| Separación en pistas | $0,045 en total (9 cr/min sumando las pistas) | $0,05 por pista | $0,05 por pista | $0,05 por pista |

- KIE es el más barato en texto a audio y en doblaje; fal, en video a audio.
- fal cobra el video a audio sobre el más largo entre el video y el audio.
- Los nombres de los modos se cruzan entre proveedores: el «video-dubbing» de fal es video + prompt →
  audio (el «video-to-audio» de KIE), y el «video-translation» de fal es el doblaje a otro idioma (el
  «video-dubbing» de KIE).

### IDs y parámetros

**KIE** (`src/main/services/kie/seed-audio.ts`, `kie/endpoints/audio.ts`). Cada modelo rechaza con 422
los campos de los otros, así que el constructor manda solo los suyos.

| Modelo | Campos |
|---|---|
| `bytedance/seed-audio-1-5-text-to-audio` | `prompt` (obligatorio), `reference_audio_urls` (≤ 6) o `reference_image_url`, `output_format` mp3 / wav |
| `bytedance/seed-audio-1-5-video-to-audio` | `video_url` y `prompt` (obligatorios), `reference_audio_urls`, `output_format` |
| `bytedance/seed-audio-1-5-video-dubbing` | `video_url`, `target_language` (30 idiomas), `output_format`. Sin prompt |
| `bytedance/seed-audio-1-5-audio-separation` | `audio_url`, `prompt` opcional, `output_format`. Devuelve una URL por pista (`resultUrls`) y su tipo en `resultObject.layers_data` |

KIE no expone velocidad, volumen ni tono. Los enlaces de resultado duran 14 días.

**fal** (`fal/catalog.ts`, `buildSeedAudioInput` en `fal-queue.ts`).

| Endpoint | Campos |
|---|---|
| `bytedance/seed-audio-1.5/text-to-audio` | `prompt` (≤ 10 000 caracteres), `audio_urls` (≤ 6, wav/mp3, 2–30 s, ≤ 15 MB) o `image_url`, `output_format` wav / mp3 / pcm / ogg_opus, `sample_rate`, `speed` 0,5–2, `volume` 0,5–2, `pitch` −12..12 |
| `bytedance/seed-audio-1.5/video-dubbing` | `video_url` y `prompt`, `audio_urls`, mismos controles. Devuelve solo audio |
| `bytedance/seed-audio-1.5/video-translation` | `video_url`, `target_language`, `subtitle_url`, `glossaries`, `dialogue_enhancement`. Devuelve video doblado, audio y subtítulos |
| `bytedance/seed-audio-1.5/stem-separation` | `audio_url`, `prompt` opcional. Devuelve `stems[]` con audio, tipo y descripción |

**APIMart** (`apimart/catalog.ts`, constructor `seed-audio` en `apimart-queue.ts`): un solo modelo,
`seed-audio-1.5`, con `task_type` `generate` / `separate` / `dubbing`; `prompt`, `audio_urls`,
`image_urls`, `video_urls`, `output_format`, `audio_config` (`sample_rate`, `speech_rate` −50..100,
`pitch_rate` −12..12), `dubbing_config` (`target_language`, `glossaries`, `dialogue_enhancement`) e
`include: ["video_url"]` para recibir el video doblado. En el prompt las voces de referencia se
nombran `@音频1`, `@音频2`…; la app convierte «Audio 1» a esa forma.

**BytePlus ModelArk** (`src/main/services/byteplus-seed-audio.ts`): cuerpo con `content[]`
(`text`; `audio_url` con rol `reference_audio` o `separate_audio`; `video_url` con rol
`reference_video` o `dubbing_video`), `output_format`, `audio_config`, `dubbing_config`, `include`.
Respuesta `content.audios[]`, `content.video_url`, `usage.duration_ms`. Usa una API key de ModelArk,
distinta de la de BytePlus Voice (Seed TTS 3.0): proveedor nuevo **BytePlus ModelArk** en Providers
(ajuste `byteplusArkApiKey`). Las URL de salida duran 24 horas; la app descarga el resultado al
recibirlo.

Idiomas de doblaje (30): lista `SEED_AUDIO_LANGUAGES` en `kie/seed-audio.ts`; `es` y `pt` se
convierten a `es-ES` y `pt-BR`.

### Dónde aparece en la app

- **Voice Studio**: «Seed Audio 1.5» en los motores KIE, fal, APIMart y BytePlus ModelArk (los dos
  últimos son motores nuevos de la lista). Solo el modo texto a audio. El chip de voz pasa a ser
  «referencias» (hasta 6 audios de la biblioteca), los ajustes suman formato MP3 / WAV y junto al
  contador de caracteres sale el costo estimado. La estimación parte del largo del texto, así que es
  aproximada: se cobra por la duración real del audio.
- **Comparador de precios**: pestaña nueva **Audio** con la familia Seed Audio 1.5 (precio por minuto).
- **MCP**: herramienta nueva `seed_audio_generate` con los cuatro modos y los cuatro proveedores;
  `estimate_only: true` devuelve tarifa y costo estimado sin generar. Los modos de video, doblaje y
  separación solo están aquí; no tienen interfaz. `sample_rate` (8000–48000 Hz) fija la frecuencia
  de muestreo de la salida en fal, APIMart y BytePlus; KIE no tiene ese campo y lo ignora.
- Cada pista de una separación y el video doblado entran a la biblioteca como assets aparte.

### Supuestos y límites

- **APIMart**: la documentación se leyó a través de un resumen automático, así que los nombres de
  campo pueden diferir en algún detalle. `speech_rate` se calcula como `(velocidad − 1) × 100`; la
  documentación da el rango, no la fórmula.
- **BytePlus**: la forma del ítem de imagen (`image_url` con rol `reference_image`) y el envío de
  audio e imagen como data URI en base64 son supuestos; la documentación nombra el rol pero no
  muestra el ítem. El video solo se acepta como URL pública https. Misma fórmula de `speech_rate`.
- **fal, separación**: `llms.txt` dice $0,05 por minuto por cada pista devuelta; la página del modelo
  omite «por pista». El catálogo usa $0,0025/s, que equivale a las 3 pistas habituales.
- **KIE**: los archivos locales se suben antes con el cargador de KIE; no se verificó su límite de
  tamaño para videos largos.
- No integrado: voces propias registradas (`/v1/audios/voices` en APIMart, `/api/v3/files` en
  BytePlus), subtítulos del doblaje como asset, glosarios en la interfaz.
- El autoducking del Timeline no reconoce estos audios como voz por su id de modelo (pueden ser
  efectos o ambiente); hay que marcar el clip como voz a mano.
- La tabla P3 de fal de más arriba menciona «Seed Audio 1.0» (`bytedance/seed-audio-1.0`): es el
  modelo anterior y sigue sin integrar.

## Kling 4.5 Preview (Kuaishou, 2026-12-14)

Modelo de video nuevo de Kling: clips de 3 a 45 s y un «Draft Mode» a 480p que luego se convierte a
1080p. Revisado el 14-dic-2026 en la documentación de cada proveedor.

| Proveedor | Estado | Detalle |
|---|---|---|
| fal | **Integrado** | `kling/v4.5-preview/text-to-video`, `kling/v4.5-preview/image-to-video` |
| APIMart | No integrado | `apimart.ai/model/kling-4-5` sigue en «Coming soon»: id `kling-4-5`, sin precio ni página de documentación |
| Kling AI (API oficial) | No está | La documentación solo lista Kling 4.0, 4.0 Flash, 3.0 / 3.0 Omni e Image 4.0 |
| KIE, Replicate, MachGen | No está | Las URL candidatas dan 404 y no aparece en sus catálogos |
| BytePlus | No encontrado | No aloja modelos Kling (la tabla del catálogo no se leyó completa) |

### fal (de `llms.txt` de cada endpoint)

- **Precio de lista**: $0,197/s a 1080p y $0,049/s a 480p (Draft Mode), igual en texto e imagen a
  video. Ejemplo de fal: 5 s a 1080p = $0,985.
- **Texto a video** (`kling/v4.5-preview/text-to-video`): `prompt` (obligatorio), `duration` 3–45
  (por defecto 10), `resolution` `480p` / `1080p` (por defecto 1080p), `aspect_ratio` `auto`, `16:9`,
  `9:16`, `1:1`, `4:3`, `3:4`, `21:9` (por defecto 16:9), `enable_safety_checker`.
- **Imagen a video** (`kling/v4.5-preview/image-to-video`): `start_image_url`, `end_image_url` (uno,
  otro o ambos), `prompt` opcional (cita los frames como `@image_1` y `@image_2`), `duration`,
  `resolution`. No tiene `aspect_ratio`. Imágenes de al menos 300 px por lado, hasta 30 MB, proporción
  entre 2:5 y 5:2.
- **Respuesta**: `video.url`; en borradores a 480p también `draft_id` y `draft_expires_at`.
- El esquema no tiene parámetro de audio ni de referencias.

### Dónde aparece en la app

- **Video**: «Kling 4.5 Preview (Fal)», 1080p o 480p, 3–45 s. Con primer o último fotograma, o con
  una imagen, va a imagen a video; sin imágenes, a texto a video.
- **Comparador de precios**: familia «Kling 4.5 Preview» (por ahora solo fal).
- **MCP**: los dos ids quedan disponibles por el catálogo de fal.

### Supuestos y límites

- **Sin probar en vivo**: no se hizo ninguna llamada a fal.
- **No integrado**: `kling/v4.5-preview/draft-to-video` (convierte un borrador de 480p a 1080p por
  $0,197/s, hasta 14 días después, a partir del `draft_id`). La app no guarda el `draft_id`, así que
  un borrador a 480p sirve de prueba barata pero hay que volver a generar a 1080p.
- El interruptor de sonido del compositor no cambia nada en este modelo: fal no expone el parámetro y
  el precio es el mismo. Que el video traiga audio nativo es un **supuesto** (lo dicen páginas de
  terceros, no el esquema de fal).
- `duration: null` (duración deducida del prompt) no se usa: siempre se envía un número.
- Con dos o más imágenes sueltas solo se usa la primera como fotograma inicial.
- APIMart: cuando publique precio y documentación, la ficha previa apunta a los mismos parámetros
  que `kling-v4`.

## Nano Banana 3 en KIE: escalado, segmentación, capas, máscara y video (2026-12-14)

KIE sumó tres modelos nuevos de Nano Banana 3 y campos nuevos en `nano-banana-3`. Datos leídos el
14-dic-2026 en `docs.kie.ai/market/google/*` y `kie.ai/nano-banana-3`. Las páginas en inglés de
upscale y segment estaban vacías: sus parámetros salen de la versión en chino de la documentación
(`docs.kie.ai/cn/...`, los nombres de campo están en inglés).

| Modelo (`model` en `createTask`) | Entrada | Salida |
|---|---|---|
| `nano-banana-3` | `prompt`, `image_input` (≤ 14), `aspect_ratio`, `resolution` 1K–8K, **nuevos:** `background` auto/transparent/opaque, `mask_url`, `video_url`, `output_format` auto/png/jpeg/jpg/webp | 1 imagen |
| `nano-banana-3-upscale` | `image_url` (PNG/JPEG ≤ 50 MB, ≤ 8192×8192 px en total, proporción 1:8–8:1), `resolution` 2K/4K/8K, `output_format` auto/jpeg/png/webp. Sin prompt | 1 imagen, misma composición y proporción |
| `nano-banana-3-segment` | `image_url`, `objects` (1–6, ≤ 200 caracteres c/u) y/o `marked_image_url` (copia con el objeto marcado en rojo), `placement` original/centered, `resolution` 1K–8K, `prompt` ≤ 500 | un PNG transparente por objeto, en orden |
| `nano-banana-3-layer-decomposition` | `image_url`, `num_layers` 3–6 (incluye el fondo) o `layer_prompts` (3–6, fondo primero), `aspect_ratio`, `resolution`, `prompt` ≤ 2000 | fondo + una capa transparente por elemento, en su posición |

Todos devuelven las URL en `resultJson.resultUrls`.

- **Máscara**: PNG del tamaño de la primera imagen; lo blanco se edita. Exige `aspect_ratio: auto`,
  deja 13 imágenes de referencia y no se combina con `background` ni con `video_url`.
- **Video de referencia**: enlace público de YouTube o URL de MP4/MOV/WebM (≤ 100 MB, ≤ 10 min).
  No se combina con la máscara.
- **No existe** en KIE: SVG por capas ni búsqueda web.

### Precios

La tarjeta de `kie.ai/nano-banana-3` da 4 / 6 / 9 / 18 créditos ($0,02 / $0,03 / $0,045 / $0,09) por
imagen a 1K / 2K / 4K / 8K. La documentación de upscale, segment y layer-decomposition solo dice que se
cobra «por resolución», «por imagen de salida» y «por capa» y remite a `kie.ai/pricing`.

| Operación | 1K | 2K | 4K | 8K |
|---|---|---|---|---|
| Generar / editar (incluye máscara, video y formato, sin recargo) | $0,02 | $0,03 | $0,045 | $0,09 |
| Escalar (por imagen) | — | $0,03 | $0,045 | $0,09 |
| Segmentar (por recorte devuelto) | $0,02 | $0,03 | $0,045 | $0,09 |
| Descomponer (por capa devuelta, fondo incluido) | $0,02 | $0,03 | $0,045 | $0,09 |

**Supuesto**: que la tarjeta general valga para escalar, segmentar y descomponer (coincide con el
anuncio de KIE, pero no está en la documentación).

### Dónde aparece en la app

- **Canvas** (motor `src/main/services/layers/engine.ts`, sección vigente; `LayersPage` ya no existe):
  KIE pasa a tener transparencia (`background: transparent`), edición con máscara (Pintar zona),
  extracción nativa (hasta 6 objetos, o marcando en el lienzo; `placement: original`) y descomposición
  nativa en 3–6 capas. Sigue sin SVG ni búsqueda web.
- **Escalar** (operación nueva `upscale` del motor), en el menú contextual de una capa: 2K / 4K / 8K con
  su costo. Proveedores: KIE (`nano-banana-3-upscale`) y fal (`google/nano-banana-3/upsample`,
  `image_urls`, `resolution`, `output_format`). Replicate no la tiene. A 2K y 4K el resultado reemplaza
  la capa y el viewport crece a ese tamaño (las demás capas se reescalan; el texto se redibuja). A 8K
  la imagen supera el máximo de un viewport (4096 px) y se guarda en la biblioteca a tamaño completo.
- **Playground de imagen**: modelo nuevo «Nano Banana 3 Upscale» (KIE): se adjunta una imagen, se elige
  2K / 4K / 8K y no hace falta prompt.
- **MCP**: `mask_asset_id` funciona también con `nano-banana-3`; `extra_params` acepta `outputFormat`,
  `background` y `videoUrl` para `nano-banana-3`, y `outputFormat` para el escalado.
- Catálogo de costos (`kie/models.ts`): entradas para upscale, segment y layer-decomposition.

### Supuestos, pendientes y sin probar

- **Sin probar en vivo**: no se hizo ninguna llamada a KIE ni a fal.
- fal no publica precio para `/upsample` (cobra por tokens; el único dato es un `cost` de ejemplo sin
  resolución): se estima igual que generar a ese tramo ($0,059 / $0,133 / $0,40).
- Formato del fondo en la descomposición: la documentación dice PNG, la página de marketing «normalmente
  JPEG». La app lee el tipo de la respuesta.
- **Pendiente**: referencia de video y formato de salida en la interfaz del Playground. El compositor
  solo acepta video en modelos de video (`supportsVideoRef`) y `video_url` necesita una URL pública
  (no un archivo local); por ahora solo por MCP. La máscara tampoco tiene control en el Playground
  para Nano Banana 3 (sí en Canvas y por MCP).
- No se añadió fila al comparador de precios: el escalado de Nano Banana 3 solo está en el catálogo
  general de KIE.

## PixVerse V7 (AIsphere, 2026-12-15)

Video continuo de 3 a 60 s desde texto, una imagen o referencias mixtas (hasta 30 imágenes, 5 videos y
5 audios), con audio nativo opcional, de 480p a 2K y 8 relaciones de aspecto. Revisado el 15-dic-2026
en la documentación y la página de precios de cada proveedor.

| Proveedor | Estado | Ids | $/s 480p / 720p / 1080p / 2K |
|---|---|---|---|
| fal | **Integrado** | `pixverse/v7/text-to-video`, `pixverse/v7/image-to-video`, `pixverse/v7/reference-to-video` | 0,03552 / 0,07104 / 0,14208 / 0,2664 |
| KIE | **Integrado** | `pixverse-v7/text-to-video`, `pixverse-v7/image-to-video`, `pixverse-v7/reference-to-video` | 0,036 / 0,071 / 0,142 / 0,267 (7,2 / 14,2 / 28,4 / 53,4 créditos) |
| APIMart | **Integrado** | `pixverse-v7` (un solo modelo; el modo sale de los medios enviados) | 0,0288 / 0,0568 / 0,1136 / 0,2136 (precio «Oro» actual; lista 0,036 / 0,071 / 0,142 / 0,267) |
| Replicate | **Integrado** | `pixverse/pixverse-v7` | 0,03556 / 0,07112 / 0,14223 / 0,26667 |
| MachGen | No está | Su catálogo solo tiene `Pixverse-V6` y `Pixverse-C1` | |
| BytePlus | No está | ModelArk no lista PixVerse (la tabla del catálogo no se leyó completa) | |

En los cuatro proveedores el audio generado no cuesta más. A 1080p, 30 s salen a $4,26 en fal, KIE y
Replicate, y a $3,41 en APIMart. La nota del anuncio daba $1,54, pero ningún proveedor publica ese
precio.

### Parámetros (de los esquemas oficiales)

- **Comunes**: `prompt`; duración 3–60 s (Replicate acepta 1–60); resolución `480p`, `720p`, `1080p`,
  `2k` (KIE y Replicate la llaman `quality`); relación `16:9`, `4:3`, `3:2`, `21:9`, `1:1`, `9:16`,
  `3:4`, `2:3`, más `auto` solo con referencias (fal, APIMart, Replicate); audio con
  `generate_audio_switch` (fal, KIE, Replicate) o `audio` (APIMart), apagado por defecto salvo en KIE.
- **Imagen a video**: una sola imagen (fal `image_url`, KIE y APIMart `image_urls: [url]`,
  Replicate `image`). El video sigue la proporción de la imagen. No hay último fotograma.
- **Referencias (Fusion)**: fal y KIE `image_references[{image_url, ref_name}]`,
  `video_references[{video_url, ref_name}]` y `audio_references[{audio_url, ref_name}]`. APIMart usa
  los mismos arreglos con `{url, ref_name}`. Replicate usa `reference_images`, `reference_videos` y
  `reference_audios` (listas de URL citadas como `@image1`, `@video1`, `@audio1` por orden). Se
  necesita al menos una imagen o un video. Cada video o audio dura de 3 a 30 s, con 30 s en total por
  tipo. El prompt cita cada referencia como `@nombre` seguido de un espacio.
- **Respuesta**: fal `video.url`; KIE `resultJson.resultUrls` por la consulta unificada (enlaces
  válidos 14 días); APIMart `data.result.videos[0].url[0]` (72 h); Replicate una URL.
- **Cobro con videos de referencia**: fal y KIE suman los segundos de los videos de referencia a la
  salida y redondean al segundo; KIE cobra como máximo 90 s. Replicate cobra solo los segundos de
  salida. APIMart no lo aclara.

### Dónde aparece en la app

- **Video**: «PixVerse V7» (KIE), «PixVerse V7 (Fal)», «PixVerse V7 (APIMart)» y «PixVerse V7
  (Replicate)». Duración de 3 a 60 s y resoluciones de 480p a 2K, con el interruptor de sonido
  encendido por defecto (el audio es gratis).
- **Ruteo por entrada (igual en los cuatro)**: cualquier imagen, video o audio adjunto va a
  referencias. Si además hay primer fotograma, entra como `image1`. Solo con primer fotograma se usa
  imagen a video; sin medios, texto a video. Las referencias se nombran `image1…`, `video1…` y
  `audio1…` en el orden en que se adjuntan, así que los chips `@image1` del compositor coinciden
  con ellas. `src/main/services/pixverse-v7.ts` normaliza `@image_1` → `@image1 `.
- **Costo**: tabla por resolución. En fal y KIE, los segundos de los videos de referencia se suman
  a los de salida.
- **Comparador de precios**: familia «PixVerse V7» con los cuatro proveedores.
- **MCP**: los ids quedan disponibles por los catálogos de cada proveedor.

### Supuestos y límites

- **Sin probar en vivo**: no se hizo ninguna llamada a ningún proveedor.
- **Último fotograma**: ningún proveedor lo admite. Si se pone uno, la cola lo rechaza con un
  mensaje en vez de ignorarlo.
- **KIE con referencias**: `auto` no figura entre sus relaciones de aspecto, así que se envía la
  elegida y, si es `auto`, 16:9 (**supuesto**).
- **APIMart**: se usa el precio «Oro» que muestra la página (−20 % sobre la lista). Que no cobre los
  videos de referencia es un **supuesto**. Los videos y audios de referencia deben ser URL públicas
  o subirse con su API, como en los demás modelos de APIMart.
- **Replicate**: su README menciona aún 360p–1080p y 5–15 s, pero su esquema de API (que es lo que
  se usa) ya trae 480p–2K y 1–60 s. `generate_multi_clip_switch` y `last_frame_image` del README no
  están en el esquema y no se envían.
- **No integrado**: semilla (APIMart no la acepta), `enable_safety_checker` / `nsfw_check` (se usan
  los valores por defecto).
- Los cambios tocan el proceso principal: hay que relanzar la app para verlos.

## Muse Video 2 (Meta, 2026-12-16)

Video de 4 a 30 s con audio nativo (diálogo, efectos y música), siempre a 720p, en 6 relaciones de
aspecto. Además de texto, imagen y referencias, edita videos por instrucción y los continúa.
Revisado el 19-dic-2026 en los esquemas OpenAPI y las páginas de precio de fal.

| Proveedor | Estado | Ids | $/s 720p |
|---|---|---|---|
| fal | **Integrado** | `meta/muse-video-2/text-to-video`, `…/image-to-video`, `…/reference-to-video`, `…/video-to-video`, `…/continue-video` | 0,08 (editar y continuar suman 0,08 por segundo de video de entrada) |
| KIE | **Integrado** (19-dic) | `muse/video-2-0`, `muse/video-2-0/extend` | 0,03 (6 créditos) |
| MachGen | **Integrado** (19-dic) | `Muse-Video-2.0` (texto y referencias) | 0,04 de lanzamiento; 0,08 de lista, sin fecha de término publicada |
| APIMart | **Integrado** (19-dic) | `muse-video-2-ext`, con `/edit` y `/extend` | 0,012 (nivel Oro). Es un canal «Ext», no el oficial de Meta: conviene comparar calidad antes de usarlo en una entrega |
| Replicate | No está | Sin resultados al 19-dic-2026 | |
| Fuera de Openfield | | API de Meta (`muse-video-2.0`), Runway, OpenRouter, Vercel AI Gateway | 0,08 |

Un clip de 30 s sale a $2,40 en fal, $1,20 en MachGen y $0,90 en KIE. Los $0,04/s del anuncio
que circuló en redes coinciden con la promoción de MachGen. fal muestra un cartel «50% off Until
Jan 1» sin aclarar si los $0,08 ya lo incluyen.

### Parámetros (del esquema OpenAPI de fal)

- **Comunes**: `prompt` (obligatorio, hasta 32 000 caracteres); `duration` entero de 4 a 30 (5 por
  defecto); `resolution` solo `720p`; `aspect_ratio` `16:9`, `9:16`, `1:1`, `4:3`, `3:4`, `21:9`.
  No hay semilla, prompt negativo ni interruptor de audio: el audio sale siempre.
- **Imagen a video**: `image_url` como primer fotograma. No hay último fotograma. Sin
  `aspect_ratio` se usa la relación más cercana a la imagen.
- **Referencias**: `reference_image_urls` (hasta 20) y `reference_audio_urls` (hasta 5; se usan los
  primeros 30 s de cada uno). No acepta videos, aunque la descripción del prompt los mencione.
- **Editar (`video-to-video`)**: `video_urls` (1 a 5, mínimo 4 s cada uno, 30 s en total), más las
  mismas referencias de imagen y audio.
- **Continuar (`continue-video`)**: `video_url` (uno, mínimo 4 s; se envían sus últimos 30 s). La
  salida trae solo el clip nuevo.
- **Citas en el prompt**: `@Image1`, `@Video1`, `@Audio1`, en el orden en que se envían.
- **Respuesta**: `video.url`.

### Dónde aparece en la app

- **Video**: «Muse Video 2 (Fal)», «Muse Video 2 Edit (Fal)» y «Muse Video 2 Extend (Fal)», de 4 a
  30 s, solo 720p.
- **Ruteo por entrada**: cualquier imagen o audio adjunto va a referencias, y un primer fotograma
  se suma como última imagen para no correr la numeración de los chips `@Image1`. Solo con primer
  fotograma se usa imagen a video; sin medios, texto a video.
- **Costo**: $0,08 por segundo; en Edit y Extend se suman los segundos del video de entrada.
- **Otros proveedores**: «Muse Video 2» y «Muse Video 2 Extend» (KIE), «Muse Video 2 (MachGen)» y
  «Muse Video 2 Ext (APIMart)» con su variante Edit. En KIE y MachGen todo adjunto es referencia y
  el primer fotograma se suma como última imagen; no hay último fotograma. KIE y MachGen aceptan
  además hasta 5 videos de referencia (30 s en total). En APIMart el interruptor FF/LF sí envía
  primer y último fotograma, con 10 adjuntos como máximo.
- **Comparador de precios**: familia «Muse Video 2», con fal, KIE, MachGen y APIMart.
- **MCP**: los ids quedan disponibles por el catálogo de fal.

### Supuestos y límites

- **Sin probar en vivo**: no se hizo ninguna llamada a ningún proveedor.
- **KIE**: no está documentado si cobra los segundos de los videos de referencia; la app no los suma.
- **Modo borrador**: no existe en ningún proveedor (ni draft, preview, fast o lite). Para probar barato solo queda
  acortar la duración.
- **Solo 720p**: para entregar a 1080p o 4K hay que escalar después (Topaz).
- **Precio**: se cargó $0,08/s. Si el 50 % de descuento hasta el 1 de enero se aplica sobre eso,
  el costo mostrado queda al doble del real hasta esa fecha.
- **Último fotograma**: la cola lo rechaza con un mensaje en vez de ignorarlo.
- **Sonido**: no hay interruptor en la app porque la API no lo tiene.
- **Restricción de Meta**: su API directa no atiende a Illinois ni Texas; no se verificó si fal
  aplica algún límite regional.
- Los cambios tocan el proceso principal: hay que relanzar la app para verlos.

## Seedance 2.6 (ByteDance, 2026-12-16)

Sucesor de Seedance 2.5, anunciado el 16-dic-2026 en la conferencia FORCE de Volcano Engine junto a
una versión Flash. Según APIMart mejora la estabilidad del movimiento, la consistencia de
personajes entre estilos, el seguimiento de indicaciones de cámara, la lectura de referencias
mixtas y la edición y extensión de video. Revisado el 19-dic-2026 en
docs.apimart.ai/en/api-reference/videos/seedance-2-6/generation y apimart.ai/model/doubao-seedance-2-6.

| Proveedor | Estado | Ids | $/s 720p / 1080p / 4K |
|---|---|---|---|
| APIMart | **Integrado** | `seedance-2-6` (el id con punto, `seedance-2.6`, responde «Model not found») | 0,2527 / 0,6221 / 1,0109; con video de referencia 0,1512 / 0,3742 / 0,6221 sobre (referencia + salida) |
| fal | **Integrado** (19-dic) | `bytedance/seedance-2.6/text-to-video`, `…/image-to-video`, `…/reference-to-video` | ≈ 0,488 / 1,205 / 1,944 a 16:9 (se cobra por tokens); con video de referencia ≈ 0,294 / 0,719 / 1,205 sobre (referencia + salida) |
| Replicate | **Integrado** (19-dic) | `bytedance/seedance-2.6` (720p y 4K, sin 1080p) y `bytedance/seedance-2.6-flash` (720p y 1080p) | 2.6: 0,2527 / — / 1,22. Flash: 0,1015 / 0,2041. Con video de referencia la salida completa pasa a 1,0584 / 5,08 (2.6) y 0,4234 / 0,8506 (Flash); los segundos de entrada no se cobran |
| APIMart Flash | **Integrado** (26-dic) | `seedance-2-6-flash` (480p, 720p y 1080p, sin 4K) | 480p: 0,0399. 720p / 1080p: 0,0812 / 0,1633. Con video de referencia 0,0246 / 0,0484 / 0,0972 sobre (referencia + salida). Hasta 10 imágenes, 5 videos y 5 audios |
| KIE, MachGen | No está | Sin resultados al 19-dic-2026 | |

Es un 17 % más caro que Seedance 2.5 en APIMart (0,216 / 0,5346 / 0,8609). Un clip de 10 s sin
referencias sale a unos $2,53 a 720p, $6,22 a 1080p y $10,11 a 4K.

### Diferencias con Seedance 2.5 en APIMart

- **Sin modo borrador**: `draft` y `draft_task_id` responden 400 («draft mode is not supported for
  seedance-2-6 yet»). Para trabajar borrador → final hay que seguir en Seedance 2.5.
- **Sin 480p**: solo `720p`, `1080p` y `4k`.
- **Lo demás es igual**: mismo endpoint y clave, 4–30 s, mismas relaciones de aspecto, hasta 30
  imágenes, 10 videos y 10 audios (30 s en total por tipo), `image_with_roles` para primer y último
  fotograma, `omni_reference_task_type` para editar y extender, y citas `@图片1` / `@视频1` / `@音频1`.

### Dónde aparece en la app

- **Video**: «Seedance 2.6 (APIMart)», con las resoluciones 720p, 1080p y 4K y sin la opción
  «Draft 480p». Usa el mismo constructor que Seedance 2.5 (`builder: 'seedance-2.5'`), que corta el
  borrador con un mensaje y nunca envía 480p cuando el modelo es `seedance-2-6`.
- **Ruteo**: igual que 2.5. Las imágenes adjuntas son referencias, el interruptor FF/LF envía
  primer y último fotograma (fuerza `adaptive`), y «Extender» usa `apimart/seedance-2-6/extend`.
- **fal**: «Seedance 2.6 (Fal)», con el mismo ruteo que Seedance 2.5 (Fal): FF/LF a imagen a
  video, cualquier referencia a `reference-to-video`, y si no, texto.
- **Replicate**: «Seedance 2.6 (Replicate)» y «Seedance 2.6 Flash (Replicate)». En la app los ids
  llevan el prefijo `replicate/` para que no los capture otra regla de `bytedance/`.
- **APIMart Flash**: «Seedance 2.6 Flash (APIMart)», con el mismo constructor y ruteo que 2.6. Es la
  única versión de 2.6 con 480p.
- **Comparador de precios**: familia «Seedance 2.6», con APIMart, fal y Replicate. APIMart es el
  más barato a 1080p y 4K; en Replicate un video de referencia cuadruplica la tarifa.
- **Modo borrador**: no existe en ningún proveedor. Flash es solo la variante barata, sin paso de
  borrador a final.

### Supuestos y límites

- **Sin probar en vivo**: no se hizo ninguna llamada.
- **Precios**: son los de la página comercial (nivel «Oro», igual a la lista), que APIMart
  describe como precarga estimada; el cobro final se liquida por tokens de salida.
- **No integrado**: `web_search`, `return_last_frame`, `watermark`, `nsfw_check` y `output_format`
  fuera de edición (se usan los valores por defecto), igual que en 2.5.
- **Rostros reales**: APIMart pide subirlos antes a su biblioteca de assets (`asset://`), que
  comparte con Seedance 2.5.
- Los cambios tocan el proceso principal: hay que relanzar la app para verlos.

## Lote del 19-dic-2026: lanzamientos de la semana

Revisión de los catálogos de fal, KIE, APIMart, Replicate y MachGen al 19-dic-2026. Además de
sumar proveedores a Muse Video 2 y Seedance 2.6 (ver sus secciones), entraron estos modelos.
Ninguno se probó en vivo.

| Modelo | Proveedor | Ids | Precio | Modo borrador |
|---|---|---|---|---|
| Kling 4.5 Preview | KIE | `kling-4.5-preview/text-to-video`, `…/image-to-video` | $0,044/s 480p, $0,177/s 1080p | No: 480p es solo la resolución barata |
| Kling 4.5 Preview | APIMart | `kling-v4.5-preview` | $0,0529 / $0,1985 (Oro) | No |
| Kling 4.5 Preview | Replicate | `kwaivgi/kling-v4.5-preview` | $0,049 / $0,197 | No |
| Kling 4.5 Preview | MachGen | `Kling-v4.5-preview` | $0,049 / $0,197 | **Sí**: «Draft 480p» y luego el final 1080p desde el asset |
| FLUX 3.1 Video Fast | fal | `blackforestlabs/flux-3.1/fast/text-to-video`, `…/image-to-video`, `…/reference-to-video` | $0,10 / 0,20 / 0,26 / 0,39 por s (720p a 4K); referencias $0,11 / 0,21 / 0,28 / 0,42 | Es el nivel rápido de FLUX 3.1 Video; no hay paso borrador → final |
| MAGI-2 | fal | `sand-ai/magi-2/text-to-video`, `…/image-to-video`, `…/reference-to-video` | $0,10/s, siempre 1080p | No |
| Muse Image 2 | fal | `meta/muse-image-2`, `meta/muse-image-2/edit` | $0,01 por imagen | No aplica |
| Muse Image 2 | MachGen | `Muse-Image-2.0` | $0,005 por imagen | No aplica |
| Gemini 3.8 Flash TTS | fal | `google/gemini-3.8-flash-tts` | $0,045 por 1 000 caracteres | No aplica |

### Notas por modelo

- **Kling 4.5 Preview**: 3 a 45 s, audio siempre activo, primer fotograma con último opcional o
  texto; sin referencias. En MachGen el borrador se cobra a la tarifa de 480p y MachGen lo guarda
  14 días; el botón «Generar final 1080p» del asset reutiliza el borrador (`draft_source_task_id`).
  fal también tiene borrador → final (`kling/v4.5-preview/draft-to-video`), todavía sin integrar.
- **FLUX 3.1 Video Fast**: 5 a 20 s, mismas entradas y ruteo que FLUX 3.1 Video. La app aplica el
  descuento de lanzamiento de fal: 50 % hasta el 23-dic-2026 08:00 UTC y 25 % hasta el 6-ene-2027
  08:00 UTC. El precio de imagen a video no está publicado; se asumió igual al de texto.
- **MAGI-2 (fal)**: 4 a 30 s, primer y último fotograma, hasta 10 imágenes, 5 videos y 5 audios de
  referencia, que no se cobran. Ya estaba en APIMart a $0,08/s.
- **Muse Image 2**: en fal, unos 2,4 MP y edición con 1 a 10 imágenes. En MachGen pide acceso
  anticipado en la cuenta; si no lo tiene, la cola responde con un mensaje. Los tamaños fuera de
  1024×1024 se leen de la lista de modelos de la cuenta, porque la documentación no los publica.
- **Gemini 3.8 Flash TTS**: reemplaza a Gemini 3.1 Flash TTS, que fal retiró el 18-dic-2026. El id
  antiguo queda como alias, así que las generaciones guardadas se pueden repetir.
- **Seedance 2.6 (Replicate)**: el esquema no fija la duración mínima (se ofrece 4 a 30 s) y dice
  que el modo edición necesita `duration: -1`, que la app no envía.

### Pendientes detectados en la revisión

- **Sin integrar**: Kling 4.5 `draft-to-video` en fal, HappyWan Prime 4K/HDR en fal, Ideogram 4.6
  (fal, Replicate, KIE), Lyria 4 (Replicate), HeyGen Avatar 6, Luma Ray 3.2 Reframe, P-Image-2,
  Gemini Omni 1.2 Flash (APIMart, MachGen), LTX 2.5 y ElevenLabs v4 en KIE, y Seedance 2.6 Flash en
  APIMart cuando publique precio.
- **Retiros programados en fal**: los ids `fal-ai/wan*` salen el 4-ene-2027.
- **Proveedores nuevos**: Runware es el mejor candidato (único con Topaz Starlight 2.7). La API de
  Runway solo sirve para sus propios modelos; la API de Meta, OpenRouter y Vercel AI Gateway no
  mejoran el precio de lo que ya hay.
- Los cambios tocan el proceso principal: hay que relanzar la app para verlos.

## Lote del 23-dic-2026: lanzamientos de fal del 22-dic

Esquemas y precios leídos de fal el 23-dic-2026. Ninguno se probó en vivo. Ninguno tiene modo borrador.

| Modelo | Ids | Precio | Dónde |
|---|---|---|---|
| Mirelo SFX 2.1 | `mirelo-ai/sfx2.1/{text-to-audio,video-to-audio,video-to-video}` y su variante `/mono` | $0,020/s estéreo, $0,015/s mono, por muestra | Audio, Video y MCP `sfx_generate` |
| FLUX Video Upscaler V2 | `blackforestlabs/flux-video-upscale` | Precise $0,084 / 0,15 / 0,33 por s (1080p / 2K / 4K); Creative $0,12 / 0,21 / 0,474 | Video y botón Upscale |
| VEED Fabric 2.0 | `veed/fabric-2.0` | $0,10/s, 720p | Video |
| Ideogram 4.6 Layerize | `ideogram/v4.6/layerize` | $0,04 por imagen más $0,03 por capa | Canvas, «Separar» con fal |

- **Mirelo**: fal genera 2 muestras por defecto y cobra ambas; la app pide 1. Con un video, la duración
  es la del clip (máx. 600 s). `video-to-audio` solo está en el MCP.
- **FLUX Upscaler**: fal pide un factor, no una resolución. La cola lo calcula del lado menor del video
  (×1,5 a ×3 en Precise, hasta ×5 en Creative) y avisa si no alcanza. Se asume que fal define el tramo
  de precio por ese lado menor (1080 / 1440 / 2160). Hasta 60 s y 50 MB.
- **Fabric**: retrato más audio de hasta 5 min, sin prompt. Solo acepta URLs de 2.083 caracteres, así
  que la cola sube los archivos al CDN de fal; Mirelo y FLUX usan la misma subida.
- **Layerize**: el modelo decide cuántas capas hay, así que el costo previo supone 4 elementos y el final
  sale de las capas recibidas. Se asume que `rotation` gira la capa sobre su centro. `editable_text`
  (texto como capa editable) no está integrado: el texto llega como imagen.

### Happy Oyster 1.5: página Worlds

Mundo interactivo en vivo (`alibaba/happy-oyster-1-5`). No es una tarea de cola: se crea un mundo desde
una imagen, se paga un viaje y se recorre con teclado, mouse y texto. Probado solo con simulaciones.

- **Precio**: $0,008556 por mundo y $0,034224/s a 480p (×1,5 a 720p). `/session` cobra el largo completo
  (60 a 600 s) por adelantado; terminar antes no devuelve nada. Un mundo sirve para varios viajes.
- **Piezas**: `services/happy-oyster/live.ts` (fal, con la clave en el proceso principal),
  `lib/happy-oyster-live.ts` (video y controles) y `pages/WorldsPage.tsx`.
- **SDK**: `@happy-oyster/js-sdk` 0.3.0, versión fija. Las anteriores solo aceptan viajes de 60, 90 o
  120 s. Es software propietario de Alibaba: su licencia permite incluirlo como parte de una aplicación
  propia, no redistribuirlo suelto. Trae su propia `aliyun-rtc-sdk` 7.3.4 y envía telemetría a Alibaba.
- **Red**: el navegador llama directo al servidor que indica fal. Los `*.maas.aliyuncs.com` aceptan a la
  app; `dashscope-intl.aliyuncs.com` la rechaza por CORS. Falta confirmar cuál entrega fal.
- **Ticket**: es de un solo uso. Si la conexión falla antes de entrar, se guarda para reintentar sin
  volver a pagar mientras no venza (se pierde al cerrar la app).
- **Grabación**: el viaje se anota al entrar y la grabación se busca hasta que esté lista, también
  después de reabrir la app. Queda en el workspace del mundo.
- **Por confirmar en vivo**: servidor que entrega fal, controles, si 1.5 permite pausar y si la pausa
  consume tiempo, y cuánto tarda la grabación.

## FLUX Video Upscaler V2: más proveedores (26-dic-2026)

Precios por segundo de salida a 16:9. BFL cobra por megapíxel-segundo (1 MP = 1024 × 1024): $0,035 Precise y
$0,05 Creative. Ninguna llamada pagada todavía.

| Proveedor | Id | Precise 1080p / 2K / 4K | Creative 1080p / 2K / 4K | En Openfield |
|---|---|---|---|---|
| Replicate | `black-forest-labs/flux-video-upscale-v2` | $0,069 / 0,123 / 0,277 | $0,099 / 0,176 / 0,396 | **Integrado** |
| fal | `blackforestlabs/flux-video-upscale` | $0,084 / 0,15 / 0,33 | $0,12 / 0,21 / 0,474 | Ya estaba |
| BFL directo, Runware, OpenRouter | — | igual que Replicate | igual que Replicate | No: misma tarifa, exige otra cola |
| Krea | — | desde $0,084 | — | No: precio de fal |
| Cloudflare | `black-forest-labs/flux-video-upscale` | el doble ($0,07 por MP-s) | el doble ($0,10 por MP-s) | No |
| WaveSpeed | `black-forest-labs/flux-3-video-upscale` | $0,59 fijo | $0,83 fijo | No |

- KIE, APIMart y MachGen no lo listan. Higgsfield no se pudo comprobar.
- Replicate acepta ×1 (refinar al mismo tamaño); fal empieza en ×1,5.
- Las dos colas comparten el cálculo en `src/main/services/flux-video-upscale.ts`. Un clip de 704p ahora llega a 4K
  en Precise (×3), y un origen de más de 2560×1440 se rechaza antes de enviarlo.
- BFL dice que la tarifa es a 24 fps y sube en proporción; falta ver si Replicate cobra más a 30 fps.

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ImagePlus, Loader, Mic, MicOff, PhoneOff, Radio, Send, Sparkles, Wand2, X } from 'lucide-react'
import { useAppStore } from '../stores/app-store'
import { useProvidersStore } from '../stores/providers-store'
import { ViduLiveClient, type ViduLiveSession, type ViduLiveState } from '../lib/vidu-live'

type Mode = 'avatar' | 'editing'
type Phase = 'idle' | 'creating' | ViduLiveState

/** 1 credit = $0.005 (platform.vidu.com pricing, 2026-12-09) */
const CREDIT_USD = 0.005
const RATES: Record<Mode, number> = { avatar: 1.5, editing: 1 }
const AVATAR_IMAGE_MAX = 14 * 1024 * 1024 // base64 must stay under 20 MB
const EDITING_IMAGE_MAX = 10 * 1024 * 1024

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'avatar', label: 'Avatar', hint: 'Un personaje creado desde una imagen que conversa contigo por voz, en tiempo real.' },
  { id: 'editing', label: 'Edición en vivo', hint: 'Tu cámara transformada en vivo según un prompt: fondo, vestuario, estilo o personaje.' },
]

function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    reader.readAsDataURL(file)
  })
}

function clock(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function ImageSlot({ value, label, onPick, onClear, disabled }: {
  value: string | null
  label: string
  onPick: (file: File) => void
  onClear: () => void
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div className="relative size-24 shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        aria-label={label}
        className="size-24 rounded-xl border border-dashed border-surface-700 bg-surface-900/50 hover:border-accent-500 transition-colors overflow-hidden flex flex-col items-center justify-center gap-1 text-ink-subtle disabled:opacity-40"
      >
        {value
          ? <img src={value} alt="" className="size-full object-cover" />
          : <><ImagePlus size={18} /><span className="text-[11px] px-1 text-center leading-tight">{label}</span></>}
      </button>
      {value && !disabled && (
        <button type="button" onClick={onClear} aria-label="Quitar imagen" className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-surface-800 border border-hairline text-ink-muted hover:text-ink flex items-center justify-center">
          <X size={11} />
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = '' }} />
    </div>
  )
}

export function LivestreamPage() {
  const api = (window as any).electronAPI
  const setPage = useAppStore((s) => s.setPage)
  const hasKey = useProvidersStore((s) => !!s.configuredProviders.vidu)

  const [mode, setMode] = useState<Mode>('avatar')
  const [phase, setPhase] = useState<Phase>('idle')
  const [endReason, setEndReason] = useState('')

  // Avatar
  const [avatarImage, setAvatarImage] = useState<string | null>(null)
  const [persona, setPersona] = useState('')
  const [voice, setVoice] = useState('')
  const [cameraOn, setCameraOn] = useState(false)
  const [avatarRes, setAvatarRes] = useState<'720p' | '1080p' | '2k'>('720p')
  const [chatText, setChatText] = useState('')
  const [transcript, setTranscript] = useState<{ id: number; text: string; kind: 'reply' | 'action' | 'me' }[]>([])
  const [micMuted, setMicMuted] = useState(false)

  // Editing
  const [prompt, setPrompt] = useState('')
  const [editImages, setEditImages] = useState<(string | null)[]>([null, null])
  const [enhance, setEnhance] = useState(true)
  const [editRes, setEditRes] = useState<'720p' | '1080p'>('720p')
  const [enhancing, setEnhancing] = useState(false)

  const [seconds, setSeconds] = useState(0)
  const clientRef = useRef<ViduLiveClient | null>(null)
  const sessionRef = useRef<ViduLiveSession | null>(null)
  const remoteRef = useRef<HTMLVideoElement>(null)
  const localRef = useRef<HTMLVideoElement>(null)
  const lineId = useRef(0)

  const busy = phase === 'creating' || phase === 'connecting' || phase === 'live'
  const usesCamera = mode === 'editing' || cameraOn

  // Billing runs while the result is on screen
  useEffect(() => {
    if (phase !== 'live') return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [phase])

  // Never leave a paid session open behind the user's back
  useEffect(() => () => { void clientRef.current?.stop() }, [])

  const pickImage = useCallback(async (file: File, max: number, apply: (uri: string) => void) => {
    if (file.size > max) {
      toast.error(`La imagen supera los ${Math.round(max / 1024 / 1024)} MB que admite Vidu.`)
      return
    }
    try { apply(await fileToDataUri(file)) } catch (err: any) { toast.error(err?.message || 'No se pudo leer la imagen.') }
  }, [])

  const start = useCallback(async () => {
    if (!hasKey) { toast.error('Agrega la API key de Vidu en Providers.'); return }
    if (mode === 'avatar' && (!avatarImage || !persona.trim())) { toast.error('El avatar necesita una imagen y una descripción del personaje.'); return }
    if (mode === 'editing' && !prompt.trim()) { toast.error('Escribe qué quieres cambiar en la imagen.'); return }
    setPhase('creating')
    setEndReason('')
    setSeconds(0)
    setTranscript([])
    setMicMuted(false)
    try {
      const session: ViduLiveSession = mode === 'avatar'
        ? await api.vidu.createAvatar({ image: avatarImage, persona, voice, resolution: avatarRes })
        : await api.vidu.createEditing({ prompt, images: editImages.filter(Boolean), enhance, resolution: editRes })
      sessionRef.current = session
      const client = new ViduLiveClient(session, {
        localVideo: localRef.current,
        remoteVideo: remoteRef.current!,
        camera: usesCamera,
        events: {
          onState: (state, detail) => {
            setPhase(state)
            if (state === 'ended') {
              setEndReason(detail || '')
              clientRef.current = null
            }
          },
          onTranscript: (text, kind) => setTranscript((t) => [...t.slice(-40), { id: ++lineId.current, text, kind }]),
          onError: (message) => toast.error(message),
        },
      })
      clientRef.current = client
      setPhase('connecting')
      await client.start()
    } catch (err: any) {
      await clientRef.current?.stop()
      clientRef.current = null
      setPhase('idle')
      toast.error(String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
    }
  }, [api, hasKey, mode, avatarImage, persona, voice, avatarRes, cameraOn, prompt, editImages, enhance, editRes, usesCamera])

  const stop = useCallback(async () => {
    await clientRef.current?.stop()
    clientRef.current = null
  }, [])

  const sendChat = useCallback(() => {
    const text = chatText.trim()
    if (!text || !clientRef.current) return
    clientRef.current.sendText(text)
    setTranscript((t) => [...t.slice(-40), { id: ++lineId.current, text, kind: 'me' }])
    setChatText('')
  }, [chatText])

  const applyEdit = useCallback(() => {
    if (!prompt.trim()) { toast.error('Escribe qué quieres cambiar en la imagen.'); return }
    clientRef.current?.updateEditing(prompt.trim(), editImages.filter(Boolean) as string[], enhance)
  }, [prompt, editImages, enhance])

  const enhancePrompt = useCallback(async () => {
    if (!prompt.trim()) return
    setEnhancing(true)
    try {
      const better = await api.vidu.recaption(prompt.trim(), editImages.filter(Boolean))
      setPrompt(better)
      setEnhance(false)
    } catch (err: any) {
      toast.error(String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
    } finally {
      setEnhancing(false)
    }
  }, [api, prompt, editImages])

  const toggleMic = useCallback(() => {
    setMicMuted((muted) => {
      clientRef.current?.setMicMuted(!muted)
      return !muted
    })
  }, [])

  const rate = RATES[mode]
  const perMinute = rate * CREDIT_USD * 60
  const spent = seconds * rate * CREDIT_USD
  const locked = busy

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-end justify-between gap-6 mb-6">
          <div>
            <p className="eyebrow">Vidu S3 · tiempo real</p>
            <h1 className="text-title-lg text-ink mt-1">Livestream</h1>
          </div>
          <div className="inline-flex rounded-pill border border-hairline bg-surface-900 p-1" role="tablist" aria-label="Modalidad">
            {MODES.map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={mode === m.id}
                disabled={locked}
                onClick={() => setMode(m.id)}
                className={`px-4 py-1.5 rounded-pill text-sm transition-colors disabled:cursor-not-allowed ${mode === m.id ? 'bg-accent-600 text-on-accent' : 'text-ink-muted hover:text-ink'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {!hasKey && (
          <div className="panel px-4 py-3 mb-6 flex items-center justify-between gap-4">
            <p className="text-sm text-ink-muted">Livestream usa la API de Vidu. Agrega tu API key para empezar.</p>
            <button className="btn-secondary shrink-0" onClick={() => setPage('providers')}>Abrir Providers</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
          <div className="panel p-5 space-y-5">
            <p className="text-sm text-ink-muted">{MODES.find((m) => m.id === mode)!.hint}</p>

            {mode === 'avatar' ? (
              <>
                <div>
                  <span className="eyebrow mb-2 block">Imagen del personaje</span>
                  <ImageSlot value={avatarImage} label="Subir imagen" disabled={locked} onClear={() => setAvatarImage(null)} onPick={(f) => pickImage(f, AVATAR_IMAGE_MAX, setAvatarImage)} />
                </div>
                <div>
                  <label htmlFor="ls-persona" className="eyebrow mb-2 block">Personaje</label>
                  <textarea id="ls-persona" value={persona} onChange={(e) => setPersona(e.target.value)} disabled={locked} rows={6} className="input-field resize-none" placeholder="Quién es, cómo habla, qué sabe y qué idioma usa. Ej.: Eres Marta, asesora de una automotora en Santiago. Hablas en español de Chile, cercana y breve." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ls-voice" className="eyebrow mb-2 block">Voz</label>
                    <input id="ls-voice" value={voice} onChange={(e) => setVoice(e.target.value)} disabled={locked} className="input-field" placeholder="Tina (por defecto)" />
                  </div>
                  <div>
                    <label htmlFor="ls-ares" className="eyebrow mb-2 block">Resolución</label>
                    <select id="ls-ares" value={avatarRes} onChange={(e) => setAvatarRes(e.target.value as any)} disabled={locked} className="input-field">
                      <option value="720p">720p</option>
                      <option value="1080p">1080p</option>
                      <option value="2k">2K</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={cameraOn} onChange={(e) => setCameraOn(e.target.checked)} disabled={locked} className="accent-accent-600" />
                  Mostrarle mi cámara al personaje
                </label>
              </>
            ) : (
              <>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="ls-prompt" className="eyebrow">Qué cambiar</label>
                    <button type="button" onClick={enhancePrompt} disabled={enhancing || !prompt.trim() || !hasKey} className="btn-ghost flex items-center gap-1.5 !px-2 !py-1 text-xs disabled:opacity-40">
                      {enhancing ? <Loader size={12} className="animate-spin" /> : <Wand2 size={12} />} Mejorar prompt
                    </button>
                  </div>
                  <textarea id="ls-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={6} className="input-field resize-none" placeholder="Ej.: Cambia el fondo por una playa al atardecer y conserva mis movimientos. Para usar una imagen, cítala como <Image1>." />
                </div>
                <div>
                  <span className="eyebrow mb-2 block">Imágenes de referencia (opcional)</span>
                  <div className="flex gap-3">
                    {[0, 1].map((i) => (
                      <ImageSlot
                        key={i}
                        value={editImages[i]}
                        label={`Image${i + 1}`}
                        onClear={() => setEditImages((imgs) => imgs.map((v, j) => (j === i ? null : v)))}
                        onPick={(f) => pickImage(f, EDITING_IMAGE_MAX, (uri) => setEditImages((imgs) => imgs.map((v, j) => (j === i ? uri : v))))}
                      />
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label htmlFor="ls-eres" className="eyebrow mb-2 block">Resolución</label>
                    <select id="ls-eres" value={editRes} onChange={(e) => setEditRes(e.target.value as any)} disabled={locked} className="input-field">
                      <option value="720p">720p</option>
                      <option value="1080p">1080p</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink pb-2">
                    <input type="checkbox" checked={enhance} onChange={(e) => setEnhance(e.target.checked)} className="accent-accent-600" />
                    Mejora automática
                  </label>
                </div>
                {phase === 'live' && (
                  <button className="btn-secondary w-full flex items-center justify-center gap-2" onClick={applyEdit}>
                    <Sparkles size={14} /> Aplicar cambios en vivo
                  </button>
                )}
              </>
            )}

            <div className="pt-4 border-t border-hairline space-y-3">
              <p className="text-xs text-ink-subtle">
                ${perMinute.toFixed(2)} por minuto ({rate} créditos/s). Se cobra mientras la transmisión está activa.
              </p>
              {busy ? (
                <button className="btn-danger w-full flex items-center justify-center gap-2 !py-2" onClick={stop}>
                  <PhoneOff size={14} /> Terminar
                </button>
              ) : (
                <button className="btn-primary w-full flex items-center justify-center gap-2" onClick={start} disabled={!hasKey}>
                  <Radio size={14} /> Iniciar transmisión
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-black border border-hairline">
              <video ref={remoteRef} autoPlay playsInline className={`size-full object-contain ${phase === 'live' ? '' : 'opacity-0'}`} />
              {phase !== 'live' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-8">
                  {phase === 'creating' || phase === 'connecting' ? (
                    <>
                      <Loader size={22} className="animate-spin text-white/70" />
                      <p className="text-sm text-white/70">{phase === 'creating' ? 'Creando la sesión…' : 'Conectando con Vidu…'}</p>
                    </>
                  ) : (
                    <>
                      <Radio size={22} className="text-white/40" />
                      <p className="text-sm text-white/60 max-w-sm">
                        {phase === 'ended'
                          ? `Transmisión terminada${endReason ? `: ${endReason}` : ''}. Duró ${clock(seconds)} (≈ $${spent.toFixed(2)}).`
                          : 'La transmisión aparecerá aquí.'}
                      </p>
                    </>
                  )}
                </div>
              )}
              <video
                ref={localRef}
                autoPlay
                playsInline
                muted
                className={`absolute bottom-3 right-3 w-40 aspect-video rounded-lg object-cover bg-surface-900 border border-white/20 ${usesCamera && (phase === 'connecting' || phase === 'live') ? '' : 'hidden'}`}
              />
              {phase === 'live' && (
                <div className="absolute top-3 left-3 flex items-center gap-2 rounded-pill bg-black/60 px-3 py-1 text-xs text-white">
                  <span className="size-2 rounded-full bg-red-500 animate-pulse" aria-hidden />
                  <span className="font-mono tabular-nums">{clock(seconds)}</span>
                  <span className="text-white/60">≈ ${spent.toFixed(2)}</span>
                </div>
              )}
              {phase === 'live' && (
                <button onClick={toggleMic} aria-label={micMuted ? 'Activar micrófono' : 'Silenciar micrófono'} className="absolute top-3 right-3 size-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80">
                  {micMuted ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
              )}
            </div>

            {mode === 'avatar' && (phase === 'live' || transcript.length > 0) && (
              <div className="panel p-4 space-y-3">
                {transcript.length > 0 && (
                  <div className="max-h-48 overflow-y-auto space-y-1.5 text-sm">
                    {transcript.map((line) => (
                      <p key={line.id} className={line.kind === 'me' ? 'text-ink-muted' : line.kind === 'action' ? 'text-ink-subtle italic' : 'text-ink'}>
                        <span className="eyebrow mr-2">{line.kind === 'me' ? 'Tú' : line.kind === 'action' ? 'Acción' : 'Avatar'}</span>
                        {line.text}
                      </p>
                    ))}
                  </div>
                )}
                {phase === 'live' && (
                  <div className="flex gap-2">
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') sendChat() }}
                      className="input-field"
                      placeholder="Habla por el micrófono o escribe aquí"
                      aria-label="Mensaje para el avatar"
                    />
                    <button className="btn-secondary shrink-0 flex items-center gap-1.5" onClick={sendChat} disabled={!chatText.trim()}>
                      <Send size={13} /> Enviar
                    </button>
                    <button className="btn-ghost shrink-0" onClick={() => clientRef.current?.interrupt()}>Interrumpir</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

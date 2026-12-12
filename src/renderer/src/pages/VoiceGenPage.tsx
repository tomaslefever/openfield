import { useState, useCallback, useEffect, useMemo } from 'react'
import { VoiceGenView } from '../components/voice/VoiceGenView'
import { VoiceDesignPanel } from '../components/voice/VoiceDesignPanel'
import { VoiceClonePanel } from '../components/voice/VoiceClonePanel'
import { TranscribePanel } from '../components/voice/TranscribePanel'
import { usePagedAssets } from '../hooks/usePagedAssets'
import { getAudioKind } from '../lib/audio'

export function VoiceGenPage() {
  const [audioStatus, setAudioStatus] = useState<{ status: string; message: string; pct: number } | null>(null)
  const [audioError, setAudioError] = useState('')
  const [tab, setTab] = useState<'generate' | 'clone' | 'design' | 'transcribe'>('generate')

  const { assets, reset, hasMore, loadingMore, loadMore, sentinelRef } = usePagedAssets({ type: 'audio', pageSize: 20, excludeUploads: true })
  const voiceAssets = useMemo(() => assets.filter((a: any) => getAudioKind(a) === 'voice'), [assets])

  useEffect(() => {
    const api = (window as any).electronAPI
    if (!api) return
    const unsubComplete = api.on('openfield:task:completed', () => reset())
    const unsubFailed = api.on('openfield:task:failed', () => reset())
    const unsubFalComplete = api.on('fal:task:completed', () => reset())
    const unsubFalFailed = api.on('fal:task:failed', () => reset())
    const unsubRepComplete = api.on('replicate:task:completed', () => reset())
    const unsubRepFailed = api.on('replicate:task:failed', () => reset())
    const unsubMachComplete = api.on('machgen:task:completed', () => reset())
    const unsubMachFailed = api.on('machgen:task:failed', () => reset())
    const unsubApiComplete = api.on('apimart:task:completed', () => reset())
    const unsubApiFailed = api.on('apimart:task:failed', () => reset())
    const unsubProgress = api.on('local:audio:progress', (p: any) => {
      if (p?.status === 'completed') {
        setAudioStatus(null)
        reset()
      } else if (p) {
        setAudioStatus({ status: p.status, message: p.message || '', pct: p.pct || 0 })
      }
    })
    const unsubError = api.on('local:audio:error', (e: any) => {
      setAudioStatus(null)
      setAudioError(e?.message || 'Error generando audio')
    })
    return () => {
      unsubComplete?.()
      unsubFailed?.()
      unsubFalComplete?.()
      unsubFalFailed?.()
      unsubRepComplete?.()
      unsubRepFailed?.()
      unsubMachComplete?.()
      unsubMachFailed?.()
      unsubApiComplete?.()
      unsubApiFailed?.()
      unsubProgress?.()
      unsubError?.()
    }
  }, [reset])

  const handleGenerate = useCallback(async (params: any) => {
    try {
      const api = (window as any).electronAPI
      setAudioError('')
      const provider = params.provider || params.engine
      const model = params.model || ''
      const isElevenLabs = provider === 'elevenlabs'
      const isFal = provider === 'fal' || model.startsWith('fal-ai/')
      const isReplicate = provider === 'replicate' || model.startsWith('google/') || model.startsWith('inworld/') || model.startsWith('lucataco/') || model.startsWith('cjwbw/')
      const isMachgen = provider === 'machgen' || model.startsWith('machgen/')
      const isApimart = provider === 'apimart' || model.startsWith('apimart/')
      const isBytePlusArk = provider === 'byteplusark'

      if (params.local && params.voiceId) {
        setAudioStatus({ status: 'starting', message: 'Iniciando...', pct: 0 })
        await api?.local.audioGenerate({ voiceId: params.voiceId, prompt: params.prompt, engine: params.engine, speed: params.speed })
      } else if (isElevenLabs && params.mode === 'voicechanger') {
        setAudioStatus({ status: 'starting', message: 'Convirtiendo voz con ElevenLabs...', pct: 0 })
        await api?.elevenlabs.voiceChange({
          voiceId: params.voiceId,
          model: params.model,
          audioBase64: params.audioBase64,
          audioMime: params.audioMime,
          fileName: params.fileName,
        })
      } else if (isElevenLabs && params.voiceId) {
        setAudioStatus({ status: 'starting', message: 'Iniciando ElevenLabs...', pct: 0 })
        await api?.elevenlabs.generate({
          voiceId: params.voiceId,
          prompt: params.prompt,
          speed: params.speed,
          model: params.model,
          stability: params.stability,
          similarityBoost: params.similarityBoost,
          style: params.style,
          useSpeakerBoost: params.useSpeakerBoost,
        })
      } else if (isBytePlusArk) {
        // Synchronous API: progress and errors arrive as local:audio events
        setAudioStatus({ status: 'starting', message: 'Enviando a BytePlus ModelArk...', pct: 0 })
        await api?.seedAudio.byteplus(params)
      } else if (isApimart) {
        setAudioStatus({ status: 'starting', message: 'Enviando a APIMart...', pct: 0 })
        await api?.apimart.generate({ ...params, type: 'audio' })
      } else if (isFal) {
        setAudioStatus({ status: 'starting', message: 'Enviando a fal.ai...', pct: 0 })
        await api?.fal.generate({ ...params, type: 'audio' })
      } else if (isReplicate) {
        setAudioStatus({ status: 'starting', message: 'Enviando a Replicate...', pct: 0 })
        await api?.replicate.generate({ ...params, type: 'audio' })
      } else if (isMachgen) {
        setAudioStatus({ status: 'starting', message: 'Enviando a MachGen...', pct: 0 })
        await api?.machgen.generate({ ...params, type: 'audio' })
      } else {
        await api?.openfield.generateAudio(params)
      }
      setAudioStatus(null)
      reset()
    } catch (err: any) {
      console.error('Voice generation failed:', err)
      setAudioStatus(null)
      setAudioError(err?.message || 'Error generando audio. Revisa la consola.')
    }
  }, [reset])

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex items-center gap-1 px-4 pt-3 shrink-0" role="tablist">
        {([['generate', 'Generar voz'], ['clone', 'Clonar voz'], ['design', 'Diseñar voz'], ['transcribe', 'Transcribir']] as const).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-pill text-xs font-medium transition-colors ${tab === id ? 'bg-surface-800 text-ink' : 'text-surface-400 hover:text-ink hover:bg-surface-800/60'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'transcribe' ? <TranscribePanel /> : tab === 'design' ? <VoiceDesignPanel onSaved={reset} /> : tab === 'clone' ? <VoiceClonePanel voiceAssets={voiceAssets} onGenerated={reset} /> : <VoiceGenView
        onGenerate={handleGenerate}
        voiceAssets={voiceAssets}
        hasMore={hasMore}
        loadingMore={loadingMore}
        loadMore={loadMore}
        sentinelRef={sentinelRef}
        isGenerating={!!audioStatus}
        statusMessage={audioStatus?.message || ''}
        statusPct={audioStatus?.pct || 0}
        errorMessage={audioError}
        onClearError={() => setAudioError('')}
      />}
    </div>
  )
}

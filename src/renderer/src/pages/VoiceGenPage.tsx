import { useState, useCallback, useEffect, useMemo } from 'react'
import { VoiceGenView } from '../components/voice/VoiceGenView'
import { VoiceClonedLibrary } from '../components/voice/VoiceClonedLibrary'
import { errMsg, type UseClonedVoiceRequest } from '../components/voice/voice-clone'
import { TranscribePanel } from '../components/voice/TranscribePanel'
import { usePagedAssets } from '../hooks/usePagedAssets'
import { getAudioKind } from '../lib/audio'

export function VoiceGenPage() {
  const [audioStatus, setAudioStatus] = useState<{ status: string; message: string; pct: number } | null>(null)
  const [audioError, setAudioError] = useState('')
  const [tab, setTab] = useState<'generate' | 'clone' | 'transcribe'>('generate')
  /** "Usar" on a cloned voice: the Generate tab opens with it chosen */
  const [useRequest, setUseRequest] = useState<(UseClonedVoiceRequest & { nonce: number }) | null>(null)
  const useClonedVoice = useCallback((req: UseClonedVoiceRequest) => {
    setUseRequest({ ...req, nonce: Date.now() })
    setTab('generate')
  }, [])
  const clearUseRequest = useCallback(() => setUseRequest(null), [])

  const { assets, reset, hasMore, initialLoading, loadingMore, loadMore, sentinelRef } = usePagedAssets({ type: 'audio', pageSize: 20, excludeUploads: true })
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

      if (params.cloned) {
        // A cloned voice: the clone service speaks the line with the model the voice lives in
        setAudioStatus({ status: 'starting', message: 'Generando con la voz clonada…', pct: 0 })
        await api?.voiceClone.generate({
          voiceId: params.voiceId,
          text: params.prompt,
          language: params.language,
          ...(params.instructions ? { instructions: params.instructions } : {}),
          ...(params.model ? { model: params.model } : {}),
        })
      } else if (params.local && params.voiceId) {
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
      setAudioError(errMsg(err) || 'Error generando audio. Revisa la consola.')
    }
  }, [reset])

  // Section tabs: a segmented control, like the Playground's top bar
  const tabs = (
    <div className="flex-shrink-0 flex gap-1 bg-surface-900/40 rounded-pill p-1 border border-surface-800/60" role="tablist">
      {([['generate', 'Generar'], ['clone', 'Clonar'], ['transcribe', 'Transcribir']] as const).map(([id, label]) => (
        <button
          key={id}
          role="tab"
          aria-selected={tab === id}
          onClick={() => setTab(id)}
          className={`px-3 py-1.5 rounded-pill text-xs font-medium transition-colors ${tab === id ? 'bg-surface-800 text-surface-100' : 'text-surface-500 hover:text-surface-100'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Generate and the cloned voices draw the top bar themselves (they add their own actions to it) */}
      {tab === 'transcribe' && (
        <div className="flex-shrink-0 flex flex-wrap items-center gap-2 px-4 pt-4 pb-3 border-b border-surface-800">
          <span className="text-sm font-semibold text-surface-200 mr-1">Voz</span>
          {tabs}
        </div>
      )}
      {tab === 'transcribe' ? <TranscribePanel /> : tab === 'clone' ? <VoiceClonedLibrary header={tabs} onUse={useClonedVoice} /> : <VoiceGenView
        header={tabs}
        useRequest={useRequest}
        onUseRequestHandled={clearUseRequest}
        onGenerate={handleGenerate}
        voiceAssets={voiceAssets}
        loading={initialLoading}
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

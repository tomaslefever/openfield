import { createContext } from './context'
import { registerSettingsHandlers } from './settings'
import { registerAssetsHandlers } from './assets'
import { registerOpenfieldHandlers } from './openfield'
import { registerProjectsHandlers } from './projects'
import { registerCaptionsHandlers } from './captions'
import { registerElementsHandlers } from './elements'
import { registerStoryboardHandlers } from './storyboard'
import { registerFfmpegHandlers } from './ffmpeg'
import { registerWindowHandlers } from './window'
import { registerTasksHandlers } from './tasks'
import { registerWorkflowsHandlers } from './workflows'
import { registerLogsHandlers } from './logs'
import { registerAppHandlers } from './app'
import { registerBridgeHandlers } from './bridge'
import { registerReplicateHandlers } from './replicate'
import { registerFalHandlers } from './fal'
import { registerMachgenHandlers } from './machgen'
import { registerHiggsfieldHandlers } from './higgsfield'
import { registerBalancesHandlers } from './balances'
import { registerElevenLabsHandlers } from './elevenlabs'
import { registerVoiceCloneHandlers } from './voice-clone'
import { registerTranscriptionHandlers } from './transcription'
import { registerApimartHandlers } from './apimart'
import { registerKlingHandlers } from './kling'
import { registerPrunaHandlers } from './pruna'
import { registerViduHandlers } from './vidu'
import { registerHappyOysterHandlers } from './happy-oyster'
import { registerLayersHandlers } from './layers'
import { registerUpdaterHandlers } from './updater'
import { registerWorkspacesHandlers } from './workspaces'
import { registerPromptsHandlers } from './prompts'

export function registerIpcHandlers() {
  const ctx = createContext()
  registerSettingsHandlers(ctx)
  registerAssetsHandlers(ctx)
  registerOpenfieldHandlers(ctx)
  registerProjectsHandlers(ctx)
  registerCaptionsHandlers(ctx)
  registerElementsHandlers(ctx)
  registerStoryboardHandlers(ctx)
  registerFfmpegHandlers(ctx)
  registerWindowHandlers(ctx)
  registerTasksHandlers(ctx)
  registerWorkflowsHandlers(ctx)
  registerLogsHandlers(ctx)
  registerAppHandlers(ctx)
  registerBridgeHandlers(ctx)
  registerReplicateHandlers(ctx)
  registerFalHandlers(ctx)
  registerMachgenHandlers(ctx)
  registerHiggsfieldHandlers(ctx)
  registerBalancesHandlers(ctx)
  registerElevenLabsHandlers(ctx)
  registerVoiceCloneHandlers(ctx)
  registerTranscriptionHandlers(ctx)
  registerApimartHandlers(ctx)
  registerKlingHandlers(ctx)
  registerPrunaHandlers(ctx)
  registerViduHandlers(ctx)
  registerHappyOysterHandlers(ctx)
  registerLayersHandlers(ctx)
  registerUpdaterHandlers(ctx)
  registerWorkspacesHandlers(ctx)
  registerPromptsHandlers(ctx)
}

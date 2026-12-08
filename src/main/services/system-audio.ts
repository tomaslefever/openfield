import { desktopCapturer, session } from 'electron'

/*
 * "Grabar sistema" (Voice Studio → Clonar voz): lets the renderer record what is playing through
 * the speakers (a YouTube video, a call) with navigator.mediaDevices.getDisplayMedia. Chromium needs
 * a video source to hand out system audio, so the main screen is granted as video (the renderer
 * ignores it) together with loopback audio. Loopback works on Windows and on recent macOS; where it
 * is not available the request is denied and the renderer says so.
 */
export function registerSystemAudioCapture() {
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    if (!request.audioRequested) {
      callback({})
      return
    }
    desktopCapturer
      .getSources({ types: ['screen'] })
      .then((sources) => {
        if (!sources[0]) {
          callback({})
          return
        }
        callback({ video: sources[0], audio: 'loopback' })
      })
      .catch(() => callback({}))
  })
}

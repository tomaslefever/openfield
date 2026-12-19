import { BrowserWindow, shell } from 'electron'
import * as path from 'path'
import { windowBackground } from './theme'

/*
 * Mini window: a narrow, always-on-top Openfield window meant to sit next to an
 * editor (DaVinci Resolve, Premiere...). It loads the same renderer with `?mini=1`,
 * which renders only the composer + asset grid, and its asset cards start a native
 * file drag so they can be dropped straight into the editor.
 */

const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev')
let miniWindow: BrowserWindow | null = null

export function getMiniWindow(): BrowserWindow | null {
  return miniWindow && !miniWindow.isDestroyed() ? miniWindow : null
}

export async function openMiniWindow(): Promise<void> {
  const existing = getMiniWindow()
  if (existing) {
    if (existing.isMinimized()) existing.restore()
    existing.show()
    existing.focus()
    return
  }

  const win = new BrowserWindow({
    width: 520,
    height: 860,
    minWidth: 420,
    minHeight: 520,
    title: 'Openfield Mini',
    backgroundColor: windowBackground(),
    show: false,
    alwaysOnTop: true,
    maximizable: false,
    fullscreenable: false,
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: 12 } } : {}),
    webPreferences: {
      preload: path.join(__dirname, '..', '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })
  miniWindow = win
  // 'floating' keeps it above normal windows without covering fullscreen video playback.
  win.setAlwaysOnTop(true, 'floating')

  win.once('ready-to-show', () => win.show())
  win.on('closed', () => { if (miniWindow === win) miniWindow = null })
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (isDev) {
    await win.loadURL('http://127.0.0.1:5173/?mini=1')
  } else {
    await win.loadFile(path.join(__dirname, '..', '..', 'renderer', 'index.html'), { query: { mini: '1' } })
  }
}

export function closeMiniWindow(): void {
  const win = getMiniWindow()
  if (win) win.close()
}

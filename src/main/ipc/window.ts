import { BrowserWindow } from 'electron'
import type { IpcContext } from './context'
import { openMiniWindow } from '../services/mini-window'

export function registerWindowHandlers({ handle }: IpcContext) {
  handle('window:minimize', (event) => BrowserWindow.fromWebContents(event.sender)?.minimize())
  handle('window:maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win?.isMaximized()) win.unmaximize(); else win?.maximize()
  })
  handle('window:close', (event) => BrowserWindow.fromWebContents(event.sender)?.close())
  handle('window:openMini', () => openMiniWindow())
  handle('window:setAlwaysOnTop', (event, on: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    win.setAlwaysOnTop(!!on, 'floating')
    return win.isAlwaysOnTop()
  })
  handle('window:isAlwaysOnTop', (event) => BrowserWindow.fromWebContents(event.sender)?.isAlwaysOnTop() || false)
  handle('window:isMaximized', (event) => BrowserWindow.fromWebContents(event.sender)?.isMaximized() || false)
}

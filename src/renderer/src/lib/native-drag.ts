import type React from 'react'

/** True in the compact always-on-top window (`?mini=1`) meant to sit next to an editor. */
export const isMiniWindow = new URLSearchParams(window.location.search).has('mini')

function hasLocalFile(asset: any): boolean {
  const p = asset?.localPath || asset?.filePath
  return typeof p === 'string' && !!p && !p.startsWith('__error__') && !p.startsWith('http')
}

/**
 * Starts a native OS file drag for the given assets, so they can be dropped into
 * another app (DaVinci Resolve, Explorer...). A native drag replaces the in-app
 * HTML drag, so only one of the two can run:
 *  - mini window: native by default, Alt keeps the in-app drag (drop onto the composer)
 *  - main window: in-app by default, Alt drags the files out
 *
 * Returns true when the native drag took over; the caller must then skip its own
 * drag setup (no `dragend` fires after `preventDefault`).
 */
export function startNativeAssetDrag(e: React.DragEvent, assets: any[]): boolean {
  const wantsNative = isMiniWindow ? !e.altKey : e.altKey
  if (!wantsNative) return false
  const ids = assets.filter(hasLocalFile).map((a) => a.id).filter(Boolean)
  const start = (window as any).electronAPI?.assets?.startDrag
  if (ids.length === 0 || !start) return false
  e.preventDefault()
  void start(ids)
  return true
}

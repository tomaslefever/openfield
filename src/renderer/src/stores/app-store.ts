import { create } from 'zustand'

export type Page = 'image' | 'video' | 'voice' | 'music' | 'library' | 'elements' | 'workflows' | 'editor' | 'cinema' | 'providers' | 'settings' | 'logs' | 'apps' | 'promptLibrary' | 'storyboard' | 'montage' | 'livestream' | 'worlds' | 'canvas'

export interface ComposerPayload {
  prompt: string
  model?: string
  aspectRatio?: string
  resolution?: string
  imageBase64?: string
  imageMime?: string
  imageRefs?: { base64: string; mime: string; name?: string; refType?: string }[]
  mode?: 'image' | 'video' | 'audio'
  duration?: number
  fps?: number
  sound?: boolean
  videoRefs?: { base64: string; mime: string; duration?: number }[]
  audioRefs?: { base64: string; mime: string }[]
  firstFrameBase64?: string
  lastFrameBase64?: string
  multiShots?: boolean
  multiPrompt?: { prompt: string; duration: number }[]
  provider?: 'kie' | 'replicate'
  voice?: string
  voiceLanguage?: string
}

export interface AssetSearch {
  query: string
  featured: boolean
  aspectRatio?: string | null
  types: { image: boolean; video: boolean; audio: boolean }
}

export type GridRenderScale = '0.25' | '0.5' | '0.75' | '1.0'

interface AppState {
  currentPage: Page
  sidebarCollapsed: boolean
  composerPayload: ComposerPayload | null
  assetSearch: AssetSearch
  gridRenderScale: GridRenderScale
  /** An image asset waiting to be opened in Canvas */
  layersAsset: { id: string; name: string } | null

  setPage: (page: Page) => void
  toggleSidebar: () => void
  setComposerPayload: (payload: ComposerPayload | null) => void
  setAssetSearch: (search: Partial<AssetSearch>) => void
  setGridRenderScale: (scale: GridRenderScale) => void
  /** Opens Canvas on an image asset, ready to be split into layers */
  openInLayers: (asset: { id: string; name: string } | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  currentPage: 'library',
  sidebarCollapsed: false,
  composerPayload: null,
  assetSearch: { query: '', featured: false, types: { image: true, video: true, audio: true } },
  gridRenderScale: '0.25',
  layersAsset: null,

  setPage: (page) => set({ currentPage: page }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setComposerPayload: (payload) => set({ composerPayload: payload }),
  setAssetSearch: (search) => set((state) => ({ assetSearch: { ...state.assetSearch, ...search } })),
  setGridRenderScale: (scale) => set({ gridRenderScale: scale }),
  openInLayers: (asset) => set(asset ? { layersAsset: asset, currentPage: 'canvas' } : { layersAsset: null }),
}))

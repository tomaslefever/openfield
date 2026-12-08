import { contextBridge, ipcRenderer, webUtils } from 'electron';

const electronAPI = {
  assets: {
    list: (query?: any) => ipcRenderer.invoke('assets:list', query),
    get: (id: string) => ipcRenderer.invoke('assets:get', id),
    delete: (id: string) => ipcRenderer.invoke('assets:delete', id),
    toggleFavorite: (id: string) => ipcRenderer.invoke('assets:toggleFavorite', id),
    updateTags: (id: string, tags: string[]) => ipcRenderer.invoke('assets:updateTags', id, tags),
    deleteMultiple: (ids: string[]) => ipcRenderer.invoke('assets:deleteMultiple', ids),
    archiveMultiple: (ids: string[], archive?: boolean) => ipcRenderer.invoke('assets:archiveMultiple', ids, archive),
    archive: (id: string, archive?: boolean) => ipcRenderer.invoke('assets:archive', id, archive),
    moveToWorkspace: (ids: string[], workspaceId: string) => ipcRenderer.invoke('assets:moveToWorkspace', ids, workspaceId),
    addTagsMultiple: (ids: string[], tags: string[]) => ipcRenderer.invoke('assets:addTagsMultiple', ids, tags),
    readBase64: (ids: string[]) => ipcRenderer.invoke('assets:readBase64', ids),
    recent: (limit?: number) => ipcRenderer.invoke('assets:recent', limit),
    tags: () => ipcRenderer.invoke('assets:tags'),
    stats: () => ipcRenderer.invoke('assets:stats'),
    webpStats: () => ipcRenderer.invoke('assets:webpStats'),
    convertAllToWebp: () => ipcRenderer.invoke('assets:convertAllToWebp'),
    fixBrokenVideos: () => ipcRenderer.invoke('assets:fixBrokenVideos'),
    brokenVideoStats: () => ipcRenderer.invoke('assets:brokenVideoStats'),
    scanOrphans: () => ipcRenderer.invoke('assets:scanOrphans'),
    adoptOrphans: (workspaceId?: string) => ipcRenderer.invoke('assets:adoptOrphans', workspaceId),
    import: (filePaths: string[]) => ipcRenderer.invoke('assets:import', filePaths),
    importFromDialog: () => ipcRenderer.invoke('assets:importFromDialog'),
    refresh: (id: string) => ipcRenderer.invoke('assets:refresh', id),
    downloadToLocal: (id: string) => ipcRenderer.invoke('assets:downloadToLocal', id),
    saveAs: (id: string) => ipcRenderer.invoke('assets:saveAs', id),
    exportZip: (ids: string[], defaultName?: string) => ipcRenderer.invoke('assets:exportZip', ids, defaultName),
    showInFolder: (id: string) => ipcRenderer.invoke('assets:showInFolder', id),
    importBase64: (base64: string, mime: string, fileName: string, workspaceId?: string, modelUsed?: string) => ipcRenderer.invoke('assets:importBase64', base64, mime, fileName, workspaceId, modelUsed),
    saveRef: (base64: string, mime: string, name: string) => ipcRenderer.invoke('assets:saveRef', base64, mime, name),
    playableAudio: (src: { path?: string; base64?: string; mime?: string }) => ipcRenderer.invoke('assets:playableAudio', src),
  },
  openfield: {
    generateImage: (params: any) => ipcRenderer.invoke('openfield:generate:image', params),
    generateVideo: (params: any) => ipcRenderer.invoke('openfield:generate:video', params),
    generateAudio: (params: any) => ipcRenderer.invoke('openfield:generate:audio', params),
    upscaleVideo: (assetId: string, resolution?: string) => ipcRenderer.invoke('openfield:upscale:video', assetId, resolution),
    taskStatus: (taskId: string) => ipcRenderer.invoke('openfield:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('openfield:task:cancel', taskId),
    retryTask: (taskId: string) => ipcRenderer.invoke('openfield:task:retry', taskId),
    models: () => ipcRenderer.invoke('openfield:models:list'),
    accountInfo: () => ipcRenderer.invoke('openfield:account:info'),
    creditBalance: () => ipcRenderer.invoke('openfield:credit:balance'),
    costEstimate: (modelId: string, duration?: number) => ipcRenderer.invoke('openfield:cost:estimate', modelId, duration),
    agentChat: (params: any) => ipcRenderer.invoke('openfield:agent:chat', params),
  },
  replicate: {
    generate: (params: any) => ipcRenderer.invoke('replicate:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('replicate:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('replicate:task:cancel', taskId),
    models: () => ipcRenderer.invoke('replicate:models:list'),
    account: () => ipcRenderer.invoke('replicate:account'),
  },
  fal: {
    generate: (params: any) => ipcRenderer.invoke('fal:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('fal:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('fal:task:cancel', taskId),
    models: () => ipcRenderer.invoke('fal:models:list'),
  },
  machgen: {
    generate: (params: any) => ipcRenderer.invoke('machgen:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('machgen:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('machgen:task:cancel', taskId),
    finalizeDraft: (assetId: string) => ipcRenderer.invoke('machgen:finalizeDraft', assetId),
    models: () => ipcRenderer.invoke('machgen:models:list'),
    account: () => ipcRenderer.invoke('machgen:account'),
  },
  higgsfield: {
    generate: (params: any) => ipcRenderer.invoke('higgsfield:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('higgsfield:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('higgsfield:task:cancel', taskId),
    presets: (cursor?: string) => ipcRenderer.invoke('higgsfield:presets', cursor),
    influencerOptions: () => ipcRenderer.invoke('higgsfield:influencer-options'),
  },
  apimart: {
    generate: (params: any) => ipcRenderer.invoke('apimart:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('apimart:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('apimart:task:cancel', taskId),
    models: () => ipcRenderer.invoke('apimart:models:list'),
    account: () => ipcRenderer.invoke('apimart:account'),
    finalizeDraft: (assetId: string, resolution?: '1080p' | '4k') => ipcRenderer.invoke('apimart:finalizeDraft', assetId, resolution),
  },
  kling: {
    generate: (params: any) => ipcRenderer.invoke('kling:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('kling:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('kling:task:cancel', taskId),
    models: () => ipcRenderer.invoke('kling:models:list'),
  },
  pruna: {
    generate: (params: any) => ipcRenderer.invoke('pruna:generate', params),
    taskStatus: (taskId: string) => ipcRenderer.invoke('pruna:task:status', taskId),
    cancelTask: (taskId: string) => ipcRenderer.invoke('pruna:task:cancel', taskId),
    models: () => ipcRenderer.invoke('pruna:models:list'),
  },
  balances: {
    list: () => ipcRenderer.invoke('balances:list'),
  },
  elevenlabs: {
    models: () => ipcRenderer.invoke('elevenlabs:models'),
    voices: (opts?: any) => ipcRenderer.invoke('elevenlabs:voices', opts),
    generate: (params: any) => ipcRenderer.invoke('elevenlabs:generate', params),
    generateDialogue: (params: any) => ipcRenderer.invoke('elevenlabs:generateDialogue', params),
    voiceChange: (params: any) => ipcRenderer.invoke('elevenlabs:voiceChange', params),
    music: (params: any) => ipcRenderer.invoke('elevenlabs:music', params),
    sfx: (params: any) => ipcRenderer.invoke('elevenlabs:sfx', params),
    account: () => ipcRenderer.invoke('elevenlabs:account'),
    designVoice: (params: any) => ipcRenderer.invoke('elevenlabs:designVoice', params),
    createDesignedVoice: (params: any) => ipcRenderer.invoke('elevenlabs:createDesignedVoice', params),
    customVoices: () => ipcRenderer.invoke('elevenlabs:customVoices'),
    deleteVoice: (voiceId: string) => ipcRenderer.invoke('elevenlabs:deleteVoice', voiceId),
  },
  voiceClone: {
    info: () => ipcRenderer.invoke('voiceClone:info'),
    list: () => ipcRenderer.invoke('voiceClone:list'),
    transcribe: (params: any) => ipcRenderer.invoke('voiceClone:transcribe', params),
    create: (params: any) => ipcRenderer.invoke('voiceClone:create', params),
    update: (id: string, patch: any) => ipcRenderer.invoke('voiceClone:update', id, patch),
    delete: (id: string) => ipcRenderer.invoke('voiceClone:delete', id),
    reference: (id: string) => ipcRenderer.invoke('voiceClone:reference', id),
    reclone: (id: string) => ipcRenderer.invoke('voiceClone:reclone', id),
    generate: (params: any) => ipcRenderer.invoke('voiceClone:generate', params),
  },
  transcription: {
    info: () => ipcRenderer.invoke('transcription:info'),
    fromBase64: (params: any) => ipcRenderer.invoke('transcription:fromBase64', params),
    fromPath: (filePath: string, language?: string) => ipcRenderer.invoke('transcription:fromPath', filePath, language),
    /** Disk path of a File from an <input> or a drop ('' when it has none, e.g. dragged from a browser) */
    pathForFile: (file: File) => webUtils.getPathForFile(file),
    fromAsset: (assetId: string, language?: string) => ipcRenderer.invoke('transcription:fromAsset', assetId, language),
    save: (params: any) => ipcRenderer.invoke('transcription:save', params),
  },
  projects: {
    list: () => ipcRenderer.invoke('projects:list'),
    get: (id: string) => ipcRenderer.invoke('projects:get', id),
    create: (name: string) => ipcRenderer.invoke('projects:create', name),
    update: (id: string, data: any) => ipcRenderer.invoke('projects:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('projects:delete', id),
    export: (id: string, outputPath?: string) => ipcRenderer.invoke('projects:export', id, outputPath),
    cancelExport: () => ipcRenderer.invoke('projects:exportCancel'),
    detectVoices: (doc: any) => ipcRenderer.invoke('projects:detectVoices', doc),
    planAutoDucking: (doc: any) => ipcRenderer.invoke('projects:planAutoDucking', doc),
    layouts: () => ipcRenderer.invoke('projects:layouts'),
    createFromLayout: (layout: string, name?: string) => ipcRenderer.invoke('projects:createFromLayout', layout, name),
  },
  captions: {
    providers: () => ipcRenderer.invoke('captions:providers'),
    generate: (req: any) => ipcRenderer.invoke('captions:generate', req),
    exportSrt: (doc: any, trackId: string | undefined, name: string) => ipcRenderer.invoke('captions:exportSrt', doc, trackId, name),
  },
  workspaces: {
    list: () => ipcRenderer.invoke('workspaces:list'),
    get: (id: string) => ipcRenderer.invoke('workspaces:get', id),
    getActive: () => ipcRenderer.invoke('workspaces:getActive'),
    getDefault: () => ipcRenderer.invoke('workspaces:getDefault'),
    setActive: (id: string) => ipcRenderer.invoke('workspaces:setActive', id),
    create: (name: string, color?: string) => ipcRenderer.invoke('workspaces:create', name, color),
    rename: (id: string, name: string) => ipcRenderer.invoke('workspaces:rename', id, name),
    updateConfig: (id: string, config: any) => ipcRenderer.invoke('workspaces:updateConfig', id, config),
    duplicate: (id: string) => ipcRenderer.invoke('workspaces:duplicate', id),
    delete: (id: string) => ipcRenderer.invoke('workspaces:delete', id),
  },
  prompts: {
    list: () => ipcRenderer.invoke('prompts:list'),
    builtin: () => ipcRenderer.invoke('prompts:builtin'),
    taxonomy: () => ipcRenderer.invoke('prompts:taxonomy'),
    setReview: (id: string, status: string, note?: string) => ipcRenderer.invoke('prompts:setReview', id, status, note),
    create: (data: any) => ipcRenderer.invoke('prompts:create', data),
    update: (id: string, data: any) => ipcRenderer.invoke('prompts:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('prompts:delete', id),
  },
  elements: {
    list: () => ipcRenderer.invoke('elements:list'),
    create: (data: any) => ipcRenderer.invoke('elements:create', data),
    update: (id: string, data: any) => ipcRenderer.invoke('elements:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('elements:delete', id),
  },
  ffmpeg: {
    probe: (filePath: string) => ipcRenderer.invoke('ffmpeg:probe', filePath),
    thumbnail: (filePath: string, time?: number) => ipcRenderer.invoke('ffmpeg:thumbnail', filePath, time),
    concat: (inputPaths: string[], outputPath: string) => ipcRenderer.invoke('ffmpeg:concat', inputPaths, outputPath),
    assembleDrama: (options: any) => ipcRenderer.invoke('ffmpeg:assembleDrama', options),
  },
  tasks: {
    list: (filters?: any) => ipcRenderer.invoke('tasks:list', filters),
    reconcile: () => ipcRenderer.invoke('tasks:reconcile'),
    retry: (assetId: string) => ipcRenderer.invoke('tasks:retry', assetId),
  },
  workflows: {
    list: () => ipcRenderer.invoke('workflows:list'),
    create: (data: any) => ipcRenderer.invoke('workflows:create', data),
    update: (id: string, data: any) => ipcRenderer.invoke('workflows:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('workflows:delete', id),
    run: (workflowId: string) => ipcRenderer.invoke('workflows:run', workflowId),
  },
  logs: {
    list: (taskId?: string) => ipcRenderer.invoke('logs:list', taskId),
    clear: () => ipcRenderer.invoke('logs:clear'),
  },
  settings: {
    get: (key: string) => ipcRenderer.invoke('settings:get', key),
    set: (key: string, value: any) => ipcRenderer.invoke('settings:set', key, value),
    getAll: () => ipcRenderer.invoke('settings:getAll'),
  },
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
    platform: process.platform,
  },
  on: (channel: string, callback: (...args: any[]) => void) => {
    const validChannels = [
      'openfield:task:progress', 'openfield:task:completed', 'openfield:task:failed',
      'replicate:task:progress', 'replicate:task:completed', 'replicate:task:failed',
      'fal:task:progress', 'fal:task:completed', 'fal:task:failed',
      'machgen:task:progress', 'machgen:task:completed', 'machgen:task:failed',
      'higgsfield:task:progress', 'higgsfield:task:completed', 'higgsfield:task:failed',
      'apimart:task:progress', 'apimart:task:completed', 'apimart:task:failed',
      'kling:task:progress', 'kling:task:completed', 'kling:task:failed',
      'pruna:task:progress', 'pruna:task:completed', 'pruna:task:failed',
      'assets:changed', 'assets:updated',
      'workspaces:changed',
      'prompts:changed',
      'export:progress', 'export:complete', 'export:error',
      'montage:changed',
      'error', 'notification',
      'update:status', 'update:progress',
      'window:maximized',
    ];
    if (validChannels.includes(channel)) {
      const subscription = (_event: any, ...args: any[]) => callback(...args);
      ipcRenderer.on(channel, subscription);
      return () => ipcRenderer.removeListener(channel, subscription);
    }
  },
  isDev: () => ipcRenderer.invoke('app:isDev'),

  // ─── Auto Updater ────────────────────────────────
  updater: {
    check: () => ipcRenderer.invoke('updater:check'),
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    state: () => ipcRenderer.invoke('updater:state'),
  },

  // ─── Storyboard ───────────────────────────────────
  storyboard: {
    list: () => ipcRenderer.invoke('storyboard:list'),
    get: (id: string) => ipcRenderer.invoke('storyboard:get', id),
    create: (name: string, style?: string) => ipcRenderer.invoke('storyboard:create', name, style),
    listStyles: () => ipcRenderer.invoke('storyboard:listStyles'),
    delete: (id: string) => ipcRenderer.invoke('storyboard:delete', id),
    updateName: (id: string, name: string) => ipcRenderer.invoke('storyboard:updateName', id, name),
    updateSettings: (id: string, settings: any) => ipcRenderer.invoke('storyboard:updateSettings', id, settings),
    createScene: (storyboardId: string, data: any) => ipcRenderer.invoke('storyboard:createScene', storyboardId, data),
    updateScene: (id: string, data: any) => ipcRenderer.invoke('storyboard:updateScene', id, data),
    setSceneAsset: (sceneId: string, type: 'image' | 'video', assetId: string) => ipcRenderer.invoke('storyboard:setSceneAsset', sceneId, type, assetId),
    deleteScene: (id: string) => ipcRenderer.invoke('storyboard:deleteScene', id),
    reorderScenes: (storyboardId: string, sceneIds: string[]) => ipcRenderer.invoke('storyboard:reorderScenes', storyboardId, sceneIds),
    createTransition: (data: any) => ipcRenderer.invoke('storyboard:createTransition', data),
    deleteTransition: (id: string) => ipcRenderer.invoke('storyboard:deleteTransition', id),
    updateTransition: (id: string, data: any) => ipcRenderer.invoke('storyboard:updateTransition', id, data),
    generateSceneImage: (sceneId: string, params: any) => ipcRenderer.invoke('storyboard:generateSceneImage', sceneId, params),
    generateSceneVideo: (sceneId: string, params: any) => ipcRenderer.invoke('storyboard:generateSceneVideo', sceneId, params),
    generateTransition: (transitionId: string, params: any) => ipcRenderer.invoke('storyboard:generateTransition', transitionId, params),
  },

  // ─── MCP Bridge ───────────────────────────────────
  bridge: {
    getStatus: () => ipcRenderer.invoke('bridge:getStatus'),
  },

  // ─── Short Drama (Microseries AI) ─────────────────
  drama: {
    listProjects: (workspaceId?: string) => ipcRenderer.invoke('drama:project:list', workspaceId),
    getProject: (id: string) => ipcRenderer.invoke('drama:project:get', id),
    saveProject: (data: any) => ipcRenderer.invoke('drama:project:save', data),
    deleteProject: (id: string) => ipcRenderer.invoke('drama:project:delete', id),
    duplicateProject: (id: string) => ipcRenderer.invoke('drama:project:duplicate', id),
    updateCharacter: (id: string, data: any) => ipcRenderer.invoke('drama:character:update', id, data),
    updateScenario: (id: string, data: any) => ipcRenderer.invoke('drama:scenario:update', id, data),
    updateProp: (id: string, data: any) => ipcRenderer.invoke('drama:prop:update', id, data),
    updateShot: (id: string, data: any) => ipcRenderer.invoke('drama:shot:update', id, data),
    moveWorkspace: (id: string, workspaceId: string) =>
      ipcRenderer.invoke('drama:project:moveWorkspace', { id, workspaceId }),
  },

  // ─── Content Studio steps requested by the MCP bridge ─────
  contentStudioAgent: {
    onCommand: (callback: (cmd: any) => void) => {
      const subscription = (_event: any, cmd: any) => callback(cmd);
      ipcRenderer.on('content-studio:command', subscription);
      return () => ipcRenderer.removeListener('content-studio:command', subscription);
    },
    reply: (response: any) => ipcRenderer.invoke('content-studio:reply', response),
  },
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

export type ElectronAPI = typeof electronAPI;

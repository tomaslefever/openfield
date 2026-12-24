// Must be the first import of main.tsx: the stand-in API has to exist before any store reads it.
// Loaded on demand so the sample data never reaches a production bundle; the top-level await
// keeps main.tsx waiting until it is installed.
if (import.meta.env.DEV) {
  const { installMockElectronApi } = await import('./mock-electron-api')
  installMockElectronApi()
}

export {}

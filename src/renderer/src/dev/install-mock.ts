// Must be the first import of main.tsx: the stand-in API has to exist before any store reads it.
import { installMockElectronApi } from './mock-electron-api'

if (import.meta.env.DEV) installMockElectronApi()

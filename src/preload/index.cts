/**
 * Electron Preload script (compiled to CommonJS .cjs for sandbox compatibility).
 * Exposes a narrow, typed API on window.api without leaking Node or ipcRenderer to React.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { CoupleLedgerApi } from './api.js';

const api: CoupleLedgerApi = {
  // Forward the ping call to ipcMain.handle('app:ping') in src/main/index.ts.
  ping: () => ipcRenderer.invoke('app:ping'),
};

// Safely attach our narrow API object onto window.api across the isolated context boundary.
contextBridge.exposeInMainWorld('api', api);

/**
 * Electron Main process entry point.
 * Manages desktop window lifecycle and registers validated IPC handlers.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { app, BrowserWindow, ipcMain } from 'electron';

// Resolve current directory path in ES Modules (equivalent to __dirname in CommonJS).
const currentDir = path.dirname(fileURLToPath(import.meta.url));

/**
 * Registers IPC channels before any BrowserWindow renders.
 */
function registerIpcHandlers(): void {
  // Health-check channel used to verify Renderer -> Preload -> Main communication.
  ipcMain.handle('app:ping', () => 'pong');
}

/**
 * Creates the main application desktop window with strict security isolation.
 */
async function createMainWindow(): Promise<void> {
  const mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    title: 'Couple Ledger',
    backgroundColor: '#020617',
    webPreferences: {
      // Security baseline: isolate contexts, disable Node in UI, and sandbox the renderer.
      preload: path.join(currentDir, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Deny unexpected popup windows from opening external URLs inside Electron.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const devServerUrl = process.env['VITE_DEV_SERVER_URL'];

  // In development, load Vite's live HMR server; in packaged .exe, load built dist/index.html.
  if (devServerUrl) {
    await mainWindow.loadURL(devServerUrl);
  } else {
    await mainWindow.loadFile(path.join(currentDir, '../../dist/index.html'));
  }
}

// Boot sequence once Electron finishes initializing its runtime.
void app.whenReady().then(async () => {
  registerIpcHandlers();
  await createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });
});

// Quit cleanly when all windows are closed on Windows and Linux.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

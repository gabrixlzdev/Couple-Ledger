/**
 * Electron Main process entry point.
 * Initializes the local SQLite database inside userData, runs migrations,
 * seeds demo data on first launch, registers validated IPC handlers, and opens the window.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { app, BrowserWindow } from 'electron';
import { openDatabase } from '../infrastructure/database/connection';
import { runMigrations } from '../infrastructure/database/migrate';
import { seedDefaultOwnersAndCategories, seedDemoData } from '../infrastructure/database/seed';
import { SqliteOwnerRepository } from '../infrastructure/repositories/SqliteOwnerRepository';
import { loadAppEnvConfig } from './envConfig';
import { registerIpcHandlers } from './ipcHandlers';

// Resolve current directory path in ES Modules (equivalent to __dirname in CommonJS).
const currentDir = path.dirname(fileURLToPath(import.meta.url));

let db: Database.Database | null = null;

/**
 * Opens ledger.db in Electron's OS userData directory (or COUPLE_DB_PATH from .env),
 * applies pending SQL migrations, and initializes owners/categories (plus optional demo data).
 */
async function initializeDatabase(): Promise<Database.Database> {
  const userDataDir = app.getPath('userData');
  const envConfig = loadAppEnvConfig([
    path.join(process.cwd(), '.env'),
    path.join(userDataDir, '.env'),
  ]);

  const dbPath = envConfig.customDbPath ?? path.join(userDataDir, 'couple-ledger.db');
  const migrationsDir = path.join(currentDir, 'migrations');

  const database = openDatabase(dbPath);
  runMigrations(database, migrationsDir);

  // First-run setup: seed full demo data or clean personal owners/categories based on .env.
  const owners = await new SqliteOwnerRepository(database).listAll();
  if (owners.length === 0) {
    const ownerOptions = {
      partnerAName: envConfig.partnerAName,
      partnerBName: envConfig.partnerBName,
      sharedSplitBps: envConfig.sharedSplitBps,
    };
    if (envConfig.seedDemo) {
      await seedDemoData(database, ownerOptions);
    } else {
      await seedDefaultOwnersAndCategories(database, ownerOptions);
    }
  }

  return database;
}

/**
 * Creates the main application desktop window with strict security isolation.
 */
async function createMainWindow(): Promise<void> {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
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
  db = await initializeDatabase();
  registerIpcHandlers(db);
  await createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });
});

// Close SQLite cleanly before exiting the desktop application.
app.on('before-quit', () => {
  db?.close();
  db = null;
});

// Quit cleanly when all windows are closed on Windows and Linux.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

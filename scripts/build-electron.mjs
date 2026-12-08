/**
 * Builds Electron Main (ESM) and Preload (CommonJS .cjs) bundles using Vite's built-in bundler
 * and copies SQL migration files into dist-electron/ so packaged .exe builds find them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

// Keep Electron, native SQLite addon, unpdf, and Node.js built-ins external (loaded at runtime).
const EXTERNAL_MODULES = ['electron', 'better-sqlite3', 'unpdf', /^node:/];

async function buildElectron() {
  // 1. Bundle Electron Main process -> dist-electron/main/index.js (ESM)
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: 'dist-electron/main',
      emptyOutDir: true,
      ssr: true,
      lib: {
        entry: 'src/main/index.ts',
        formats: ['es'],
        fileName: () => 'index.js',
      },
      rollupOptions: {
        external: EXTERNAL_MODULES,
      },
    },
  });

  // 2. Bundle Electron Preload bridge -> dist-electron/preload/index.cjs (CommonJS for sandbox: true)
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: 'dist-electron/preload',
      emptyOutDir: true,
      ssr: true,
      lib: {
        entry: 'src/preload/index.cts',
        formats: ['cjs'],
        fileName: () => 'index.cjs',
      },
      rollupOptions: {
        external: EXTERNAL_MODULES,
      },
    },
  });

  // 3. Copy versioned .sql migrations beside dist-electron/main/ so migrate.ts finds them in .exe.
  const srcMigrations = path.resolve('src/infrastructure/database/migrations');
  const distMigrations = path.resolve('dist-electron/main/migrations');
  fs.mkdirSync(distMigrations, { recursive: true });
  fs.cpSync(srcMigrations, distMigrations, { recursive: true });
}

await buildElectron();

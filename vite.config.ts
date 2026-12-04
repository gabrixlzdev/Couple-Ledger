/**
 * Vite configuration for the Renderer layer (React UI + Tailwind CSS).
 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Use relative asset paths so Electron can load built files via file:// in production.
  base: './',
  // Transform JSX (.tsx) and generate Tailwind utility CSS on the fly.
  plugins: [react(), tailwindcss()],
  build: {
    // Output compiled frontend bundle to dist/, clearing stale files first.
    outDir: 'dist',
    emptyOutDir: true,
  },
});

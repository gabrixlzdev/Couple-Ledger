/**
 * Vitest configuration for running unit tests in a pure Node environment.
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Run Domain and Application tests in Node without booting Electron or a browser DOM.
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});

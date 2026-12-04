/**
 * ESLint Flat Configuration: enforces TypeScript safety and Clean Architecture layer boundaries.
 */
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default defineConfig([
  // Skip generated build artifacts, coverage reports, and dependencies.
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'dist-electron/**',
      'out/**',
      'release/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Strict TypeScript quality rules across all .ts, .tsx, and .cts files.
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.cts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // Clean Architecture guard: Domain must stay pure with zero I/O, UI, or outer-layer imports.
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            'electron',
            'react',
            'react-dom',
            'better-sqlite3',
            'fs',
            'node:fs',
            'path',
            'node:path',
          ],
          patterns: [
            {
              group: [
                '**/application/**',
                '**/infrastructure/**',
                '**/main/**',
                '**/preload/**',
                '**/renderer/**',
              ],
              message: 'Domain layer must remain pure and cannot import from outer layers.',
            },
          ],
        },
      ],
    },
  },
  // Clean Architecture guard: Application may depend inward on Domain only.
  {
    files: ['src/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['electron', 'react', 'react-dom', 'better-sqlite3', 'fs', 'node:fs'],
          patterns: [
            {
              group: ['**/infrastructure/**', '**/main/**', '**/preload/**', '**/renderer/**'],
              message: 'Application layer may only depend inward on the Domain layer.',
            },
          ],
        },
      ],
    },
  },
  // Clean Architecture guard: Renderer UI talks to backend only via preload's window.api.
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['electron', 'better-sqlite3', 'fs', 'node:fs'],
          patterns: [
            {
              group: ['**/infrastructure/**', '**/main/**'],
              message: 'Renderer UI must communicate only via window.api exposed by preload.',
            },
          ],
        },
      ],
    },
  },
  // Must stay last so Prettier overrides any conflicting stylistic rules above.
  eslintConfigPrettier,
]);

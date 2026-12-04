import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default defineConfig([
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
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-impor1ts' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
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
  eslintConfigPrettier,
]);

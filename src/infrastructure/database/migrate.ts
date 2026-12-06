/**
 * Runs versioned .sql migration files in alphabetical order inside SQLite transactions.
 * Tracks applied versions in schema_migrations so re-running migrations is safe (idempotent).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';

// Default migrations folder sits right beside this file (src/infrastructure/database/migrations).
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_MIGRATIONS_DIR = path.join(currentDir, 'migrations');

interface MigrationRow {
  version: string;
}

export function runMigrations(
  db: Database.Database,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR,
): string[] {
  // 1. Ensure the schema_migrations history table exists.
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);',
  );

  // 2. Load already-applied migration filenames into a Set for O(1) lookup.
  const rows = db.prepare('SELECT version FROM schema_migrations').all() as MigrationRow[];
  const applied = new Set(rows.map((row) => row.version));

  // 3. List all .sql files in strict alphabetical order (001_, 002_, ...).
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  // 4. Prepare the parameterized INSERT once to record each applied migration.
  const newlyApplied: string[] = [];
  const recordMigration = db.prepare(
    'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
  );

  // 5. Execute each unapplied migration atomically inside a SQLite transaction.
  for (const file of files) {
    if (applied.has(file)) {
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');

    const applyMigration = db.transaction(() => {
      db.exec(sql);
      recordMigration.run(file, new Date().toISOString());
    });
    applyMigration();

    newlyApplied.push(file);
  }

  return newlyApplied;
}

/**
 * Opens a SQLite connection via better-sqlite3 with foreign-key enforcement and WAL mode.
 */
import Database from 'better-sqlite3';

export function openDatabase(dbPath: string): Database.Database {
  // 1. Create a new Database(dbPath) instance.
  const db = new Database(dbPath);
  // 2. Enable foreign key enforcement: db.pragma('foreign_keys = ON');
  db.pragma('foreign_keys = ON');
  // 3. When dbPath !== ':memory:', enable WAL mode: db.pragma('journal_mode = WAL');
  if (dbPath !== ':memory:') {
    db.pragma('journal_mode = WAL');
  }
  // 4. Return db.
  return db;
}

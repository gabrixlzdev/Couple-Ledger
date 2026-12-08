/**
 * Integration tests for SQLite connection pragmas and versioned schema migrations
 * running against an isolated in-memory (:memory:) database.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';

describe('SQLite Database & Migrations', () => {
  let db: Database.Database | null = null;

  afterEach(() => {
    db?.close();
    db = null;
  });

  it('applies all versioned SQL migrations, creates all tables, and is idempotent on re-run', () => {
    db = openDatabase(':memory:');

    // First run applies all SQL schema migrations in order.
    const firstRun = runMigrations(db);
    expect(firstRun).toEqual([
      '001_initial_schema.sql',
      '002_recurring_templates.sql',
      '003_import_fingerprint.sql',
    ]);

    // Verify all domain tables plus schema_migrations exist.
    const tables = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all() as { name: string }[];

    expect(tables.map((t) => t.name)).toEqual([
      'categories',
      'debts',
      'goals',
      'monthly_budgets',
      'owners',
      'recurring_templates',
      'schema_migrations',
      'transactions',
    ]);

    // Second run skips already-applied migrations safely.
    const secondRun = runMigrations(db);
    expect(secondRun).toEqual([]);
  });

  it('enforces FOREIGN KEY and CHECK constraints at the database level', () => {
    db = openDatabase(':memory:');
    runMigrations(db);

    // Foreign key check: inserting a transaction referencing a missing owner/category must fail.
    const insertTx = db.prepare(`
      INSERT INTO transactions (id, description, amount_cents, type, category_id, owner_id, occurred_on, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    expect(() =>
      insertTx.run(
        'tx-1',
        'Invalid FK',
        1000,
        'expense',
        'missing-cat',
        'missing-owner',
        '2026-12-06',
        '2026-12-06T12:00:00Z',
      ),
    ).toThrow(/FOREIGN KEY/i);

    // Seed a valid owner and category, then verify CHECK (amount_cents > 0) blocks 0 cents.
    db.prepare(
      "INSERT INTO owners (id, name, kind, default_split_bps) VALUES ('owner-1', 'Shared', 'shared', 5000)",
    ).run();
    db.prepare(
      "INSERT INTO categories (id, name, type, bucket, color) VALUES ('cat-1', 'Food', 'expense', 'needs', '#10b981')",
    ).run();

    expect(() =>
      insertTx.run(
        'tx-2',
        'Zero amount',
        0,
        'expense',
        'cat-1',
        'owner-1',
        '2026-12-06',
        '2026-12-06T12:00:00Z',
      ),
    ).toThrow(/CHECK/i);
  });
});

/**
 * Integration tests for SqliteMonthlyBudgetRepository against an in-memory SQLite database.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { MonthlyBudget } from '../../../src/domain/entities/MonthlyBudget';
import { Money } from '../../../src/domain/value-objects/Money';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';
import { SqliteMonthlyBudgetRepository } from '../../../src/infrastructure/repositories/SqliteMonthlyBudgetRepository';

function makeBudget(
  id: string,
  month: string,
  categoryId: string,
  plannedCents: number,
): MonthlyBudget {
  const result = MonthlyBudget.create({
    id,
    month,
    categoryId,
    planned: Money.fromCents(plannedCents),
  });
  if (result.isLeft()) {
    throw new Error(`Invalid test budget: ${result.value}`);
  }
  return result.value;
}

describe('SqliteMonthlyBudgetRepository', () => {
  let db: Database.Database;
  let repo: SqliteMonthlyBudgetRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    runMigrations(db);

    // Seed parent categories required by FOREIGN KEY constraint.
    db.prepare(
      "INSERT INTO categories (id, name, type, bucket, color) VALUES ('cat-food', 'Food', 'expense', 'needs', '#10b981')",
    ).run();
    db.prepare(
      "INSERT INTO categories (id, name, type, bucket, color) VALUES ('cat-fun', 'Leisure', 'expense', 'wants', '#6366f1')",
    ).run();

    repo = new SqliteMonthlyBudgetRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('upserts budgets and updates planned_cents in place on (month, category_id) conflict', async () => {
    await repo.upsert(makeBudget('b-1', '2026-12', 'cat-food', 150000));
    await repo.upsert(makeBudget('b-2', '2026-12', 'cat-food', 180000));

    const found = await repo.findByMonthAndCategory('2026-12', 'cat-food');
    const allDec = await repo.findByMonth('2026-12');

    expect(allDec).toHaveLength(1);
    expect(found).not.toBeNull();
    expect(found?.planned.cents).toBe(180000);
  });

  it('filters budgets strictly by YYYY-MM month and returns null when unset', async () => {
    await repo.upsert(makeBudget('b-1', '2026-12', 'cat-fun', 40000));
    await repo.upsert(makeBudget('b-2', '2026-12', 'cat-food', 150000));
    await repo.upsert(makeBudget('b-3', '2027-01', 'cat-food', 160000));

    const dec = await repo.findByMonth('2026-12');
    const jan = await repo.findByMonth('2027-01');
    const missing = await repo.findByMonthAndCategory('2027-01', 'cat-fun');

    expect(dec.map((b) => b.categoryId)).toEqual(['cat-food', 'cat-fun']);
    expect(jan).toHaveLength(1);
    expect(missing).toBeNull();
  });
});

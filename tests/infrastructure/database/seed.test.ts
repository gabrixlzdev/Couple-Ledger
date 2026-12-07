/**
 * Integration tests verifying seedDemoData populates all 6 tables cleanly and is idempotent.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';
import { seedDemoData } from '../../../src/infrastructure/database/seed';
import { SqliteDebtRepository } from '../../../src/infrastructure/repositories/SqliteDebtRepository';
import { SqliteGoalRepository } from '../../../src/infrastructure/repositories/SqliteGoalRepository';
import { SqliteMonthlyBudgetRepository } from '../../../src/infrastructure/repositories/SqliteMonthlyBudgetRepository';
import { SqliteOwnerRepository } from '../../../src/infrastructure/repositories/SqliteOwnerRepository';
import { SqliteTransactionRepository } from '../../../src/infrastructure/repositories/SqliteTransactionRepository';

describe('seedDemoData', () => {
  let db: Database.Database | null = null;

  afterEach(() => {
    db?.close();
    db = null;
  });

  it('populates fictitious demo data across all tables and stays idempotent when run twice', async () => {
    db = openDatabase(':memory:');
    runMigrations(db);

    await seedDemoData(db);
    await seedDemoData(db);

    const owners = await new SqliteOwnerRepository(db).listAll();
    const decTxs = await new SqliteTransactionRepository(db).findByMonth('2026-12');
    const janTxs = await new SqliteTransactionRepository(db).findByMonth('2027-01');
    const budgets = await new SqliteMonthlyBudgetRepository(db).findByMonth('2026-12');
    const debts = await new SqliteDebtRepository(db).listAll();
    const goals = await new SqliteGoalRepository(db).listAll();

    expect(owners).toHaveLength(3);
    expect(decTxs).toHaveLength(7); // 6 single + 1st of 3 installments
    expect(janTxs).toHaveLength(1); // 2nd of 3 installments
    expect(budgets).toHaveLength(4);
    expect(debts).toHaveLength(2);
    expect(goals).toHaveLength(2);
  });
});

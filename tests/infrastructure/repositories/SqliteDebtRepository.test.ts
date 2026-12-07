/**
 * Integration tests for SqliteDebtRepository against an in-memory SQLite database.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { Debt, type DebtProps } from '../../../src/domain/entities/Debt';
import { Money } from '../../../src/domain/value-objects/Money';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';
import { SqliteDebtRepository } from '../../../src/infrastructure/repositories/SqliteDebtRepository';

function makeDebt(overrides: Partial<DebtProps> = {}): Debt {
  const result = Debt.create({
    id: 'debt-1',
    name: 'Car Loan',
    creditor: 'Bank A',
    ownerId: 'owner-shared',
    total: Money.fromCents(2000000),
    remaining: Money.fromCents(1000000),
    interestBps: 150,
    minimumPayment: Money.fromCents(50000),
    dueDay: 10,
    ...overrides,
  });

  if (result.isLeft()) {
    throw new Error(`Invalid test debt: ${result.value}`);
  }
  return result.value;
}

describe('SqliteDebtRepository', () => {
  let db: Database.Database;
  let repo: SqliteDebtRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    runMigrations(db);

    // Seed parent owner required by FOREIGN KEY constraint.
    db.prepare(
      "INSERT INTO owners (id, name, kind, default_split_bps) VALUES ('owner-shared', 'Shared', 'shared', 5000)",
    ).run();

    repo = new SqliteDebtRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('saves, updates after applyPayment, finds by id, and deletes a Debt', async () => {
    const debt = makeDebt({ id: 'debt-1', remaining: Money.fromCents(50000) });
    await repo.save(debt);

    const found = await repo.findById('debt-1');
    expect(found).not.toBeNull();
    expect(found?.remaining.cents).toBe(50000);
    expect(found?.status).toBe('active');

    // Apply full payment and persist updated paid_off state.
    const paidResult = debt.applyPayment(Money.fromCents(50000));
    expect(paidResult.isRight()).toBe(true);
    if (paidResult.isRight()) {
      await repo.save(paidResult.value);
    }

    const updated = await repo.findById('debt-1');
    expect(updated?.remaining.cents).toBe(0);
    expect(updated?.status).toBe('paid_off');

    await repo.deleteById('debt-1');
    expect(await repo.findById('debt-1')).toBeNull();
  });

  it('lists active debts before paid_off debts, ordered by due_day ASC', async () => {
    await repo.save(makeDebt({ id: 'd-paid', remaining: Money.zero(), dueDay: 1 }));
    await repo.save(makeDebt({ id: 'd-late', dueDay: 25 }));
    await repo.save(makeDebt({ id: 'd-early', dueDay: 5 }));

    const all = await repo.listAll();
    expect(all.map((d) => d.id)).toEqual(['d-early', 'd-late', 'd-paid']);
  });
});

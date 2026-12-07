/**
 * Integration tests for SqliteTransactionRepository against an in-memory SQLite database.
 * Covers single CRUD, monthly prefix queries, installment persistence, and atomic rollback.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { Transaction, type TransactionProps } from '../../../src/domain/entities/Transaction';
import { projectInstallments } from '../../../src/domain/services/projectInstallments';
import { Money } from '../../../src/domain/value-objects/Money';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';
import { SqliteTransactionRepository } from '../../../src/infrastructure/repositories/SqliteTransactionRepository';

function makeTx(overrides: Partial<TransactionProps> = {}): Transaction {
  const result = Transaction.create({
    id: 'tx-1',
    description: 'Supermarket',
    amount: Money.fromCents(24550),
    type: 'expense',
    categoryId: 'cat-food',
    ownerId: 'owner-shared',
    occurredOn: '2026-12-06',
    ...overrides,
  });

  if (result.isLeft()) {
    throw new Error(`Invalid test transaction: ${result.value}`);
  }
  return result.value;
}

describe('SqliteTransactionRepository', () => {
  let db: Database.Database;
  let repo: SqliteTransactionRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    runMigrations(db);

    // Seed parent owner and category rows required by FOREIGN KEY constraints.
    db.prepare(
      "INSERT INTO owners (id, name, kind, default_split_bps) VALUES ('owner-shared', 'Shared', 'shared', 5000)",
    ).run();
    db.prepare(
      "INSERT INTO categories (id, name, type, bucket, color) VALUES ('cat-food', 'Food', 'expense', 'needs', '#10b981')",
    ).run();

    repo = new SqliteTransactionRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('saves, finds by id, updates on conflict, and deletes a Transaction', async () => {
    const tx = makeTx({ id: 'tx-1', description: 'Market', amount: Money.fromCents(10000) });
    await repo.save(tx);

    const found = await repo.findById('tx-1');
    expect(found).not.toBeNull();
    expect(found?.description).toBe('Market');
    expect(found?.amount.cents).toBe(10000);

    // Update same id in place.
    const updated = makeTx({
      id: 'tx-1',
      description: 'Market Updated',
      amount: Money.fromCents(12000),
    });
    await repo.save(updated);
    expect((await repo.findById('tx-1'))?.description).toBe('Market Updated');

    // Delete and confirm null.
    await repo.deleteById('tx-1');
    expect(await repo.findById('tx-1')).toBeNull();
  });

  it('saves projected installments with saveMany and filters accurately by YYYY-MM month', async () => {
    const projected = projectInstallments({
      groupId: 'grp-tv',
      description: 'Living Room TV',
      totalAmount: Money.fromCents(1000),
      totalInstallments: 3,
      type: 'expense',
      categoryId: 'cat-food',
      ownerId: 'owner-shared',
      firstOccurredOn: '2026-12-31',
      generateId: (n) => `tx-tv-${n}`,
    });

    expect(projected.isRight()).toBe(true);
    if (projected.isRight()) {
      await repo.saveMany(projected.value);
    }

    // Add an earlier December transaction to verify DESC date ordering within the month.
    await repo.save(makeTx({ id: 'tx-early', occurredOn: '2026-12-05' }));

    const dec2026 = await repo.findByMonth('2026-12');
    const jan2027 = await repo.findByMonth('2027-01');
    const feb2027 = await repo.findByMonth('2027-02');

    expect(dec2026.map((t) => t.id)).toEqual(['tx-tv-1', 'tx-early']);
    expect(jan2027.map((t) => t.amount.cents)).toEqual([333]);
    expect(feb2027[0]?.occurredOn).toBe('2027-02-28');
    expect(feb2027[0]?.installment).toEqual({ groupId: 'grp-tv', number: 3, total: 3 });
  });

  it('rolls back the entire batch in saveMany if any transaction violates a constraint', async () => {
    const validFirst = makeTx({ id: 'tx-ok' });
    const invalidSecond = makeTx({ id: 'tx-bad', ownerId: 'non-existent-owner' });

    await expect(repo.saveMany([validFirst, invalidSecond])).rejects.toThrow(/FOREIGN KEY/i);

    // Because saveMany ran inside db.transaction(), tx-ok must also be rolled back!
    expect(await repo.findById('tx-ok')).toBeNull();
  });
});

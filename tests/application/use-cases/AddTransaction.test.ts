/**
 * Unit tests for the AddTransaction Application Use Case using in-memory repository fakes
 * (proving Application logic runs cleanly without SQLite or Electron).
 */
import { describe, expect, it } from 'vitest';
import { AddTransaction } from '../../../src/application/use-cases/AddTransaction';
import { Owner } from '../../../src/domain/entities/Owner';
import { type Transaction } from '../../../src/domain/entities/Transaction';
import { type IOwnerRepository } from '../../../src/domain/repositories/IOwnerRepository';
import { type ITransactionRepository } from '../../../src/domain/repositories/ITransactionRepository';

// Minimal in-memory fake repositories for fast, pure Application unit tests.
class InMemoryOwnerRepo implements IOwnerRepository {
  private readonly items = new Map<string, Owner>();

  async save(owner: Owner): Promise<void> {
    this.items.set(owner.id, owner);
  }

  async findById(id: string): Promise<Owner | null> {
    return this.items.get(id) ?? null;
  }

  async listAll(): Promise<Owner[]> {
    return [...this.items.values()];
  }
}

class InMemoryTransactionRepo implements ITransactionRepository {
  public readonly saved: Transaction[] = [];

  async save(tx: Transaction): Promise<void> {
    this.saved.push(tx);
  }

  async saveMany(txs: readonly Transaction[]): Promise<void> {
    this.saved.push(...txs);
  }

  async findById(id: string): Promise<Transaction | null> {
    return this.saved.find((t) => t.id === id) ?? null;
  }

  async findByMonth(yearMonth: string): Promise<Transaction[]> {
    return this.saved.filter((t) => t.occurredOn.startsWith(`${yearMonth}-`));
  }

  async deleteById(id: string): Promise<void> {
    const idx = this.saved.findIndex((t) => t.id === id);
    if (idx >= 0) this.saved.splice(idx, 1);
  }
}

async function makeFixture() {
  const ownerRepo = new InMemoryOwnerRepo();
  const txRepo = new InMemoryTransactionRepo();
  let counter = 0;

  const ownerResult = Owner.create({
    id: 'owner-shared',
    name: 'Shared',
    kind: 'shared',
    defaultSplitBps: 5000,
  });
  if (ownerResult.isRight()) {
    await ownerRepo.save(ownerResult.value);
  }

  const useCase = new AddTransaction(txRepo, ownerRepo, () => `id-${++counter}`);
  return { useCase, txRepo };
}

describe('AddTransaction Use Case', () => {
  it('saves a single transaction when totalInstallments is omitted or 1', async () => {
    const { useCase, txRepo } = await makeFixture();

    const result = await useCase.execute({
      description: 'Groceries',
      amountCents: 18500,
      type: 'expense',
      categoryId: 'cat-food',
      ownerId: 'owner-shared',
      occurredOn: '2026-12-07',
    });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value).toHaveLength(1);
      expect(result.value[0]?.amount.cents).toBe(18500);
      expect(txRepo.saved).toHaveLength(1);
    }
  });

  it('projects and saves all installments when totalInstallments >= 2', async () => {
    const { useCase, txRepo } = await makeFixture();

    const result = await useCase.execute({
      description: 'Laptop',
      amountCents: 100000,
      type: 'expense',
      categoryId: 'cat-tech',
      ownerId: 'owner-shared',
      occurredOn: '2026-12-31',
      totalInstallments: 3,
    });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value).toHaveLength(3);
      expect(result.value.map((t) => t.amount.cents)).toEqual([33334, 33333, 33333]);
      expect(result.value.map((t) => t.occurredOn)).toEqual([
        '2026-12-31',
        '2027-01-31',
        '2027-02-28',
      ]);
      expect(txRepo.saved).toHaveLength(3);
    }
  });

  it('returns Left without saving when owner is missing, amount is float, or installments < 1', async () => {
    const { useCase, txRepo } = await makeFixture();

    const missingOwner = await useCase.execute({
      description: 'Coffee',
      amountCents: 1200,
      type: 'expense',
      categoryId: 'cat-food',
      ownerId: 'ghost-owner',
      occurredOn: '2026-12-07',
    });
    const floatAmount = await useCase.execute({
      description: 'Coffee',
      amountCents: 12.5,
      type: 'expense',
      categoryId: 'cat-food',
      ownerId: 'owner-shared',
      occurredOn: '2026-12-07',
    });
    const badInstallments = await useCase.execute({
      description: 'Coffee',
      amountCents: 1200,
      type: 'expense',
      categoryId: 'cat-food',
      ownerId: 'owner-shared',
      occurredOn: '2026-12-07',
      totalInstallments: 0,
    });

    expect(missingOwner.isLeft()).toBe(true);
    if (missingOwner.isLeft()) {
      expect(missingOwner.value).toContain('ghost-owner');
    }
    expect(floatAmount.isLeft()).toBe(true);
    expect(badInstallments.isLeft()).toBe(true);
    expect(txRepo.saved).toHaveLength(0);
  });
});

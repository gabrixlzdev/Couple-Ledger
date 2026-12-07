/**
 * Unit tests for GetMonthlySummary Application Use Case using in-memory repository fakes.
 */
import { describe, expect, it } from 'vitest';
import { GetMonthlySummary } from '../../../src/application/use-cases/GetMonthlySummary';
import { MonthlyBudget } from '../../../src/domain/entities/MonthlyBudget';
import { Transaction, type TransactionProps } from '../../../src/domain/entities/Transaction';
import { type IMonthlyBudgetRepository } from '../../../src/domain/repositories/IMonthlyBudgetRepository';
import { type ITransactionRepository } from '../../../src/domain/repositories/ITransactionRepository';
import { Money } from '../../../src/domain/value-objects/Money';

// Lightweight in-memory fakes so Application tests run without SQLite.
class FakeTxRepo implements ITransactionRepository {
  constructor(private readonly items: Transaction[]) {}

  async save(tx: Transaction): Promise<void> {
    this.items.push(tx);
  }
  async saveMany(txs: readonly Transaction[]): Promise<void> {
    this.items.push(...txs);
  }
  async findById(id: string): Promise<Transaction | null> {
    return this.items.find((t) => t.id === id) ?? null;
  }
  async findByMonth(yearMonth: string): Promise<Transaction[]> {
    return this.items.filter((t) => t.occurredOn.startsWith(`${yearMonth}-`));
  }
  async deleteById(_id: string): Promise<void> {}
}

class FakeBudgetRepo implements IMonthlyBudgetRepository {
  constructor(private readonly items: MonthlyBudget[]) {}

  async upsert(budget: MonthlyBudget): Promise<void> {
    this.items.push(budget);
  }
  async findByMonth(yearMonth: string): Promise<MonthlyBudget[]> {
    return this.items.filter((b) => b.month === yearMonth);
  }
  async findByMonthAndCategory(
    yearMonth: string,
    categoryId: string,
  ): Promise<MonthlyBudget | null> {
    return this.items.find((b) => b.month === yearMonth && b.categoryId === categoryId) ?? null;
  }
}

function makeTx(overrides: Partial<TransactionProps>): Transaction {
  const res = Transaction.create({
    id: 'tx-1',
    description: 'Item',
    amount: Money.fromCents(1000),
    type: 'expense',
    categoryId: 'cat-food',
    ownerId: 'owner-shared',
    occurredOn: '2026-12-07',
    ...overrides,
  });
  if (res.isLeft()) throw new Error(res.value);
  return res.value;
}

function makeBudget(id: string, month: string, categoryId: string, cents: number): MonthlyBudget {
  const res = MonthlyBudget.create({ id, month, categoryId, planned: Money.fromCents(cents) });
  if (res.isLeft()) throw new Error(res.value);
  return res.value;
}

describe('GetMonthlySummary Use Case', () => {
  it('computes income, expenses, net balance, owner totals, and planned vs. actual variance', async () => {
    const txs = [
      makeTx({
        id: 't1',
        type: 'income',
        amount: Money.fromCents(800000),
        categoryId: 'cat-salary',
        ownerId: 'owner-gabriel',
      }),
      makeTx({
        id: 't2',
        type: 'expense',
        amount: Money.fromCents(100000),
        categoryId: 'cat-food',
        ownerId: 'owner-shared',
      }),
      makeTx({
        id: 't3',
        type: 'expense',
        amount: Money.fromCents(65000),
        categoryId: 'cat-food',
        ownerId: 'owner-shared',
      }),
      makeTx({
        id: 't4',
        type: 'expense',
        amount: Money.fromCents(20000),
        categoryId: 'cat-fun',
        ownerId: 'owner-wife',
      }),
    ];
    const budgets = [
      makeBudget('b1', '2026-12', 'cat-food', 150000), // Over budget by 15000 cents
      makeBudget('b2', '2026-12', 'cat-fun', 40000), // Under budget by 20000 cents
      makeBudget('b3', '2026-12', 'cat-health', 30000), // Zero spent so far
    ];

    const useCase = new GetMonthlySummary(new FakeTxRepo(txs), new FakeBudgetRepo(budgets));
    const result = await useCase.execute('2026-12');

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.month).toBe('2026-12');
      expect(result.value.totalIncomeCents).toBe(800000);
      expect(result.value.totalExpenseCents).toBe(185000);
      expect(result.value.netBalanceCents).toBe(615000);
      expect(result.value.expensesByOwner).toEqual([
        { ownerId: 'owner-shared', totalCents: 165000 },
        { ownerId: 'owner-wife', totalCents: 20000 },
      ]);
      expect(result.value.categoryBudgets).toEqual([
        {
          categoryId: 'cat-food',
          plannedCents: 150000,
          actualCents: 165000,
          remainingCents: -15000,
          isOverBudget: true,
        },
        {
          categoryId: 'cat-fun',
          plannedCents: 40000,
          actualCents: 20000,
          remainingCents: 20000,
          isOverBudget: false,
        },
        {
          categoryId: 'cat-health',
          plannedCents: 30000,
          actualCents: 0,
          remainingCents: 30000,
          isOverBudget: false,
        },
      ]);
    }
  });

  it('returns Left when yearMonth is not a valid YYYY-MM string', async () => {
    const useCase = new GetMonthlySummary(new FakeTxRepo([]), new FakeBudgetRepo([]));

    expect((await useCase.execute('2026-13')).isLeft()).toBe(true);
    expect((await useCase.execute('12/2026')).isLeft()).toBe(true);
  });
});

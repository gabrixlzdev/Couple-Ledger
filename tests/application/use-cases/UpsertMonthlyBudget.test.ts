/**
 * Unit tests for UpsertMonthlyBudget Application Use Case using an in-memory fake repository.
 */
import { describe, expect, it } from 'vitest';
import { UpsertMonthlyBudget } from '../../../src/application/use-cases/UpsertMonthlyBudget';
import { type MonthlyBudget } from '../../../src/domain/entities/MonthlyBudget';
import { type IMonthlyBudgetRepository } from '../../../src/domain/repositories/IMonthlyBudgetRepository';

class InMemoryBudgetRepo implements IMonthlyBudgetRepository {
  public readonly items = new Map<string, MonthlyBudget>();

  async upsert(budget: MonthlyBudget): Promise<void> {
    this.items.set(`${budget.month}:${budget.categoryId}`, budget);
  }

  async findByMonth(yearMonth: string): Promise<MonthlyBudget[]> {
    return [...this.items.values()].filter((b) => b.month === yearMonth);
  }

  async findByMonthAndCategory(
    yearMonth: string,
    categoryId: string,
  ): Promise<MonthlyBudget | null> {
    return this.items.get(`${yearMonth}:${categoryId}`) ?? null;
  }
}

describe('UpsertMonthlyBudget Use Case', () => {
  it('validates and upserts a monthly budget cleanly', async () => {
    const repo = new InMemoryBudgetRepo();
    let seq = 0;
    const useCase = new UpsertMonthlyBudget(repo, () => `budget-${++seq}`);

    const first = await useCase.execute({
      month: '2026-12',
      categoryId: 'cat-food',
      plannedCents: 150000,
    });
    const updated = await useCase.execute({
      month: '2026-12',
      categoryId: 'cat-food',
      plannedCents: 180000,
    });

    expect(first.isRight()).toBe(true);
    expect(updated.isRight()).toBe(true);
    expect((await repo.findByMonthAndCategory('2026-12', 'cat-food'))?.planned.cents).toBe(180000);
  });

  it('returns Left without persisting when plannedCents is float, negative, or month is invalid', async () => {
    const repo = new InMemoryBudgetRepo();
    const useCase = new UpsertMonthlyBudget(repo, () => 'budget-1');

    expect(
      (
        await useCase.execute({ month: '2026-12', categoryId: 'cat-food', plannedCents: 12.5 })
      ).isLeft(),
    ).toBe(true);
    expect(
      (
        await useCase.execute({ month: '2026-12', categoryId: 'cat-food', plannedCents: -100 })
      ).isLeft(),
    ).toBe(true);
    expect(
      (
        await useCase.execute({ month: '2026-13', categoryId: 'cat-food', plannedCents: 1000 })
      ).isLeft(),
    ).toBe(true);
    expect(repo.items.size).toBe(0);
  });
});

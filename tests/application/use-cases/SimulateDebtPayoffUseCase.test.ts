/**
 * Unit tests for SimulateDebtPayoffUseCase using an in-memory fake IDebtRepository.
 */
import { describe, expect, it } from 'vitest';
import { SimulateDebtPayoffUseCase } from '../../../src/application/use-cases/SimulateDebtPayoffUseCase';
import { Debt } from '../../../src/domain/entities/Debt';
import { type IDebtRepository } from '../../../src/domain/repositories/IDebtRepository';
import { Money } from '../../../src/domain/value-objects/Money';

class FakeDebtRepo implements IDebtRepository {
  constructor(private readonly items: Debt[]) {}

  async save(debt: Debt): Promise<void> {
    this.items.push(debt);
  }
  async findById(id: string): Promise<Debt | null> {
    return this.items.find((d) => d.id === id) ?? null;
  }
  async listAll(): Promise<Debt[]> {
    return [...this.items];
  }
  async deleteById(_id: string): Promise<void> {}
}

function makeDebt(id: string, remainingCents: number, interestBps: number, minCents: number): Debt {
  const res = Debt.create({
    id,
    name: `Debt ${id}`,
    creditor: 'Bank',
    ownerId: 'owner-shared',
    total: Money.fromCents(Math.max(remainingCents, 100)),
    remaining: Money.fromCents(remainingCents),
    interestBps,
    minimumPayment: Money.fromCents(minCents),
    dueDay: 10,
  });
  if (res.isLeft()) throw new Error(res.value);
  return res.value;
}

describe('SimulateDebtPayoffUseCase', () => {
  it('loads debts from IDebtRepository and runs the chosen payoff strategy', async () => {
    const repo = new FakeDebtRepo([
      makeDebt('small-low', 100000, 100, 10000),
      makeDebt('big-high', 300000, 500, 20000),
    ]);
    const useCase = new SimulateDebtPayoffUseCase(repo);

    const snowball = await useCase.execute({ monthlyBudgetCents: 60000, strategy: 'snowball' });
    const avalanche = await useCase.execute({ monthlyBudgetCents: 60000, strategy: 'avalanche' });

    expect(snowball.isRight()).toBe(true);
    expect(avalanche.isRight()).toBe(true);

    if (snowball.isRight() && avalanche.isRight()) {
      expect(snowball.value.payoffOrder).toEqual(['small-low', 'big-high']);
      expect(avalanche.value.payoffOrder).toEqual(['big-high', 'small-low']);
      expect(avalanche.value.totalInterestPaid.cents).toBeLessThan(
        snowball.value.totalInterestPaid.cents,
      );
    }
  });

  it('returns Left when monthlyBudgetCents is not a safe integer or too low', async () => {
    const repo = new FakeDebtRepo([makeDebt('d1', 100000, 100, 30000)]);
    const useCase = new SimulateDebtPayoffUseCase(repo);

    expect(
      (await useCase.execute({ monthlyBudgetCents: 500.5, strategy: 'snowball' })).isLeft(),
    ).toBe(true);
    expect(
      (await useCase.execute({ monthlyBudgetCents: 10000, strategy: 'avalanche' })).isLeft(),
    ).toBe(true);
  });
});

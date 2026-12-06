/**
 * Unit tests for simulateDebtPayoff Domain Service (Snowball vs. Avalanche and edge cases).
 */
import { describe, expect, it } from 'vitest';
import { Debt } from '../../../src/domain/entities/Debt';
import { simulateDebtPayoff } from '../../../src/domain/services/simulateDebtPayoff';
import { Money } from '../../../src/domain/value-objects/Money';

// Helper that unwraps a valid Debt for concise test setup.
function createTestDebt(params: {
  id: string;
  remainingCents: number;
  interestBps: number;
  minimumCents: number;
}): Debt {
  const result = Debt.create({
    id: params.id,
    name: `Debt ${params.id}`,
    creditor: 'Bank',
    ownerId: 'owner-shared',
    total: Money.fromCents(Math.max(params.remainingCents, 100)),
    remaining: Money.fromCents(params.remainingCents),
    interestBps: params.interestBps,
    minimumPayment: Money.fromCents(params.minimumCents),
    dueDay: 10,
  });

  if (result.isLeft()) {
    throw new Error(`Invalid test fixture: ${result.value}`);
  }
  return result.value;
}

describe('simulateDebtPayoff Domain Service', () => {
  it('pays smaller balance first in Snowball and saves more interest in Avalanche', () => {
    const smallLowRate = createTestDebt({
      id: 'small-low',
      remainingCents: 100000, // R$ 1,000.00
      interestBps: 100, // 1.00% / month
      minimumCents: 10000,
    });
    const bigHighRate = createTestDebt({
      id: 'big-high',
      remainingCents: 300000, // R$ 3,000.00
      interestBps: 500, // 5.00% / month
      minimumCents: 20000,
    });

    const monthlyBudget = Money.fromCents(60000); // R$ 600.00 / month
    const snowball = simulateDebtPayoff({
      debts: [smallLowRate, bigHighRate],
      monthlyBudget,
      strategy: 'snowball',
    });
    const avalanche = simulateDebtPayoff({
      debts: [smallLowRate, bigHighRate],
      monthlyBudget,
      strategy: 'avalanche',
    });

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

  it('returns zero months and zero paid when there are no active debts', () => {
    const paidOffDebt = createTestDebt({
      id: 'done',
      remainingCents: 0,
      interestBps: 200,
      minimumCents: 10000,
    });

    const result = simulateDebtPayoff({
      debts: [paidOffDebt],
      monthlyBudget: Money.fromCents(50000),
      strategy: 'avalanche',
    });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.monthsToPayoff).toBe(0);
      expect(result.value.totalInterestPaid.cents).toBe(0);
      expect(result.value.totalPaid.cents).toBe(0);
      expect(result.value.payoffOrder).toEqual([]);
    }
  });

  it('handles zero-interest debts with exact principal payoff', () => {
    const interestFree = createTestDebt({
      id: 'family',
      remainingCents: 100000,
      interestBps: 0,
      minimumCents: 25000,
    });

    const result = simulateDebtPayoff({
      debts: [interestFree],
      monthlyBudget: Money.fromCents(40000),
      strategy: 'snowball',
    });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.monthsToPayoff).toBe(3); // 400 + 400 + 200
      expect(result.value.totalInterestPaid.cents).toBe(0);
      expect(result.value.totalPaid.cents).toBe(100000);
    }
  });

  it('returns Left when monthly budget is non-positive or below total minimums', () => {
    const debt = createTestDebt({
      id: 'd1',
      remainingCents: 100000,
      interestBps: 100,
      minimumCents: 30000,
    });

    expect(
      simulateDebtPayoff({
        debts: [debt],
        monthlyBudget: Money.zero(),
        strategy: 'snowball',
      }).isLeft(),
    ).toBe(true);

    expect(
      simulateDebtPayoff({
        debts: [debt],
        monthlyBudget: Money.fromCents(20000),
        strategy: 'avalanche',
      }).isLeft(),
    ).toBe(true);
  });

  it('returns Left instead of looping forever when interest exceeds monthly budget', () => {
    const runawayDebt = createTestDebt({
      id: 'runaway',
      remainingCents: 1000000, // R$ 10,000.00
      interestBps: 1000, // 10% / month -> R$ 1,000.00 interest/month
      minimumCents: 10000,
    });

    const result = simulateDebtPayoff({
      debts: [runawayDebt],
      monthlyBudget: Money.fromCents(50000), // Only R$ 500.00/month -> debt grows forever!
      strategy: 'avalanche',
    });

    expect(result.isLeft()).toBe(true);
  });
});

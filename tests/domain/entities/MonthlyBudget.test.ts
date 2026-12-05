/**
 * Unit tests for the MonthlyBudget Domain Entity (validation, remaining balance, and over-budget checks).
 */
import { describe, expect, it } from 'vitest';
import { MonthlyBudget, type MonthlyBudgetProps } from '../../../src/domain/entities/MonthlyBudget';
import { Money } from '../../../src/domain/value-objects/Money';

// Reusable valid baseline props so each test focuses on one variation.
function makeValidBudgetProps(overrides: Partial<MonthlyBudgetProps> = {}): MonthlyBudgetProps {
  return {
    id: 'budget-1',
    month: '2026-12',
    categoryId: 'cat-groceries',
    planned: Money.fromCents(150000),
    ...overrides,
  };
}

describe('MonthlyBudget Entity', () => {
  // Valid creation & trimming
  describe('valid creation', () => {
    it('creates a valid monthly budget and trims id and categoryId', () => {
      const result = MonthlyBudget.create(
        makeValidBudgetProps({ id: '  budget-1  ', categoryId: ' cat-groceries ' }),
      );

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.id).toBe('budget-1');
        expect(result.value.categoryId).toBe('cat-groceries');
        expect(result.value.month).toBe('2026-12');
        expect(result.value.planned.cents).toBe(150000);
      }
    });

    it('allows a zero-cent planned budget', () => {
      const result = MonthlyBudget.create(makeValidBudgetProps({ planned: Money.zero() }));

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.planned.cents).toBe(0);
      }
    });
  });

  // Validation failures
  describe('validation', () => {
    it('returns Left when id or categoryId is blank', () => {
      expect(MonthlyBudget.create(makeValidBudgetProps({ id: '   ' })).isLeft()).toBe(true);
      expect(MonthlyBudget.create(makeValidBudgetProps({ categoryId: '' })).isLeft()).toBe(true);
    });

    it('returns Left when month is not a valid YYYY-MM string', () => {
      expect(MonthlyBudget.create(makeValidBudgetProps({ month: '2026-00' })).isLeft()).toBe(true);
      expect(MonthlyBudget.create(makeValidBudgetProps({ month: '2026-13' })).isLeft()).toBe(true);
      expect(MonthlyBudget.create(makeValidBudgetProps({ month: '2026-1' })).isLeft()).toBe(true);
      expect(MonthlyBudget.create(makeValidBudgetProps({ month: '12/2026' })).isLeft()).toBe(true);
    });

    it('returns Left when planned amount is negative', () => {
      const result = MonthlyBudget.create(makeValidBudgetProps({ planned: Money.fromCents(-100) }));
      expect(result.isLeft()).toBe(true);
    });
  });

  // Planned vs. Actual calculations
  describe('remaining and isOverBudget', () => {
    it('returns positive remaining and false when under budget', () => {
      const result = MonthlyBudget.create(
        makeValidBudgetProps({ planned: Money.fromCents(50000) }),
      );
      expect(result.isRight()).toBe(true);

      if (result.isRight()) {
        expect(result.value.remaining(Money.fromCents(35000)).cents).toBe(15000);
        expect(result.value.isOverBudget(Money.fromCents(35000))).toBe(false);
      }
    });

    it('returns zero remaining and false when actual equals planned exactly', () => {
      const result = MonthlyBudget.create(
        makeValidBudgetProps({ planned: Money.fromCents(50000) }),
      );
      expect(result.isRight()).toBe(true);

      if (result.isRight()) {
        expect(result.value.remaining(Money.fromCents(50000)).cents).toBe(0);
        expect(result.value.isOverBudget(Money.fromCents(50000))).toBe(false);
      }
    });

    it('returns negative remaining and true when actual exceeds planned', () => {
      const result = MonthlyBudget.create(
        makeValidBudgetProps({ planned: Money.fromCents(50000) }),
      );
      expect(result.isRight()).toBe(true);

      if (result.isRight()) {
        expect(result.value.remaining(Money.fromCents(52500)).cents).toBe(-2500);
        expect(result.value.isOverBudget(Money.fromCents(52500))).toBe(true);
      }
    });
  });
});

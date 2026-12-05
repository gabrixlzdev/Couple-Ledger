/**
 * Unit tests for the Transaction Domain Entity (validation invariants, installments, and signedAmount).
 */
import { describe, expect, it } from 'vitest';
import { Transaction, type TransactionProps } from '../../../src/domain/entities/Transaction';
import { Money } from '../../../src/domain/value-objects/Money';

// Reusable valid baseline props so individual tests only override the field under test.
function makeValidProps(overrides: Partial<TransactionProps> = {}): TransactionProps {
  return {
    id: 'tx-1',
    description: 'Grocery shopping',
    amount: Money.fromCents(24550),
    type: 'expense',
    categoryId: 'cat-food',
    ownerId: 'owner-shared',
    occurredOn: '2026-12-05',
    ...overrides,
  };
}

describe('Transaction Entity', () => {
  // Happy paths
  describe('valid creation', () => {
    it('creates a valid one-time expense and trims whitespace on text fields', () => {
      const result = Transaction.create(
        makeValidProps({
          id: '  tx-1  ',
          description: '  Supermarket  ',
          categoryId: ' cat-food ',
          ownerId: ' owner-shared ',
        }),
      );

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.id).toBe('tx-1');
        expect(result.value.description).toBe('Supermarket');
        expect(result.value.categoryId).toBe('cat-food');
        expect(result.value.ownerId).toBe('owner-shared');
        expect(result.value.amount.cents).toBe(24550);
        expect(result.value.installment).toBeUndefined();
      }
    });

    it('creates a valid installment transaction and trims groupId', () => {
      const result = Transaction.create(
        makeValidProps({
          installment: { groupId: ' grp-tv ', number: 2, total: 6 },
        }),
      );

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.installment).toEqual({ groupId: 'grp-tv', number: 2, total: 6 });
      }
    });
  });

  // Core field validation failures
  describe('field validation', () => {
    it('returns Left when required text fields are empty or whitespace', () => {
      expect(Transaction.create(makeValidProps({ id: '   ' })).isLeft()).toBe(true);
      expect(Transaction.create(makeValidProps({ description: '' })).isLeft()).toBe(true);
      expect(Transaction.create(makeValidProps({ categoryId: '  ' })).isLeft()).toBe(true);
      expect(Transaction.create(makeValidProps({ ownerId: '' })).isLeft()).toBe(true);
    });

    it('returns Left when amount is zero or negative', () => {
      expect(Transaction.create(makeValidProps({ amount: Money.zero() })).isLeft()).toBe(true);
      expect(Transaction.create(makeValidProps({ amount: Money.fromCents(-100) })).isLeft()).toBe(
        true,
      );
    });

    it('returns Left for malformed or impossible calendar dates', () => {
      expect(Transaction.create(makeValidProps({ occurredOn: '05/12/2026' })).isLeft()).toBe(true);
      expect(Transaction.create(makeValidProps({ occurredOn: '2026-13-01' })).isLeft()).toBe(true);
      expect(Transaction.create(makeValidProps({ occurredOn: '2026-02-31' })).isLeft()).toBe(true);
    });
  });

  // Installment validation failures
  describe('installment validation', () => {
    it('returns Left when installment groupId is blank', () => {
      const result = Transaction.create(
        makeValidProps({ installment: { groupId: '   ', number: 1, total: 3 } }),
      );
      expect(result.isLeft()).toBe(true);
    });

    it('returns Left when installment number or total is not an integer', () => {
      const floatNumber = Transaction.create(
        makeValidProps({ installment: { groupId: 'grp-1', number: 1.5, total: 3 } }),
      );
      const floatTotal = Transaction.create(
        makeValidProps({ installment: { groupId: 'grp-1', number: 1, total: 3.5 } }),
      );

      expect(floatNumber.isLeft()).toBe(true);
      expect(floatTotal.isLeft()).toBe(true);
    });

    it('returns Left when total is less than 2 or number is outside 1..total', () => {
      const totalOne = Transaction.create(
        makeValidProps({ installment: { groupId: 'grp-1', number: 1, total: 1 } }),
      );
      const numberZero = Transaction.create(
        makeValidProps({ installment: { groupId: 'grp-1', number: 0, total: 3 } }),
      );
      const numberAboveTotal = Transaction.create(
        makeValidProps({ installment: { groupId: 'grp-1', number: 4, total: 3 } }),
      );

      expect(totalOne.isLeft()).toBe(true);
      expect(numberZero.isLeft()).toBe(true);
      expect(numberAboveTotal.isLeft()).toBe(true);
    });
  });

  // Signed balance helper
  describe('signedAmount', () => {
    it('returns positive Money for income and negative Money for expense', () => {
      const income = Transaction.create(
        makeValidProps({ type: 'income', amount: Money.fromCents(500000) }),
      );
      const expense = Transaction.create(
        makeValidProps({ type: 'expense', amount: Money.fromCents(12500) }),
      );

      expect(income.isRight()).toBe(true);
      expect(expense.isRight()).toBe(true);

      if (income.isRight() && expense.isRight()) {
        expect(income.value.signedAmount().cents).toBe(500000);
        expect(expense.value.signedAmount().cents).toBe(-12500);
      }
    });
  });
});

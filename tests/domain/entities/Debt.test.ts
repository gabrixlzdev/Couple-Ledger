/**
 * Unit tests for the Debt Domain Entity (invariants, monthly interest, and immutable payments).
 */
import { describe, expect, it } from 'vitest';
import { Debt, type DebtProps } from '../../../src/domain/entities/Debt';
import { Money } from '../../../src/domain/value-objects/Money';

// Reusable valid baseline props so each test overrides only the scenario under test.
function makeValidDebtProps(overrides: Partial<DebtProps> = {}): DebtProps {
  return {
    id: 'debt-1',
    name: 'Car Loan',
    creditor: 'Bank A',
    ownerId: 'owner-shared',
    total: Money.fromCents(2000000),
    remaining: Money.fromCents(1000000),
    interestBps: 150, // 1.50% per month
    minimumPayment: Money.fromCents(50000),
    dueDay: 10,
    ...overrides,
  };
}

describe('Debt Entity', () => {
  // Creation & derived status
  describe('valid creation', () => {
    it('creates an active debt and trims text fields', () => {
      const result = Debt.create(
        makeValidDebtProps({
          id: ' debt-1 ',
          name: ' Car Loan ',
          creditor: ' Bank A ',
          ownerId: ' owner-shared ',
        }),
      );

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.id).toBe('debt-1');
        expect(result.value.name).toBe('Car Loan');
        expect(result.value.creditor).toBe('Bank A');
        expect(result.value.ownerId).toBe('owner-shared');
        expect(result.value.status).toBe('active');
      }
    });

    it('derives paid_off status automatically when remaining is zero', () => {
      const result = Debt.create(makeValidDebtProps({ remaining: Money.zero() }));

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.status).toBe('paid_off');
      }
    });
  });

  // Invariant validation failures
  describe('validation', () => {
    it('returns Left when required text fields are blank', () => {
      expect(Debt.create(makeValidDebtProps({ id: '  ' })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ name: '' })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ creditor: ' ' })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ ownerId: '' })).isLeft()).toBe(true);
    });

    it('returns Left when total is zero or negative', () => {
      expect(Debt.create(makeValidDebtProps({ total: Money.zero() })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ total: Money.fromCents(-100) })).isLeft()).toBe(true);
    });

    it('returns Left when remaining is negative or exceeds total', () => {
      expect(Debt.create(makeValidDebtProps({ remaining: Money.fromCents(-1) })).isLeft()).toBe(
        true,
      );
      expect(
        Debt.create(
          makeValidDebtProps({
            total: Money.fromCents(10000),
            remaining: Money.fromCents(10001),
          }),
        ).isLeft(),
      ).toBe(true);
    });

    it('returns Left when interestBps is negative or non-integer', () => {
      expect(Debt.create(makeValidDebtProps({ interestBps: -10 })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ interestBps: 1.5 })).isLeft()).toBe(true);
    });

    it('returns Left when minimumPayment is negative or dueDay is outside 1..31', () => {
      expect(
        Debt.create(makeValidDebtProps({ minimumPayment: Money.fromCents(-1) })).isLeft(),
      ).toBe(true);
      expect(Debt.create(makeValidDebtProps({ dueDay: 0 })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ dueDay: 32 })).isLeft()).toBe(true);
      expect(Debt.create(makeValidDebtProps({ dueDay: 15.5 })).isLeft()).toBe(true);
    });
  });

  // Monthly interest calculations in basis points
  describe('monthlyInterest', () => {
    it('calculates exact monthly interest in cents from basis points', () => {
      const result = Debt.create(
        makeValidDebtProps({
          total: Money.fromCents(100000),
          remaining: Money.fromCents(100000),
          interestBps: 250, // 2.50%
        }),
      );

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.monthlyInterest().cents).toBe(2500);
      }
    });

    it('returns zero interest when interestBps is 0 and rounds fractional cents cleanly', () => {
      const zeroRate = Debt.create(makeValidDebtProps({ interestBps: 0 }));
      const fractional = Debt.create(
        makeValidDebtProps({
          total: Money.fromCents(1000),
          remaining: Money.fromCents(333),
          interestBps: 150, // 333 * 150 / 10000 = 4.995 -> 5 cents
        }),
      );

      if (zeroRate.isRight() && fractional.isRight()) {
        expect(zeroRate.value.monthlyInterest().cents).toBe(0);
        expect(fractional.value.monthlyInterest().cents).toBe(5);
      }
    });
  });

  // Immutable payment application
  describe('applyPayment', () => {
    it('reduces remaining balance immutably without modifying the original Debt', () => {
      const created = Debt.create(
        makeValidDebtProps({
          total: Money.fromCents(100000),
          remaining: Money.fromCents(80000),
        }),
      );
      expect(created.isRight()).toBe(true);

      if (created.isRight()) {
        const updated = created.value.applyPayment(Money.fromCents(20000));
        expect(updated.isRight()).toBe(true);

        if (updated.isRight()) {
          expect(created.value.remaining.cents).toBe(80000);
          expect(updated.value.remaining.cents).toBe(60000);
          expect(updated.value.status).toBe('active');
        }
      }
    });

    it('clamps overpayment to zero and transitions status to paid_off', () => {
      const created = Debt.create(
        makeValidDebtProps({
          total: Money.fromCents(50000),
          remaining: Money.fromCents(10000),
        }),
      );
      expect(created.isRight()).toBe(true);

      if (created.isRight()) {
        const paid = created.value.applyPayment(Money.fromCents(15000));
        expect(paid.isRight()).toBe(true);

        if (paid.isRight()) {
          expect(paid.value.remaining.cents).toBe(0);
          expect(paid.value.status).toBe('paid_off');
        }
      }
    });

    it('returns Left when payment is zero or negative', () => {
      const created = Debt.create(makeValidDebtProps());
      expect(created.isRight()).toBe(true);

      if (created.isRight()) {
        expect(created.value.applyPayment(Money.zero()).isLeft()).toBe(true);
        expect(created.value.applyPayment(Money.fromCents(-500)).isLeft()).toBe(true);
      }
    });
  });
});

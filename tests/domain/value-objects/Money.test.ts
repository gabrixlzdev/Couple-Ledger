/**
 * Unit tests for the Money Value Object (creation, validation, immutability, and arithmetic).
 */
import { describe, expect, it } from 'vitest';
import { Money } from '../../../src/domain/value-objects/Money';

describe('Money Value Object', () => {
  // Creation & validation invariants
  describe('creation and validation', () => {
    it('creates Money from positive, zero, and negative integer cents', () => {
      expect(Money.fromCents(1050).cents).toBe(1050);
      expect(Money.fromCents(0).cents).toBe(0);
      expect(Money.fromCents(-500).cents).toBe(-500);
      expect(Money.zero().cents).toBe(0);
    });

    it('normalizes negative zero (-0) to 0', () => {
      expect(Money.fromCents(-0).cents).toBe(0);
    });

    it('throws when given floats, NaN, Infinity, or unsafe integers', () => {
      expect(() => Money.fromCents(10.5)).toThrow('Money cents must be a safe integer');
      expect(() => Money.fromCents(Number.NaN)).toThrow();
      expect(() => Money.fromCents(Number.POSITIVE_INFINITY)).toThrow();
      expect(() => Money.fromCents(Number.MAX_SAFE_INTEGER + 1)).toThrow();
    });
  });

  // Immutable arithmetic operations
  describe('arithmetic', () => {
    it('adds two Money instances without mutating the originals', () => {
      const a = Money.fromCents(1050);
      const b = Money.fromCents(250);
      const sum = a.add(b);

      expect(sum.cents).toBe(1300);
      expect(a.cents).toBe(1050);
      expect(b.cents).toBe(250);
    });

    it('subtracts two Money instances and supports negative balances', () => {
      const planned = Money.fromCents(50000);
      const actual = Money.fromCents(52500);

      expect(planned.subtract(actual).cents).toBe(-2500);
    });

    it('throws when arithmetic overflows safe integer bounds', () => {
      const max = Money.fromCents(Number.MAX_SAFE_INTEGER);
      const min = Money.fromCents(Number.MIN_SAFE_INTEGER);

      expect(() => max.add(Money.fromCents(1))).toThrow();
      expect(() => min.subtract(Money.fromCents(1))).toThrow();
    });
  });

  // Value comparison and sign helpers
  describe('comparison and sign checks', () => {
    it('compares equality by cent value rather than object reference', () => {
      expect(Money.fromCents(1000).equals(Money.fromCents(1000))).toBe(true);
      expect(Money.fromCents(1000).equals(Money.fromCents(999))).toBe(false);
    });

    it('correctly identifies positive, negative, and zero amounts', () => {
      expect(Money.fromCents(1).isPositive()).toBe(true);
      expect(Money.fromCents(1).isNegative()).toBe(false);

      expect(Money.fromCents(-1).isPositive()).toBe(false);
      expect(Money.fromCents(-1).isNegative()).toBe(true);

      expect(Money.zero().isPositive()).toBe(false);
      expect(Money.zero().isNegative()).toBe(false);
    });
  });

  // Deterministic couple splits and installment allocation
  describe('allocate', () => {
    it('splits an odd cent 50/50 deterministically without losing a cent', () => {
      const parts = Money.fromCents(1001).allocate([1, 1]);

      expect(parts.map((part) => part.cents)).toEqual([501, 500]);
    });

    it('supports proportional basis-point splits (60% / 40%)', () => {
      const parts = Money.fromCents(10000).allocate([6000, 4000]);

      expect(parts.map((part) => part.cents)).toEqual([6000, 4000]);
    });

    it('distributes installment remainders across the earliest shares', () => {
      const threeWayTen = Money.fromCents(1000).allocate([1, 1, 1]);
      const threeWayTenAndOne = Money.fromCents(1001).allocate([1, 1, 1]);

      expect(threeWayTen.map((part) => part.cents)).toEqual([334, 333, 333]);
      expect(threeWayTenAndOne.map((part) => part.cents)).toEqual([334, 334, 333]);
    });

    it('preserves exact sum for negative amounts and zero amounts', () => {
      const negativeParts = Money.fromCents(-1001).allocate([1, 1]);
      const zeroParts = Money.zero().allocate([1, 1]);

      expect(negativeParts.map((part) => part.cents)).toEqual([-501, -500]);
      expect(zeroParts.map((part) => part.cents)).toEqual([0, 0]);
    });

    it('never gives remainder cents to a zero-weight share', () => {
      const parts = Money.fromCents(1001).allocate([0, 1, 1]);

      expect(parts.map((part) => part.cents)).toEqual([0, 501, 500]);
    });

    it('throws when ratios are empty, all zero, negative, or non-integer', () => {
      const money = Money.fromCents(1000);

      expect(() => money.allocate([])).toThrow();
      expect(() => money.allocate([0, 0])).toThrow();
      expect(() => money.allocate([-1, 2])).toThrow();
      expect(() => money.allocate([1.5, 2])).toThrow();
      expect(() => money.allocate([Number.NaN, 1])).toThrow();
    });
  });
});

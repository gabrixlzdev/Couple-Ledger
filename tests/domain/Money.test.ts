/**
 * Unit tests for the Money Value Object (creation, validation, immutability, and arithmetic).
 */
import { describe, expect, it } from 'vitest';
import { Money } from '../../src/domain/value-objects/Money';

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
});

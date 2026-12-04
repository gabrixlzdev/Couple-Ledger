/**
 * Sanity test verifying Vitest setup and illustrating why currency uses integer cents.
 */
import { describe, it, expect } from 'vitest';

describe('Monetary math sanity check', () => {
  it('proves that floating-point 0.1+0.2 is not equal to 0.3', () => {
    // Binary floating-point rounding causes 0.1 + 0.2 === 0.30000000000000004.
    expect(0.1 + 0.2).not.toBe(0.3);
  });

  it('proves that integer cents 10 + 20 is strictly equal to 30', () => {
    // Whole integers represent cents exactly in base 2 without rounding drift.
    expect(10 + 20).toBe(30);
  });
});

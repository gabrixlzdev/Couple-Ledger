/**
 * Domain Value Object representing an exact monetary amount in integer cents.
 * Immutable: arithmetic operations always return a new Money instance.
 */
export class Money {
  // Private constructor enforces creation through validated static factories.
  private constructor(public readonly cents: number) {}

  /**
   * Creates a validated Money instance from integer cents (positive, zero, or negative).
   * Throws an Error if cents is a float, NaN, or outside safe integer bounds.
   */
  static fromCents(cents: number): Money {
    if (!Number.isSafeInteger(cents)) {
      throw new Error('Money cents must be a safe integer');
    }
    // Normalize JavaScript -0 to 0 so strict equality checks (Object.is / toBe) stay predictable.
    return new Money(cents === 0 ? 0 : cents);
  }

  /** Returns a zero-cent Money instance. */
  static zero(): Money {
    return Money.fromCents(0);
  }

  /** Returns a new Money equal to this + other. */
  add(other: Money): Money {
    return Money.fromCents(this.cents + other.cents);
  }

  /** Returns a new Money equal to this - other. */
  subtract(other: Money): Money {
    return Money.fromCents(this.cents - other.cents);
  }

  /** Checks value equality between two Money instances. */
  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  /** True when cents > 0. */
  isPositive(): boolean {
    return this.cents > 0;
  }

  /** True when cents < 0. */
  isNegative(): boolean {
    return this.cents < 0;
  }

  /**
   * Splits this Money across positive/zero integer ratios deterministically
   * so the sum of returned Money parts always equals this.cents exactly.
   * Example: Money.fromCents(1001).allocate([1, 1]) -> [501, 500]
   */
  allocate(ratios: readonly number[]): Money[] {
    // 1. Validate ratios:
    if (ratios.length === 0) {
      throw new Error('Ratios array must not be empty');
    }

    let totalRatio = 0;

    for (const ratio of ratios) {
      if (!Number.isSafeInteger(ratio) || ratio < 0) {
        throw new Error('Ratios must be safe integers and non-negative');
      }
      totalRatio += ratio;
    }

    if (totalRatio <= 0) {
      throw new Error('Total ratio must be greater than zero');
    }

    const shares = ratios.map((ratio) => Math.trunc((this.cents * ratio) / totalRatio));

    let remainder = this.cents - shares.reduce((sum, share) => sum + share, 0);
    const step = remainder > 0 ? 1 : -1;

    while (remainder !== 0) {
      for (let i = 0; i < ratios.length && remainder !== 0; i++) {
        const ratio = ratios[i];
        const share = shares[i];

        // Skip 0-weight shares and satisfy noUncheckedIndexedAccess safely.
        if (ratio !== undefined && share !== undefined && ratio > 0) {
          shares[i] = share + step;
          remainder -= step;
        }
      }
    }

    return shares.map((share) => Money.fromCents(share));
  }
}

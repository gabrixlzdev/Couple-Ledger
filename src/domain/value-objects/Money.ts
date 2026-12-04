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
}

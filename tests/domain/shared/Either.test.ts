/**
 * Unit tests for the functional Either<L, R> error-handling utility.
 */
import { describe, expect, it } from 'vitest';
import { type Either, left, right } from '../../../src/domain/shared/Either';

// Small helper simulating a Use Case returning an explicit failure or success.
function divideSafe(dividend: number, divisor: number): Either<string, number> {
  if (divisor === 0) {
    return left('Cannot divide by zero');
  }

  return right(dividend / divisor);
}

describe('Either<L, R>', () => {
  it('creates a Left branch representing a failure and narrows its type', () => {
    const result = divideSafe(10, 0);

    expect(result.isLeft()).toBe(true);
    expect(result.isRight()).toBe(false);

    if (result.isLeft()) {
      expect(result.value).toBe('Cannot divide by zero');
    }
  });

  it('creates a Right branch representing a success and narrows its type', () => {
    const result = divideSafe(10, 2);

    expect(result.isRight()).toBe(true);
    expect(result.isLeft()).toBe(false);

    if (result.isRight()) {
      expect(result.value).toBe(5);
    }
  });
});

/**
 * Functional Either<L, R> union type for explicit, type-safe error handling.
 * Convention: Left<L, R> holds an expected failure; Right<L, R> holds a success value.
 */
export type Either<L, R> = Left<L, R> | Right<L, R>;

/** Represents the failure branch of an Either result. */
export class Left<L, R> {
  constructor(public readonly value: L) {}

  /** Type guard narrowing Either<L, R> to Left<L, R>. */
  isLeft(): this is Left<L, R> {
    return true;
  }

  /** Type guard narrowing Either<L, R> to Right<L, R>. */
  isRight(): this is Right<L, R> {
    return false;
  }
}

/** Represents the success branch of an Either result. */
export class Right<L, R> {
  constructor(public readonly value: R) {}

  /** Type guard narrowing Either<L, R> to Left<L, R>. */
  isLeft(): this is Left<L, R> {
    return false;
  }

  /** Type guard narrowing Either<L, R> to Right<L, R>. */
  isRight(): this is Right<L, R> {
    return true;
  }
}

/** Factory helper creating a failure (Left) result. */
export function left<L, R>(value: L): Either<L, R> {
  return new Left(value);
}

/** Factory helper creating a success (Right) result. */
export function right<L, R>(value: R): Either<L, R> {
  return new Right(value);
}

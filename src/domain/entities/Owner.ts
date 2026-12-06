/**
 * Domain Entity representing a financial owner in the household (an individual partner or Shared).
 * Uses basis points (0..10000) for default expense split percentages (5000 = 50.00%).
 */
import { type Either, left, right } from '../shared/Either';

export type OwnerKind = 'partner' | 'shared';

export interface OwnerProps {
  readonly id: string;
  readonly name: string;
  readonly kind: OwnerKind;
  readonly defaultSplitBps: number; // 0..10000 (e.g., 5000 = 50.00%)
}

export class Owner {
  private constructor(private readonly props: OwnerProps) {}

  /**
   * Validates owner invariants and returns Right(Owner) or Left(errorMessage).
   */
  static create(props: OwnerProps): Either<string, Owner> {
    // 1. Trim id and name; return left('...') if either is empty.
    const id = props.id.trim();
    const name = props.name.trim();
    if (id === '' || name === '') {
      return left('ID and name cannot be empty');
    }
    // 2. Validate defaultSplitBps is a safe integer between 0 and 10000 (inclusive).
    if (
      !Number.isInteger(props.defaultSplitBps) ||
      props.defaultSplitBps < 0 ||
      props.defaultSplitBps > 10000
    ) {
      return left('default split basis points must be an integer between 0 and 10000');
    }

    return right(new Owner({ ...props, id, name }));
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get kind(): OwnerKind {
    return this.props.kind;
  }

  get defaultSplitBps(): number {
    return this.props.defaultSplitBps;
  }
}

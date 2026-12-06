/**
 * Domain Entity representing a couple savings goal or individual wishlist item.
 * Supports optional targetMonth deadlines and required monthly saving calculations.
 */
import { type Either, left, right } from '../shared/Either';
import { Money } from '../value-objects/Money';

export type GoalPriority = 'low' | 'medium' | 'high';
export type GoalStatus = 'planned' | 'completed';

export interface GoalProps {
  readonly id: string;
  readonly title: string;
  readonly ownerId: string;
  readonly target: Money;
  readonly saved: Money;
  readonly priority: GoalPriority;
  readonly targetMonth?: string; // Optional YYYY-MM deadline (e.g., '2027-12')
}

/** Validates strict YYYY-MM format with month between 01 and 12. */
function isValidYearMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Returns how many months lie between two valid YYYY-MM strings (end - start). */
function monthsBetween(startYearMonth: string, endYearMonth: string): number {
  const [startYear, startMonth] = startYearMonth.split('-').map(Number);
  const [endYear, endMonth] = endYearMonth.split('-').map(Number);
  return (Number(endYear) - Number(startYear)) * 12 + (Number(endMonth) - Number(startMonth));
}

export class Goal {
  private constructor(
    private readonly props: GoalProps,
    public readonly status: GoalStatus,
  ) {}

  /**
   * Validates goal invariants and derives status ('completed' when saved === target).
   */
  static create(props: GoalProps): Either<string, Goal> {
    // 1. Trim id, title, ownerId; return left('...') if any is empty.
    const id = props.id.trim();
    const title = props.title.trim();
    const ownerId = props.ownerId.trim();
    if (id === '' || title === '' || ownerId === '') {
      return left('ID, title, and owner ID cannot be empty');
    }
    // 2. Validate target is strictly positive: if (!props.target.isPositive()), return left('...').
    if (!props.target.isPositive()) {
      return left('Target amount must be strictly positive');
    }
    // 3. Validate saved is non-negative and <= target.cents (watch De Morgan ||!).
    if (props.saved.isNegative() || props.saved.cents > props.target.cents) {
      return left('Saved amount must be a non-negative value and cannot exceed the target amount');
    }
    // 4. If props.targetMonth !== undefined, validate isValidYearMonth(props.targetMonth).
    if (props.targetMonth !== undefined && !isValidYearMonth(props.targetMonth)) {
      return left('Target month must be in YYYY-MM format with a valid month  (01-12)');
    }
    // 5. Derive status: props.saved.cents === props.target.cents ? 'completed' : 'planned'.
    const status = props.saved.cents === props.target.cents ? 'completed' : 'planned';
    // 6. Return right(new Goal({ ...props, id, title, ownerId }, status)).
    return right(new Goal({ ...props, id, title, ownerId }, status));
  }

  get id(): string {
    return this.props.id;
  }

  get title(): string {
    return this.props.title;
  }

  get ownerId(): string {
    return this.props.ownerId;
  }

  get target(): Money {
    return this.props.target;
  }

  get saved(): Money {
    return this.props.saved;
  }

  get priority(): GoalPriority {
    return this.props.priority;
  }

  get targetMonth(): string | undefined {
    return this.props.targetMonth;
  }

  /** Returns how much money is still needed to reach the goal target. */
  remainingToSave(): Money {
    return this.props.target.subtract(this.props.saved);
  }

  /**
   * Adds positive savings immutably, clamping at target and marking status 'completed' when reached.
   */
  addSavings(amount: Money): Either<string, Goal> {
    if (!amount.isPositive()) {
      return left('Savings contribution must be positive');
    }

    const nextSavedCents = Math.min(this.props.target.cents, this.props.saved.cents + amount.cents);
    return Goal.create({ ...this.props, saved: Money.fromCents(nextSavedCents) });
  }

  /**
   * Calculates the monthly saving required from currentMonth to reach target by targetMonth.
   * Uses Math.ceil so rounding never leaves you 1 cent short of the target.
   */
  requiredMonthlySaving(currentMonth: string): Either<string, Money> {
    if (!isValidYearMonth(currentMonth)) {
      return left('Current month must be YYYY-MM');
    }
    if (!this.props.targetMonth) {
      return left('Goal does not have a target month');
    }
    const monthsLeft = monthsBetween(currentMonth, this.props.targetMonth);
    if (monthsLeft <= 0) {
      return left('Target month must be after current month');
    }

    const perMonthCents = Math.ceil(this.remainingToSave().cents / monthsLeft);
    return right(Money.fromCents(perMonthCents));
  }
}

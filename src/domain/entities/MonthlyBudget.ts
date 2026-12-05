/**
 * Domain Entity representing a planned monthly budget for a single category.
 * Self-validating: returns Either<string, MonthlyBudget> on creation.
 */
import { type Either, left, right } from '../shared/Either';
import { type Money } from '../value-objects/Money';

export interface MonthlyBudgetProps {
  readonly id: string;
  readonly month: string; // Format: YYYY-MM (e.g., '2026-12')
  readonly categoryId: string;
  readonly planned: Money;
}

/**
 * Validates strict YYYY-MM format with month between 01 and 12.
 */
function isValidYearMonth(value: string): boolean {
  // Regex checks 4 digits, hyphen, then either 01-09 or 10-12.
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export class MonthlyBudget {
  private constructor(private readonly props: MonthlyBudgetProps) {}

  /**
   * Validates invariants and returns Right(MonthlyBudget) or Left(errorMessage).
   */
  static create(props: MonthlyBudgetProps): Either<string, MonthlyBudget> {
    // 1. Trim id and categoryId; return left('...') if either is empty.
    const id = props.id.trim();
    const categoryId = props.categoryId.trim();
    if (id === '' || categoryId === '') {
      return left('id and categoryId must not be empty');
    }
    // 2. Validate props.month with isValidYearMonth(props.month); return left('...') if invalid.
    if (!isValidYearMonth(props.month)) {
      return left('month must be in YYYY-MM format with a valid month');
    }
    // 3. Reject negative planned amounts: if (props.planned.isNegative()), return left('...').
    if (props.planned.isNegative()) {
      return left('planned amount cannot be negative');
    }

    return right(new MonthlyBudget({ ...props, id, categoryId }));
  }

  get id(): string {
    return this.props.id;
  }

  get month(): string {
    return this.props.month;
  }

  get categoryId(): string {
    return this.props.categoryId;
  }

  get planned(): Money {
    return this.props.planned;
  }

  /**
   * Returns planned minus actualSpent (negative when over budget).
   */
  remaining(actualSpent: Money): Money {
    return this.props.planned.subtract(actualSpent);
  }

  /**
   * Returns true when actualSpent exceeds the planned budget.
   */
  isOverBudget(actualSpent: Money): boolean {
    return this.remaining(actualSpent).isNegative();
  }
}

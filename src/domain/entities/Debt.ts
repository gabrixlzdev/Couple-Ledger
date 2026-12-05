/**
 * Domain Entity representing a pending household debt with integer-cent balances
 * and monthly interest expressed in basis points (100 bps = 1.00%).
 */
import { type Either, left, right } from '../shared/Either';
import { Money } from '../value-objects/Money';

export type DebtStatus = 'active' | 'paid_off';

export interface DebtProps {
  readonly id: string;
  readonly name: string;
  readonly creditor: string;
  readonly ownerId: string;
  readonly total: Money;
  readonly remaining: Money;
  readonly interestBps: number; // Monthly interest in basis points (e.g., 250 = 2.50%/month)
  readonly minimumPayment: Money;
  readonly dueDay: number; // Day of month: 1..31
}

export class Debt {
  private constructor(
    private readonly props: DebtProps,
    public readonly status: DebtStatus,
  ) {}

  /**
   * Validates debt invariants and derives status from remaining balance.
   */
  static create(props: DebtProps): Either<string, Debt> {
    // 1. Trim id, name, creditor, ownerId; return left('...') if any is empty.
    const id = props.id.trim();
    const name = props.name.trim();
    const creditor = props.creditor.trim();
    const ownerId = props.ownerId.trim();

    if (id === '' || name === '' || creditor === '' || ownerId === '') {
      return left('id, name, creditor, and ownerId must be non-empty strings');
    }

    // 2. Validate total is strictly positive: if (!props.total.isPositive()), return left('...').
    if (!props.total.isPositive()) {
      return left('total amount must be strictly positive');
    }
    // 3. Validate remaining: cannot be negative and cannot exceed total.cents.
    if (props.remaining.isNegative() || props.remaining.cents > props.total.cents) {
      return left('remaining amount cannot be negative or exceed total amount');
    }
    // 4. Validate interestBps: must be a safe integer >= 0.
    if (!Number.isSafeInteger(props.interestBps) || props.interestBps < 0) {
      return left('interestBps must be a safe integer');
    }
    // 5. Validate minimumPayment: cannot be negative.
    if (props.minimumPayment.isNegative()) {
      return left('minimum payment cannot be negative');
    }
    // 6. Validate dueDay: must be an integer between 1 and 31 (inclusive).
    if (!Number.isInteger(props.dueDay) || props.dueDay < 1 || props.dueDay > 31) {
      return left('due day must be an integer between 1 and 31 (inclusive)');
    }
    // 7. Derive status: props.remaining.cents === 0 ? 'paid_off' : 'active'.
    const status = props.remaining.cents === 0 ? 'paid_off' : 'active';

    return right(new Debt({ ...props, id, name, creditor, ownerId }, status));
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get creditor(): string {
    return this.props.creditor;
  }

  get ownerId(): string {
    return this.props.ownerId;
  }

  get total(): Money {
    return this.props.total;
  }

  get remaining(): Money {
    return this.props.remaining;
  }

  get interestBps(): number {
    return this.props.interestBps;
  }

  get minimumPayment(): Money {
    return this.props.minimumPayment;
  }

  get dueDay(): number {
    return this.props.dueDay;
  }

  /**
   * Calculates one month of interest on the remaining balance (rounded to nearest cent).
   */
  monthlyInterest(): Money {
    const result = Math.round((this.props.remaining.cents * this.props.interestBps) / 10000);
    return Money.fromCents(result); // Return Money.fromCents(...) with the computed result
  }

  /**
   * Applies a positive payment and returns a new immutable Debt with updated remaining balance.
   * Overpayments clamp remaining to 0 cents and mark status as 'paid_off'.
   */
  applyPayment(payment: Money): Either<string, Debt> {
    if (!payment.isPositive()) {
      return left('payment must be positive');
    }

    const nextCents = Math.max(0, this.props.remaining.cents - payment.cents);

    return Debt.create({ ...this.props, remaining: Money.fromCents(nextCents) });
  }
}

/**
 * Domain Entity representing a single household income or expense entry.
 * Self-validating: returns Either<string, Transaction> instead of throwing on business rule failures.
 */
import { type Either, left, right } from '../shared/Either';
import { Money } from '../value-objects/Money';

export type TransactionType = 'income' | 'expense';

export interface InstallmentInfo {
  readonly groupId: string;
  readonly number: number;
  readonly total: number;
}

export interface TransactionProps {
  readonly id: string;
  readonly description: string;
  readonly amount: Money;
  readonly type: TransactionType;
  readonly categoryId: string;
  readonly ownerId: string;
  readonly occurredOn: string;
  readonly installment?: InstallmentInfo;
}

/**
 * Validates strict YYYY-MM-DD format and rejects impossible dates like 2026-02-31.
 */
function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  // Date.UTC overflows invalid dates (e.g., Feb 31 -> Mar 3), so round-trip values won't match.
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export class Transaction {
  //Private constructor guarantes all Transaction instances pass Transaction.create() validation.
  private constructor(private readonly props: TransactionProps) {}
  /**
   * Validates domain invariants and returns Right(Transaction) or Left(errorMessage).
   */

  static create(props: TransactionProps): Either<string, Transaction> {
    // Trim and validate required string identifiers and description.
    const id = props.id.trim();
    const description = props.description.trim();
    const categoryId = props.categoryId.trim();
    const ownerId = props.ownerId.trim();

    if (id === '' || description === '' || categoryId === '' || ownerId === '') {
      return left('Transaction id, description, categoryId, and ownerId must be non-empty strings');
    }

    // Amount must be strictly positive; transaction type ('income' | 'expense') carries the sign.
    if (!props.amount.isPositive()) {
      return left('Transaction amount must be positive');
    }

    // Reject malformed or impossible calendar dates (e.g., 2026-02-31).
    if (!isValidIsoDate(props.occurredOn)) {
      return left('Transaction date must be a valid YYYY-MM-DD date');
    }

    // Validate optional installment metadata when present.
    let installment: InstallmentInfo | undefined;
    if (props.installment) {
      const groupId = props.installment.groupId.trim();
      if (groupId.length === 0) {
        return left('Transaction installment groupId must be a non-empty string');
      }

      if (
        !Number.isInteger(props.installment.number) ||
        !Number.isInteger(props.installment.total)
      ) {
        return left('Transaction installment number and total must be integers');
      }

      if (props.installment.total < 2) {
        return left('Transaction installment total must be at least 2');
      }

      if (props.installment.number < 1 || props.installment.number > props.installment.total) {
        return left('Transaction installment number must be between 1 and total');
      }

      installment = {
        groupId,
        number: props.installment.number,
        total: props.installment.total,
      };
    }

    return right(
      new Transaction({
        ...props,
        id,
        description,
        categoryId,
        ownerId,
        installment,
      }),
    );
  }

  get id(): string {
    return this.props.id;
  }

  get description(): string {
    return this.props.description;
  }

  get amount(): Money {
    return this.props.amount;
  }

  get type(): TransactionType {
    return this.props.type;
  }

  get categoryId(): string {
    return this.props.categoryId;
  }

  get ownerId(): string {
    return this.props.ownerId;
  }

  get occurredOn(): string {
    return this.props.occurredOn;
  }

  get installment(): InstallmentInfo | undefined {
    return this.props.installment;
  }

  /**
   * Returns +amount for income and -amount for expense (useful for net balance sums).
   */
  signedAmount(): Money {
    if (this.props.type === 'income') {
      return this.props.amount;
    } else {
      return Money.fromCents(-this.props.amount.cents);
    }
  }
}

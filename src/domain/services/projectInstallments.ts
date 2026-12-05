/**
 * Domain Service that projects a multi-installment credit card purchase into
 * individual monthly Transaction entities with deterministic odd-cent allocation.
 */
import { Transaction, type TransactionType } from '../entities/Transaction';
import { type Either, left, right } from '../shared/Either';
import { type Money } from '../value-objects/Money';

export interface ProjectInstallmentsInput {
  readonly groupId: string;
  readonly description: string;
  readonly totalAmount: Money;
  readonly totalInstallments: number;
  readonly type: TransactionType;
  readonly categoryId: string;
  readonly ownerId: string;
  readonly firstOccurredOn: string; // YYYY-MM-DD
  readonly generateId: (installmentNumber: number) => string;
}

/**
 * Adds months to a valid YYYY-MM-DD date, clamping to the last day of the target month
 * (e.g., 2026-12-31 + 2 months -> 2027-02-28).
 */
function addMonthsClamped(isoDate: string, monthsToAdd: number): string {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const startYear = Number(yearStr);
  const startMonthIndex = Number(monthStr) - 1; // 0-based (0 = Jan, 11 = Dec)
  const startDay = Number(dayStr);

  // Compute target year and 0-based month cleanly across year boundaries.
  const totalMonths = startYear * 12 + startMonthIndex + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths % 12;

  // Day 0 of the *next* month gives the exact number of days in the target month (28..31).
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, daysInTargetMonth);

  const yyyy = String(targetYear).padStart(4, '0');
  const mm = String(targetMonthIndex + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Projects a purchase into N monthly Transaction entities whose amounts sum to totalAmount.
 */
export function projectInstallments(
  input: ProjectInstallmentsInput,
): Either<string, Transaction[]> {
  // Validate installment count, total amount, and ISO date format before allocating.
  if (!Number.isInteger(input.totalInstallments) || input.totalInstallments < 2) {
    return left('Total installments must be an integer >= 2');
  }

  if (!input.totalAmount.isPositive()) {
    return left('Total amount must be strictly positive');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.firstOccurredOn)) {
    return left('First installment date must be a valid YYYY-MM-DD date');
  }

  // Allocate totalAmount deterministically across N equal shares so no cents are lost.
  const ratios = Array.from({ length: input.totalInstallments }, () => 1);
  const amounts = input.totalAmount.allocate(ratios);

  // Build each monthly Transaction entity; keep firstOccurredOn unclamped so Transaction validates it.
  const transactions: Transaction[] = [];
  for (let i = 0; i < input.totalInstallments; i++) {
    const amount = amounts[i];
    if (amount === undefined) {
      return left('Amount allocation failed');
    }

    const installmentNumber = i + 1;
    const occurredOn = i === 0 ? input.firstOccurredOn : addMonthsClamped(input.firstOccurredOn, i);
    const txResult = Transaction.create({
      id: input.generateId(installmentNumber),
      description: input.description,
      amount,
      type: input.type,
      categoryId: input.categoryId,
      ownerId: input.ownerId,
      occurredOn,
      installment: {
        groupId: input.groupId,
        number: installmentNumber,
        total: input.totalInstallments,
      },
    });

    if (txResult.isLeft()) {
      return left(txResult.value);
    }

    transactions.push(txResult.value);
  }

  return right(transactions);
}

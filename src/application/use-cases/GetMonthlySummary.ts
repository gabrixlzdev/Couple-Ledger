/**
 * Application Use Case: aggregates a YYYY-MM month's transactions and budgets into
 * a ready-to-render dashboard summary (all monetary outputs in integer cents).
 */
import { type IMonthlyBudgetRepository } from '../../domain/repositories/IMonthlyBudgetRepository';
import { type ITransactionRepository } from '../../domain/repositories/ITransactionRepository';
import { type Either, left, right } from '../../domain/shared/Either';
import { Money } from '../../domain/value-objects/Money';

export interface OwnerExpenseSummary {
  readonly ownerId: string;
  readonly totalCents: number;
}

export interface CategoryBudgetSummary {
  readonly categoryId: string;
  readonly plannedCents: number;
  readonly actualCents: number;
  readonly remainingCents: number;
  readonly isOverBudget: boolean;
}

export interface MonthlySummaryOutput {
  readonly month: string;
  readonly totalIncomeCents: number;
  readonly totalExpenseCents: number;
  readonly netBalanceCents: number;
  readonly expensesByOwner: readonly OwnerExpenseSummary[];
  readonly categoryBudgets: readonly CategoryBudgetSummary[];
}

export class GetMonthlySummary {
  constructor(
    private readonly txRepo: ITransactionRepository,
    private readonly budgetRepo: IMonthlyBudgetRepository,
  ) {}

  /**
   * Computes income, expenses, net balance, owner breakdown, and budget variance for YYYY-MM.
   */
  async execute(yearMonth: string): Promise<Either<string, MonthlySummaryOutput>> {
    // 1. Validate YYYY-MM format: if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)), return left('...').
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
      return left('Month must be in YYYY-MM format');
    }

    // 2. Fetch both datasets in parallel using Promise.all:
    const [transactions, budgets] = await Promise.all([
      this.txRepo.findByMonth(yearMonth),
      this.budgetRepo.findByMonth(yearMonth),
    ]);

    // 3. Accumulate totals in integer cents:
    let totalIncomeCents = 0;
    let totalExpenseCents = 0;
    const expenseByOwnerMap = new Map<string, number>();
    const expenseByCategoryMap = new Map<string, number>();

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncomeCents += tx.amount.cents;
      }
      // type ===  expense
      else {
        totalExpenseCents += tx.amount.cents;
        expenseByOwnerMap.set(
          tx.ownerId,
          (expenseByOwnerMap.get(tx.ownerId) ?? 0) + tx.amount.cents,
        );
        expenseByCategoryMap.set(
          tx.categoryId,
          (expenseByCategoryMap.get(tx.categoryId) ?? 0) + tx.amount.cents,
        );
      }
    }

    // 4. Build `expensesByOwner` array from expenseByOwnerMap:
    const expensesByOwner: OwnerExpenseSummary[] = [...expenseByOwnerMap.entries()].map(
      ([ownerId, totalCents]) => ({ ownerId, totalCents }),
    );

    // 5. Build `categoryBudgets` array by mapping each `budget` in `budgets`:
    const categoryBudgets: CategoryBudgetSummary[] = budgets.map((budget) => {
      const actual = Money.fromCents(expenseByCategoryMap.get(budget.categoryId) ?? 0);
      return {
        categoryId: budget.categoryId,
        plannedCents: budget.planned.cents,
        actualCents: actual.cents,
        remainingCents: budget.remaining(actual).cents,
        isOverBudget: budget.isOverBudget(actual),
      };
    });

    return right({
      month: yearMonth,
      totalIncomeCents,
      totalExpenseCents,
      netBalanceCents: totalIncomeCents - totalExpenseCents,
      expensesByOwner,
      categoryBudgets,
    });
  }
}

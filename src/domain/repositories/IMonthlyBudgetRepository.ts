/**
 * Domain Repository contract for monthly category budgets (planned spending limits).
 */
import { type MonthlyBudget } from '../entities/MonthlyBudget';

export interface IMonthlyBudgetRepository {
  /** Inserts a new MonthlyBudget or updates planned_cents for the same (month, categoryId). */
  upsert(budget: MonthlyBudget): Promise<void>;

  /** Lists all category budgets defined for a given YYYY-MM month. */
  findByMonth(yearMonth: string): Promise<MonthlyBudget[]>;

  /** Finds the budget for a specific (YYYY-MM month, categoryId) pair, or null if unset. */
  findByMonthAndCategory(yearMonth: string, categoryId: string): Promise<MonthlyBudget | null>;
}

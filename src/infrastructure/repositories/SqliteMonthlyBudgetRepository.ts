/**
 * SQLite implementation of IMonthlyBudgetRepository using better-sqlite3.
 * Uses composite UNIQUE (month, category_id) for clean monthly budget upserts.
 */
import type Database from 'better-sqlite3';
import { MonthlyBudget } from '../../domain/entities/MonthlyBudget';
import { type IMonthlyBudgetRepository } from '../../domain/repositories/IMonthlyBudgetRepository';
import { Money } from '../../domain/value-objects/Money';

interface MonthlyBudgetRow {
  id: string;
  month: string;
  category_id: string;
  planned_cents: number;
}

export class SqliteMonthlyBudgetRepository implements IMonthlyBudgetRepository {
  constructor(private readonly db: Database.Database) {}

  /** Converts a raw SQLite row into a validated Domain MonthlyBudget entity. */
  private toEntity(row: MonthlyBudgetRow): MonthlyBudget {
    const result = MonthlyBudget.create({
      id: row.id,
      month: row.month,
      categoryId: row.category_id,
      planned: Money.fromCents(row.planned_cents),
    });

    if (result.isLeft()) {
      throw new Error(`Corrupt monthly_budget row (${row.id}): ${result.value}`);
    }

    return result.value;
  }

  /** Inserts a budget or updates planned_cents for the same (month, category_id). */
  async upsert(budget: MonthlyBudget): Promise<void> {
    this.db
      .prepare(
        'INSERT INTO monthly_budgets (id,month,category_id,planned_cents) VALUES (?,?,?,?) ON CONFLICT (month,category_id) DO UPDATE SET planned_cents = excluded.planned_cents',
      )
      .run(budget.id, budget.month, budget.categoryId, budget.planned.cents);
  }

  /** Lists all category budgets defined for a given YYYY-MM month. */
  async findByMonth(yearMonth: string): Promise<MonthlyBudget[]> {
    const row = this.db
      .prepare(
        'SELECT id,month,category_id,planned_cents FROM monthly_budgets WHERE month = ? ORDER BY category_id ASC',
      )
      .all(yearMonth) as MonthlyBudgetRow[];
    return row.map((row) => this.toEntity(row));
  }

  /** Finds the budget for a specific (YYYY-MM month, categoryId), or null if unset. */
  async findByMonthAndCategory(
    yearMonth: string,
    categoryId: string,
  ): Promise<MonthlyBudget | null> {
    const row = this.db
      .prepare(
        'SELECT id, month, category_id, planned_cents FROM monthly_budgets WHERE month = ? AND category_id = ?',
      )
      .get(yearMonth, categoryId) as MonthlyBudgetRow | undefined;
    return row ? this.toEntity(row) : null;
  }
}

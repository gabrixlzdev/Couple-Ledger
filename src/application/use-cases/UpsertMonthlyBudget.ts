/**
 * Application Use Case: creates or updates a planned monthly budget for a category.
 */
import { MonthlyBudget } from '../../domain/entities/MonthlyBudget';
import { type IMonthlyBudgetRepository } from '../../domain/repositories/IMonthlyBudgetRepository';
import { type Either, left, right } from '../../domain/shared/Either';
import { Money } from '../../domain/value-objects/Money';

export interface UpsertMonthlyBudgetInput {
  readonly month: string; // YYYY-MM
  readonly categoryId: string;
  readonly plannedCents: number;
}

export class UpsertMonthlyBudget {
  constructor(
    private readonly budgetRepo: IMonthlyBudgetRepository,
    private readonly generateId: () => string,
  ) {}

  async execute(input: UpsertMonthlyBudgetInput): Promise<Either<string, MonthlyBudget>> {
    // 1. Validate plannedCents is a safe integer (if not, return left('Planned amount must be a safe integer')).
    if (!Number.isSafeInteger(input.plannedCents)) {
      return left('Planned amount must be a safe integer');
    }
    // 2. Call MonthlyBudget.create({ id: this.generateId(), month: input.month, categoryId: input.categoryId, planned: Money.fromCents(input.plannedCents) }).
    //    If result.isLeft(), return left(result.value).
    const result = MonthlyBudget.create({
      id: this.generateId(),
      month: input.month,
      categoryId: input.categoryId,
      planned: Money.fromCents(input.plannedCents),
    });
    if (result.isLeft()) {
      return left(result.value);
    }
    // 3. Persist with `await this.budgetRepo.upsert(result.value)` and return `right(result.value)`.
    await this.budgetRepo.upsert(result.value);
    return right(result.value);
  }
}

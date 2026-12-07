/**
 * Application Use Case: loads all household debts from IDebtRepository and runs
 * the pure Domain debt payoff simulator (Snowball or Avalanche).
 */
import { type IDebtRepository } from '../../domain/repositories/IDebtRepository';
import {
  simulateDebtPayoff,
  type PayoffSimulationResult,
  type PayoffStrategy,
} from '../../domain/services/simulateDebtPayoff';
import { type Either, left } from '../../domain/shared/Either';
import { Money } from '../../domain/value-objects/Money';

export interface SimulateDebtPayoffUseCaseInput {
  readonly monthlyBudgetCents: number;
  readonly strategy: PayoffStrategy;
}

export class SimulateDebtPayoffUseCase {
  constructor(private readonly debtRepo: IDebtRepository) {}

  async execute(
    input: SimulateDebtPayoffUseCaseInput,
  ): Promise<Either<string, PayoffSimulationResult>> {
    if (!Number.isSafeInteger(input.monthlyBudgetCents)) {
      return left('Monthly budget must be a safe integer');
    }
    // 2. Fetch all debts:
    const debts = await this.debtRepo.listAll();
    // 3. Return simulateDebtPayoff
    return simulateDebtPayoff({
      debts,
      monthlyBudget: Money.fromCents(input.monthlyBudgetCents),
      strategy: input.strategy,
    });
  }
}

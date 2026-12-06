/**
 * Domain Service that simulates monthly debt payoff under Snowball or Avalanche strategies.
 * Uses integer-cent balances and basis-point monthly interest with an infinite-loop guard.
 */
import { type Debt } from '../entities/Debt';
import { type Either, left, right } from '../shared/Either';
import { Money } from '../value-objects/Money';

export type PayoffStrategy = 'snowball' | 'avalanche';

export interface SimulateDebtPayoffInput {
  readonly debts: readonly Debt[];
  readonly monthlyBudget: Money;
  readonly strategy: PayoffStrategy;
}

export interface PayoffSimulationResult {
  readonly strategy: PayoffStrategy;
  readonly monthsToPayoff: number;
  readonly totalInterestPaid: Money;
  readonly totalPaid: Money;
  readonly payoffOrder: readonly string[];
}

// Mutable internal state used only inside the simulation loop (never exposed outside).
interface WorkingDebt {
  readonly id: string;
  remainingCents: number;
  readonly interestBps: number;
  readonly minimumCents: number;
}

const MAX_MONTHS = 600;

/**
 * Sorts active debts by the chosen strategy priority (highest priority first).
 */
function sortByStrategy(debts: WorkingDebt[], strategy: PayoffStrategy): WorkingDebt[] {
  return [...debts].sort((a, b) => {
    if (strategy === 'snowball') {
      // Smallest remaining balance first; tie-break by highest interest rate.
      return a.remainingCents - b.remainingCents || b.interestBps - a.interestBps;
    }
    // Avalanche: highest interest rate first; tie-break by smallest remaining balance.
    return b.interestBps - a.interestBps || a.remainingCents - b.remainingCents;
  });
}

/**
 * Simulates month-by-month debt payoff until all active debts reach 0 cents.
 */
export function simulateDebtPayoff(
  input: SimulateDebtPayoffInput,
): Either<string, PayoffSimulationResult> {
  // Reject non-positive monthly budgets up front.
  if (!input.monthlyBudget.isPositive()) {
    return left('Monthly budget must be strictly positive');
  }

  // Copy only active debts into isolated mutable working records.
  const activeDebts: WorkingDebt[] = input.debts
    .filter((debt) => debt.status === 'active')
    .map((debt) => ({
      id: debt.id,
      remainingCents: debt.remaining.cents,
      interestBps: debt.interestBps,
      minimumCents: debt.minimumPayment.cents,
    }));

  // Short-circuit cleanly when there are no active debts left to pay.
  if (activeDebts.length === 0) {
    return right({
      strategy: input.strategy,
      monthsToPayoff: 0,
      totalInterestPaid: Money.zero(),
      totalPaid: Money.zero(),
      payoffOrder: [],
    });
  }

  // Ensure the monthly budget can at least cover all required minimum payments.
  const totalMinimums = activeDebts.reduce((sum, debt) => sum + debt.minimumCents, 0);
  if (input.monthlyBudget.cents < totalMinimums) {
    return left('Monthly budget cannot cover total minimum payments');
  }

  let months = 0;
  let totalInterestCents = 0;
  let totalPaidCents = 0;
  const payoffOrder: string[] = [];

  // Advance simulation one month at a time until every debt reaches 0 cents.
  while (activeDebts.some((debt) => debt.remainingCents > 0)) {
    months += 1;

    // Guard against diverging debts where monthly interest exceeds the budget.
    if (months > MAX_MONTHS) {
      return left(`Debts cannot be paid off within ${MAX_MONTHS} months with this budget`);
    }

    let availableCents = input.monthlyBudget.cents;

    // Step A: Accrue one month of interest on every debt still carrying a balance.
    for (const debt of activeDebts) {
      if (debt.remainingCents <= 0) continue;
      const interest = Math.round((debt.remainingCents * debt.interestBps) / 10000);
      debt.remainingCents += interest;
      totalInterestCents += interest;
    }

    // Step B: Pay required minimum on every active debt (capped by its remaining balance).
    for (const debt of activeDebts) {
      if (debt.remainingCents <= 0) continue;
      const payment = Math.min(debt.minimumCents, debt.remainingCents);
      debt.remainingCents -= payment;
      availableCents -= payment;
      totalPaidCents += payment;

      if (debt.remainingCents === 0) {
        payoffOrder.push(debt.id);
      }
    }

    // Step C: Apply remaining monthly budget in strategy order (Snowball or Avalanche).
    const prioritized = sortByStrategy(
      activeDebts.filter((debt) => debt.remainingCents > 0),
      input.strategy,
    );

    for (const debt of prioritized) {
      if (availableCents <= 0) break;
      const extraPayment = Math.min(availableCents, debt.remainingCents);
      debt.remainingCents -= extraPayment;
      availableCents -= extraPayment;
      totalPaidCents += extraPayment;

      if (debt.remainingCents === 0) {
        payoffOrder.push(debt.id);
      }
    }
  }

  return right({
    strategy: input.strategy,
    monthsToPayoff: months,
    totalInterestPaid: Money.fromCents(totalInterestCents),
    totalPaid: Money.fromCents(totalPaidCents),
    payoffOrder,
  });
}

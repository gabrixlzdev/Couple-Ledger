/**
 * Pure Domain service for calculating monthly Couple Settlement ("Who Owes Whom")
 * from household transactions and owners using deterministic integer-cent allocation.
 */
import { Money } from '../value-objects/Money';

export interface CoupleSettlementInput {
  readonly partnerAId: string;
  readonly partnerBId: string;
  readonly sharedOwnerId: string;
  /** Partner A's share of shared expenses in basis points (e.g., 5000 = 50.00%, 6000 = 60.00%). */
  readonly sharedSplitBps: number;
  readonly expenses: readonly { readonly ownerId: string; readonly amountCents: number }[];
}

export interface CoupleSettlementResult {
  readonly sharedTotalCents: number;
  readonly partnerASharedResponsibilityCents: number;
  readonly partnerBSharedResponsibilityCents: number;
  readonly partnerADirectExpenseCents: number;
  readonly partnerBDirectExpenseCents: number;
  readonly partnerATotalShareCents: number;
  readonly partnerBTotalShareCents: number;
}

/**
 * Splits shared household expenses between Partner A and Partner B using exact integer cents
 * (Money.allocate guarantees zero lost cents on odd totals) and combines with each partner's
 * direct individual expenses.
 */
export function calculateCoupleSettlement(input: CoupleSettlementInput): CoupleSettlementResult {
  let sharedTotalCents = 0;
  let partnerADirectExpenseCents = 0;
  let partnerBDirectExpenseCents = 0;

  for (const exp of input.expenses) {
    if (exp.amountCents <= 0) {
      continue;
    }
    if (exp.ownerId === input.sharedOwnerId) {
      sharedTotalCents += exp.amountCents;
    } else if (exp.ownerId === input.partnerAId) {
      partnerADirectExpenseCents += exp.amountCents;
    } else if (exp.ownerId === input.partnerBId) {
      partnerBDirectExpenseCents += exp.amountCents;
    }
  }

  const splitA =
    Number.isInteger(input.sharedSplitBps) &&
    input.sharedSplitBps > 0 &&
    input.sharedSplitBps < 10000
      ? input.sharedSplitBps
      : 5000;
  const splitB = 10000 - splitA;

  const [shareA, shareB] =
    sharedTotalCents > 0
      ? Money.fromCents(sharedTotalCents).allocate([splitA, splitB])
      : [Money.zero(), Money.zero()];

  const partnerASharedResponsibilityCents = shareA?.cents ?? 0;
  const partnerBSharedResponsibilityCents = shareB?.cents ?? 0;

  return {
    sharedTotalCents,
    partnerASharedResponsibilityCents,
    partnerBSharedResponsibilityCents,
    partnerADirectExpenseCents,
    partnerBDirectExpenseCents,
    partnerATotalShareCents: partnerADirectExpenseCents + partnerASharedResponsibilityCents,
    partnerBTotalShareCents: partnerBDirectExpenseCents + partnerBSharedResponsibilityCents,
  };
}

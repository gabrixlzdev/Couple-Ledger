/**
 * Unit tests for calculateCoupleSettlement domain service (50/50, odd-cent, and proportional splits).
 */
import { describe, expect, it } from 'vitest';
import { calculateCoupleSettlement } from '../../../src/domain/services/calculateCoupleSettlement';

describe('calculateCoupleSettlement', () => {
  it('splits shared expenses 50/50 with deterministic odd-cent handling and adds direct expenses', () => {
    const result = calculateCoupleSettlement({
      partnerAId: 'owner-partner-a',
      partnerBId: 'owner-partner-b',
      sharedOwnerId: 'owner-shared',
      sharedSplitBps: 5000,
      expenses: [
        { ownerId: 'owner-shared', amountCents: 1001 }, // odd cent -> 501 / 500
        { ownerId: 'owner-partner-a', amountCents: 2000 },
        { ownerId: 'owner-partner-b', amountCents: 1500 },
      ],
    });

    expect(result.sharedTotalCents).toBe(1001);
    expect(result.partnerASharedResponsibilityCents).toBe(501);
    expect(result.partnerBSharedResponsibilityCents).toBe(500);
    expect(result.partnerATotalShareCents).toBe(2501);
    expect(result.partnerBTotalShareCents).toBe(2000);
  });

  it('supports custom proportional splits (e.g., 60/40)', () => {
    const result = calculateCoupleSettlement({
      partnerAId: 'owner-partner-a',
      partnerBId: 'owner-partner-b',
      sharedOwnerId: 'owner-shared',
      sharedSplitBps: 6000,
      expenses: [{ ownerId: 'owner-shared', amountCents: 10000 }],
    });

    expect(result.partnerASharedResponsibilityCents).toBe(6000);
    expect(result.partnerBSharedResponsibilityCents).toBe(4000);
    expect(result.partnerATotalShareCents).toBe(6000);
    expect(result.partnerBTotalShareCents).toBe(4000);
  });

  it('returns zero totals when there are no expenses', () => {
    const result = calculateCoupleSettlement({
      partnerAId: 'owner-partner-a',
      partnerBId: 'owner-partner-b',
      sharedOwnerId: 'owner-shared',
      sharedSplitBps: 5000,
      expenses: [],
    });

    expect(result.sharedTotalCents).toBe(0);
    expect(result.partnerATotalShareCents).toBe(0);
    expect(result.partnerBTotalShareCents).toBe(0);
  });
});

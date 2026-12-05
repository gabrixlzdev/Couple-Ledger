/**
 * Unit tests for projectInstallments Domain Service (odd-cent allocation and month-end clamping).
 */
import { describe, expect, it } from 'vitest';
import {
  projectInstallments,
  type ProjectInstallmentsInput,
} from '../../../src/domain/services/projectInstallments';
import { Money } from '../../../src/domain/value-objects/Money';

// Reusable valid baseline input for installment projection tests.
function makeInput(overrides: Partial<ProjectInstallmentsInput> = {}): ProjectInstallmentsInput {
  return {
    groupId: 'grp-tv',
    description: 'Living Room TV',
    totalAmount: Money.fromCents(1000),
    totalInstallments: 3,
    type: 'expense',
    categoryId: 'cat-home',
    ownerId: 'owner-shared',
    firstOccurredOn: '2026-12-31',
    generateId: (n) => `tx-tv-${n}`,
    ...overrides,
  };
}

describe('projectInstallments Domain Service', () => {
  it('projects odd-cent amounts across year boundaries with month-end clamping', () => {
    const result = projectInstallments(makeInput());

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value).toHaveLength(3);
      expect(result.value.map((tx) => tx.id)).toEqual(['tx-tv-1', 'tx-tv-2', 'tx-tv-3']);
      expect(result.value.map((tx) => tx.amount.cents)).toEqual([334, 333, 333]);
      expect(result.value.map((tx) => tx.occurredOn)).toEqual([
        '2026-12-31',
        '2027-01-31',
        '2027-02-28',
      ]);
      expect(result.value.map((tx) => tx.installment)).toEqual([
        { groupId: 'grp-tv', number: 1, total: 3 },
        { groupId: 'grp-tv', number: 2, total: 3 },
        { groupId: 'grp-tv', number: 3, total: 3 },
      ]);
    }
  });

  it('clamps month-end dates to Feb 29 on leap years', () => {
    const result = projectInstallments(
      makeInput({
        totalAmount: Money.fromCents(2000),
        totalInstallments: 2,
        firstOccurredOn: '2028-01-31',
      }),
    );

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.map((tx) => tx.occurredOn)).toEqual(['2028-01-31', '2028-02-29']);
    }
  });

  it('returns Left when totalInstallments is less than 2 or non-integer', () => {
    expect(projectInstallments(makeInput({ totalInstallments: 1 })).isLeft()).toBe(true);
    expect(projectInstallments(makeInput({ totalInstallments: 0 })).isLeft()).toBe(true);
    expect(projectInstallments(makeInput({ totalInstallments: 2.5 })).isLeft()).toBe(true);
  });

  it('returns Left when totalAmount is zero, negative, or too small to split into positive cents', () => {
    expect(projectInstallments(makeInput({ totalAmount: Money.zero() })).isLeft()).toBe(true);
    expect(projectInstallments(makeInput({ totalAmount: Money.fromCents(-500) })).isLeft()).toBe(
      true,
    );
    // 1 cent across 3 installments produces [1, 0, 0], which Transaction.create rejects.
    expect(projectInstallments(makeInput({ totalAmount: Money.fromCents(1) })).isLeft()).toBe(true);
  });

  it('returns Left for malformed or impossible starting dates', () => {
    expect(projectInstallments(makeInput({ firstOccurredOn: '31/12/2026' })).isLeft()).toBe(true);
    expect(projectInstallments(makeInput({ firstOccurredOn: '2026-02-31' })).isLeft()).toBe(true);
    expect(projectInstallments(makeInput({ firstOccurredOn: '2026-13-01' })).isLeft()).toBe(true);
  });
});

/**
 * Unit tests for the Goal Domain Entity (couple goals, wishlists, savings, and monthly targets).
 */
import { describe, expect, it } from 'vitest';
import { Goal, type GoalProps } from '../../../src/domain/entities/Goal';
import { Money } from '../../../src/domain/value-objects/Money';

function makeValidGoalProps(overrides: Partial<GoalProps> = {}): GoalProps {
  return {
    id: 'goal-1',
    title: 'Anniversary Trip',
    ownerId: 'owner-shared',
    target: Money.fromCents(800000), // R$ 8,000.00
    saved: Money.fromCents(200000), // R$ 2,000.00
    priority: 'high',
    targetMonth: '2027-12',
    ...overrides,
  };
}

describe('Goal Entity', () => {
  // Valid creation & status derivation
  describe('valid creation', () => {
    it('creates a planned goal, trims text fields, and computes remainingToSave', () => {
      const result = Goal.create(
        makeValidGoalProps({ id: ' goal-1 ', title: ' Air Fryer ', ownerId: ' owner-shared ' }),
      );

      expect(result.isRight()).toBe(true);
      if (result.isRight()) {
        expect(result.value.id).toBe('goal-1');
        expect(result.value.title).toBe('Air Fryer');
        expect(result.value.ownerId).toBe('owner-shared');
        expect(result.value.status).toBe('planned');
        expect(result.value.remainingToSave().cents).toBe(600000);
      }
    });

    it('allows starting with zero saved and derives completed status when saved equals target', () => {
      const brandNew = Goal.create(makeValidGoalProps({ saved: Money.zero() }));
      const alreadyDone = Goal.create(
        makeValidGoalProps({ target: Money.fromCents(50000), saved: Money.fromCents(50000) }),
      );

      expect(brandNew.isRight()).toBe(true);
      expect(alreadyDone.isRight()).toBe(true);

      if (brandNew.isRight() && alreadyDone.isRight()) {
        expect(brandNew.value.status).toBe('planned');
        expect(alreadyDone.value.status).toBe('completed');
        expect(alreadyDone.value.remainingToSave().cents).toBe(0);
      }
    });
  });

  // Validation failures
  describe('validation', () => {
    it('returns Left when required text fields are blank', () => {
      expect(Goal.create(makeValidGoalProps({ id: '  ' })).isLeft()).toBe(true);
      expect(Goal.create(makeValidGoalProps({ title: '' })).isLeft()).toBe(true);
      expect(Goal.create(makeValidGoalProps({ ownerId: ' ' })).isLeft()).toBe(true);
    });

    it('returns Left when target is non-positive or saved is negative or exceeds target', () => {
      expect(Goal.create(makeValidGoalProps({ target: Money.zero() })).isLeft()).toBe(true);
      expect(Goal.create(makeValidGoalProps({ saved: Money.fromCents(-1) })).isLeft()).toBe(true);
      expect(
        Goal.create(
          makeValidGoalProps({ target: Money.fromCents(1000), saved: Money.fromCents(1001) }),
        ).isLeft(),
      ).toBe(true);
    });

    it('returns Left when optional targetMonth is not a valid YYYY-MM string', () => {
      expect(Goal.create(makeValidGoalProps({ targetMonth: '2027-13' })).isLeft()).toBe(true);
      expect(Goal.create(makeValidGoalProps({ targetMonth: '12/2027' })).isLeft()).toBe(true);
    });
  });

  // Savings contributions
  describe('addSavings', () => {
    it('adds savings immutably, clamps at target, and transitions to completed', () => {
      const created = Goal.create(
        makeValidGoalProps({ target: Money.fromCents(50000), saved: Money.fromCents(40000) }),
      );
      expect(created.isRight()).toBe(true);

      if (created.isRight()) {
        const updated = created.value.addSavings(Money.fromCents(15000));
        expect(updated.isRight()).toBe(true);

        if (updated.isRight()) {
          expect(created.value.saved.cents).toBe(40000);
          expect(updated.value.saved.cents).toBe(50000);
          expect(updated.value.status).toBe('completed');
        }
      }
    });

    it('returns Left when contribution is zero or negative', () => {
      const created = Goal.create(makeValidGoalProps());
      if (created.isRight()) {
        expect(created.value.addSavings(Money.zero()).isLeft()).toBe(true);
        expect(created.value.addSavings(Money.fromCents(-100)).isLeft()).toBe(true);
      }
    });
  });

  // Required monthly saving calculation
  describe('requiredMonthlySaving', () => {
    it('rounds up with Math.ceil so monthly contributions never fall short of target', () => {
      // Remaining = 1000 cents over 3 months -> 333.33 -> 334 cents/month.
      const created = Goal.create(
        makeValidGoalProps({
          target: Money.fromCents(1000),
          saved: Money.zero(),
          targetMonth: '2027-03',
        }),
      );
      expect(created.isRight()).toBe(true);

      if (created.isRight()) {
        const monthly = created.value.requiredMonthlySaving('2026-12');
        expect(monthly.isRight()).toBe(true);
        if (monthly.isRight()) {
          expect(monthly.value.cents).toBe(334);
        }
      }
    });

    it('returns Left when targetMonth is missing, invalid currentMonth, or deadline is not in future', () => {
      const noDeadline = Goal.create(makeValidGoalProps({ targetMonth: undefined }));
      const withDeadline = Goal.create(makeValidGoalProps({ targetMonth: '2026-12' }));

      if (noDeadline.isRight()) {
        expect(noDeadline.value.requiredMonthlySaving('2026-12').isLeft()).toBe(true);
      }
      if (withDeadline.isRight()) {
        expect(withDeadline.value.requiredMonthlySaving('invalid').isLeft()).toBe(true);
        expect(withDeadline.value.requiredMonthlySaving('2026-12').isLeft()).toBe(true);
        expect(withDeadline.value.requiredMonthlySaving('2027-01').isLeft()).toBe(true);
      }
    });
  });
});

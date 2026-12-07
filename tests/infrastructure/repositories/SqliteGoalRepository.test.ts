/**
 * Integration tests for SqliteGoalRepository against an in-memory SQLite database.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { Goal, type GoalProps } from '../../../src/domain/entities/Goal';
import { Money } from '../../../src/domain/value-objects/Money';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';
import { SqliteGoalRepository } from '../../../src/infrastructure/repositories/SqliteGoalRepository';

function makeGoal(overrides: Partial<GoalProps> = {}): Goal {
  const result = Goal.create({
    id: 'goal-1',
    title: 'Anniversary Trip',
    ownerId: 'owner-shared',
    target: Money.fromCents(800000),
    saved: Money.fromCents(100000),
    priority: 'high',
    targetMonth: '2027-12',
    ...overrides,
  });

  if (result.isLeft()) {
    throw new Error(`Invalid test goal: ${result.value}`);
  }
  return result.value;
}

describe('SqliteGoalRepository', () => {
  let db: Database.Database;
  let repo: SqliteGoalRepository;

  beforeEach(() => {
    db = openDatabase(':memory:');
    runMigrations(db);

    // Seed parent owner required by FOREIGN KEY constraint.
    db.prepare(
      "INSERT INTO owners (id, name, kind, default_split_bps) VALUES ('owner-shared', 'Shared', 'shared', 5000)",
    ).run();

    repo = new SqliteGoalRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('saves, updates via addSavings, handles nullable targetMonth, and deletes a Goal', async () => {
    const wishlistItem = makeGoal({
      id: 'goal-1',
      title: 'Air Fryer',
      target: Money.fromCents(45000),
      saved: Money.zero(),
      targetMonth: undefined,
    });
    await repo.save(wishlistItem);

    const found = await repo.findById('goal-1');
    expect(found).not.toBeNull();
    expect(found?.targetMonth).toBeUndefined();
    expect(found?.status).toBe('planned');

    // Complete savings and persist updated state.
    const completed = wishlistItem.addSavings(Money.fromCents(45000));
    expect(completed.isRight()).toBe(true);
    if (completed.isRight()) {
      await repo.save(completed.value);
    }

    const updated = await repo.findById('goal-1');
    expect(updated?.saved.cents).toBe(45000);
    expect(updated?.status).toBe('completed');

    await repo.deleteById('goal-1');
    expect(await repo.findById('goal-1')).toBeNull();
  });

  it('lists Goals ordered by priority (high -> medium -> low), then title ASC', async () => {
    await repo.save(makeGoal({ id: 'g-low', title: 'Alpha Low', priority: 'low' }));
    await repo.save(makeGoal({ id: 'g-med', title: 'Beta Med', priority: 'medium' }));
    await repo.save(makeGoal({ id: 'g-high-b', title: 'Trip', priority: 'high' }));
    await repo.save(makeGoal({ id: 'g-high-a', title: 'Emergency Fund', priority: 'high' }));

    const all = await repo.listAll();
    expect(all.map((g) => g.id)).toEqual(['g-high-a', 'g-high-b', 'g-med', 'g-low']);
  });
});

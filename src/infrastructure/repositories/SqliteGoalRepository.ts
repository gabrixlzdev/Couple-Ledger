/**
 * SQLite implementation of IGoalRepository using better-sqlite3.
 * Stores couple goals and wishlist targets in integer cents with priority sorting.
 */
import type Database from 'better-sqlite3';
import { Goal, type GoalPriority, type GoalStatus } from '../../domain/entities/Goal';
import { type IGoalRepository } from '../../domain/repositories/IGoalRepository';
import { Money } from '../../domain/value-objects/Money';

interface GoalRow {
  id: string;
  title: string;
  owner_id: string;
  target_cents: number;
  saved_cents: number;
  priority: GoalPriority;
  target_month: string | null;
  status: GoalStatus;
}

const UPSERT_SQL = `
  INSERT INTO goals (
    id, title, owner_id, target_cents, saved_cents, priority, target_month, status
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    title = excluded.title,
    owner_id = excluded.owner_id,
    target_cents = excluded.target_cents,
    saved_cents = excluded.saved_cents,
    priority = excluded.priority,
    target_month = excluded.target_month,
    status = excluded.status
`;

export class SqliteGoalRepository implements IGoalRepository {
  constructor(private readonly db: Database.Database) {}

  /** Converts a raw SQLite row back into a validated Domain Goal entity. */
  private toEntity(row: GoalRow): Goal {
    const result = Goal.create({
      id: row.id,
      title: row.title,
      ownerId: row.owner_id,
      target: Money.fromCents(row.target_cents),
      saved: Money.fromCents(row.saved_cents),
      priority: row.priority,
      targetMonth: row.target_month ?? undefined,
    });

    if (result.isLeft()) {
      throw new Error(`Corrupt goal row (${row.id}): ${result.value}`);
    }

    return result.value;
  }

  /** Persists a new or updated Goal record. */
  async save(goal: Goal): Promise<void> {
    this.db
      .prepare(UPSERT_SQL)
      .run(
        goal.id,
        goal.title,
        goal.ownerId,
        goal.target.cents,
        goal.saved.cents,
        goal.priority,
        goal.targetMonth ?? null,
        goal.status,
      );
  }

  /** Finds a single Goal by id, or returns null if not found. */
  async findById(id: string): Promise<Goal | null> {
    const row = this.db.prepare('SELECT * FROM goals WHERE id = ?').get(id) as GoalRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  /** Lists all Goals ordered by priority (high -> medium -> low), then title ASC. */
  async listAll(): Promise<Goal[]> {
    const row = this.db
      .prepare(
        "SELECT * FROM goals ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, title ASC",
      )
      .all() as GoalRow[];
    return row.map((row) => this.toEntity(row));
  }

  /** Deletes a Goal by id. */
  async deleteById(id: string): Promise<void> {
    this.db.prepare('DELETE FROM goals WHERE id = ?').run(id);
  }
}

/**
 * SQLite implementation of IDebtRepository using better-sqlite3.
 * Stores debt balances in integer cents and monthly interest in basis points.
 */
import type Database from 'better-sqlite3';
import { Debt, type DebtStatus } from '../../domain/entities/Debt';
import { type IDebtRepository } from '../../domain/repositories/IDebtRepository';
import { Money } from '../../domain/value-objects/Money';

interface DebtRow {
  id: string;
  name: string;
  creditor: string;
  owner_id: string;
  total_cents: number;
  remaining_cents: number;
  interest_bps: number;
  minimum_payment_cents: number;
  due_day: number;
  status: DebtStatus;
}

const UPSERT_SQL = `
  INSERT INTO debts (
    id, name, creditor, owner_id, total_cents, remaining_cents,
    interest_bps, minimum_payment_cents, due_day, status
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    creditor = excluded.creditor,
    owner_id = excluded.owner_id,
    total_cents = excluded.total_cents,
    remaining_cents = excluded.remaining_cents,
    interest_bps = excluded.interest_bps,
    minimum_payment_cents = excluded.minimum_payment_cents,
    due_day = excluded.due_day,
    status = excluded.status
`;

export class SqliteDebtRepository implements IDebtRepository {
  constructor(private readonly db: Database.Database) {}

  /** Converts a raw SQLite row back into a validated Domain Debt entity. */
  private toEntity(row: DebtRow): Debt {
    const result = Debt.create({
      id: row.id,
      name: row.name,
      creditor: row.creditor,
      ownerId: row.owner_id,
      total: Money.fromCents(row.total_cents),
      remaining: Money.fromCents(row.remaining_cents),
      interestBps: row.interest_bps,
      minimumPayment: Money.fromCents(row.minimum_payment_cents),
      dueDay: row.due_day,
    });

    if (result.isLeft()) {
      throw new Error(`Corrupt debt row (${row.id}): ${result.value}`);
    }

    return result.value;
  }

  /** Persists a new or updated Debt record. */
  async save(debt: Debt): Promise<void> {
    this.db
      .prepare(UPSERT_SQL)
      .run(
        debt.id,
        debt.name,
        debt.creditor,
        debt.ownerId,
        debt.total.cents,
        debt.remaining.cents,
        debt.interestBps,
        debt.minimumPayment.cents,
        debt.dueDay,
        debt.status,
      );
  }

  /** Finds a single Debt by id, or returns null if not found. */
  async findById(id: string): Promise<Debt | null> {
    const row = this.db.prepare('SELECT * FROM debts WHERE id = ?').get(id) as DebtRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  /** Lists all Debt records (active first, then earliest due_day, then name). */
  async listAll(): Promise<Debt[]> {
    const row = this.db
      .prepare('SELECT * FROM debts ORDER BY status ASC, due_day ASC, name ASC')
      .all() as DebtRow[];
    return row.map((row) => this.toEntity(row));
  }

  /** Deletes a Debt by id. */
  async deleteById(id: string): Promise<void> {
    this.db.prepare('DELETE FROM debts WHERE id = ?').run(id);
  }
}

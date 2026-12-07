/**
 * SQLite implementation of ITransactionRepository using better-sqlite3.
 * Persists single transactions and atomic multi-installment batches in integer cents.
 */
import type Database from 'better-sqlite3';
import {
  Transaction,
  type InstallmentInfo,
  type TransactionType,
} from '../../domain/entities/Transaction';
import { type ITransactionRepository } from '../../domain/repositories/ITransactionRepository';
import { Money } from '../../domain/value-objects/Money';

// Exact shape of a row returned by SELECT ... FROM transactions.
interface TransactionRow {
  id: string;
  description: string;
  amount_cents: number;
  type: TransactionType;
  category_id: string;
  owner_id: string;
  occurred_on: string;
  installment_group_id: string | null;
  installment_number: number | null;
  total_installments: number | null;
  created_at: string;
}

const UPSERT_SQL = `
  INSERT INTO transactions (
    id, description, amount_cents, type, category_id, owner_id, occurred_on,
    installment_group_id, installment_number, total_installments, created_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    description = excluded.description,
    amount_cents = excluded.amount_cents,
    type = excluded.type,
    category_id = excluded.category_id,
    owner_id = excluded.owner_id,
    occurred_on = excluded.occurred_on,
    installment_group_id = excluded.installment_group_id,
    installment_number = excluded.installment_number,
    total_installments = excluded.total_installments
`;

export class SqliteTransactionRepository implements ITransactionRepository {
  constructor(private readonly db: Database.Database) {}

  /** Converts a raw SQLite row back into a validated Domain Transaction entity. */
  private toEntity(row: TransactionRow): Transaction {
    // Rebuild optional InstallmentInfo only when all 3 nullable columns are populated.
    let installment: InstallmentInfo | undefined;
    if (
      row.installment_group_id !== null &&
      row.installment_number !== null &&
      row.total_installments !== null
    ) {
      installment = {
        groupId: row.installment_group_id,
        number: row.installment_number,
        total: row.total_installments,
      };
    }

    const result = Transaction.create({
      id: row.id,
      description: row.description,
      amount: Money.fromCents(row.amount_cents),
      type: row.type,
      categoryId: row.category_id,
      ownerId: row.owner_id,
      occurredOn: row.occurred_on,
      installment,
    });

    if (result.isLeft()) {
      throw new Error(`Corrupt transaction row (${row.id}): ${result.value}`);
    }

    return result.value;
  }

  /** Helper returning the ordered parameter tuple for UPSERT_SQL. */
  private toParams(tx: Transaction): unknown[] {
    return [
      tx.id,
      tx.description,
      tx.amount.cents,
      tx.type,
      tx.categoryId,
      tx.ownerId,
      tx.occurredOn,
      tx.installment?.groupId ?? null,
      tx.installment?.number ?? null,
      tx.installment?.total ?? null,
      new Date().toISOString(),
    ];
  }

  /** Persists a single Transaction (insert or update by id). */
  async save(transaction: Transaction): Promise<void> {
    this.db.prepare(UPSERT_SQL).run(this.toParams(transaction));
  }

  /** Persists multiple Transactions atomically inside one SQLite transaction. */
  async saveMany(transactions: readonly Transaction[]): Promise<void> {
    const stmt = this.db.prepare(UPSERT_SQL);
    const insertAll = this.db.transaction(() => {
      for (const tx of transactions) {
        stmt.run(...this.toParams(tx));
      }
    });
    insertAll();
  }

  /** Finds a single Transaction by id, or null if not found. */
  async findById(id: string): Promise<Transaction | null> {
    const row = this.db
      .prepare(
        'SELECT id, description, amount_cents, type, category_id, owner_id, occurred_on, installment_group_id, installment_number, total_installments, created_at FROM transactions WHERE id = ?',
      )
      .get(id) as TransactionRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  /** Lists all Transactions in a YYYY-MM month ordered by occurred_on DESC, id ASC. */
  async findByMonth(yearMonth: string): Promise<Transaction[]> {
    const row = this.db
      .prepare(
        'SELECT * FROM transactions WHERE occurred_on LIKE ? ORDER BY occurred_on DESC, id ASC',
      )
      .all(`${yearMonth}-%`) as TransactionRow[];
    return row.map((row) => this.toEntity(row));
  }

  /** Deletes a single Transaction by id. */
  async deleteById(id: string): Promise<void> {
    const DELETE = 'DELETE FROM transactions WHERE id = ?';
    this.db.prepare(DELETE).run(id);
  }
}

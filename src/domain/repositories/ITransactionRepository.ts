/**
 * Domain Repository contract for persisting and querying Transaction records.
 * Supports atomic batch saves for projected credit card installments.
 */
import { type Transaction } from '../entities/Transaction';

export interface ITransactionRepository {
  /** Persists a single Transaction record. */
  save(transaction: Transaction): Promise<void>;

  /** Persists multiple Transactions together (e.g., all installments of a purchase). */
  saveMany(transactions: readonly Transaction[]): Promise<void>;

  /** Finds a single Transaction by ID, or returns null if not found. */
  findById(id: string): Promise<Transaction | null>;

  /** Lists all Transactions occurring within a given YYYY-MM month, ordered by date. */
  findByMonth(yearMonth: string): Promise<Transaction[]>;

  /** Deletes a Transaction by ID. */
  deleteById(id: string): Promise<void>;
}

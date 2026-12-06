/**
 * Domain Repository contract for persisting and retrieving household Debt records.
 */
import { type Debt } from '../entities/Debt';

export interface IDebtRepository {
  /** Persists a new or updated Debt record. */
  save(debt: Debt): Promise<void>;

  /** Finds a single Debt by ID, or returns null if not found. */
  findById(id: string): Promise<Debt | null>;

  /** Lists all Debt records (both active and paid_off). */
  listAll(): Promise<Debt[]>;

  /** Deletes a Debt by ID. */
  deleteById(id: string): Promise<void>;
}

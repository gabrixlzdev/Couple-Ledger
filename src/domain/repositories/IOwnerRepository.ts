/**
 * Domain Repository contract for persisting and retrieving household Owner records.
 * Implemented in src/infrastructure/ without coupling Domain or Application to SQLite.
 */
import { type Owner } from '../entities/Owner';

export interface IOwnerRepository {
  /** Persists a new or updated Owner record. */
  save(owner: Owner): Promise<void>;

  /** Finds a single Owner by ID, or returns null if not found. */
  findById(id: string): Promise<Owner | null>;

  /** Lists all configured household Owners (partners and shared). */
  listAll(): Promise<Owner[]>;
}

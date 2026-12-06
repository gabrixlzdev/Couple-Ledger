/**
 * Domain Repository contract for persisting and retrieving couple Goals and wishlist items.
 */
import { type Goal } from '../entities/Goal';

export interface IGoalRepository {
  /** Persists a new or updated Goal record. */
  save(goal: Goal): Promise<void>;

  /** Finds a single Goal by ID, or returns null if not found. */
  findById(id: string): Promise<Goal | null>;

  /** Lists all Goal records ordered by priority and target month. */
  listAll(): Promise<Goal[]>;

  /** Deletes a Goal by ID. */
  deleteById(id: string): Promise<void>;
}

/**
 * SQLite implementation of IOwnerRepository using better-sqlite3.
 * Translates between raw SQLite rows (snake_case) and validated Domain Owner entities.
 */
import type Database from 'better-sqlite3';
import { Owner, type OwnerKind } from '../../domain/entities/Owner';
import { type IOwnerRepository } from '../../domain/repositories/IOwnerRepository';

// Exact shape of a row returned by SELECT ... FROM owners.
interface OwnerRow {
  id: string;
  name: string;
  kind: OwnerKind;
  default_split_bps: number;
}

export class SqliteOwnerRepository implements IOwnerRepository {
  // Inject the open Database connection so tests can pass ':memory:' and the app passes ledger.db.
  constructor(private readonly db: Database.Database) {}

  /** Converts a raw SQLite row into a validated Domain Owner entity. */
  private toEntity(row: OwnerRow): Owner {
    const result = Owner.create({
      id: row.id,
      name: row.name,
      kind: row.kind,
      defaultSplitBps: row.default_split_bps,
    });

    if (result.isLeft()) {
      throw new Error(`Corrupt owner row (${row.id}): ${result.value}`);
    }

    return result.value;
  }

  /** Inserts a new Owner or updates an existing one with the same id. */
  async save(owner: Owner): Promise<void> {
    this.db
      .prepare(
        `
        INSERT INTO owners (id,name,kind,default_split_bps)
        Values (?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        kind  = excluded.kind,
        default_split_bps = excluded.default_split_bps`,
      )
      .run(owner.id, owner.name, owner.kind, owner.defaultSplitBps);
  }

  /** Finds an Owner by id, returning null if no row matches. */
  async findById(id: string): Promise<Owner | null> {
    const row = this.db
      .prepare('SELECT id,name,kind,default_split_bps FROM owners WHERE id = ?')
      .get(id) as OwnerRow | undefined;
    return row ? this.toEntity(row) : null;
  }

  /** Lists all Owners ordered alphabetically by name. */
  async listAll(): Promise<Owner[]> {
    const row = this.db
      .prepare('SELECT id, name, kind, default_split_bps FROM owners ORDER BY name ASC')
      .all() as OwnerRow[];

    return row.map((row) => this.toEntity(row));
  }
}

/**
 * Integration tests for SqliteOwnerRepository against an in-memory (:memory:) SQLite database.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { Owner } from '../../../src/domain/entities/Owner';
import { openDatabase } from '../../../src/infrastructure/database/connection';
import { runMigrations } from '../../../src/infrastructure/database/migrate';
import { SqliteOwnerRepository } from '../../../src/infrastructure/repositories/SqliteOwnerRepository';

// Helper to unwrap a valid Owner entity cleanly in test fixtures.
function makeOwner(
  id: string,
  name: string,
  kind: 'partner' | 'shared',
  defaultSplitBps: number,
): Owner {
  const result = Owner.create({ id, name, kind, defaultSplitBps });
  if (result.isLeft()) {
    throw new Error(`Invalid test owner: ${result.value}`);
  }
  return result.value;
}

describe('SqliteOwnerRepository', () => {
  let db: Database.Database;
  let repo: SqliteOwnerRepository;

  // Create a fresh migrated in-memory SQLite database before every single test.
  beforeEach(() => {
    db = openDatabase(':memory:');
    runMigrations(db);
    repo = new SqliteOwnerRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('saves an Owner and retrieves it by id, returning null when not found', async () => {
    const shared = makeOwner('owner-shared', 'Shared', 'shared', 5000);
    await repo.save(shared);

    const found = await repo.findById('owner-shared');
    const missing = await repo.findById('owner-unknown');

    expect(found).not.toBeNull();
    expect(found?.id).toBe('owner-shared');
    expect(found?.name).toBe('Shared');
    expect(found?.kind).toBe('shared');
    expect(found?.defaultSplitBps).toBe(5000);
    expect(missing).toBeNull();
  });

  it('updates an existing Owner in place when saving the same id (upsert)', async () => {
    const initial = makeOwner('owner-shared', 'Shared', 'shared', 5000);
    const updated = makeOwner('owner-shared', 'Shared Proportional', 'shared', 6000);

    await repo.save(initial);
    await repo.save(updated);

    const all = await repo.listAll();
    expect(all).toHaveLength(1);
    expect(all[0]?.name).toBe('Shared Proportional');
    expect(all[0]?.defaultSplitBps).toBe(6000);
  });

  it('lists all saved Owners sorted alphabetically by name', async () => {
    await repo.save(makeOwner('owner-3', 'Shared', 'shared', 5000));
    await repo.save(makeOwner('owner-1', 'Alice', 'partner', 10000));
    await repo.save(makeOwner('owner-2', 'Gabriel', 'partner', 10000));

    const all = await repo.listAll();
    expect(all.map((owner) => owner.name)).toEqual(['Alice', 'Gabriel', 'Shared']);
  });
});

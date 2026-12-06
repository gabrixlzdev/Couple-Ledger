/**
 * Unit tests for the Owner Domain Entity (partner and shared split invariants).
 */
import { describe, expect, it } from 'vitest';
import { Owner, type OwnerProps } from '../../../src/domain/entities/Owner';

function makeValidOwnerProps(overrides: Partial<OwnerProps> = {}): OwnerProps {
  return {
    id: 'owner-shared',
    name: 'Shared',
    kind: 'shared',
    defaultSplitBps: 5000,
    ...overrides,
  };
}

describe('Owner Entity', () => {
  it('creates a valid owner and trims id and name', () => {
    const result = Owner.create(makeValidOwnerProps({ id: ' owner-1 ', name: ' Gabriel ' }));

    expect(result.isRight()).toBe(true);
    if (result.isRight()) {
      expect(result.value.id).toBe('owner-1');
      expect(result.value.name).toBe('Gabriel');
      expect(result.value.kind).toBe('shared');
      expect(result.value.defaultSplitBps).toBe(5000);
    }
  });

  it('allows boundary basis points 0 and 10000', () => {
    expect(Owner.create(makeValidOwnerProps({ defaultSplitBps: 0 })).isRight()).toBe(true);
    expect(Owner.create(makeValidOwnerProps({ defaultSplitBps: 10000 })).isRight()).toBe(true);
  });

  it('returns Left when id or name is blank', () => {
    expect(Owner.create(makeValidOwnerProps({ id: '   ' })).isLeft()).toBe(true);
    expect(Owner.create(makeValidOwnerProps({ name: '' })).isLeft()).toBe(true);
  });

  it('returns Left when defaultSplitBps is negative, above 10000, or non-integer', () => {
    expect(Owner.create(makeValidOwnerProps({ defaultSplitBps: -1 })).isLeft()).toBe(true);
    expect(Owner.create(makeValidOwnerProps({ defaultSplitBps: 10001 })).isLeft()).toBe(true);
    expect(Owner.create(makeValidOwnerProps({ defaultSplitBps: 50.5 })).isLeft()).toBe(true);
  });
});

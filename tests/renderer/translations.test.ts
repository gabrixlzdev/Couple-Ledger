/**
 * Unit tests for Renderer UI localization helpers (default categories & owners).
 */
import { describe, expect, it } from 'vitest';
import {
  getCategoryDisplayName,
  getDebtDisplayLabels,
  getGoalDisplayTitle,
  getOwnerDisplayName,
} from '../../src/renderer/i18n/translations';

describe('Renderer localization helpers', () => {
  it('translates built-in seeded categories to PT-BR and preserves custom categories', () => {
    expect(getCategoryDisplayName({ id: 'cat-groceries', name: 'Groceries' }, 'en')).toBe(
      'Groceries',
    );
    expect(getCategoryDisplayName({ id: 'cat-groceries', name: 'Groceries' }, 'pt-BR')).toBe(
      'Supermercado',
    );
    expect(getCategoryDisplayName({ id: 'cat-housing', name: 'Housing & Bills' }, 'pt-BR')).toBe(
      'Moradia e Contas',
    );
    expect(getCategoryDisplayName({ id: 'cat-custom-pets', name: 'Pets' }, 'pt-BR')).toBe('Pets');
  });

  it('translates default seeded owner names to PT-BR without overriding personalized names', () => {
    expect(getOwnerDisplayName({ id: 'owner-partner-a', name: 'Partner A' }, 'pt-BR')).toBe(
      'Parceiro A',
    );
    expect(getOwnerDisplayName({ id: 'owner-shared', name: 'Shared (50/50)' }, 'pt-BR')).toBe(
      'Compartilhado (50/50)',
    );
    expect(getOwnerDisplayName({ id: 'owner-partner-a', name: 'Gabriel' }, 'pt-BR')).toBe(
      'Gabriel',
    );
    expect(getOwnerDisplayName({ id: 'owner-partner-a', name: 'Partner A' }, 'en')).toBe(
      'Partner A',
    );
  });

  it('translates built-in demo debts and goals to PT-BR while preserving custom entries', () => {
    expect(
      getDebtDisplayLabels(
        { id: 'debt-demo-1', name: 'Credit Card Balance', creditor: 'Demo Bank' },
        'pt-BR',
      ),
    ).toEqual({ name: 'Fatura do Cartão de Crédito', creditor: 'Banco Demo' });
    expect(
      getDebtDisplayLabels({ id: 'debt-custom', name: 'Student Loan', creditor: 'FIES' }, 'pt-BR'),
    ).toEqual({ name: 'Student Loan', creditor: 'FIES' });

    expect(
      getGoalDisplayTitle({ id: 'goal-demo-1', title: 'Anniversary Beach Trip' }, 'pt-BR'),
    ).toBe('Viagem de Aniversário à Praia');
    expect(getGoalDisplayTitle({ id: 'goal-custom', title: 'New Laptop' }, 'pt-BR')).toBe(
      'New Laptop',
    );
  });
});

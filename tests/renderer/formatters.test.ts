/**
 * Unit tests for Renderer presentation formatters (BRL currency localization and ISO/BR dates).
 */
import { describe, expect, it } from 'vitest';
import { formatCents, formatIsoDate } from '../../src/renderer/formatters';

describe('Renderer formatters', () => {
  it('formats integer cents into BRL currency for pt-BR and en locales', () => {
    const pt = formatCents(1050, 'pt-BR');
    const en = formatCents(1050, 'en');
    const negative = formatCents(-2500, 'en');

    // Normalize non-breaking spaces emitted by Intl.NumberFormat across Node versions.
    expect(pt.replace(/\u00a0/g, ' ')).toBe('R$ 10,50');
    expect(en.replace(/\u00a0/g, ' ')).toBe('R$10.50');
    expect(negative.replace(/\u00a0/g, ' ')).toBe('-R$25.00');
  });

  it('formats canonical ISO dates as YYYY-MM-DD or DD/MM/YYYY with safe fallback', () => {
    expect(formatIsoDate('2026-12-07', 'ISO')).toBe('2026-12-07');
    expect(formatIsoDate('2026-12-07', 'BR')).toBe('07/12/2026');
    expect(formatIsoDate('2026-12', 'BR')).toBe('2026-12');
    expect(formatIsoDate('invalid', 'BR')).toBe('invalid');
  });
});

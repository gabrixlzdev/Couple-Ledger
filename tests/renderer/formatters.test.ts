/**
 * Unit tests for Renderer presentation formatters (BRL currency localization and ISO/BR dates).
 */
import { describe, expect, it } from 'vitest';
import {
  formatBpsAsPercent,
  formatCents,
  formatIsoDate,
  parseCurrencyToCents,
  shiftYearMonth,
} from '../../src/renderer/formatters';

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

  it('parses US and BR currency input strings into exact integer cents without float drift', () => {
    expect(parseCurrencyToCents('10.50')).toBe(1050);
    expect(parseCurrencyToCents('10,50')).toBe(1050);
    expect(parseCurrencyToCents(' 100 ')).toBe(10000);
    expect(parseCurrencyToCents('10,5')).toBe(1050);
    expect(parseCurrencyToCents('19.99')).toBe(1999);

    expect(parseCurrencyToCents('')).toBeNull();
    expect(parseCurrencyToCents('abc')).toBeNull();
    expect(parseCurrencyToCents('-5')).toBeNull();
    expect(parseCurrencyToCents('0')).toBeNull();
    expect(parseCurrencyToCents('10.123')).toBeNull();
  });

  it('formats basis points as localized percentage strings', () => {
    expect(formatBpsAsPercent(250, 'en')).toBe('2.50%');
    expect(formatBpsAsPercent(250, 'pt-BR')).toBe('2,50%');
    expect(formatBpsAsPercent(1299, 'en')).toBe('12.99%');
    expect(formatBpsAsPercent(0, 'en')).toBe('0.00%');
  });

  it('shifts YYYY-MM months forward and backward across year boundaries', () => {
    expect(shiftYearMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftYearMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftYearMonth('2026-06', 3)).toBe('2026-09');
    expect(shiftYearMonth('invalid', 1)).toBe('invalid');
  });
});

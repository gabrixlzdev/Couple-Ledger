/**
 * Pure presentation formatters for the Renderer UI.
 * Converts canonical integer cents and ISO YYYY-MM-DD dates into user-selected display formats.
 */
export type Language = 'en' | 'pt-BR';
export type DateFormat = 'ISO' | 'BR'; // 'ISO' = YYYY-MM-DD, 'BR' = DD/MM/YYYY

/**
 * Formats integer cents into localized currency text (e.g., 1050 -> "R$ 10,50" or "R$ 10.50").
 * Uses Intl.NumberFormat on cents / 100 ONLY for display (never for calculations!).
 */
export function formatCents(cents: number, language: Language): string {
  const locale = language === 'pt-BR' ? 'pt-BR' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' }).format(cents / 100);
}

/**
 * Formats a canonical ISO YYYY-MM-DD string as YYYY-MM-DD ('ISO') or DD/MM/YYYY ('BR').
 */
export function formatIsoDate(isoDate: string, dateFormat: DateFormat): string {
  if (dateFormat === 'ISO') {
    return isoDate;
  }
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) {
    return isoDate;
  }
  return `${day}/${month}/${year}`;
}

export function parseCurrencyToCents(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  const [whole = '0', frac = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    return null;
  } else {
    return cents;
  }
}

/**
 * Formats integer basis points into a percentage string (e.g., 250 -> "2.50%", 1299 -> "12.99%").
 */
export function formatBpsAsPercent(bps: number, language: Language): string {
  const value = (bps / 100).toFixed(2);
  return language === 'pt-BR' ? `${value.replace('.', ',')}%` : `${value}%`;
}

/**
 * Shifts a canonical YYYY-MM string forward or backward by deltaMonths (e.g., '2026-12' + 1 -> '2027-01').
 */
export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return yearMonth;
  }

  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = (((totalMonths % 12) + 12) % 12) + 1;
  return `${String(nextYear).padStart(4, '0')}-${String(nextMonth).padStart(2, '0')}`;
}

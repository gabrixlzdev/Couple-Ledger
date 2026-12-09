/**
 * Pure Domain service for parsing universal bank statements (CSV and extracted PDF text),
 * detecting installment markers, generating deterministic deduplication fingerprints,
 * and flagging duplicates against existing household transactions.
 */

export interface ParsedStatementRow {
  readonly occurredOn: string; // Canonical ISO YYYY-MM-DD
  readonly description: string;
  readonly amountCents: number; // Always positive integer cents
  readonly type: 'income' | 'expense';
  readonly installment?: {
    readonly number: number;
    readonly total: number;
  };
  readonly fingerprint: string;
}

export interface ExistingTransactionSummary {
  readonly id?: string;
  readonly occurredOn: string;
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly installment?: {
    readonly number: number;
    readonly total: number;
  };
  readonly importFingerprint?: string | null;
}

export interface StatementPreviewItem extends ParsedStatementRow {
  readonly isDuplicate: boolean;
  readonly duplicateReason?: 'exact_fingerprint' | 'same_date_amount' | 'installment_match';
  readonly existingTransactionId?: string;
  readonly suggestedCategoryId: string;
}

// Portuguese & English 3-letter month abbreviations commonly found in bank PDFs (e.g., "07 DEZ").
const MONTH_ABBR_MAP: Record<string, string> = {
  jan: '01',
  fev: '02',
  feb: '02',
  mar: '03',
  abr: '04',
  apr: '04',
  mai: '05',
  may: '05',
  jun: '06',
  jul: '07',
  ago: '08',
  aug: '08',
  set: '09',
  sep: '09',
  out: '10',
  oct: '10',
  nov: '11',
  dez: '12',
  dec: '12',
};

// Non-transaction header/footer lines commonly emitted by bank PDFs.
const IGNORED_LINE_PATTERNS: readonly RegExp[] = [
  /\bsaldo\s+(anterior|atual|final|bloqueado|disponivel|disponível)\b/i,
  /\btotal\s+(da\s+fatura|fatura|de\s+despesas|de\s+compras|geral|a\s+pagar)\b/i,
  /\bpagamento\s+(minimo|mínimo|recebido|da\s+fatura|efetuado)\b/i,
  /\blimite\s+(total|disponivel|disponível|de\s+credito|de\s+crédito)\b/i,
  /\b(subtotal|encargos\s+rotativos|resumo\s+da\s+fatura|fatura\s+anterior)\b/i,
  /\b(previous\s+balance|new\s+balance|minimum\s+payment|credit\s+limit)\b/i,
];

/** Normalizes text for accent-insensitive, case-insensitive comparison and fingerprinting. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts installment metadata (e.g., "02/03", "PARC 2/10", "Parcela 2 de 6") from a description.
 * Avoids mistaking calendar dates like "15/12" by requiring total >= 2, number >= 1, number <= total,
 * and total <= 48.
 */
export function extractInstallmentInfo(description: string): {
  readonly baseDescription: string;
  readonly installment?: { readonly number: number; readonly total: number };
} {
  // Pattern 1: "Parcela 2 de 10" or "Parc 02 de 06"
  const deMatch = description.match(
    /\b(?:parcela|parc\.?)\s*0?(\d{1,2})\s*(?:de|\/)\s*0?(\d{1,2})\b/i,
  );
  if (deMatch && deMatch[1] && deMatch[2]) {
    const num = Number(deMatch[1]);
    const total = Number(deMatch[2]);
    if (num >= 1 && total >= 2 && num <= total && total <= 48) {
      return {
        baseDescription: description.replace(deMatch[0], '').replace(/\s+/g, ' ').trim(),
        installment: { number: num, total },
      };
    }
  }

  // Pattern 2: standalone "02/06", "(2/3)", "- 01/12"
  const slashMatch = description.match(/(?:^|[\s(-])0?(\d{1,2})\/0?(\d{1,2})(?:$|[\s)])/);
  if (slashMatch && slashMatch[1] && slashMatch[2]) {
    const num = Number(slashMatch[1]);
    const total = Number(slashMatch[2]);
    if (num >= 1 && total >= 2 && num <= total && total <= 48) {
      return {
        baseDescription: description.replace(slashMatch[0], ' ').replace(/\s+/g, ' ').trim(),
        installment: { number: num, total },
      };
    }
  }

  return { baseDescription: description.trim() };
}

/**
 * Parses a localized monetary string (e.g., "R$ -1.250,50", "1250.50", "(45,90)", "89,90-")
 * into signed integer cents without using floating-point arithmetic.
 */
export function parseSignedStatementAmountCents(raw: string): number | null {
  let cleaned = raw.trim().replace(/R\$/gi, '').replace(/\s+/g, '');
  if (cleaned === '') {
    return null;
  }

  let negative = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }
  if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1);
  } else if (cleaned.endsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(0, -1);
  } else if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1);
  }

  // Determine decimal separator: if both '.' and ',' exist, the last one is decimal.
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized: string;

  if (lastComma > lastDot) {
    // Brazilian / European style: 1.250,50 -> 1250.50
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma) {
    // US style: 1,250.50 -> 1250.50
    normalized = cleaned.replace(/,/g, '');
  } else if (lastComma !== -1) {
    normalized = cleaned.replace(',', '.');
  } else {
    normalized = cleaned;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [whole = '0', frac = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents === 0) {
    return null;
  }

  return negative ? -cents : cents;
}

/** Parses common bank date formats (YYYY-MM-DD, DD/MM/YYYY, DD/MM/YY, DD MMM) into ISO YYYY-MM-DD. */
export function parseStatementDate(raw: string, fallbackYear: number): string | null {
  const trimmed = raw.trim();

  // YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
  if (isoMatch) {
    return trimmed;
  }

  // DD/MM/YYYY or DD/MM/YY or DD-MM-YYYY
  const brMatch = trimmed.match(/^(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](\d{2}|\d{4})$/);
  if (brMatch && brMatch[1] && brMatch[2] && brMatch[3]) {
    const day = brMatch[1].padStart(2, '0');
    const month = brMatch[2].padStart(2, '0');
    const year = brMatch[3].length === 2 ? `20${brMatch[3]}` : brMatch[3];
    return `${year}-${month}-${day}`;
  }

  // DD MMM (e.g., "07 DEZ", "15 JAN 2026")
  const abbrMatch = trimmed.match(/^(0?[1-9]|[12]\d|3[01])\s+([a-zA-Z]{3})(?:\s+(\d{4}))?$/);
  if (abbrMatch && abbrMatch[1] && abbrMatch[2]) {
    const month = MONTH_ABBR_MAP[abbrMatch[2].toLowerCase()];
    if (month) {
      const day = abbrMatch[1].padStart(2, '0');
      const year = abbrMatch[3] ?? String(fallbackYear);
      return `${year}-${month}-${day}`;
    }
  }

  return null;
}

/** Builds a deterministic fingerprint for exact re-import deduplication. */
export function buildStatementFingerprint(
  occurredOn: string,
  amountCents: number,
  description: string,
): string {
  return `${occurredOn}|${amountCents}|${normalizeText(description)}`;
}

/** Splits a single CSV line respecting quoted fields. */
function splitCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Universal CSV statement parser supporting comma or semicolon delimiters, UTF-8 BOM,
 * and PT-BR or EN bank export headers.
 */
export function parseBankCsv(content: string, fallbackYear: number): ParsedStatementRow[] {
  const cleaned = content.replace(/^\uFEFF/, '');
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== '');

  if (lines.length < 2) {
    return [];
  }

  const headerLine = lines[0] ?? '';
  const delimiter = headerLine.split(';').length > headerLine.split(',').length ? ';' : ',';
  const headers = splitCsvLine(headerLine, delimiter).map((h) => normalizeText(h));

  const dateIdx = headers.findIndex((h) => /\b(data|date|dt)\b/.test(h));
  const descIdx = headers.findIndex((h) =>
    /\b(descricao|description|title|titulo|historico|lancamento|memo|estabelecimento)\b/.test(h),
  );
  const amountIdx = headers.findIndex((h) => /\b(valor|amount|value|quantia|total)\b/.test(h));
  const typeIdx = headers.findIndex((h) => /\b(tipo|type)\b/.test(h));

  const resolvedDateIdx = dateIdx >= 0 ? dateIdx : 0;
  const resolvedDescIdx = descIdx >= 0 ? descIdx : 1;
  const resolvedAmountIdx = amountIdx >= 0 ? amountIdx : headers.length - 1;

  const results: ParsedStatementRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i] ?? '', delimiter);
    const rawDate = cols[resolvedDateIdx] ?? '';
    const rawDesc = cols[resolvedDescIdx] ?? '';
    const rawAmount = cols[resolvedAmountIdx] ?? '';
    const rawType = typeIdx >= 0 ? normalizeText(cols[typeIdx] ?? '') : '';

    if (IGNORED_LINE_PATTERNS.some((pattern) => pattern.test(rawDesc))) {
      continue;
    }

    const occurredOn = parseStatementDate(rawDate, fallbackYear);
    const signedCents = parseSignedStatementAmountCents(rawAmount);
    const description = rawDesc.trim();
    if (!occurredOn || signedCents === null || description === '') {
      continue;
    }

    // Determine income vs. expense: explicit Type column wins; otherwise negative = expense.
    let type: 'income' | 'expense';
    if (rawType === 'income' || rawType === 'receita' || rawType === 'credito') {
      type = 'income';
    } else if (rawType === 'expense' || rawType === 'despesa' || rawType === 'debito') {
      type = 'expense';
    } else if (signedCents < 0) {
      type = 'expense';
    } else {
      // Credit card CSVs (e.g., Nubank) often export positive numbers for purchases.
      type = /\b(salario|pix recebido|deposito|estorno|reembolso|rendimento|salary)\b/i.test(
        normalizeText(description),
      )
        ? 'income'
        : 'expense';
    }

    const amountCents = Math.abs(signedCents);
    const { installment } = extractInstallmentInfo(description);

    results.push({
      occurredOn,
      description,
      amountCents,
      type,
      installment,
      fingerprint: buildStatementFingerprint(occurredOn, amountCents, description),
    });
  }

  return results;
}

/**
 * Universal PDF text statement parser supporting Brazilian & international bank formats
 * (DD/MM/YYYY, YYYY-MM-DD, DD MMM) with integer-cent amount parsing.
 */
export function parseBankPdfText(rawText: string, fallbackYear: number): ParsedStatementRow[] {
  // Try to infer the statement year from header dates like "12/2026" or "2026-12".
  const headerYearMatch = rawText.match(/\b(20\d{2})\b/);
  const effectiveYear = headerYearMatch ? Number(headerYearMatch[1]) : fallbackYear;

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 8);

  const datePrefixRegex =
    /^(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+[a-zA-Z]{3}(?:\s+\d{4})?)\s+(.+)$/;
  const trailingAmountRegex = /((?:R\$\s*)?[-+(]?\d{1,3}(?:[.,]\d{3})*[.,]\d{2}[-)]?)\s*$/i;

  const results: ParsedStatementRow[] = [];

  for (const line of lines) {
    if (IGNORED_LINE_PATTERNS.some((pattern) => pattern.test(line))) {
      continue;
    }

    const dateMatch = line.match(datePrefixRegex);
    if (!dateMatch || !dateMatch[1] || !dateMatch[2]) {
      continue;
    }

    const occurredOn = parseStatementDate(dateMatch[1], effectiveYear);
    if (!occurredOn) {
      continue;
    }

    const rest = dateMatch[2].trim();
    const amountMatch = rest.match(trailingAmountRegex);
    if (!amountMatch || !amountMatch[1]) {
      continue;
    }

    const signedCents = parseSignedStatementAmountCents(amountMatch[1]);
    if (signedCents === null) {
      continue;
    }

    const description = rest.slice(0, amountMatch.index).trim();
    if (description.length < 2 || IGNORED_LINE_PATTERNS.some((p) => p.test(description))) {
      continue;
    }

    const normalizedDesc = normalizeText(description);
    const isLikelyIncome =
      signedCents > 0 &&
      /\b(salario|pix recebido|ted recebida|deposito|estorno|reembolso|rendimento|salary|credit)\b/i.test(
        normalizedDesc,
      );
    const type: 'income' | 'expense' = isLikelyIncome ? 'income' : 'expense';
    const amountCents = Math.abs(signedCents);
    const { installment } = extractInstallmentInfo(description);

    results.push({
      occurredOn,
      description,
      amountCents,
      type,
      installment,
      fingerprint: buildStatementFingerprint(occurredOn, amountCents, description),
    });
  }

  return results;
}

/** Suggests a best-fit category id using simple merchant/bill keywords, with safe fallback. */
export function suggestCategoryId(
  description: string,
  type: 'income' | 'expense',
  categories: readonly {
    readonly id: string;
    readonly name: string;
    readonly type: 'income' | 'expense';
  }[],
): string {
  const norm = normalizeText(description);
  const matchingType = categories.filter((c) => c.type === type);
  const fallback = matchingType[0]?.id ?? categories[0]?.id ?? '';

  if (type === 'income') {
    return matchingType.find((c) => c.id === 'cat-salary')?.id ?? fallback;
  }

  const keywordRules: { readonly pattern: RegExp; readonly preferredId: string }[] = [
    {
      pattern:
        /\b(mercado|supermercado|carrefour|assai|atacadao|pao de acucar|extra|hortifruti|padaria|acougue|farmacia|drogasil|droga raia)\b/,
      preferredId: 'cat-groceries',
    },
    {
      pattern:
        /\b(aluguel|condominio|enel|sabesp|comgas|energia|luz|agua|internet|vivo|claro|tim|oi|iptu)\b/,
      preferredId: 'cat-housing',
    },
    {
      pattern:
        /\b(ifood|uber|99app|restaurante|lanchonete|pizza|burger|cafe|cinema|netflix|spotify|bar|outback|mc donalds)\b/,
      preferredId: 'cat-dining',
    },
    {
      pattern:
        /\b(amazon|mercado livre|magalu|kabum|casas bahia|leroy|fast shop|apple|eletronico|moveis)\b/,
      preferredId: 'cat-home',
    },
  ];

  for (const rule of keywordRules) {
    if (rule.pattern.test(norm)) {
      const found = matchingType.find((c) => c.id === rule.preferredId);
      if (found) {
        return found.id;
      }
    }
  }

  return fallback;
}

/**
 * Flags parsed statement rows as duplicates against existing SQLite transactions using:
 * 1. Exact import fingerprint match
 * 2. Exact date + amount + normalized description match
 * 3. Installment-aware match (same YYYY-MM month + same amount + same installment N/T or base description)
 */
export function markStatementDuplicates(
  parsedRows: readonly ParsedStatementRow[],
  existingTxs: readonly ExistingTransactionSummary[],
  categories: readonly {
    readonly id: string;
    readonly name: string;
    readonly type: 'income' | 'expense';
  }[],
): StatementPreviewItem[] {
  const fingerprintMap = new Map<string, string | undefined>();
  for (const tx of existingTxs) {
    if (tx.importFingerprint) {
      fingerprintMap.set(tx.importFingerprint, tx.id);
    }
    fingerprintMap.set(
      buildStatementFingerprint(tx.occurredOn, tx.amountCents, tx.description),
      tx.id,
    );
  }

  return parsedRows.map((row) => {
    const suggestedCategoryId = suggestCategoryId(row.description, row.type, categories);

    // Layer 1: Exact fingerprint match.
    if (fingerprintMap.has(row.fingerprint)) {
      return {
        ...row,
        isDuplicate: true,
        duplicateReason: 'exact_fingerprint',
        existingTransactionId: fingerprintMap.get(row.fingerprint),
        suggestedCategoryId,
      };
    }

    const rowMonth = row.occurredOn.slice(0, 7);
    const rowBase = normalizeText(extractInstallmentInfo(row.description).baseDescription);

    // Layer 2 & 3: Same-month installment match OR exact date + amount match.
    for (const tx of existingTxs) {
      const txMonth = tx.occurredOn.slice(0, 7);
      if (txMonth !== rowMonth || tx.amountCents !== row.amountCents) {
        continue;
      }

      // Installment-aware match: prevents next month's PDF from duplicating projected installments.
      if (row.installment && tx.installment) {
        if (
          row.installment.number === tx.installment.number &&
          row.installment.total === tx.installment.total
        ) {
          return {
            ...row,
            isDuplicate: true,
            duplicateReason: 'installment_match',
            existingTransactionId: tx.id,
            suggestedCategoryId,
          };
        }
      }

      // Same-month installment/merchant match by base description & exact amount.
      const txBase = normalizeText(extractInstallmentInfo(tx.description).baseDescription);
      if (
        (row.installment || tx.installment) &&
        rowBase.length >= 4 &&
        txBase.length >= 4 &&
        (rowBase.includes(txBase) || txBase.includes(rowBase))
      ) {
        return {
          ...row,
          isDuplicate: true,
          duplicateReason: 'installment_match',
          existingTransactionId: tx.id,
          suggestedCategoryId,
        };
      }

      // Exact date + exact amount + similar description.
      if (
        tx.occurredOn === row.occurredOn &&
        rowBase.length >= 3 &&
        txBase.length >= 3 &&
        (rowBase.includes(txBase) || txBase.includes(rowBase))
      ) {
        return {
          ...row,
          isDuplicate: true,
          duplicateReason: 'same_date_amount',
          existingTransactionId: tx.id,
          suggestedCategoryId,
        };
      }
    }

    return {
      ...row,
      isDuplicate: false,
      suggestedCategoryId,
    };
  });
}

/**
 * Unit tests for universal bank statement parsing (CSV + PDF text),
 * installment extraction, and duplicate/installment-aware deduplication.
 */
import { describe, expect, it } from 'vitest';
import {
  extractInstallmentInfo,
  markStatementDuplicates,
  parseBankCsv,
  parseBankPdfText,
  parseSignedStatementAmountCents,
} from '../../../src/domain/services/parseBankStatement';

const DEMO_CATEGORIES = [
  { id: 'cat-groceries', name: 'Groceries', type: 'expense' as const },
  { id: 'cat-housing', name: 'Housing & Bills', type: 'expense' as const },
  { id: 'cat-dining', name: 'Dining & Leisure', type: 'expense' as const },
  { id: 'cat-home', name: 'Home & Electronics', type: 'expense' as const },
  { id: 'cat-salary', name: 'Salary', type: 'income' as const },
];

describe('parseBankStatement', () => {
  it('parses Brazilian and US monetary strings into exact signed integer cents', () => {
    expect(parseSignedStatementAmountCents('R$ 1.250,50')).toBe(125050);
    expect(parseSignedStatementAmountCents('-45,90')).toBe(-4590);
    expect(parseSignedStatementAmountCents('(89,99)')).toBe(-8999);
    expect(parseSignedStatementAmountCents('1,250.50')).toBe(125050);
    expect(parseSignedStatementAmountCents('0,00')).toBeNull();
  });

  it('extracts installment numbers cleanly without mistaking dates', () => {
    expect(extractInstallmentInfo('LOJA MAGALU 02/03')).toEqual({
      baseDescription: 'LOJA MAGALU',
      installment: { number: 2, total: 3 },
    });
    expect(extractInstallmentInfo('Amazon Parcela 3 de 10')).toEqual({
      baseDescription: 'Amazon',
      installment: { number: 3, total: 10 },
    });
    expect(extractInstallmentInfo('Supermercado Carrefour')).toEqual({
      baseDescription: 'Supermercado Carrefour',
    });
  });

  it('parses semicolon-delimited Brazilian CSV bank exports with BOM', () => {
    const csv = `\uFEFFData;Descrição;Valor
07/12/2026;Supermercado Carrefour;-350,40
10/12/2026;LOJA MAGALU 01/03;-600,00
15/12/2026;Salário Empresa;7500,00
15/12/2026;Total da fatura;950,40`;

    const rows = parseBankCsv(csv, 2026);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      occurredOn: '2026-12-07',
      description: 'Supermercado Carrefour',
      amountCents: 35040,
      type: 'expense',
    });
    expect(rows[1]?.installment).toEqual({ number: 1, total: 3 });
    expect(rows[2]?.type).toBe('income');
  });

  it('parses universal PDF statement lines across DD DEZ and DD/MM/YYYY bank layouts', () => {
    const pdfText = `
      Fatura Dezembro 2026
      Saldo anterior R$ 1.200,00
      07 DEZ iFood Restaurante R$ 89,90
      15/12/2026 Kabum Eletronicos 02/06 450,00
      Pagamento mínimo R$ 200,00
      Total da fatura R$ 539,90
    `;

    const rows = parseBankPdfText(pdfText, 2026);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      occurredOn: '2026-12-07',
      description: 'iFood Restaurante',
      amountCents: 8990,
      type: 'expense',
    });
    expect(rows[1]).toMatchObject({
      occurredOn: '2026-12-15',
      description: 'Kabum Eletronicos 02/06',
      amountCents: 45000,
      installment: { number: 2, total: 6 },
    });
  });

  it('flags exact duplicates and next-month already-projected installments without false positives', () => {
    const janPdf = `
      Fatura Janeiro 2027
      15/01/2027 LOJA MAGALU 02/03 600,00
      18/01/2027 Uber Viagem 32,50
    `;
    const parsed = parseBankPdfText(janPdf, 2027);

    // Existing DB already has installment 2/3 projected in January 2027 from December's purchase!
    const existing = [
      {
        id: 'tx-proj-2',
        occurredOn: '2027-01-15',
        description: 'Living Room Magalu TV',
        amountCents: 60000,
        type: 'expense' as const,
        installment: { number: 2, total: 3 },
      },
    ];

    const preview = markStatementDuplicates(parsed, existing, DEMO_CATEGORIES);
    expect(preview).toHaveLength(2);
    expect(preview[0]?.isDuplicate).toBe(true);
    expect(preview[0]?.duplicateReason).toBe('installment_match');
    expect(preview[0]?.existingTransactionId).toBe('tx-proj-2');
    expect(preview[1]?.isDuplicate).toBe(false);
    expect(preview[1]?.suggestedCategoryId).toBe('cat-dining');
  });
});

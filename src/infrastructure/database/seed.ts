/**
 * Fictitious demo dataset seeder for local evaluation, testing, and portfolio previews.
 * Idempotent: safe to call multiple times without duplicating rows.
 * Never contains real personal financial data.
 */
import type Database from 'better-sqlite3';
import { Debt } from '../../domain/entities/Debt';
import { Goal } from '../../domain/entities/Goal';
import { MonthlyBudget } from '../../domain/entities/MonthlyBudget';
import { Owner } from '../../domain/entities/Owner';
import { Transaction } from '../../domain/entities/Transaction';
import { projectInstallments } from '../../domain/services/projectInstallments';
import { Money } from '../../domain/value-objects/Money';
import { SqliteDebtRepository } from '../repositories/SqliteDebtRepository';
import { SqliteGoalRepository } from '../repositories/SqliteGoalRepository';
import { SqliteMonthlyBudgetRepository } from '../repositories/SqliteMonthlyBudgetRepository';
import { SqliteOwnerRepository } from '../repositories/SqliteOwnerRepository';
import { SqliteTransactionRepository } from '../repositories/SqliteTransactionRepository';

// Unwraps a guaranteed-valid fixture Either so seed data stays strictly validated by Domain rules.
function unwrap<T>(result: { isLeft(): boolean; value: T | string }): T {
  if (result.isLeft()) {
    throw new Error(`Invalid seed fixture: ${String(result.value)}`);
  }
  return result.value as T;
}

export interface SeedOwnerOptions {
  readonly partnerAName?: string;
  readonly partnerBName?: string;
  readonly sharedSplitBps?: number;
}

/**
 * Seeds only the 3 household owners and 6 default categories (no demo transactions, debts, or goals).
 * Used when starting a clean personal database with COUPLE_SEED_DEMO=false.
 */
export async function seedDefaultOwnersAndCategories(
  db: Database.Database,
  options: SeedOwnerOptions = {},
): Promise<void> {
  const ownerRepo = new SqliteOwnerRepository(db);
  const partnerAName = options.partnerAName?.trim() || 'Partner A';
  const partnerBName = options.partnerBName?.trim() || 'Partner B';
  const sharedSplitBps = options.sharedSplitBps ?? 5000;
  const partnerAPct = Math.round(sharedSplitBps / 100);
  const sharedLabel =
    sharedSplitBps === 5000 ? 'Shared (50/50)' : `Shared (${partnerAPct}/${100 - partnerAPct})`;

  // 1. Seed household owners (Partner A, Partner B, Shared).
  const owners = [
    unwrap(
      Owner.create({
        id: 'owner-partner-a',
        name: partnerAName,
        kind: 'partner',
        defaultSplitBps: 10000,
      }),
    ),
    unwrap(
      Owner.create({
        id: 'owner-partner-b',
        name: partnerBName,
        kind: 'partner',
        defaultSplitBps: 10000,
      }),
    ),
    unwrap(
      Owner.create({
        id: 'owner-shared',
        name: sharedLabel,
        kind: 'shared',
        defaultSplitBps: sharedSplitBps,
      }),
    ),
  ];
  for (const owner of owners) {
    await ownerRepo.save(owner);
  }

  // 2. Seed default income & 50/30/20 expense categories idempotently.
  const upsertCategory = db.prepare(`
    INSERT INTO categories (id, name, type, bucket, color)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      type = excluded.type,
      bucket = excluded.bucket,
      color = excluded.color
  `);

  const categories: [string, string, string, string, string][] = [
    ['cat-salary', 'Salary', 'income', 'savings', '#10b981'],
    ['cat-housing', 'Housing & Bills', 'expense', 'needs', '#3b82f6'],
    ['cat-groceries', 'Groceries', 'expense', 'needs', '#22c55e'],
    ['cat-dining', 'Dining & Leisure', 'expense', 'wants', '#f59e0b'],
    ['cat-home', 'Home & Electronics', 'expense', 'wants', '#8b5cf6'],
    ['cat-emergency', 'Emergency Savings', 'expense', 'savings', '#06b6d4'],
  ];

  const insertCategories = db.transaction(() => {
    for (const cat of categories) {
      upsertCategory.run(...cat);
    }
  });
  insertCategories();
}

/**
 * Populates a migrated SQLite database with realistic fictitious couple finance data.
 */
export async function seedDemoData(
  db: Database.Database,
  options: SeedOwnerOptions = {},
): Promise<void> {
  await seedDefaultOwnersAndCategories(db, options);

  const txRepo = new SqliteTransactionRepository(db);
  const budgetRepo = new SqliteMonthlyBudgetRepository(db);
  const debtRepo = new SqliteDebtRepository(db);
  const goalRepo = new SqliteGoalRepository(db);

  // 3. Seed December 2026 category budgets.
  const budgets = [
    unwrap(
      MonthlyBudget.create({
        id: 'bud-housing-2026-12',
        month: '2026-12',
        categoryId: 'cat-housing',
        planned: Money.fromCents(280000),
      }),
    ),
    unwrap(
      MonthlyBudget.create({
        id: 'bud-groceries-2026-12',
        month: '2026-12',
        categoryId: 'cat-groceries',
        planned: Money.fromCents(150000),
      }),
    ),
    unwrap(
      MonthlyBudget.create({
        id: 'bud-dining-2026-12',
        month: '2026-12',
        categoryId: 'cat-dining',
        planned: Money.fromCents(60000),
      }),
    ),
    unwrap(
      MonthlyBudget.create({
        id: 'bud-home-2026-12',
        month: '2026-12',
        categoryId: 'cat-home',
        planned: Money.fromCents(50000),
      }),
    ),
  ];
  for (const budget of budgets) {
    await budgetRepo.upsert(budget);
  }

  // 4. Seed fictitious income, monthly expenses, and a 3x credit card installment purchase.
  const singleTxs = [
    unwrap(
      Transaction.create({
        id: 'tx-demo-1',
        description: 'Partner A Monthly Salary',
        amount: Money.fromCents(650000),
        type: 'income',
        categoryId: 'cat-salary',
        ownerId: 'owner-partner-a',
        occurredOn: '2026-12-01',
      }),
    ),
    unwrap(
      Transaction.create({
        id: 'tx-demo-2',
        description: 'Partner B Monthly Salary',
        amount: Money.fromCents(550000),
        type: 'income',
        categoryId: 'cat-salary',
        ownerId: 'owner-partner-b',
        occurredOn: '2026-12-01',
      }),
    ),
    unwrap(
      Transaction.create({
        id: 'tx-demo-3',
        description: 'Apartment Rent & Utilities',
        amount: Money.fromCents(275000),
        type: 'expense',
        categoryId: 'cat-housing',
        ownerId: 'owner-shared',
        occurredOn: '2026-12-05',
      }),
    ),
    unwrap(
      Transaction.create({
        id: 'tx-demo-4',
        description: 'Weekly Supermarket',
        amount: Money.fromCents(92000),
        type: 'expense',
        categoryId: 'cat-groceries',
        ownerId: 'owner-shared',
        occurredOn: '2026-12-06',
      }),
    ),
    unwrap(
      Transaction.create({
        id: 'tx-demo-5',
        description: 'Weekend Dinner Out',
        amount: Money.fromCents(24500),
        type: 'expense',
        categoryId: 'cat-dining',
        ownerId: 'owner-partner-a',
        occurredOn: '2026-12-07',
      }),
    ),
    unwrap(
      Transaction.create({
        id: 'tx-demo-6',
        description: 'Pharmacy & Market Restock',
        amount: Money.fromCents(68000),
        type: 'expense',
        categoryId: 'cat-groceries',
        ownerId: 'owner-partner-b',
        occurredOn: '2026-12-10',
      }),
    ),
  ];
  await txRepo.saveMany(singleTxs);

  const installments = unwrap(
    projectInstallments({
      groupId: 'grp-demo-tv',
      description: 'Living Room Smart TV (3x)',
      totalAmount: Money.fromCents(180000),
      totalInstallments: 3,
      type: 'expense',
      categoryId: 'cat-home',
      ownerId: 'owner-shared',
      firstOccurredOn: '2026-12-15',
      generateId: (n) => `tx-demo-tv-${n}`,
    }),
  );
  await txRepo.saveMany(installments);

  // 5. Seed 2 fictitious debts for Snowball vs. Avalanche simulation demos.
  const debts = [
    unwrap(
      Debt.create({
        id: 'debt-demo-1',
        name: 'Credit Card Balance',
        creditor: 'Demo Bank',
        ownerId: 'owner-shared',
        total: Money.fromCents(350000),
        remaining: Money.fromCents(220000),
        interestBps: 450,
        minimumPayment: Money.fromCents(25000),
        dueDay: 15,
      }),
    ),
    unwrap(
      Debt.create({
        id: 'debt-demo-2',
        name: 'Compact Car Loan',
        creditor: 'Auto Finance',
        ownerId: 'owner-partner-a',
        total: Money.fromCents(1800000),
        remaining: Money.fromCents(950000),
        interestBps: 140,
        minimumPayment: Money.fromCents(65000),
        dueDay: 10,
      }),
    ),
  ];
  for (const debt of debts) {
    await debtRepo.save(debt);
  }

  // 6. Seed 2 fictitious couple goals / wishlist items.
  const goals = [
    unwrap(
      Goal.create({
        id: 'goal-demo-1',
        title: 'Anniversary Beach Trip',
        ownerId: 'owner-shared',
        target: Money.fromCents(600000),
        saved: Money.fromCents(180000),
        priority: 'high',
        targetMonth: '2027-12',
      }),
    ),
    unwrap(
      Goal.create({
        id: 'goal-demo-2',
        title: 'Espresso Machine (Wishlist)',
        ownerId: 'owner-partner-b',
        target: Money.fromCents(95000),
        saved: Money.fromCents(30000),
        priority: 'medium',
        targetMonth: '2027-06',
      }),
    ),
  ];
  for (const goal of goals) {
    await goalRepo.save(goal);
  }
}

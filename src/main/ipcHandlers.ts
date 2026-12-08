/**
 * Registers all Electron Main IPC handlers with runtime payload validation.
 * Bridges IPC channels to Application Use Cases and SQLite Repositories,
 * translating Domain entities and Either<Left, Right> into JSON-safe DTOs.
 */
import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { ipcMain } from 'electron';
import { AddTransaction } from '../application/use-cases/AddTransaction';
import { GetMonthlySummary } from '../application/use-cases/GetMonthlySummary';
import { SimulateDebtPayoffUseCase } from '../application/use-cases/SimulateDebtPayoffUseCase';
import { UpsertMonthlyBudget } from '../application/use-cases/UpsertMonthlyBudget';
import { Debt } from '../domain/entities/Debt';
import { Goal } from '../domain/entities/Goal';
import { Owner } from '../domain/entities/Owner';
import { Transaction } from '../domain/entities/Transaction';
import { calculateCoupleSettlement } from '../domain/services/calculateCoupleSettlement';
import { Money } from '../domain/value-objects/Money';
import { seedDemoData } from '../infrastructure/database/seed';
import { SqliteDebtRepository } from '../infrastructure/repositories/SqliteDebtRepository';
import { SqliteGoalRepository } from '../infrastructure/repositories/SqliteGoalRepository';
import { SqliteMonthlyBudgetRepository } from '../infrastructure/repositories/SqliteMonthlyBudgetRepository';
import { SqliteOwnerRepository } from '../infrastructure/repositories/SqliteOwnerRepository';
import { SqliteTransactionRepository } from '../infrastructure/repositories/SqliteTransactionRepository';
import type {
  BootstrapDataDto,
  CashflowMonthDto,
  CategoryDto,
  DebtDto,
  GoalDto,
  IpcResult,
  MonthlySummaryDto,
  OwnerDto,
  PayoffSimulationDto,
  RecurringTemplateDto,
  TransactionDto,
} from '../preload/api.d.ts';

// Helper type guard ensuring untrusted IPC payloads are plain non-null objects.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// Serializes Domain entities into plain DTOs (class methods cannot cross Electron IPC).
function toOwnerDto(owner: Owner): OwnerDto {
  return {
    id: owner.id,
    name: owner.name,
    kind: owner.kind,
    defaultSplitBps: owner.defaultSplitBps,
  };
}

function toTransactionDto(tx: Transaction): TransactionDto {
  return {
    id: tx.id,
    description: tx.description,
    amountCents: tx.amount.cents,
    type: tx.type,
    categoryId: tx.categoryId,
    ownerId: tx.ownerId,
    occurredOn: tx.occurredOn,
    installment: tx.installment ? { ...tx.installment } : undefined,
  };
}

function toDebtDto(debt: Debt): DebtDto {
  return {
    id: debt.id,
    name: debt.name,
    creditor: debt.creditor,
    ownerId: debt.ownerId,
    totalCents: debt.total.cents,
    remainingCents: debt.remaining.cents,
    interestBps: debt.interestBps,
    minimumPaymentCents: debt.minimumPayment.cents,
    dueDay: debt.dueDay,
    status: debt.status,
  };
}

function toGoalDto(goal: Goal): GoalDto {
  return {
    id: goal.id,
    title: goal.title,
    ownerId: goal.ownerId,
    targetCents: goal.target.cents,
    savedCents: goal.saved.cents,
    priority: goal.priority,
    targetMonth: goal.targetMonth,
    status: goal.status,
  };
}

/**
 * Registers all validated IPC channels against the open SQLite database connection.
 */
export function registerIpcHandlers(db: Database.Database): void {
  const ownerRepo = new SqliteOwnerRepository(db);
  const txRepo = new SqliteTransactionRepository(db);
  const budgetRepo = new SqliteMonthlyBudgetRepository(db);
  const debtRepo = new SqliteDebtRepository(db);
  const goalRepo = new SqliteGoalRepository(db);

  // Wire Application Use Cases with concrete SQLite repositories and UUID generator.
  const addTransactionUseCase = new AddTransaction(txRepo, ownerRepo, () => crypto.randomUUID());
  const getMonthlySummaryUseCase = new GetMonthlySummary(txRepo, budgetRepo);
  const upsertBudgetUseCase = new UpsertMonthlyBudget(budgetRepo, () => crypto.randomUUID());
  const simulatePayoffUseCase = new SimulateDebtPayoffUseCase(debtRepo);

  // Health-check channel.
  ipcMain.handle('app:ping', () => 'pong');

  // Loads owners, categories, debts, and goals in a single startup round-trip.
  ipcMain.handle('app:getBootstrapData', async (): Promise<IpcResult<BootstrapDataDto>> => {
    try {
      const [owners, debts, goals] = await Promise.all([
        ownerRepo.listAll(),
        debtRepo.listAll(),
        goalRepo.listAll(),
      ]);
      const categories = db
        .prepare('SELECT id, name, type, bucket, color FROM categories ORDER BY name ASC')
        .all() as CategoryDto[];

      return {
        ok: true,
        data: {
          owners: owners.map(toOwnerDto),
          categories,
          debts: debts.map(toDebtDto),
          goals: goals.map(toGoalDto),
        },
      };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Failed to load data' };
    }
  });

  // Returns monthly dashboard summary (income, expenses, owner split, budgets).
  ipcMain.handle(
    'summary:getMonthly',
    async (_event, yearMonth: unknown): Promise<IpcResult<MonthlySummaryDto>> => {
      if (typeof yearMonth !== 'string') {
        return { ok: false, error: 'Month must be a YYYY-MM string' };
      }

      const result = await getMonthlySummaryUseCase.execute(yearMonth);
      if (result.isLeft()) {
        return { ok: false, error: result.value };
      }

      // Compute deterministic integer-cent Couple Settlement for the month.
      const [owners, monthTxs] = await Promise.all([
        ownerRepo.listAll(),
        txRepo.findByMonth(yearMonth),
      ]);
      const partners = owners.filter((o) => o.kind === 'partner');
      const sharedOwner = owners.find((o) => o.kind === 'shared');

      let coupleSettlement: MonthlySummaryDto['coupleSettlement'];
      if (partners[0] && partners[1] && sharedOwner) {
        const calc = calculateCoupleSettlement({
          partnerAId: partners[0].id,
          partnerBId: partners[1].id,
          sharedOwnerId: sharedOwner.id,
          sharedSplitBps: sharedOwner.defaultSplitBps,
          expenses: monthTxs
            .filter((tx) => tx.type === 'expense')
            .map((tx) => ({ ownerId: tx.ownerId, amountCents: tx.amount.cents })),
        });
        coupleSettlement = {
          partnerAId: partners[0].id,
          partnerBId: partners[1].id,
          sharedSplitBps: sharedOwner.defaultSplitBps,
          ...calc,
        };
      }

      return { ok: true, data: { ...result.value, coupleSettlement } };
    },
  );

  // Returns N consecutive months of income vs. expense totals ending at endMonth.
  ipcMain.handle(
    'summary:getCashflowTrend',
    async (
      _event,
      endMonth: unknown,
      monthsCount: unknown = 6,
    ): Promise<IpcResult<CashflowMonthDto[]>> => {
      if (typeof endMonth !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(endMonth)) {
        return { ok: false, error: 'End month must be a YYYY-MM string' };
      }

      const count =
        typeof monthsCount === 'number' && Number.isInteger(monthsCount)
          ? Math.min(12, Math.max(1, monthsCount))
          : 6;

      const [yearStr, monthStr] = endMonth.split('-');
      const endTotal = Number(yearStr) * 12 + (Number(monthStr) - 1);

      const months: string[] = [];
      for (let offset = count - 1; offset >= 0; offset -= 1) {
        const total = endTotal - offset;
        const y = Math.floor(total / 12);
        const m = (((total % 12) + 12) % 12) + 1;
        months.push(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`);
      }

      const txLists = await Promise.all(months.map((m) => txRepo.findByMonth(m)));
      const data: CashflowMonthDto[] = months.map((month, idx) => {
        const txs = txLists[idx] ?? [];
        let incomeCents = 0;
        let expenseCents = 0;
        for (const tx of txs) {
          if (tx.type === 'income') incomeCents += tx.amount.cents;
          else expenseCents += tx.amount.cents;
        }
        return {
          month,
          incomeCents,
          expenseCents,
          netCents: incomeCents - expenseCents,
        };
      });

      return { ok: true, data };
    },
  );

  // Lists all transactions for a given YYYY-MM month.
  ipcMain.handle(
    'transactions:listByMonth',
    async (_event, yearMonth: unknown): Promise<IpcResult<TransactionDto[]>> => {
      if (typeof yearMonth !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
        return { ok: false, error: 'Month must be a YYYY-MM string' };
      }

      const txs = await txRepo.findByMonth(yearMonth);
      return { ok: true, data: txs.map(toTransactionDto) };
    },
  );

  // Validates payload and creates a single transaction or installment series.
  ipcMain.handle(
    'transactions:add',
    async (_event, payload: unknown): Promise<IpcResult<TransactionDto[]>> => {
      if (
        !isRecord(payload) ||
        typeof payload['description'] !== 'string' ||
        typeof payload['amountCents'] !== 'number' ||
        (payload['type'] !== 'income' && payload['type'] !== 'expense') ||
        typeof payload['categoryId'] !== 'string' ||
        typeof payload['ownerId'] !== 'string' ||
        typeof payload['occurredOn'] !== 'string'
      ) {
        return { ok: false, error: 'Invalid transaction payload' };
      }

      const totalInstallments =
        typeof payload['totalInstallments'] === 'number' ? payload['totalInstallments'] : undefined;

      const result = await addTransactionUseCase.execute({
        description: payload['description'],
        amountCents: payload['amountCents'],
        type: payload['type'],
        categoryId: payload['categoryId'],
        ownerId: payload['ownerId'],
        occurredOn: payload['occurredOn'],
        totalInstallments,
      });

      return result.isLeft()
        ? { ok: false, error: result.value }
        : { ok: true, data: result.value.map(toTransactionDto) };
    },
  );

  // Updates an existing transaction after Domain validation (preserves installment metadata).
  ipcMain.handle(
    'transactions:update',
    async (_event, payload: unknown): Promise<IpcResult<TransactionDto>> => {
      if (
        !isRecord(payload) ||
        typeof payload['id'] !== 'string' ||
        typeof payload['description'] !== 'string' ||
        typeof payload['amountCents'] !== 'number' ||
        !Number.isInteger(payload['amountCents']) ||
        (payload['type'] !== 'income' && payload['type'] !== 'expense') ||
        typeof payload['categoryId'] !== 'string' ||
        typeof payload['ownerId'] !== 'string' ||
        typeof payload['occurredOn'] !== 'string'
      ) {
        return { ok: false, error: 'Invalid transaction update payload' };
      }

      const existing = await txRepo.findById(payload['id']);
      if (!existing) {
        return { ok: false, error: 'Transaction not found' };
      }

      const updatedOrError = Transaction.create({
        id: existing.id,
        description: payload['description'],
        amount: Money.fromCents(payload['amountCents']),
        type: payload['type'],
        categoryId: payload['categoryId'],
        ownerId: payload['ownerId'],
        occurredOn: payload['occurredOn'],
        installment: existing.installment,
      });
      if (updatedOrError.isLeft()) {
        return { ok: false, error: updatedOrError.value };
      }

      await txRepo.save(updatedOrError.value);
      return { ok: true, data: toTransactionDto(updatedOrError.value) };
    },
  );

  // Deletes a transaction by id after verifying a non-empty string.
  ipcMain.handle('transactions:delete', async (_event, id: unknown): Promise<IpcResult<void>> => {
    if (typeof id !== 'string' || id.trim() === '') {
      return { ok: false, error: 'Transaction id must be a non-empty string' };
    }

    await txRepo.deleteById(id.trim());
    return { ok: true, data: undefined };
  });

  // Upserts a monthly category budget after validating input types.
  ipcMain.handle('budgets:upsert', async (_event, payload: unknown): Promise<IpcResult<void>> => {
    if (
      !isRecord(payload) ||
      typeof payload['month'] !== 'string' ||
      typeof payload['categoryId'] !== 'string' ||
      typeof payload['plannedCents'] !== 'number'
    ) {
      return { ok: false, error: 'Invalid monthly budget payload' };
    }

    const result = await upsertBudgetUseCase.execute({
      month: payload['month'],
      categoryId: payload['categoryId'],
      plannedCents: payload['plannedCents'],
    });

    return result.isLeft() ? { ok: false, error: result.value } : { ok: true, data: undefined };
  });

  // Copies all category budgets from the previous calendar month into targetMonth.
  ipcMain.handle(
    'budgets:copyFromPreviousMonth',
    async (_event, targetMonth: unknown): Promise<IpcResult<number>> => {
      if (typeof targetMonth !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(targetMonth)) {
        return { ok: false, error: 'Target month must be a YYYY-MM string' };
      }

      const [yearStr, monthStr] = targetMonth.split('-');
      const totalMonths = Number(yearStr) * 12 + (Number(monthStr) - 1) - 1;
      const prevYear = Math.floor(totalMonths / 12);
      const prevMonthNum = (((totalMonths % 12) + 12) % 12) + 1;
      const prevMonth = `${String(prevYear).padStart(4, '0')}-${String(prevMonthNum).padStart(2, '0')}`;

      const prevBudgets = await budgetRepo.findByMonth(prevMonth);
      let copied = 0;
      for (const budget of prevBudgets) {
        const res = await upsertBudgetUseCase.execute({
          month: targetMonth,
          categoryId: budget.categoryId,
          plannedCents: budget.planned.cents,
        });
        if (res.isRight()) {
          copied += 1;
        }
      }

      return { ok: true, data: copied };
    },
  );

  // Lists all recurring monthly bill and income templates.
  ipcMain.handle('recurring:list', (): IpcResult<RecurringTemplateDto[]> => {
    const rows = db
      .prepare(
        `SELECT id, description, amount_cents AS amountCents, type,
                category_id AS categoryId, owner_id AS ownerId, day_of_month AS dayOfMonth
         FROM recurring_templates
         ORDER BY day_of_month ASC, description ASC`,
      )
      .all() as RecurringTemplateDto[];
    return { ok: true, data: rows };
  });

  // Creates a recurring monthly bill or income template.
  ipcMain.handle('recurring:add', (_event, payload: unknown): IpcResult<RecurringTemplateDto> => {
    if (
      !isRecord(payload) ||
      typeof payload['description'] !== 'string' ||
      typeof payload['amountCents'] !== 'number' ||
      !Number.isInteger(payload['amountCents']) ||
      payload['amountCents'] <= 0 ||
      (payload['type'] !== 'income' && payload['type'] !== 'expense') ||
      typeof payload['categoryId'] !== 'string' ||
      typeof payload['ownerId'] !== 'string' ||
      typeof payload['dayOfMonth'] !== 'number' ||
      !Number.isInteger(payload['dayOfMonth']) ||
      payload['dayOfMonth'] < 1 ||
      payload['dayOfMonth'] > 28
    ) {
      return { ok: false, error: 'Invalid recurring template payload (day must be 1–28)' };
    }

    const description = payload['description'].trim();
    if (description === '') {
      return { ok: false, error: 'Recurring description must not be empty' };
    }

    const template: RecurringTemplateDto = {
      id: `rec-${crypto.randomUUID()}`,
      description,
      amountCents: payload['amountCents'],
      type: payload['type'],
      categoryId: payload['categoryId'],
      ownerId: payload['ownerId'],
      dayOfMonth: payload['dayOfMonth'],
    };

    db.prepare(
      `INSERT INTO recurring_templates (id, description, amount_cents, type, category_id, owner_id, day_of_month)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      template.id,
      template.description,
      template.amountCents,
      template.type,
      template.categoryId,
      template.ownerId,
      template.dayOfMonth,
    );

    return { ok: true, data: template };
  });

  // Deletes a recurring template by id.
  ipcMain.handle('recurring:delete', (_event, id: unknown): IpcResult<void> => {
    if (typeof id !== 'string' || id.trim() === '') {
      return { ok: false, error: 'Recurring template id must be a non-empty string' };
    }
    db.prepare('DELETE FROM recurring_templates WHERE id = ?').run(id.trim());
    return { ok: true, data: undefined };
  });

  // Applies all recurring templates to yearMonth, skipping any that already exist in that month.
  ipcMain.handle(
    'recurring:applyToMonth',
    async (_event, yearMonth: unknown): Promise<IpcResult<number>> => {
      if (typeof yearMonth !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
        return { ok: false, error: 'Month must be a YYYY-MM string' };
      }

      const templates = db
        .prepare(
          `SELECT id, description, amount_cents AS amountCents, type,
                  category_id AS categoryId, owner_id AS ownerId, day_of_month AS dayOfMonth
           FROM recurring_templates`,
        )
        .all() as RecurringTemplateDto[];

      const existingTxs = await txRepo.findByMonth(yearMonth);
      let createdCount = 0;

      for (const tpl of templates) {
        const occurredOn = `${yearMonth}-${String(tpl.dayOfMonth).padStart(2, '0')}`;
        const alreadyExists = existingTxs.some(
          (tx) =>
            tx.description === tpl.description &&
            tx.amount.cents === tpl.amountCents &&
            tx.occurredOn === occurredOn &&
            tx.categoryId === tpl.categoryId &&
            tx.ownerId === tpl.ownerId,
        );
        if (alreadyExists) {
          continue;
        }

        const res = await addTransactionUseCase.execute({
          description: tpl.description,
          amountCents: tpl.amountCents,
          type: tpl.type,
          categoryId: tpl.categoryId,
          ownerId: tpl.ownerId,
          occurredOn,
          totalInstallments: 1,
        });
        if (res.isRight()) {
          createdCount += 1;
        }
      }

      return { ok: true, data: createdCount };
    },
  );

  // Simulates Snowball or Avalanche debt payoff on active debts.
  ipcMain.handle(
    'debts:simulatePayoff',
    async (_event, payload: unknown): Promise<IpcResult<PayoffSimulationDto>> => {
      if (
        !isRecord(payload) ||
        typeof payload['monthlyBudgetCents'] !== 'number' ||
        (payload['strategy'] !== 'snowball' && payload['strategy'] !== 'avalanche')
      ) {
        return { ok: false, error: 'Invalid debt payoff simulation payload' };
      }

      const result = await simulatePayoffUseCase.execute({
        monthlyBudgetCents: payload['monthlyBudgetCents'],
        strategy: payload['strategy'],
      });

      if (result.isLeft()) {
        return { ok: false, error: result.value };
      }

      return {
        ok: true,
        data: {
          strategy: result.value.strategy,
          monthsToPayoff: result.value.monthsToPayoff,
          totalInterestPaidCents: result.value.totalInterestPaid.cents,
          totalPaidCents: result.value.totalPaid.cents,
          payoffOrder: result.value.payoffOrder,
        },
      };
    },
  );

  // Validates and creates a new household debt record.
  ipcMain.handle('debts:add', async (_event, payload: unknown): Promise<IpcResult<DebtDto>> => {
    if (
      !isRecord(payload) ||
      typeof payload['name'] !== 'string' ||
      typeof payload['creditor'] !== 'string' ||
      typeof payload['ownerId'] !== 'string' ||
      typeof payload['totalCents'] !== 'number' ||
      typeof payload['remainingCents'] !== 'number' ||
      typeof payload['interestBps'] !== 'number' ||
      typeof payload['minimumPaymentCents'] !== 'number' ||
      typeof payload['dueDay'] !== 'number'
    ) {
      return { ok: false, error: 'Invalid debt payload' };
    }

    if (
      !Number.isInteger(payload['totalCents']) ||
      !Number.isInteger(payload['remainingCents']) ||
      !Number.isInteger(payload['minimumPaymentCents'])
    ) {
      return { ok: false, error: 'Debt amounts must be integer cents' };
    }

    const debtOrError = Debt.create({
      id: `debt-${crypto.randomUUID()}`,
      name: payload['name'],
      creditor: payload['creditor'],
      ownerId: payload['ownerId'],
      total: Money.fromCents(payload['totalCents']),
      remaining: Money.fromCents(payload['remainingCents']),
      interestBps: payload['interestBps'],
      minimumPayment: Money.fromCents(payload['minimumPaymentCents']),
      dueDay: payload['dueDay'],
    });
    if (debtOrError.isLeft()) {
      return { ok: false, error: debtOrError.value };
    }

    await debtRepo.save(debtOrError.value);
    return { ok: true, data: toDebtDto(debtOrError.value) };
  });

  // Records a payment against an active debt via Debt.applyPayment.
  ipcMain.handle(
    'debts:recordPayment',
    async (_event, payload: unknown): Promise<IpcResult<DebtDto>> => {
      if (
        !isRecord(payload) ||
        typeof payload['id'] !== 'string' ||
        typeof payload['amountCents'] !== 'number' ||
        !Number.isInteger(payload['amountCents'])
      ) {
        return { ok: false, error: 'Invalid debt payment payload' };
      }

      const existing = await debtRepo.findById(payload['id']);
      if (!existing) {
        return { ok: false, error: 'Debt not found' };
      }

      const updatedOrError = existing.applyPayment(Money.fromCents(payload['amountCents']));
      if (updatedOrError.isLeft()) {
        return { ok: false, error: updatedOrError.value };
      }

      await debtRepo.save(updatedOrError.value);
      return { ok: true, data: toDebtDto(updatedOrError.value) };
    },
  );

  // Deletes a debt record by id.
  ipcMain.handle('debts:delete', async (_event, id: unknown): Promise<IpcResult<void>> => {
    if (typeof id !== 'string' || id.trim() === '') {
      return { ok: false, error: 'Debt id must be a non-empty string' };
    }

    await debtRepo.deleteById(id.trim());
    return { ok: true, data: undefined };
  });

  // Validates and creates a new couple goal or wishlist item.
  ipcMain.handle('goals:add', async (_event, payload: unknown): Promise<IpcResult<GoalDto>> => {
    if (
      !isRecord(payload) ||
      typeof payload['title'] !== 'string' ||
      typeof payload['ownerId'] !== 'string' ||
      typeof payload['targetCents'] !== 'number' ||
      typeof payload['savedCents'] !== 'number' ||
      (payload['priority'] !== 'low' &&
        payload['priority'] !== 'medium' &&
        payload['priority'] !== 'high')
    ) {
      return { ok: false, error: 'Invalid goal payload' };
    }

    if (!Number.isInteger(payload['targetCents']) || !Number.isInteger(payload['savedCents'])) {
      return { ok: false, error: 'Goal amounts must be integer cents' };
    }

    const rawTargetMonth =
      typeof payload['targetMonth'] === 'string' && payload['targetMonth'].trim() !== ''
        ? payload['targetMonth'].trim()
        : undefined;

    const goalOrError = Goal.create({
      id: `goal-${crypto.randomUUID()}`,
      title: payload['title'],
      ownerId: payload['ownerId'],
      target: Money.fromCents(payload['targetCents']),
      saved: Money.fromCents(payload['savedCents']),
      priority: payload['priority'],
      targetMonth: rawTargetMonth,
    });
    if (goalOrError.isLeft()) {
      return { ok: false, error: goalOrError.value };
    }

    await goalRepo.save(goalOrError.value);
    return { ok: true, data: toGoalDto(goalOrError.value) };
  });

  // Adds positive savings to a goal via Goal.addSavings.
  ipcMain.handle(
    'goals:addSavings',
    async (_event, payload: unknown): Promise<IpcResult<GoalDto>> => {
      if (
        !isRecord(payload) ||
        typeof payload['id'] !== 'string' ||
        typeof payload['amountCents'] !== 'number' ||
        !Number.isInteger(payload['amountCents'])
      ) {
        return { ok: false, error: 'Invalid goal savings payload' };
      }

      const existing = await goalRepo.findById(payload['id']);
      if (!existing) {
        return { ok: false, error: 'Goal not found' };
      }

      const updatedOrError = existing.addSavings(Money.fromCents(payload['amountCents']));
      if (updatedOrError.isLeft()) {
        return { ok: false, error: updatedOrError.value };
      }

      await goalRepo.save(updatedOrError.value);
      return { ok: true, data: toGoalDto(updatedOrError.value) };
    },
  );

  // Deletes a goal by id.
  ipcMain.handle('goals:delete', async (_event, id: unknown): Promise<IpcResult<void>> => {
    if (typeof id !== 'string' || id.trim() === '') {
      return { ok: false, error: 'Goal id must be a non-empty string' };
    }

    await goalRepo.deleteById(id.trim());
    return { ok: true, data: undefined };
  });

  // Creates a custom income or expense category with validated type, bucket, and hex color.
  ipcMain.handle('categories:add', (_event, payload: unknown): IpcResult<CategoryDto> => {
    if (
      !isRecord(payload) ||
      typeof payload['name'] !== 'string' ||
      (payload['type'] !== 'income' && payload['type'] !== 'expense') ||
      (payload['bucket'] !== 'needs' &&
        payload['bucket'] !== 'wants' &&
        payload['bucket'] !== 'savings') ||
      typeof payload['color'] !== 'string'
    ) {
      return { ok: false, error: 'Invalid category payload' };
    }

    const name = payload['name'].trim();
    if (name === '') {
      return { ok: false, error: 'Category name must not be empty' };
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(payload['color'])) {
      return { ok: false, error: 'Category color must be a 6-digit hex code (e.g., #10b981)' };
    }

    const category: CategoryDto = {
      id: `cat-${crypto.randomUUID()}`,
      name,
      type: payload['type'],
      bucket: payload['bucket'],
      color: payload['color'],
    };

    db.prepare('INSERT INTO categories (id, name, type, bucket, color) VALUES (?, ?, ?, ?, ?)').run(
      category.id,
      category.name,
      category.type,
      category.bucket,
      category.color,
    );

    return { ok: true, data: category };
  });

  // Deletes a category only if no transactions or monthly budgets reference it.
  ipcMain.handle('categories:delete', (_event, id: unknown): IpcResult<void> => {
    if (typeof id !== 'string' || id.trim() === '') {
      return { ok: false, error: 'Category id must be a non-empty string' };
    }

    const trimmedId = id.trim();
    const txUsage = db
      .prepare('SELECT COUNT(*) AS count FROM transactions WHERE category_id = ?')
      .get(trimmedId) as { count: number };
    const budgetUsage = db
      .prepare('SELECT COUNT(*) AS count FROM monthly_budgets WHERE category_id = ?')
      .get(trimmedId) as { count: number };

    if (txUsage.count > 0 || budgetUsage.count > 0) {
      return {
        ok: false,
        error: 'Cannot delete a category that is still used by transactions or budgets',
      };
    }

    db.prepare('DELETE FROM categories WHERE id = ?').run(trimmedId);
    return { ok: true, data: undefined };
  });

  // Updates an existing household owner's display name and default split basis points.
  ipcMain.handle(
    'owners:update',
    async (_event, payload: unknown): Promise<IpcResult<OwnerDto>> => {
      if (
        !isRecord(payload) ||
        typeof payload['id'] !== 'string' ||
        typeof payload['name'] !== 'string' ||
        typeof payload['defaultSplitBps'] !== 'number'
      ) {
        return { ok: false, error: 'Invalid owner update payload' };
      }

      const existing = await ownerRepo.findById(payload['id']);
      if (!existing) {
        return { ok: false, error: 'Owner not found' };
      }

      const updatedOrError = Owner.create({
        id: existing.id,
        name: payload['name'],
        kind: existing.kind,
        defaultSplitBps: payload['defaultSplitBps'],
      });
      if (updatedOrError.isLeft()) {
        return { ok: false, error: updatedOrError.value };
      }

      await ownerRepo.save(updatedOrError.value);
      return { ok: true, data: toOwnerDto(updatedOrError.value) };
    },
  );

  // Clears all transactions, monthly budgets, debts, and goals while preserving owners & categories.
  ipcMain.handle('app:clearLedgerData', (): IpcResult<void> => {
    const clearAll = db.transaction(() => {
      db.prepare('DELETE FROM transactions').run();
      db.prepare('DELETE FROM monthly_budgets').run();
      db.prepare('DELETE FROM debts').run();
      db.prepare('DELETE FROM goals').run();
    });
    clearAll();
    return { ok: true, data: undefined };
  });

  // Seeds fictitious demo data on demand.
  ipcMain.handle('app:seedDemoData', async (): Promise<IpcResult<void>> => {
    await seedDemoData(db);
    return { ok: true, data: undefined };
  });
}

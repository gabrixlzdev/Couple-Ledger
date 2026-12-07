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
import { type Debt } from '../domain/entities/Debt';
import { type Goal } from '../domain/entities/Goal';
import { type Owner } from '../domain/entities/Owner';
import { type Transaction } from '../domain/entities/Transaction';
import { seedDemoData } from '../infrastructure/database/seed';
import { SqliteDebtRepository } from '../infrastructure/repositories/SqliteDebtRepository';
import { SqliteGoalRepository } from '../infrastructure/repositories/SqliteGoalRepository';
import { SqliteMonthlyBudgetRepository } from '../infrastructure/repositories/SqliteMonthlyBudgetRepository';
import { SqliteOwnerRepository } from '../infrastructure/repositories/SqliteOwnerRepository';
import { SqliteTransactionRepository } from '../infrastructure/repositories/SqliteTransactionRepository';
import type {
  BootstrapDataDto,
  CategoryDto,
  DebtDto,
  GoalDto,
  IpcResult,
  MonthlySummaryDto,
  OwnerDto,
  PayoffSimulationDto,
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
      return result.isLeft()
        ? { ok: false, error: result.value }
        : { ok: true, data: result.value };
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

  // Seeds fictitious demo data on demand.
  ipcMain.handle('app:seedDemoData', async (): Promise<IpcResult<void>> => {
    await seedDemoData(db);
    return { ok: true, data: undefined };
  });
}

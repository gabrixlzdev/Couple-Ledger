/**
 * Shared TypeScript DTO contracts for the safe IPC bridge exposed on window.api.
 * Every monetary field uses integer cents and every date uses canonical ISO YYYY-MM-DD / YYYY-MM.
 */

/** Explicit IPC result envelope mirroring Either<Left, Right> across process boundaries. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string };

export interface OwnerDto {
  readonly id: string;
  readonly name: string;
  readonly kind: 'partner' | 'shared';
  readonly defaultSplitBps: number;
}

export interface CategoryDto {
  readonly id: string;
  readonly name: string;
  readonly type: 'income' | 'expense';
  readonly bucket: 'needs' | 'wants' | 'savings';
  readonly color: string;
}

export interface TransactionDto {
  readonly id: string;
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly categoryId: string;
  readonly ownerId: string;
  readonly occurredOn: string;
  readonly installment?: {
    readonly groupId: string;
    readonly number: number;
    readonly total: number;
  };
}

export interface DebtDto {
  readonly id: string;
  readonly name: string;
  readonly creditor: string;
  readonly ownerId: string;
  readonly totalCents: number;
  readonly remainingCents: number;
  readonly interestBps: number;
  readonly minimumPaymentCents: number;
  readonly dueDay: number;
  readonly status: 'active' | 'paid_off';
}

export interface GoalDto {
  readonly id: string;
  readonly title: string;
  readonly ownerId: string;
  readonly targetCents: number;
  readonly savedCents: number;
  readonly priority: 'low' | 'medium' | 'high';
  readonly targetMonth?: string;
  readonly status: 'planned' | 'completed';
}

export interface BootstrapDataDto {
  readonly owners: readonly OwnerDto[];
  readonly categories: readonly CategoryDto[];
  readonly debts: readonly DebtDto[];
  readonly goals: readonly GoalDto[];
}

export interface MonthlySummaryDto {
  readonly month: string;
  readonly totalIncomeCents: number;
  readonly totalExpenseCents: number;
  readonly netBalanceCents: number;
  readonly expensesByOwner: readonly { readonly ownerId: string; readonly totalCents: number }[];
  readonly categoryBudgets: readonly {
    readonly categoryId: string;
    readonly plannedCents: number;
    readonly actualCents: number;
    readonly remainingCents: number;
    readonly isOverBudget: boolean;
  }[];
  readonly coupleSettlement?: {
    readonly partnerAId: string;
    readonly partnerBId: string;
    readonly sharedSplitBps: number;
    readonly sharedTotalCents: number;
    readonly partnerASharedResponsibilityCents: number;
    readonly partnerBSharedResponsibilityCents: number;
    readonly partnerADirectExpenseCents: number;
    readonly partnerBDirectExpenseCents: number;
    readonly partnerATotalShareCents: number;
    readonly partnerBTotalShareCents: number;
  };
}

export interface AddTransactionRequest {
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly categoryId: string;
  readonly ownerId: string;
  readonly occurredOn: string;
  readonly totalInstallments?: number;
}

export interface UpdateTransactionRequest {
  readonly id: string;
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly categoryId: string;
  readonly ownerId: string;
  readonly occurredOn: string;
}

export interface UpsertBudgetRequest {
  readonly month: string;
  readonly categoryId: string;
  readonly plannedCents: number;
}

export interface SimulatePayoffRequest {
  readonly monthlyBudgetCents: number;
  readonly strategy: 'snowball' | 'avalanche';
}

export interface UpdateOwnerRequest {
  readonly id: string;
  readonly name: string;
  readonly defaultSplitBps: number;
}

export interface AddDebtRequest {
  readonly name: string;
  readonly creditor: string;
  readonly ownerId: string;
  readonly totalCents: number;
  readonly remainingCents: number;
  readonly interestBps: number;
  readonly minimumPaymentCents: number;
  readonly dueDay: number;
}

export interface RecordDebtPaymentRequest {
  readonly id: string;
  readonly amountCents: number;
}

export interface AddGoalRequest {
  readonly title: string;
  readonly ownerId: string;
  readonly targetCents: number;
  readonly savedCents: number;
  readonly priority: 'low' | 'medium' | 'high';
  readonly targetMonth?: string;
}

export interface AddGoalSavingsRequest {
  readonly id: string;
  readonly amountCents: number;
}

export interface AddCategoryRequest {
  readonly name: string;
  readonly type: 'income' | 'expense';
  readonly bucket: 'needs' | 'wants' | 'savings';
  readonly color: string;
}

export interface RecurringTemplateDto {
  readonly id: string;
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly categoryId: string;
  readonly ownerId: string;
  readonly dayOfMonth: number;
}

export interface AddRecurringTemplateRequest {
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly categoryId: string;
  readonly ownerId: string;
  readonly dayOfMonth: number;
}

export interface CashflowMonthDto {
  readonly month: string;
  readonly incomeCents: number;
  readonly expenseCents: number;
  readonly netCents: number;
}

export interface StatementPreviewRowDto {
  readonly occurredOn: string;
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly installment?: {
    readonly number: number;
    readonly total: number;
  };
  readonly fingerprint: string;
  readonly isDuplicate: boolean;
  readonly duplicateReason?: 'exact_fingerprint' | 'same_date_amount' | 'installment_match';
  readonly existingTransactionId?: string;
  readonly suggestedCategoryId: string;
}

export interface StatementPreviewDto {
  readonly fileName: string;
  readonly items: readonly StatementPreviewRowDto[];
}

export interface CommitStatementRowRequest {
  readonly existingTransactionId?: string;
  readonly occurredOn: string;
  readonly description: string;
  readonly amountCents: number;
  readonly type: 'income' | 'expense';
  readonly categoryId: string;
  readonly ownerId: string;
  readonly installment?: {
    readonly number: number;
    readonly total: number;
  };
  readonly fingerprint: string;
}

export interface PayoffSimulationDto {
  readonly strategy: 'snowball' | 'avalanche';
  readonly monthsToPayoff: number;
  readonly totalInterestPaidCents: number;
  readonly totalPaidCents: number;
  readonly payoffOrder: readonly string[];
}

export interface CoupleLedgerApi {
  /** Verifies round-trip IPC communication between Renderer, Preload, and Main. */
  ping: () => Promise<string>;
  /** Loads initial owners, categories, debts, and goals. */
  getBootstrapData: () => Promise<IpcResult<BootstrapDataDto>>;
  /** Loads aggregated monthly income, expenses, owner split, and budget variance. */
  getMonthlySummary: (yearMonth: string) => Promise<IpcResult<MonthlySummaryDto>>;
  /** Loads N consecutive months of income vs. expense totals ending at endMonth. */
  getCashflowTrend: (endMonth: string, months?: number) => Promise<IpcResult<CashflowMonthDto[]>>;
  /** Lists all transactions for a given YYYY-MM month. */
  listTransactionsByMonth: (yearMonth: string) => Promise<IpcResult<TransactionDto[]>>;
  /** Adds a single transaction or projected credit card installments. */
  addTransaction: (input: AddTransactionRequest) => Promise<IpcResult<TransactionDto[]>>;
  /** Updates an existing transaction while preserving any installment metadata. */
  updateTransaction: (input: UpdateTransactionRequest) => Promise<IpcResult<TransactionDto>>;
  /** Deletes a transaction by id. */
  deleteTransaction: (id: string) => Promise<IpcResult<void>>;
  /** Creates or updates a planned monthly budget for a category. */
  upsertMonthlyBudget: (input: UpsertBudgetRequest) => Promise<IpcResult<void>>;
  /** Copies all category budgets from the previous calendar month into targetMonth. */
  copyBudgetsFromPreviousMonth: (targetMonth: string) => Promise<IpcResult<number>>;
  /** Lists all recurring monthly bill/income templates. */
  listRecurringTemplates: () => Promise<IpcResult<RecurringTemplateDto[]>>;
  /** Creates a recurring monthly bill/income template. */
  addRecurringTemplate: (
    input: AddRecurringTemplateRequest,
  ) => Promise<IpcResult<RecurringTemplateDto>>;
  /** Deletes a recurring template by id. */
  deleteRecurringTemplate: (id: string) => Promise<IpcResult<void>>;
  /** Applies all recurring templates into yearMonth (skipping already-applied entries). */
  applyRecurringToMonth: (yearMonth: string) => Promise<IpcResult<number>>;
  /** Runs the Snowball or Avalanche debt payoff simulation on active debts. */
  simulateDebtPayoff: (input: SimulatePayoffRequest) => Promise<IpcResult<PayoffSimulationDto>>;
  /** Creates a new household debt record. */
  addDebt: (input: AddDebtRequest) => Promise<IpcResult<DebtDto>>;
  /** Records a payment toward an active debt, automatically marking it paid off at zero. */
  recordDebtPayment: (input: RecordDebtPaymentRequest) => Promise<IpcResult<DebtDto>>;
  /** Deletes a debt record by id. */
  deleteDebt: (id: string) => Promise<IpcResult<void>>;
  /** Creates a new couple goal or wishlist item. */
  addGoal: (input: AddGoalRequest) => Promise<IpcResult<GoalDto>>;
  /** Adds savings toward a goal, automatically completing it when target is reached. */
  addGoalSavings: (input: AddGoalSavingsRequest) => Promise<IpcResult<GoalDto>>;
  /** Deletes a goal by id. */
  deleteGoal: (id: string) => Promise<IpcResult<void>>;
  /** Creates a custom income or expense category. */
  addCategory: (input: AddCategoryRequest) => Promise<IpcResult<CategoryDto>>;
  /** Deletes a category by id if it has no linked transactions or monthly budgets. */
  deleteCategory: (id: string) => Promise<IpcResult<void>>;
  /** Updates an existing household owner's display name or default split basis points. */
  updateOwner: (input: UpdateOwnerRequest) => Promise<IpcResult<OwnerDto>>;
  /** Clears transactions, budgets, debts, and goals while keeping owners and categories. */
  clearLedgerData: () => Promise<IpcResult<void>>;
  /** Seeds realistic fictitious demo data idempotently. */
  seedDemoData: () => Promise<IpcResult<void>>;
  /** Exports the entire SQLite database as a JSON backup file via native save dialog. */
  exportBackupJson: () => Promise<IpcResult<string | null>>;
  /** Restores the SQLite database atomically from a JSON backup file via native open dialog. */
  importBackupJson: () => Promise<IpcResult<boolean>>;
  /** Exports a single month's transactions to an Excel-compatible UTF-8 CSV file. */
  exportTransactionsCsv: (yearMonth: string) => Promise<IpcResult<string | null>>;
  /** Opens a PDF/CSV bank statement, parses rows, and flags duplicates/installments for preview. */
  previewBankStatementImport: () => Promise<IpcResult<StatementPreviewDto | null>>;
  /** Commits user-reviewed statement rows atomically into SQLite with import fingerprints. */
  commitBankStatementImport: (
    items: readonly CommitStatementRowRequest[],
  ) => Promise<IpcResult<number>>;
}

declare global {
  interface Window {
    // Optional when viewing the Renderer standalone in a regular browser via dev:renderer.
    api?: CoupleLedgerApi;
  }
}

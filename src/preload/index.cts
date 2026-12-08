/**
 * Electron Preload script (compiled to CommonJS .cjs for sandbox compatibility).
 * Exposes a narrow, strictly typed whitelist of IPC methods on window.api without
 * ever leaking Node.js APIs or raw ipcRenderer to the React Renderer.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { CoupleLedgerApi } from './api.js';

const api: CoupleLedgerApi = {
  // Health-check round-trip.
  ping: () => ipcRenderer.invoke('app:ping'),

  // Loads initial household reference data (owners, categories, debts, goals).
  getBootstrapData: () => ipcRenderer.invoke('app:getBootstrapData'),

  // Fetches pre-computed monthly dashboard totals and Planned vs. Actual budgets.
  getMonthlySummary: (yearMonth) => ipcRenderer.invoke('summary:getMonthly', yearMonth),

  // Fetches multi-month cashflow totals for the 6-month Dashboard trend chart.
  getCashflowTrend: (endMonth, months = 6) =>
    ipcRenderer.invoke('summary:getCashflowTrend', endMonth, months),

  // Lists all transactions for a specific YYYY-MM month.
  listTransactionsByMonth: (yearMonth) => ipcRenderer.invoke('transactions:listByMonth', yearMonth),

  // Creates a single transaction or projected credit card installments.
  addTransaction: (input) => ipcRenderer.invoke('transactions:add', input),

  // Updates an existing transaction by id.
  updateTransaction: (input) => ipcRenderer.invoke('transactions:update', input),

  // Deletes a transaction by id.
  deleteTransaction: (id) => ipcRenderer.invoke('transactions:delete', id),

  // Creates or updates a planned monthly category budget.
  upsertMonthlyBudget: (input) => ipcRenderer.invoke('budgets:upsert', input),

  // Copies category budgets from the previous month into targetMonth.
  copyBudgetsFromPreviousMonth: (targetMonth) =>
    ipcRenderer.invoke('budgets:copyFromPreviousMonth', targetMonth),

  // Manages recurring monthly bill/income templates.
  listRecurringTemplates: () => ipcRenderer.invoke('recurring:list'),
  addRecurringTemplate: (input) => ipcRenderer.invoke('recurring:add', input),
  deleteRecurringTemplate: (id) => ipcRenderer.invoke('recurring:delete', id),
  applyRecurringToMonth: (yearMonth) => ipcRenderer.invoke('recurring:applyToMonth', yearMonth),

  // Runs Snowball or Avalanche debt payoff simulation on active debts.
  simulateDebtPayoff: (input) => ipcRenderer.invoke('debts:simulatePayoff', input),

  // Creates a new household debt record.
  addDebt: (input) => ipcRenderer.invoke('debts:add', input),

  // Applies a payment to an active debt (immutable Domain rule).
  recordDebtPayment: (input) => ipcRenderer.invoke('debts:recordPayment', input),

  // Deletes a debt by id.
  deleteDebt: (id) => ipcRenderer.invoke('debts:delete', id),

  // Creates a new couple goal or wishlist item.
  addGoal: (input) => ipcRenderer.invoke('goals:add', input),

  // Adds savings toward a goal (immutable Domain rule).
  addGoalSavings: (input) => ipcRenderer.invoke('goals:addSavings', input),

  // Deletes a goal by id.
  deleteGoal: (id) => ipcRenderer.invoke('goals:delete', id),

  // Creates a custom income or expense category.
  addCategory: (input) => ipcRenderer.invoke('categories:add', input),

  // Deletes a category if unused by transactions or monthly budgets.
  deleteCategory: (id) => ipcRenderer.invoke('categories:delete', id),

  // Updates a household partner or shared profile's name and default split.
  updateOwner: (input) => ipcRenderer.invoke('owners:update', input),

  // Clears ledger entries (transactions, budgets, debts, goals) for a clean personal start.
  clearLedgerData: () => ipcRenderer.invoke('app:clearLedgerData'),

  // Seeds realistic fictitious demo data idempotently.
  seedDemoData: () => ipcRenderer.invoke('app:seedDemoData'),

  // Exports/imports full JSON backups and monthly CSVs via Electron native file dialogs.
  exportBackupJson: () => ipcRenderer.invoke('app:exportBackupJson'),
  importBackupJson: () => ipcRenderer.invoke('app:importBackupJson'),
  exportTransactionsCsv: (yearMonth) => ipcRenderer.invoke('transactions:exportCsv', yearMonth),

  // Universal bank statement PDF/CSV import (preview with deduplication + atomic commit).
  previewBankStatementImport: () => ipcRenderer.invoke('statements:previewImport'),
  commitBankStatementImport: (items) => ipcRenderer.invoke('statements:commitImport', items),
};

// Safely attach our narrow API object onto window.api across the isolated context boundary.
contextBridge.exposeInMainWorld('api', api);

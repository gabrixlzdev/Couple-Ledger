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

  // Lists all transactions for a specific YYYY-MM month.
  listTransactionsByMonth: (yearMonth) => ipcRenderer.invoke('transactions:listByMonth', yearMonth),

  // Creates a single transaction or projected credit card installments.
  addTransaction: (input) => ipcRenderer.invoke('transactions:add', input),

  // Deletes a transaction by id.
  deleteTransaction: (id) => ipcRenderer.invoke('transactions:delete', id),

  // Creates or updates a planned monthly category budget.
  upsertMonthlyBudget: (input) => ipcRenderer.invoke('budgets:upsert', input),

  // Runs Snowball or Avalanche debt payoff simulation on active debts.
  simulateDebtPayoff: (input) => ipcRenderer.invoke('debts:simulatePayoff', input),

  // Seeds realistic fictitious demo data idempotently.
  seedDemoData: () => ipcRenderer.invoke('app:seedDemoData'),
};

// Safely attach our narrow API object onto window.api across the isolated context boundary.
contextBridge.exposeInMainWorld('api', api);

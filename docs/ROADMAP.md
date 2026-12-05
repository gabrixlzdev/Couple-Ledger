# Roadmap — Couple Ledger

## Phase 0: Project Setup & Tooling

- Initialize `package.json`, TypeScript (`strict: true`), Vite + React + Tailwind CSS, Electron, and Vitest.
- Configure `electron-builder` early to verify `.exe` packaging works on Windows.
- Configure ESLint / Prettier and `Conventional Commits`.

## Phase 1: Pure Domain & Unit Tests (No DB, No UI)

- Implement `Money` Value Object (integer cents, safe addition/subtraction, deterministic split).
- Implement `Transaction`, `Debt`, and `MonthlyBudget` domain rules.
- Implement installment projection & debt payoff simulation (Snowball / Avalanche).
- Write comprehensive Vitest unit tests for all edge cases.

## Phase 2: SQLite Infrastructure & Application Use Cases

- Set up `better-sqlite3` and versioned SQL migrations.
- Implement concrete repositories (`SqliteTransactionRepository`, `SqliteDebtRepository`, `SqliteBudgetRepository`).
- Implement Application Use Cases (`AddTransaction`, `GetMonthlySummary`, `SimulateDebtPayoff`).
- Create a fictitious `seed` script for demo & testing.

## Phase 3: Electron IPC & React UI

- Wire secure `preload` (`contextBridge`) and typed `ipcMain` handlers.
- Build React views:
  1. Monthly Dashboard (Income vs. Expenses, Planned vs. Actual, Couple Split summary)
  2. Transactions & Installments (add, filter by month/owner/category)
  3. Monthly Planning (set category budgets)
  4. Pending Debts (balances, due dates, payoff simulator)
- Add JSON/CSV backup export & import.
- Add UI preferences toggle for language (`EN` / `PT-BR`) and date display format (`YYYY-MM-DD` / `DD/MM/YYYY`) while keeping Domain/SQLite in canonical ISO format.

## Phase 4: `.exe` Release & Portfolio Polish

- Build Windows `.exe` installer via `electron-builder` and test on clean local database.
- Write English `README.md` with architecture diagram, screenshots/GIF, and local setup instructions.
- Publish v1.0.0 `.exe` on GitHub Releases (`gabrixlzdev/couple-ledger`).

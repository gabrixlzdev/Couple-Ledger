# Roadmap — Couple Ledger

## Phase 0: Project Setup & Tooling (Completed)

- [x] Initialize `package.json`, TypeScript (`strict: true`), Vite + React + Tailwind CSS, Electron, and Vitest.
- [x] Configure `electron-builder` early to verify `.exe` packaging works on Windows.
- [x] Configure ESLint (Clean Architecture import guards), Prettier, GitHub Actions CI, and `Conventional Commits`.

## Phase 1: Pure Domain & Unit Tests (Completed)

- [x] Implement `Money` Value Object (integer cents, safe addition/subtraction, deterministic `allocate` split).
- [x] Implement `Owner`, `Transaction`, `Debt`, `MonthlyBudget`, and `Goal` domain entities with `Either<Left, Right>`.
- [x] Implement installment projection, Snowball/Avalanche debt payoff simulation, couple settlement, and universal bank statement parser/deduplicator.
- [x] Write comprehensive Vitest unit tests for all edge cases.

## Phase 2: SQLite Infrastructure & Application Use Cases (Completed)

- [x] Set up `better-sqlite3` and versioned SQL migrations (`001_initial_schema.sql`, `002_recurring_templates.sql`, `003_import_fingerprint.sql`).
- [x] Implement concrete repositories (`SqliteOwnerRepository`, `SqliteTransactionRepository`, `SqliteMonthlyBudgetRepository`, `SqliteDebtRepository`, `SqliteGoalRepository`).
- [x] Implement Application Use Cases (`AddTransaction`, `GetMonthlySummary`, `UpsertMonthlyBudget`, `SimulateDebtPayoffUseCase`).
- [x] Create an idempotent fictitious `seed` script for demo & portfolio evaluation.

## Phase 3: Electron IPC & React UI (Completed)

- [x] Wire secure `preload` (`contextBridge`) and validated `ipcMain` handlers.
- [x] Build all 6 React views:
  1. Monthly Dashboard (KPIs, Category Donut, Owner Pie, Couple Settlement, 50/30/20 Breakdown, 6-Month Cashflow Trend, Planned vs. Actual)
  2. Transactions & Installments (add, edit, search, filter, delete, recurring templates, CSV export, PDF/CSV bank statement import)
  3. Monthly Planning (inline category budgets + copy from previous month)
  4. Pending Debts (full CRUD + Snowball vs. Avalanche payoff simulator)
  5. Couple Goals & Wishlist (full CRUD + savings contributions)
  6. Household Settings (partner names, shared split, categories CRUD, JSON backup/restore, clear/reload demo data)
- [x] Add UI preferences toggle for language (`EN` / `PT-BR`) and date display format (`YYYY-MM-DD` / `DD/MM/YYYY`) while keeping Domain/SQLite in canonical ISO format.

## Phase 4: `.exe` Release & Portfolio Polish (`v1.3.0` Completed)

- [x] Add `.env` startup personalization (`.env.example`) and `npmRebuild: false` + `asarUnpack` packaging config.
- [x] Build and verify Windows `.exe` installer (`Couple Ledger Setup 1.3.0.exe`).
- [x] Document end-to-end Architecture & Program Flow in `README.md` and `docs/ARCHITECTURE.md`.
- [x] Publish releases (`v1.1.0`, `v1.2.0`, `v1.3.0`) on GitHub Releases (`gabrixlzdev/Couple-Ledger`).

## Future Versions (`v1.4` / `v2.0` Roadmap)

- **OFX Bank Statement Support & Custom Bank Presets:** Add `.ofx` parsing alongside PDF/CSV and user-saved category auto-tagging rules.
- **Emergency Fund Runway Tracker:** Calculate how many months of essential (`Needs`) expenses current savings cover.
- **Transaction Notes & Tags:** Optional context notes per transaction for partner visibility.
- **Mobile PWA + Cloud Sync (`v2.0`):** Reuse pure `src/domain/` and `src/application/` in an installable iOS/Android PWA with real-time partner sync.

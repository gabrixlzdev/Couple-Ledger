# Couple Ledger

[![CI](https://github.com/gabrixlzdev/Couple-Ledger/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrixlzdev/Couple-Ledger/actions/workflows/ci.yml)

A local-first Windows desktop application (`.exe`) for two partners to plan monthly budgets, split shared household expenses, project credit card installments, and simulate debt payoff strategies.

> **Status:** **v1.0 Feature Complete (Phase 3 Done — Ready for `.exe` Packaging & Polish)** — All 5 interactive desktop screens (Dashboard, Transactions & Installments, Monthly Planning, Pending Debts Simulator, and Couple Goals) are wired end-to-end with SQLite (`22` test files, `98` passing tests). See [docs/ROADMAP.md](./docs/ROADMAP.md) for the full milestone breakdown.

---

## Core Features (Planned)

- **Monthly Category Budgets:** Compare planned vs. actual spending per category each month.
- **Expense Attribution & Splitting:** Assign expenses to an individual partner, a `50/50` shared split, or a custom proportional split with deterministic odd-cent handling.
- **Credit Card Installments:** Project future monthly commitments from multi-installment purchases.
- **Debt Tracking & Payoff Simulator:** Track balances, interest rates, and due dates, and compare **Snowball** vs. **Avalanche** payoff timelines.
- **Local-First Privacy:** All real household data stays in a local SQLite file excluded from Git, accompanied by a fictitious seed dataset for safe testing and portfolio evaluation.

---

## Architecture & Engineering Principles

Couple Ledger follows **Clean Architecture** with strict inward-only dependencies. Full details live in [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

```text
renderer (React UI) -> preload (contextBridge) -> main (IPC) -> application (Use Cases) -> domain (Entities & Interfaces) <- infrastructure (SQLite)
```

1. **Pure Domain Layer (`src/domain/`):** Entities, Value Objects, financial rules, and repository interfaces in pure TypeScript with zero framework or I/O imports.
2. **Integer-Only Monetary Math:** Currency amounts are stored and calculated in **integer cents** (`1050` = `R$ 10.50`) and percentages in **basis points** (`5000` = `50.00%`), avoiding IEEE-754 floating-point rounding errors.
3. **Process Isolation (`src/main/` & `src/preload/`):** Electron runs with `contextIsolation: true` and `nodeIntegration: false`, exposing only a narrow typed API over `contextBridge`.
4. **Automated Unit Tests (`tests/`):** Vitest coverage for domain calculations and application use cases, including odd-cent splits, installment remainders, and debt payoff edge cases.

---

## Tech Stack

| Area          | Technology                                                        |
| :------------ | :---------------------------------------------------------------- |
| Language      | TypeScript (`strict: true`)                                       |
| Desktop Shell | Electron + `electron-builder` (Windows `.exe`)                    |
| UI            | React + Vite + Tailwind CSS                                       |
| Database      | SQLite via `better-sqlite3` (versioned `.sql` migrations)         |
| Testing       | Vitest                                                            |
| Code Quality  | ESLint (Flat Config + Clean Architecture import rules) & Prettier |

---

## Available Scripts

```bash
npm install            # Install project dependencies
npm run dev            # Launch Vite + Electron desktop window with live reload
npm run dev:renderer   # Start Vite dev server for the React UI only
npm run build          # Compile React UI (dist/) and Electron shell (dist-electron/)
npm run dist:win       # Package a Windows .exe installer into release/
npm run typecheck      # Run strict TypeScript checks across Renderer and Electron
npm run lint           # Run ESLint code quality and architecture boundary checks
npm run format         # Auto-format project files with Prettier
npm run format:check   # Verify Prettier formatting without modifying files
npm test               # Run Vitest unit tests once
npm run test:watch     # Run Vitest in interactive watch mode
```

---

## Development Roadmap & Progress

See [docs/ROADMAP.md](./docs/ROADMAP.md) for the full breakdown.

- [x] **Phase 0 — Project Setup & Tooling**
  - [x] Architecture baseline, roadmap, and privacy `.gitignore`
  - [x] Initialize `package.json`, strict TypeScript (`tsconfig.json`), and Vitest
  - [x] Configure ESLint & Prettier
  - [x] Set up React, Vite, and Tailwind CSS renderer shell (`src/renderer/`)
  - [x] Set up Electron (`main` / `preload`) and Windows `.exe` packaging (`electron-builder`)
- [x] **Phase 1 — Pure Domain & Unit Tests**
  - [x] `Money` Value Object core (integer cents, immutability, safe arithmetic) + unit tests
  - [x] Deterministic couple expense splitting (`Money.allocate` / proportional basis points) + unit tests
  - [x] Functional `Either<Left, Right>` error-handling utility + unit tests
  - [x] `Transaction` Entity (validation invariants, ISO dates, installments, `signedAmount`) + unit tests
  - [x] `MonthlyBudget` Entity (planned vs. actual variance & over-budget checks) + unit tests
  - [x] `Debt` Entity (basis-point monthly interest, immutable payments, auto `paid_off` status) + unit tests
  - [x] Credit card installment projection (`projectInstallments` with month-end clamping) + unit tests
  - [x] Debt payoff simulation (`simulateDebtPayoff` — Snowball vs. Avalanche) + unit tests
  - [x] `Owner` Entity (partner & shared basis-point splits) + unit tests
  - [x] `Goal` Entity (couple goals, wishlist, savings & monthly target) + unit tests
- [x] **Phase 2 — SQLite Infrastructure & Application Use Cases**
  - [x] Domain Repository interfaces (`IOwner`, `ITransaction`, `IMonthlyBudget`, `IDebt`, `IGoal`)
  - [x] SQLite connection (`better-sqlite3`), `001_initial_schema.sql`, and transactional migration runner + tests
  - [x] Concrete SQLite repositories (`SqliteOwner`, `SqliteTransaction`, `SqliteMonthlyBudget`, `SqliteDebt`, `SqliteGoal`) + integration tests
  - [x] Application Use Cases (`AddTransaction`, `GetMonthlySummary`, `UpsertMonthlyBudget`, `SimulateDebtPayoffUseCase`) + unit tests
  - [x] Idempotent fictitious demo data seeder (`seedDemoData`) + integration test
- [x] **Phase 3 — Electron IPC & React UI**
  - [x] Typed Preload (`contextBridge`) and validated Main IPC handlers wired to SQLite & Use Cases
  - [x] UI preferences (`EN`/`PT-BR`, `YYYY-MM-DD`/`DD/MM/YYYY`), formatters + tests, and navigation shell
  - [x] Monthly Dashboard with Recharts (Donut by category, Pie by owner, Planned vs. Actual)
  - [x] Interactive Transactions & Installments view (add, filter by owner/category, delete)
  - [x] Monthly Planning view (edit category limits, live actual vs. planned progress)
  - [x] Pending Debts & Payoff Simulator view (Snowball vs. Avalanche comparison)
  - [x] Couple Goals & Wishlist view (priority badges, target months, progress bars)
- [ ] **Phase 4 — `.exe` Release & Documentation Polish**

---

## Author

Built by **Gabriel Xavier Luz** ([gabrixlzdev](https://github.com/gabrixlzdev)).

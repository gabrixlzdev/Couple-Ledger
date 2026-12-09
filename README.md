# Couple Ledger

[![CI](https://github.com/gabrixlzdev/Couple-Ledger/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrixlzdev/Couple-Ledger/actions/workflows/ci.yml)

A local-first Windows desktop application (`.exe`) for two partners to plan monthly budgets, split shared household expenses, project credit card installments, and simulate debt payoff strategies.

> **Status:** **v1.3.0 Released** — All 4 phases + `v1.3.0` feature pack complete: 6 interactive desktop screens with **Universal Bank Statement Import (PDF & CSV with installment-aware deduplication)**, Couple Settlement, 50/30/20 rule breakdown, 6-month cashflow trend chart, editable/searchable transactions, recurring templates, copy-previous-month budgets, JSON backup/restore, CSV export, `.env` personalization, `EN`/`PT-BR` localization, Windows `.exe` installer, and `26` test files (`112` passing tests). See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) and [docs/ROADMAP.md](./docs/ROADMAP.md).

---

## Core Features

- **Monthly Dashboard:** KPI summary cards, Expenses by Category (Donut), Expenses by Owner (Pie), **Couple Monthly Split & Responsibility** (integer-cent `Money.allocate`), **50/30/20 Rule Breakdown**, **6-Month Income vs. Expenses Trend** bar chart, and Planned vs. Actual category progress bars.
- **Transactions, Installments, Bank Import & Recurring Bills:** Add, **edit**, **search**, filter (by owner/category), delete, **import bank statements (PDF or CSV)** with interactive review & installment-aware deduplication, and **export to CSV** (`UTF-8 BOM` for Excel) with automatic `1x–24x` installment projection and reusable **Recurring Monthly Templates**.
- **Monthly Category Budgets:** Set or adjust monthly spending limits per category, **copy budgets from the previous month** in one click, and track remaining / over-budget status live.
- **Pending Debts & Payoff Simulator:** Full CRUD (add debt, record payments, delete) plus side-by-side **Snowball vs. Avalanche** payoff comparison.
- **Couple Goals & Wishlist:** Create goals with priority badges & target months, contribute savings (auto-completing at 100%), and delete entries.
- **Household Settings, Categories, Backups & `.env`:** Rename partners, adjust default shared splits, add/delete custom categories, **Export/Restore full JSON backups**, switch `EN` ↔ `PT-BR` & `YYYY-MM-DD` ↔ `DD/MM/YYYY`, and clear demo data in one click.

---

## How It Works (Program Flow)

1. **Startup:** Electron Main (`src/main/index.ts`) loads optional overrides from `.env` (see `.env.example`), opens the local SQLite database inside the OS `userData` folder, applies pending `.sql` migrations, and initializes owners/categories (plus optional fictitious demo data).
2. **Secure IPC Bridge:** The React UI (`src/renderer/`) never touches Node.js or SQLite directly — it calls strictly typed methods on `window.api` (`src/preload/index.cts`).
3. **Validation & Business Rules:** Electron Main (`src/main/ipcHandlers.ts`) validates every payload and calls Application Use Cases (`src/application/`) and pure Domain Entities/Services (`src/domain/`), keeping all monetary math in integer cents.
4. **Persistence & Live UI Sync:** Concrete SQLite repositories (`src/infrastructure/`) persist changes atomically and return JSON-safe DTOs; React refreshes affected views automatically.

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the complete step-by-step data trace and schema.

---

## Local Personalization (`.env`)

Copy `.env.example` to `.env` (gitignored) to customize first-launch defaults:

```env
COUPLE_PARTNER_A_NAME=Partner A
COUPLE_PARTNER_B_NAME=Partner B
COUPLE_SHARED_SPLIT_BPS=5000
COUPLE_SEED_DEMO=true
COUPLE_DB_PATH=
```

You can also rename partners, manage custom categories, or clear demo data at any time from the in-app **Settings** tab.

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
| UI            | React + Vite + Tailwind CSS + Recharts                            |
| Database      | SQLite via `better-sqlite3` (versioned `.sql` migrations)         |
| PDF Import    | `unpdf` (pure JS/ESM PDF text extraction)                         |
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
- [x] **Phase 4 — `.exe` Release, Personalization & `v1.3.0` Feature Pack**
  - [x] `.env` personalization, Household Settings, Categories/Debts/Goals CRUD, and built-in `PT-BR` localization
  - [x] Couple Settlement, 50/30/20 breakdown, 6-month Cashflow Trend, Edit/Search transactions, Recurring Templates, Copy Previous Month budgets, JSON Backup/Restore, and CSV Export
  - [x] Universal Bank Statement Importer (PDF & CSV with interactive preview and installment-aware deduplication)
  - [x] End-to-end Architecture & Program Flow documentation ([docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md))
  - [x] Windows `.exe` installer built and verified (`Couple Ledger Setup 1.3.0.exe`)

---

## Author

Built by **Gabriel Xavier Luz** ([gabrixlzdev](https://github.com/gabrixlzdev)).

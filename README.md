# Couple Ledger

[![CI](https://github.com/gabrixlzdev/Couple-Ledger/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrixlzdev/Couple-Ledger/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/gabrixlzdev/Couple-Ledger)](https://github.com/gabrixlzdev/Couple-Ledger/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](./LICENSE)

A local-first Windows desktop application (`.exe`) for two partners to plan monthly budgets, split shared household expenses, project credit card installments, import bank statements (PDF & CSV), and simulate debt payoff strategies.

> **Status:** **v1.3.1 Released** — All 6 interactive desktop screens wired end-to-end with SQLite, `.env` personalization, `EN` ↔ `PT-BR` localization, Windows `.exe` installer, GitHub Actions CI, and **26 test files (`112` passing Vitest tests)**.

---

## Quick Start

### Option A — Download Windows Installer (`.exe`)

Download the latest installer from **[GitHub Releases](https://github.com/gabrixlzdev/Couple-Ledger/releases/latest)**. On first launch, the app automatically initializes a local SQLite database inside `%APPDATA%\couple-ledger\` with realistic **fictitious demo data** so you can explore every screen immediately (and clear it in one click under **Settings**).

### Option B — Run Locally from Source

```bash
git clone https://github.com/gabrixlzdev/Couple-Ledger.git
cd Couple-Ledger
npm ci
npm run dev
```

---

## Core Features

- **Monthly Dashboard:** KPI summary cards, Expenses by Category (Donut), Expenses by Owner (Pie), **Couple Monthly Split & Responsibility** (integer-cent `Money.allocate`), **50/30/20 Rule Breakdown**, **6-Month Income vs. Expenses Trend** bar chart, and Planned vs. Actual category progress bars.
- **Transactions, Installments, Bank Import & Recurring Bills:** Add, **inline auto-save Category/Owner**, edit, search, filter, delete, **import bank statements (PDF or CSV)** with interactive per-row editing & installment-aware deduplication/upsert, export any month to Excel-friendly **CSV (`UTF-8 BOM`)**, project `1x–24x` credit card installments, and apply reusable **Recurring Monthly Templates** in one click.
- **Monthly Category Budgets:** Set or adjust monthly spending limits per category, **copy budgets from the previous month** in one click, and track remaining / over-budget status live.
- **Pending Debts & Payoff Simulator:** Full CRUD (add debt, record payments, delete) plus side-by-side **Snowball vs. Avalanche** payoff comparison.
- **Couple Goals & Wishlist:** Create goals with priority badges & target months, contribute savings (auto-completing at 100%), and delete entries.
- **Household Settings, Categories, Backups & `.env`:** Rename partners, adjust default shared splits, add/delete custom categories, **Export/Restore full JSON backups**, switch `EN` ↔ `PT-BR` & `YYYY-MM-DD` ↔ `DD/MM/YYYY`, and clear demo data in one click.

---

## Key Engineering Decisions & Trade-Offs

1. **Integer Cents & Basis Points Only (No Floating-Point Money):** Every monetary amount is stored and calculated in integer cents (`1050` = `R$ 10.50`) and every percentage/interest rate in basis points (`5000` = `50.00%`). `Money.allocate` distributes odd cents deterministically so split parts always sum back to the exact total.
2. **ESLint-Enforced Clean Architecture:** Inward-only dependency boundaries are verified automatically on every commit and CI run via `eslint.config.js` (`src/domain/` has zero imports from Electron, React, or SQLite, making the core rules reusable in a future web/mobile app).
3. **Electron Security Hardening:** Runs with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`. The Renderer can only call a narrow, typed `window.api` exposed over `contextBridge`, and every IPC payload is validated at runtime in `src/main/ipcHandlers.ts`.
4. **Two-Layer Statement Deduplication Without External Runtimes:** PDF text extraction uses pure-JS `unpdf` (keeping the Windows `.exe` self-contained with zero Python runtime required), paired with a pure Domain deduplication engine (`import_fingerprint` + same-month installment matching) so next month's bank statement never double-counts already-projected installments.

---

## Architecture & Project Structure

Full end-to-end program flow and schema documentation live in [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

```text
renderer (React UI) -> preload (contextBridge) -> main (IPC) -> application (Use Cases) -> domain (Entities & Services) <- infrastructure (SQLite & PDF)
```

```text
src/
├── domain/          # Pure TypeScript: Money VO, Entities, Services, Repository interfaces, Either<L, R>
├── application/     # Use Cases (AddTransaction, GetMonthlySummary, UpsertMonthlyBudget, SimulateDebtPayoff)
├── infrastructure/  # SQLite (better-sqlite3), versioned .sql migrations (001–003), repos, seeder, unpdf
├── main/            # Electron lifecycle, .env loader, validated IPC handlers, native file dialogs
├── preload/         # Narrow typed window.api bridge (CommonJS .cjs for sandbox: true)
└── renderer/        # React + Tailwind CSS + Recharts views, formatters, EN/PT-BR translations
tests/               # 26 Vitest unit & SQLite integration test suites (112 passing tests)
docs/                # ARCHITECTURE.md & ROADMAP.md
```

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

All real household data stays in a local SQLite database excluded from Git. You can also rename partners, manage custom categories, or clear demo data at any time from the in-app **Settings** tab.

---

## Tech Stack

| Area          | Technology                                                        |
| :------------ | :---------------------------------------------------------------- |
| Language      | TypeScript (`strict: true`, `noUncheckedIndexedAccess`)           |
| Desktop Shell | Electron + `electron-builder` (Windows NSIS `.exe`)               |
| UI            | React + Vite + Tailwind CSS + Recharts                            |
| Database      | SQLite via `better-sqlite3` (WAL mode + versioned `.sql` scripts) |
| PDF Import    | `unpdf` (pure JS/ESM PDF text extraction)                         |
| Testing       | Vitest (`26` test files, `112` passing tests)                     |
| Code Quality  | ESLint (Flat Config + Clean Architecture import rules) & Prettier |

---

## Available Scripts

```bash
npm ci                 # Install exact locked dependencies
npm run dev            # Launch Vite + Electron desktop window with live reload
npm run dev:renderer   # Start Vite dev server for the React UI only
npm run build          # Compile React UI (dist/) and Electron shell (dist-electron/)
npm run dist:win       # Package a Windows .exe installer into release/
npm run typecheck      # Run strict TypeScript checks across Renderer and Electron
npm run lint           # Run ESLint code quality and architecture boundary checks
npm run format         # Auto-format project files with Prettier
npm run format:check   # Verify Prettier formatting without modifying files
npm test               # Run Vitest unit & integration tests once
npm run test:watch     # Run Vitest in interactive watch mode
```

---

## Roadmap

All 4 planned phases are complete — see [docs/ROADMAP.md](./docs/ROADMAP.md) for the milestone history and upcoming `v1.4` / `v2.0` ideas.

---

## Author & License

Built by **Gabriel Xavier Luz** ([gabrixlzdev](https://github.com/gabrixlzdev)). Released under the [MIT License](./LICENSE).

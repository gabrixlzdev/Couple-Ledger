# Architecture & Program Flow — Couple Ledger

## 1. Architectural Style

**Clean Architecture** inside an **Electron + React + TypeScript + SQLite** desktop application with strict inward-only dependencies enforced by ESLint (`eslint.config.js`).

```text
[ React UI (src/renderer) ]
           |
           v  (window.api.* via contextBridge)
[ Preload (src/preload) ]
           |
           v  (ipcRenderer.invoke -> ipcMain.handle)
[ Electron Main (src/main) ]
           |
           v  (calls)
[ Application Use Cases (src/application) ]  --->  [ Domain (src/domain) ]
           |                                              ^
           v  (depends on Domain interfaces)              | (implements)
[ Infrastructure / SQLite (src/infrastructure) ] ---------+
```

---

## 2. Layer Responsibilities

- **`src/domain/`**: Pure TypeScript with zero framework or I/O imports.
  - **Value Objects:** `Money` (integer cents, immutable arithmetic, deterministic `allocate` splitting).
  - **Entities:** `Owner`, `Transaction`, `MonthlyBudget`, `Debt`, `Goal` (self-validating factories returning `Either<string, Entity>`).
  - **Domain Services:** `projectInstallments` (multi-month credit card installments with month-end clamping and deterministic remainder cents), `simulateDebtPayoff` (Snowball vs. Avalanche month-by-month simulation), `calculateCoupleSettlement` (deterministic integer-cent couple split), and `parseBankStatement` (universal CSV/PDF statement parser + installment-aware duplicate detection).
  - **Repository Interfaces:** `IOwnerRepository`, `ITransactionRepository`, `IMonthlyBudgetRepository`, `IDebtRepository`, `IGoalRepository`.
- **`src/application/`**: Use Cases (`AddTransaction`, `GetMonthlySummary`, `UpsertMonthlyBudget`, `SimulateDebtPayoffUseCase`) and DTOs. Depends only on `src/domain/`.
- **`src/infrastructure/`**: `better-sqlite3` connection (`WAL` mode + `PRAGMA foreign_keys = ON`), versioned `.sql` migrations (`001_initial_schema.sql`, `002_recurring_templates.sql`, `003_import_fingerprint.sql`), concrete SQLite repositories (`Sqlite*Repository`), PDF text extractor (`importers/extractPdfText.ts` via `unpdf`), and idempotent fictitious demo seeder (`seed.ts`).
- **`src/main/` & `src/preload/`**:
  - `src/main/envConfig.ts`: Zero-dependency `.env` loader for startup overrides (`COUPLE_PARTNER_A_NAME`, `COUPLE_PARTNER_B_NAME`, `COUPLE_SHARED_SPLIT_BPS`, `COUPLE_SEED_DEMO`, `COUPLE_DB_PATH`).
  - `src/main/index.ts`: App boot sequence, SQLite initialization, migrations, and secure `BrowserWindow` creation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
  - `src/main/ipcHandlers.ts`: Runtime payload validation, wiring of Use Cases & Repositories, native OS file dialogs (JSON backup/restore, CSV export, PDF/CSV statement import), and serialization of Domain entities into plain JSON-safe DTOs (`IpcResult<T>`).
  - `src/preload/index.cts` & `src/preload/api.d.ts`: Narrow typed `window.api` whitelist exposed via `contextBridge`.
- **`src/renderer/`**: React + TypeScript + Tailwind CSS + Recharts views (`DashboardView`, `TransactionsView`, `BudgetsView`, `DebtsView`, `GoalsView`, `SettingsView`, `ImportStatementModal`), currency/date formatters, and `EN`/`PT-BR` UI localization (`translations.ts`).

---

## 3. End-to-End Program Flow

### A. Startup Flow (When You Launch `Couple Ledger`)

1. **Electron Main boots (`src/main/index.ts`):**
   - Calls `loadAppEnvConfig()` checking `.env` in the working directory (dev) or OS `userData` folder (installed `.exe`).
   - Opens `couple-ledger.db` (or `COUPLE_DB_PATH`) with `WAL` mode and `PRAGMA foreign_keys = ON`.
   - Runs `runMigrations()` against `dist-electron/main/migrations/` (tracks applied scripts in `schema_migrations`).
   - If `owners` is empty (first launch): seeds full fictitious demo data (`COUPLE_SEED_DEMO=true`) or clean personal owners & categories (`COUPLE_SEED_DEMO=false`) using `.env` partner names/split.
2. **IPC Registration (`src/main/ipcHandlers.ts`):**
   - Instantiates the 5 SQLite repositories and 4 Application Use Cases, then registers all `ipcMain.handle(...)` channels.
3. **Window & Renderer Boot (`src/renderer/main.tsx` -> `App.tsx`):**
   - Electron opens the sandboxed `BrowserWindow` with `preload/index.cjs` exposing `window.api`.
   - `App.tsx` mounts and calls `window.api.getBootstrapData()` (owners, categories, debts, goals) plus `getMonthlySummary(selectedMonth)` and `listTransactionsByMonth(selectedMonth)` in parallel.

### B. User Action Flow (Example: Clicking "Save Transaction" for a 3x Purchase)

```text
1. Renderer (TransactionsView.tsx)
   - User enters "1800,00" with 3 installments and clicks Save.
   - parseCurrencyToCents("1800,00") -> 180000 (exact integer cents, no floats).
   - Calls window.api.addTransaction({ ..., amountCents: 180000, totalInstallments: 3 }).

2. Preload (src/preload/index.cts)
   - Forwards the request over ipcRenderer.invoke('transactions:add', input).

3. Main IPC (src/main/ipcHandlers.ts)
   - Validates every field's runtime type on the untrusted payload.
   - Delegates to AddTransaction.execute(input).

4. Application & Domain (AddTransaction.ts -> projectInstallments.ts -> Transaction.ts)
   - Verifies owner exists, splits 180000 across 3 consecutive months (handling odd-cent remainders
     and month-end clamping like Jan 31 -> Feb 28), and validates each Transaction entity.

5. Infrastructure (SqliteTransactionRepository.ts -> SQLite)
   - Persists all 3 rows atomically inside a db.transaction(...) block.

6. Response & UI Sync
   - Main returns { ok: true, data: TransactionDto[] } over IPC.
   - TransactionsView resets the form and invokes onDataChanged() -> App.tsx re-fetches
     getMonthlySummary + listTransactionsByMonth so the Dashboard charts & table update live.
```

---

## 4. Core Engineering Rules

1. **Integer Cents & Basis Points Only:** Every monetary value is stored as an integer in cents (`1050` = `R$ 10.50`) and every percentage/interest rate in basis points (`5000` = `50.00%`, `250` = `2.50%`). Never use floats for money.
2. **Deterministic Rounding:** Odd-cent splits (`Money.allocate`) and installment remainders (`projectInstallments`) follow explicit, unit-tested rules so the parts always sum back to the exact original total.
3. **Local-First & Private:** The SQLite `.db` file and `.env` live locally outside Git. Only `.env.example` and fictitious seed fixtures are committed.
4. **Hybrid Error Handling:** `Money` throws immediately on programmer bugs (floats/overflow), Domain factories & Use Cases return `Either<string, T>`, and IPC handlers translate results into JSON-safe `IpcResult<T>`.
5. **Canonical Data & UI-Only Localization (`i18n`):** Domain logic, tests, and SQLite always use canonical ISO dates (`YYYY-MM-DD` / `YYYY-MM`). Switching `EN` ↔ `PT-BR` and `YYYY-MM-DD` ↔ `DD/MM/YYYY` lives strictly in `src/renderer/`. Built-in demo/default labels translate automatically, while custom user-created names (partners, categories, debts, goals) stay verbatim as typed.

---

## 5. SQLite Schema (`001_initial_schema.sql`, `002_recurring_templates.sql`, `003_import_fingerprint.sql`)

- `owners`: `id`, `name`, `kind` (`partner` | `shared`), `default_split_bps`
- `categories`: `id`, `name`, `type` (`income` | `expense`), `bucket` (`needs` | `wants` | `savings`), `color`
- `transactions`: `id`, `description`, `amount_cents`, `type`, `category_id`, `owner_id`, `occurred_on`, `installment_group_id`, `installment_number`, `total_installments`, `import_fingerprint`, `created_at`
- `monthly_budgets`: `id`, `month` (`YYYY-MM`), `category_id`, `planned_cents` (unique on `(month, category_id)`)
- `debts`: `id`, `name`, `creditor`, `total_cents`, `remaining_cents`, `interest_bps`, `minimum_payment_cents`, `due_day`, `owner_id`, `status` (`active` | `paid_off`)
- `goals`: `id`, `title`, `owner_id`, `target_cents`, `saved_cents`, `priority` (`low` | `medium` | `high`), `target_month` (`YYYY-MM`, nullable), `status` (`planned` | `completed`)
- `recurring_templates`: `id`, `description`, `amount_cents`, `type` (`income` | `expense`), `category_id`, `owner_id`, `day_of_month` (`1..28`)

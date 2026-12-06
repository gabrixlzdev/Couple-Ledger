# Architecture — Couple Ledger

## 1. Architectural Style

**Clean Architecture** inside an **Electron + React + TypeScript + SQLite** desktop application.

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

## 2. Layer Responsibilities

- **`src/domain/`**: Pure TypeScript. Entities (`Transaction`, `Debt`, `MonthlyBudget`, `Owner`), Value Objects (`Money` in integer cents), domain services (couple expense split, installment projection, debt payoff simulation), and repository interfaces (`ITransactionRepository`, `IDebtRepository`, etc.).
- **`src/application/`**: Use cases (`AddTransaction`, `GetMonthlyDashboard`, `SimulateDebtPayoff`, `UpsertMonthlyBudget`), input/output DTOs, and application-level validation.
- **`src/infrastructure/`**: `better-sqlite3` connection, versioned SQL migrations, concrete repository implementations, and a fictitious `seed` script for portfolio demos.
- **`src/main/` & `src/preload/`**: Electron window lifecycle, IPC channel registration, input validation, and typed `contextBridge` API.
- **`src/renderer/`**: React + TypeScript + Tailwind CSS views (`Dashboard`, `Transactions`, `Monthly Plan`, `Debts`, `Couple Split`).

## 3. Core Engineering Rules

1. **Integer Cents Only:** Every monetary value is stored as an integer in cents (`1050` = R$ 10.50). Never use floats for money.
2. **Deterministic Rounding:** When splitting an odd cent (e.g., `1001` cents 50/50), the rule must be explicit and unit-tested so total sum always equals the original amount.
3. **Local-First & Private:** The SQLite `.db` file lives locally on disk (outside Git) and can be backed up/exported cleanly.
4. **Hybrid Error Handling:** Low-level Value Objects (`Money`) throw immediately on programmer/invariant bugs (floats, unsafe integer overflow) to keep math ergonomic, while Application Use Cases return an explicit `Either<Left, Right>` type so expected business failures are handled with full TypeScript safety at the IPC boundary.
5. **Canonical Dates & UI Localization (`i18n`):** Domain logic, tests, and SQLite always store canonical ISO dates (`YYYY-MM-DD`) for exact chronological sorting. Switching UI language (`EN` / `PT-BR`) and date display format (`YYYY-MM-DD` / `DD/MM/YYYY`) lives strictly in the Renderer presentation layer (`src/renderer/`).

## 4. Initial SQLite Schema (Draft)

- `owners`: `id`, `name` (`Gabriel`, `Wife`, `Shared`), `kind` (`partner` | `shared`), `default_split_bps` (basis points, e.g. `5000` = 50.00%)
- `categories`: `id`, `name`, `type` (`income` | `expense`), `bucket` (`needs` | `wants` | `savings`), `color`
- `transactions`: `id`, `description`, `amount_cents`, `type`, `category_id`, `owner_id`, `occurred_on` (ISO `YYYY-MM-DD`), `installment_group_id`, `installment_number`, `total_installments`, `created_at`
- `monthly_budgets`: `id`, `month` (`YYYY-MM`), `category_id`, `planned_cents`
- `debts`: `id`, `name`, `creditor`, `total_cents`, `remaining_cents`, `interest_bps`, `minimum_payment_cents`, `due_day`, `owner_id`, `status`
- `goals`: `id`, `title`, `owner_id`, `target_cents`, `saved_cents`, `priority` (`low` | `medium` | `high`), `target_month` (`YYYY-MM`, nullable), `status` (`planned` | `completed`)

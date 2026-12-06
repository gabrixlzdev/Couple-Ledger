-- Initial relational SQLite schema for Couple Ledger.
-- All monetary values use INTEGER cents and percentages use INTEGER basis points (never REAL/FLOAT).

-- 1. Household financial owners (Partner A, Partner B, Shared)
CREATE TABLE IF NOT EXISTS owners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('partner', 'shared')),
  default_split_bps INTEGER NOT NULL CHECK (default_split_bps >= 0 AND default_split_bps <= 10000)
);

-- 2. Income & expense categories mapped to 50/30/20 allocation buckets
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  bucket TEXT NOT NULL CHECK (bucket IN ('needs', 'wants', 'savings')),
  color TEXT NOT NULL
);

-- 3. Transactions table (income & expense entries, including optional credit card installments)
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category_id TEXT NOT NULL, 
  owner_id TEXT NOT NULL, 
  occurred_on TEXT NOT NULL,
  installment_group_id TEXT, 
  installment_number INTEGER,
  total_installments INTEGER, 
  created_at TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (owner_id) REFERENCES owners(id)
);

-- 4. Monthly category budgets (planned spending limits per YYYY-MM)
CREATE TABLE IF NOT EXISTS monthly_budgets (
  id TEXT PRIMARY KEY ,
  month TEXT NOT NULL, -- YYYY-MM
  category_id TEXT NOT NULL,
  planned_cents INTEGER NOT NULL CHECK (planned_cents >= 0),
  UNIQUE (month, category_id),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

-- 5. Pending household debts (integer-cent balances + basis-point monthly interest)
CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  creditor TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  total_cents INTEGER NOT NULL CHECK (total_cents > 0),
  remaining_cents INTEGER NOT NULL CHECK (remaining_cents >= 0 AND remaining_cents <= total_cents), 
  interest_bps INTEGER NOT NULL CHECK (interest_bps >= 0),
  minimum_payment_cents INTEGER NOT NULL CHECK (minimum_payment_cents >= 0),
  due_day INTEGER NOT NULL CHECK (due_day >= 1 AND due_day <= 31),
  status TEXT NOT NULL CHECK (status IN ('active', 'paid_off')),
  FOREIGN KEY (owner_id) REFERENCES owners(id)
);

-- 6. Couple goals and individual wishlist items
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  target_cents INTEGER NOT NULL CHECK (target_cents > 0),
  saved_cents INTEGER NOT NULL CHECK (saved_cents >= 0 AND saved_cents <= target_cents),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')),
  target_month TEXT,
  status TEXT NOT NULL CHECK (status IN ('planned', 'completed')),
  FOREIGN KEY (owner_id) REFERENCES owners(id)
);

-- 7. Performance indexes for fast monthly dashboard queries
CREATE INDEX IF NOT EXISTS idx_transactions_occurred_on ON transactions (occurred_on);
CREATE INDEX IF NOT EXISTS idx_monthly_budgets_month ON monthly_budgets (month);

-- Migration 002: Recurring monthly bills and income templates.
-- Allows one-click generation of fixed monthly transactions (e.g., rent, internet, salary).

CREATE TABLE IF NOT EXISTS recurring_templates (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category_id TEXT NOT NULL REFERENCES categories(id),
  owner_id TEXT NOT NULL REFERENCES owners(id),
  day_of_month INTEGER NOT NULL CHECK (day_of_month >= 1 AND day_of_month <= 28)
);

-- Migration 003: Import fingerprint column on transactions for exact bank statement deduplication.

ALTER TABLE transactions ADD COLUMN import_fingerprint TEXT;

CREATE INDEX IF NOT EXISTS idx_transactions_import_fingerprint
  ON transactions (import_fingerprint)
  WHERE import_fingerprint IS NOT NULL;

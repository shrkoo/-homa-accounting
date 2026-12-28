CREATE TABLE IF NOT EXISTS financial_memory_notes (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_financial_memory_notes_user_updated ON financial_memory_notes(user_id, deleted_at, updated_at DESC);
CREATE TABLE IF NOT EXISTS financial_recurring_items (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  amount TEXT,
  currency TEXT,
  frequency TEXT NOT NULL,
  next_due_on TEXT NOT NULL,
  note TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_financial_recurring_items_user_due ON financial_recurring_items(user_id, deleted_at, active, next_due_on);

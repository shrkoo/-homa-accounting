-- HomaAi Financial Core v0012
-- Additive only: does not alter or delete authentication, regional, security, or user data.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS financial_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  account_type TEXT NOT NULL CHECK(account_type IN ('cash','bank','credit','investment','other')),
  currency TEXT NOT NULL CHECK(length(currency)=3 AND currency=upper(currency)),
  currency_exponent INTEGER NOT NULL DEFAULT 2 CHECK(currency_exponent BETWEEN 0 AND 3),
  opening_balance_minor INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER,
  UNIQUE(user_id,id)
);
CREATE INDEX IF NOT EXISTS financial_accounts_user_active ON financial_accounts(user_id,archived_at,created_at);

CREATE TABLE IF NOT EXISTS financial_categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('income','expense')),
  name_fa TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ku TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0 CHECK(is_default IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER,
  UNIQUE(user_id,id),
  UNIQUE(user_id,category_key)
);
CREATE INDEX IF NOT EXISTS financial_categories_user_kind ON financial_categories(user_id,kind,archived_at);

CREATE TABLE IF NOT EXISTS financial_transfers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_account_id TEXT NOT NULL,
  to_account_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  currency TEXT NOT NULL CHECK(length(currency)=3 AND currency=upper(currency)),
  occurred_on TEXT NOT NULL CHECK(length(occurred_on)=10),
  note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  CHECK(from_account_id <> to_account_id),
  UNIQUE(user_id,id),
  FOREIGN KEY(user_id,from_account_id) REFERENCES financial_accounts(user_id,id),
  FOREIGN KEY(user_id,to_account_id) REFERENCES financial_accounts(user_id,id)
);
CREATE INDEX IF NOT EXISTS financial_transfers_user_date ON financial_transfers(user_id,occurred_on DESC,deleted_at);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  category_id TEXT,
  transfer_id TEXT,
  kind TEXT NOT NULL CHECK(kind IN ('income','expense')),
  amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
  currency TEXT NOT NULL CHECK(length(currency)=3 AND currency=upper(currency)),
  occurred_on TEXT NOT NULL CHECK(length(occurred_on)=10),
  note TEXT,
  source TEXT NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','voice','receipt','import','assistant')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  UNIQUE(user_id,id),
  FOREIGN KEY(user_id,account_id) REFERENCES financial_accounts(user_id,id),
  FOREIGN KEY(user_id,category_id) REFERENCES financial_categories(user_id,id),
  FOREIGN KEY(user_id,transfer_id) REFERENCES financial_transfers(user_id,id)
);
CREATE INDEX IF NOT EXISTS financial_transactions_user_date ON financial_transactions(user_id,occurred_on DESC,deleted_at);
CREATE INDEX IF NOT EXISTS financial_transactions_user_account ON financial_transactions(user_id,account_id,deleted_at,occurred_on DESC);
CREATE INDEX IF NOT EXISTS financial_transactions_user_category ON financial_transactions(user_id,category_id,deleted_at);

CREATE TABLE IF NOT EXISTS financial_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  default_currency TEXT NOT NULL CHECK(length(default_currency)=3 AND default_currency=upper(default_currency)),
  week_start INTEGER NOT NULL DEFAULT 1 CHECK(week_start BETWEEN 0 AND 6),
  calendar TEXT NOT NULL DEFAULT 'gregory',
  locale TEXT NOT NULL DEFAULT 'fa',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

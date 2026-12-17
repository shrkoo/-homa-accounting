CREATE TABLE IF NOT EXISTS users(
 id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,
 country TEXT,language TEXT,currency TEXT,currency_unit TEXT NOT NULL DEFAULT 'standard',calendar TEXT,
 timezone TEXT NOT NULL DEFAULT 'UTC',week_start INTEGER NOT NULL DEFAULT 1,date_locale TEXT NOT NULL DEFAULT 'en',
 number_locale TEXT NOT NULL DEFAULT 'en',numbering_system TEXT NOT NULL DEFAULT 'latn',settings_updated_at INTEGER,verified INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,avatar_data TEXT,
 auth_provider TEXT NOT NULL DEFAULT 'email',account_type TEXT NOT NULL DEFAULT 'personal',business_name TEXT
);
CREATE TABLE IF NOT EXISTS auth_codes(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,code_hash TEXT NOT NULL,purpose TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,link_hash TEXT,FOREIGN KEY(user_id) REFERENCES users(id));
CREATE INDEX IF NOT EXISTS auth_codes_lookup ON auth_codes(user_id,purpose,expires_at);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id));
CREATE INDEX IF NOT EXISTS sessions_lookup ON sessions(token_hash,expires_at);
CREATE TABLE IF NOT EXISTS rate_limits(rate_key TEXT PRIMARY KEY,window_start INTEGER NOT NULL,count INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS users_country_idx ON users(country);
CREATE TABLE IF NOT EXISTS auth_locks(email_hash TEXT PRIMARY KEY,failed_count INTEGER NOT NULL DEFAULT 0,window_start INTEGER NOT NULL,locked_until INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS user_security (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK(method IN ('pin','pattern')),
  secret_salt TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  onboarding_complete INTEGER NOT NULL DEFAULT 1 CHECK(onboarding_complete IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS user_security_lock_lookup ON user_security(locked_until);

CREATE TABLE IF NOT EXISTS user_notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, read_at INTEGER);
CREATE INDEX IF NOT EXISTS user_notifications_unread ON user_notifications(user_id, read_at, created_at DESC);

CREATE TABLE IF NOT EXISTS financial_checks (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 account_id TEXT NOT NULL REFERENCES financial_accounts(id),
 direction TEXT NOT NULL CHECK(direction IN ('incoming','outgoing')),
 amount_minor INTEGER NOT NULL CHECK(amount_minor > 0),
 currency TEXT NOT NULL,
 check_number TEXT,
 counterparty TEXT,
 issue_date TEXT NOT NULL,
 due_date TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','collected','paid','bounced','cancelled')),
 settled_on TEXT,
 note TEXT,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 deleted_at INTEGER,
 CHECK(due_date >= issue_date),
 CHECK((status IN ('collected','paid') AND settled_on IS NOT NULL) OR (status NOT IN ('collected','paid') AND settled_on IS NULL)),
 CHECK((direction='incoming' AND status!='paid') OR (direction='outgoing' AND status!='collected'))
);
CREATE INDEX IF NOT EXISTS financial_checks_user_due ON financial_checks(user_id, due_date, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS financial_checks_account_settled ON financial_checks(user_id, account_id, settled_on) WHERE deleted_at IS NULL;

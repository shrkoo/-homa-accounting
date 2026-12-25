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

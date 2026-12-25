-- Additive promissory-note ledger with account ownership and due reminders.
CREATE TABLE IF NOT EXISTS financial_promissory_notes (
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,account_id TEXT NOT NULL,
 direction TEXT NOT NULL CHECK(direction IN ('incoming','outgoing')),amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
 currency TEXT NOT NULL CHECK(length(currency)=3 AND currency=upper(currency)),note_number TEXT,counterparty TEXT,
 issue_date TEXT NOT NULL CHECK(length(issue_date)=10),due_date TEXT NOT NULL CHECK(length(due_date)=10),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','settled','bounced','cancelled')),settled_on TEXT,
 reminder_days_before INTEGER NOT NULL DEFAULT 3 CHECK(reminder_days_before BETWEEN 0 AND 30),note TEXT,
 created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,deleted_at INTEGER,UNIQUE(user_id,id),
 FOREIGN KEY(user_id,account_id) REFERENCES financial_accounts(user_id,id),CHECK(due_date>=issue_date),
 CHECK((status='settled' AND settled_on IS NOT NULL) OR (status!='settled' AND settled_on IS NULL))
);
CREATE INDEX IF NOT EXISTS financial_promissory_notes_due ON financial_promissory_notes(user_id,due_date,status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS financial_promissory_notes_account ON financial_promissory_notes(user_id,account_id,settled_on) WHERE deleted_at IS NULL;

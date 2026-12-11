CREATE TABLE IF NOT EXISTS test_mailbox(id TEXT PRIMARY KEY,recipient TEXT NOT NULL,code TEXT NOT NULL,link_token TEXT,created_at INTEGER NOT NULL);

-- Local-test-only failure injection; never applied to production migrations.
CREATE TRIGGER IF NOT EXISTS test_reject_financial_transfer
BEFORE INSERT ON financial_transfers
WHEN NEW.note = '__homa_test_force_transfer_failure__'
BEGIN
 SELECT RAISE(ABORT, 'injected transfer insert failure');
END;

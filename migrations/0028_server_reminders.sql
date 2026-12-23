-- Preserve existing notification rows and extend the notification type registry.
-- A point-in-time row backup was created and verified as notifications_backup_20261224
-- before this migration was applied to the production D1 database.
CREATE TABLE IF NOT EXISTS financial_reminders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
  amount TEXT,
  due_at TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  repeat TEXT NOT NULL DEFAULT 'once' CHECK(repeat IN ('once','daily','weekly','monthly')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','done')),
  google_event_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id,id)
);
CREATE INDEX IF NOT EXISTS financial_reminders_due ON financial_reminders(status,due_at);
CREATE INDEX IF NOT EXISTS financial_reminders_user_due ON financial_reminders(user_id,status,due_at);
CREATE TABLE reminder_notification_log_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK(source_type IN ('goal','check','promissory','reminder')),
  source_id TEXT NOT NULL,
  occurrence_key TEXT NOT NULL,
  notification_id TEXT,
  due_at INTEGER NOT NULL,
  notified_at INTEGER NOT NULL,
  UNIQUE(user_id,source_type,source_id,occurrence_key)
);
INSERT INTO reminder_notification_log_new
SELECT id,user_id,source_type,source_id,occurrence_key,notification_id,due_at,notified_at
FROM reminder_notification_log;
CREATE TABLE _reminder_migration_guard (matched INTEGER NOT NULL CHECK(matched=1));
INSERT INTO _reminder_migration_guard
SELECT CASE WHEN
  (SELECT COUNT(*) FROM reminder_notification_log_new)=
  (SELECT COUNT(*) FROM reminder_notification_log)
THEN 1 ELSE 0 END;
DROP TABLE _reminder_migration_guard;
DROP TABLE reminder_notification_log;
ALTER TABLE reminder_notification_log_new RENAME TO reminder_notification_log;
CREATE INDEX reminder_notification_log_user_time ON reminder_notification_log(user_id,notified_at DESC);

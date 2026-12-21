-- Additive reminder delivery infrastructure. Existing financial records remain unchanged.
ALTER TABLE user_notifications ADD COLUMN related_type TEXT;
ALTER TABLE user_notifications ADD COLUMN related_id TEXT;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user ON push_subscriptions(user_id);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reminder_notification_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK(source_type IN ('goal','check','promissory')),
  source_id TEXT NOT NULL,
  occurrence_key TEXT NOT NULL,
  notification_id TEXT,
  due_at INTEGER NOT NULL,
  notified_at INTEGER NOT NULL,
  UNIQUE(user_id,source_type,source_id,occurrence_key)
);
CREATE INDEX IF NOT EXISTS reminder_notification_log_user_time ON reminder_notification_log(user_id,notified_at DESC);

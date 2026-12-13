ALTER TABLE users ADD COLUMN avatar_data TEXT;
CREATE TABLE IF NOT EXISTS user_notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, read_at INTEGER);
CREATE INDEX IF NOT EXISTS user_notifications_unread ON user_notifications(user_id, read_at, created_at DESC);

-- Encrypted, per-user Google Calendar OAuth credentials.
CREATE TABLE IF NOT EXISTS google_calendar_connections (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  encrypted_tokens TEXT NOT NULL,
  token_iv TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'https://www.googleapis.com/auth/calendar.events',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- HomaAi email-code password recovery v0013 (additive).
-- Keeps auth_codes and existing reset-link records intact during rollout.
CREATE TABLE IF NOT EXISTS password_reset_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  code_salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  verified_at INTEGER,
  ticket_hash TEXT,
  ticket_expires_at INTEGER,
  consumed_at INTEGER
);
CREATE INDEX IF NOT EXISTS password_reset_codes_user_created
  ON password_reset_codes(user_id, created_at DESC, expires_at);

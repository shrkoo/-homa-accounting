-- Server-verified WebAuthn credentials and short-lived one-time challenges.
CREATE TABLE IF NOT EXISTS user_webauthn_credentials (
  credential_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0,
  transports TEXT,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
);
CREATE INDEX IF NOT EXISTS user_webauthn_user_lookup ON user_webauthn_credentials(user_id);
CREATE TABLE IF NOT EXISTS user_webauthn_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose IN ('register','authenticate')),
  challenge_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS user_webauthn_challenge_lookup ON user_webauthn_challenges(user_id,purpose,expires_at);

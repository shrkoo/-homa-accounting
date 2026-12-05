-- Add per-email temporary login lockout state. Email addresses are stored only as SHA-256 hashes.
CREATE TABLE IF NOT EXISTS auth_locks(
 email_hash TEXT PRIMARY KEY,
 failed_count INTEGER NOT NULL DEFAULT 0,
 window_start INTEGER NOT NULL,
 locked_until INTEGER NOT NULL DEFAULT 0
);

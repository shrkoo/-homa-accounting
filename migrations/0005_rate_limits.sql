-- Persistent hashed keys for per-IP and per-email authentication throttling.
CREATE TABLE IF NOT EXISTS rate_limits(
 rate_key TEXT PRIMARY KEY,
 window_start INTEGER NOT NULL,
 count INTEGER NOT NULL DEFAULT 0
);

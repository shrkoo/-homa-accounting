CREATE TABLE IF NOT EXISTS financial_receipts (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 object_key TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes INTEGER NOT NULL CHECK(size_bytes > 0 AND size_bytes <= 8388608),
 transaction_id TEXT,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS financial_receipts_user_created ON financial_receipts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS financial_receipts_transaction ON financial_receipts(user_id, transaction_id);

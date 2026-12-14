-- HomaAi receipt-image storage (separate free-tier D1 database).
-- Images are stored here, never in the financial ledger database.
CREATE TABLE IF NOT EXISTS receipt_images (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL,
 transaction_id TEXT,
 mime_type TEXT NOT NULL CHECK(mime_type IN ('image/jpeg','image/png','image/webp')),
 size_bytes INTEGER NOT NULL CHECK(size_bytes > 0 AND size_bytes <= 2097152),
 image_blob BLOB NOT NULL,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
 transfer_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_receipt_images_user_created ON receipt_images(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_receipt_images_expiry ON receipt_images(expires_at);
CREATE INDEX IF NOT EXISTS idx_receipt_images_transaction ON receipt_images(user_id, transaction_id);
CREATE INDEX IF NOT EXISTS idx_receipt_images_transfer_user ON receipt_images(user_id, transfer_id, expires_at);

-- Expand receipt storage to match the API's 2 MiB limit without losing existing images.
-- Idempotent: safe to re-run if deployment is retried.
CREATE TABLE IF NOT EXISTS receipt_images_replacement (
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
INSERT OR IGNORE INTO receipt_images_replacement
 (id,user_id,transaction_id,mime_type,size_bytes,image_blob,created_at,expires_at,transfer_id)
 SELECT id,user_id,transaction_id,mime_type,size_bytes,image_blob,created_at,expires_at,transfer_id
 FROM receipt_images;
DROP TABLE receipt_images;
ALTER TABLE receipt_images_replacement RENAME TO receipt_images;
CREATE INDEX IF NOT EXISTS idx_receipt_images_expiry ON receipt_images(expires_at);
CREATE INDEX IF NOT EXISTS idx_receipt_images_transaction ON receipt_images(user_id,transaction_id);
CREATE INDEX IF NOT EXISTS idx_receipt_images_transfer_user ON receipt_images(user_id,transfer_id,expires_at);
CREATE INDEX IF NOT EXISTS idx_receipt_images_user_created ON receipt_images(user_id,created_at);

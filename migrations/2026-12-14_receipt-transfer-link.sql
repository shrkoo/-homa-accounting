-- Additive migration: preserve existing receipt rows and allow a receipt to belong to a transfer.
-- Applied to the homa-accounting-receipts D1 database on 2026-12-14.
ALTER TABLE receipt_images ADD COLUMN transfer_id TEXT;
CREATE INDEX IF NOT EXISTS idx_receipt_images_transfer_user
  ON receipt_images(user_id, transfer_id, expires_at);

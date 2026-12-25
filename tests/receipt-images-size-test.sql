-- The migration must retain the old row and accept images above the legacy 200 KiB cap.
CREATE TRIGGER assert_legacy_receipt_preserved BEFORE INSERT ON receipt_images
WHEN NOT EXISTS(SELECT 1 FROM receipt_images WHERE id='legacy-test' AND length(image_blob)=100000)
BEGIN SELECT RAISE(ABORT,'receipt migration lost existing images'); END;
INSERT INTO receipt_images(id,user_id,mime_type,size_bytes,image_blob,created_at,expires_at)
 VALUES('large-test','migration-test','image/jpeg',300000,zeroblob(300000),3,4);

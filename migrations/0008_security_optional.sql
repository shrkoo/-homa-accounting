-- Additive migration: preserve existing PIN/pattern rows and allow an explicit no-lock choice.
ALTER TABLE users ADD COLUMN security_disabled INTEGER NOT NULL DEFAULT 0 CHECK(security_disabled IN (0,1));

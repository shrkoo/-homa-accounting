-- Rollback v0013 only. Existing auth_codes/reset-link recovery is untouched.
DROP TABLE IF EXISTS password_reset_codes;

-- Rollback for v0012_financial_core.
-- Only removes tables introduced by v0012; auth/users/sessions/security/regional data are untouched.
-- Export a fresh D1 backup before running this rollback.
PRAGMA foreign_keys = OFF;
DROP TABLE IF EXISTS financial_transactions;
DROP TABLE IF EXISTS financial_transfers;
DROP TABLE IF EXISTS financial_categories;
DROP TABLE IF EXISTS financial_accounts;
DROP TABLE IF EXISTS financial_settings;
PRAGMA foreign_keys = ON;

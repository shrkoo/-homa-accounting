-- Store whether a record in the existing cheque ledger is a cheque or promissory note.
-- Nullable and additive; legacy rows resolve to 'check' through the default.
ALTER TABLE financial_checks ADD COLUMN doc_type TEXT DEFAULT 'check'
 CHECK(doc_type IS NULL OR doc_type IN ('check','promissory'));

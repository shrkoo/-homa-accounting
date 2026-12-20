-- Add optional display titles without changing existing notes or transaction records.
ALTER TABLE financial_transactions ADD COLUMN title TEXT;
ALTER TABLE financial_transfers ADD COLUMN title TEXT;

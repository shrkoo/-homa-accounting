-- Preserve the currency context already stored with local financial goals.
ALTER TABLE goals ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE goals ADD COLUMN currency_exponent INTEGER NOT NULL DEFAULT 2 CHECK(currency_exponent BETWEEN 0 AND 6);

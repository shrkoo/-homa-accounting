-- Safe additive migration for global regional preferences.
ALTER TABLE users ADD COLUMN currency_unit TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE users ADD COLUMN timezone TEXT NOT NULL DEFAULT 'UTC';
ALTER TABLE users ADD COLUMN week_start INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN date_locale TEXT NOT NULL DEFAULT 'en';
ALTER TABLE users ADD COLUMN number_locale TEXT NOT NULL DEFAULT 'en';
ALTER TABLE users ADD COLUMN settings_updated_at INTEGER;
CREATE INDEX IF NOT EXISTS users_country_idx ON users(country);

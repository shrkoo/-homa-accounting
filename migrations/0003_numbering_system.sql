-- Safe additive migration for explicit numbering-system preference.
ALTER TABLE users ADD COLUMN numbering_system TEXT NOT NULL DEFAULT 'latn';

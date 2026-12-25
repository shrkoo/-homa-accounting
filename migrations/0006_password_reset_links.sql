-- Store only a hash of the short-lived, single-use password reset link token.
ALTER TABLE auth_codes ADD COLUMN link_hash TEXT;
CREATE INDEX IF NOT EXISTS auth_codes_link_lookup ON auth_codes(link_hash,purpose,expires_at);

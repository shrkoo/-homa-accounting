-- Additive admin user-management metadata. Existing financial records are untouched.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
ALTER TABLE users ADD COLUMN plan_started_at INTEGER;
ALTER TABLE users ADD COLUMN plan_expires_at INTEGER;
ALTER TABLE users ADD COLUMN plan_source TEXT;
UPDATE users SET role='admin' WHERE lower(trim(email))='homaaiteam@gmail.com';
CREATE INDEX IF NOT EXISTS idx_users_admin_filters ON users(role,status,plan,country,created_at,last_seen_at);
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_target_created ON admin_audit_log(target_user_id,created_at);

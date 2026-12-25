-- Homa financial goals and deposit history (additive, user-isolated).
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
  target_amount INTEGER NOT NULL CHECK(target_amount > 0 AND target_amount <= 9007199254740991),
  saved_amount INTEGER NOT NULL DEFAULT 0 CHECK(saved_amount >= 0 AND saved_amount <= 9007199254740991),
  deadline TEXT,
  icon_key TEXT NOT NULL DEFAULT 'trophy',
  note TEXT,
  reminder TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER,
  UNIQUE(user_id,id)
);
CREATE INDEX IF NOT EXISTS goals_user_active ON goals(user_id,deleted_at,created_at);

CREATE TABLE IF NOT EXISTS goal_deposits (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK(amount > 0 AND amount <= 9007199254740991),
  note TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(user_id,goal_id) REFERENCES goals(user_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS goal_deposits_user_goal ON goal_deposits(user_id,goal_id,created_at DESC);

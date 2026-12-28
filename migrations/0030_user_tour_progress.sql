CREATE TABLE IF NOT EXISTS user_tour_progress (
  user_id TEXT PRIMARY KEY NOT NULL,
  progress_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_tour_progress_updated_at ON user_tour_progress(updated_at);

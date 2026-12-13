CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  start_page_id TEXT NOT NULL,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS game_pages (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL,
  page_json TEXT NOT NULL,
  UNIQUE(game_id, display_order)
);

CREATE TABLE IF NOT EXISTS player_sessions (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  current_page_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS page_progress (
  session_id TEXT NOT NULL REFERENCES player_sessions(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL,
  found_target_ids TEXT NOT NULL DEFAULT '[]',
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(session_id, page_id)
);

CREATE INDEX IF NOT EXISTS idx_player_sessions_game ON player_sessions(game_id);
CREATE INDEX IF NOT EXISTS idx_game_pages_game ON game_pages(game_id, display_order);

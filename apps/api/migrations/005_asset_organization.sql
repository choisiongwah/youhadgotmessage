ALTER TABLE assets ADD COLUMN game_id TEXT NOT NULL DEFAULT 'starter-game';
ALTER TABLE assets ADD COLUMN page_id TEXT;
ALTER TABLE assets ADD COLUMN folder TEXT NOT NULL DEFAULT 'shared';
ALTER TABLE assets ADD COLUMN asset_kind TEXT NOT NULL DEFAULT 'image';
ALTER TABLE assets ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS idx_assets_game_page_folder ON assets(game_id, page_id, folder);

CREATE TABLE game_pages_new (
  id TEXT NOT NULL,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL,
  page_json TEXT NOT NULL,
  PRIMARY KEY (game_id, id),
  UNIQUE (game_id, display_order)
);

INSERT INTO game_pages_new (id, game_id, display_order, page_json)
SELECT id, game_id, display_order, page_json FROM game_pages;

DROP TABLE game_pages;
ALTER TABLE game_pages_new RENAME TO game_pages;
CREATE INDEX idx_game_pages_game ON game_pages(game_id, display_order);

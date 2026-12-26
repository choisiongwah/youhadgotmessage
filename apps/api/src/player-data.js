import { randomUUID } from 'node:crypto';

export function createPlayerDataRepository(db, { allowUnpublishedGame = false } = {}) {
  const getGame = db.prepare(`SELECT id, title, start_page_id, published_at FROM games WHERE id = ? ${allowUnpublishedGame ? '' : 'AND published_at IS NOT NULL'}`);
  const firstPublishedGame = db.prepare('SELECT id FROM games WHERE published_at IS NOT NULL ORDER BY published_at DESC, created_at DESC LIMIT 1');
  const getDraft = db.prepare('SELECT id, title, config_json FROM editor_drafts WHERE id = ?');
  const getPages = db.prepare('SELECT page_json FROM game_pages WHERE game_id = ? ORDER BY display_order');
  const getSession = db.prepare('SELECT id, game_id, current_page_id, created_at, updated_at FROM player_sessions WHERE id = ?');
  const getProgress = db.prepare('SELECT page_id, found_target_ids, completed_at FROM page_progress WHERE session_id = ?');
  const getPageProgress = db.prepare('SELECT page_id, found_target_ids, completed_at FROM page_progress WHERE session_id = ? AND page_id = ?');
  const createSession = db.prepare('INSERT INTO player_sessions (id, game_id, current_page_id) VALUES (?, ?, ?)');
  const upsertProgress = db.prepare(`INSERT INTO page_progress (session_id, page_id, found_target_ids, completed_at, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(session_id, page_id) DO UPDATE SET
      found_target_ids = excluded.found_target_ids,
      completed_at = COALESCE(page_progress.completed_at, excluded.completed_at),
      updated_at = CURRENT_TIMESTAMP`);
  const updateCurrentPage = db.prepare('UPDATE player_sessions SET current_page_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
  const saveDraftGame = db.prepare(`INSERT INTO games (id, title, start_page_id, published_at) VALUES (?, ?, ?, NULL)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title, start_page_id=excluded.start_page_id, published_at=NULL`);
  const deleteGamePages = db.prepare('DELETE FROM game_pages WHERE game_id = ?');
  const insertGamePage = db.prepare('INSERT INTO game_pages (id, game_id, display_order, page_json) VALUES (?, ?, ?, ?)');

  const materializeDraft = db.transaction((gameId) => {
    const row = getDraft.get(gameId);
    if (!row) return null;
    const draft = JSON.parse(row.config_json);
    if (draft.id !== gameId || typeof draft.startPageId !== 'string' || !Array.isArray(draft.pages)) return null;
    saveDraftGame.run(gameId, row.title, draft.startPageId);
    deleteGamePages.run(gameId);
    draft.pages.forEach((page, index) => insertGamePage.run(page.id, gameId, index, JSON.stringify(page)));
    return { id: gameId, title: row.title, start_page_id: draft.startPageId };
  });

  return {
    getGame(gameId) {
      let game = getGame.get(gameId);
      if (allowUnpublishedGame && (!game || game.published_at === null)) game = materializeDraft(gameId) ?? game;
      if (!game) return null;
      const { published_at, ...playerGame } = game;
      return { ...playerGame, pages: getPages.all(gameId).map((row) => JSON.parse(row.page_json)) };
    },
    getDefaultGameId(preferredId = '') {
      if (preferredId) return getGame.get(preferredId)?.id ?? (allowUnpublishedGame && getDraft.get(preferredId) ? preferredId : null);
      return firstPublishedGame.get()?.id ?? null;
    },
    createSession(gameId) {
      const game = this.getGame(gameId);
      if (!game) return null;
      const id = randomUUID();
      createSession.run(id, gameId, game.start_page_id);
      return this.getSession(id);
    },
    getSession(sessionId) {
      const session = getSession.get(sessionId);
      if (!session) return null;
      return { ...session, progress: getProgress.all(sessionId).map((row) => ({
        pageId: row.page_id, foundTargetIds: JSON.parse(row.found_target_ids), completed: Boolean(row.completed_at),
      })) };
    },
    saveProgress(sessionId, pageId, foundTargetIds, completed) {
      const session = getSession.get(sessionId);
      if (!session) return { error: 'session_not_found' };
      const page = db.prepare('SELECT page_json FROM game_pages WHERE id = ? AND game_id = ?').get(pageId, session.game_id);
      if (!page) return { error: 'page_not_found' };
      const pageData = JSON.parse(page.page_json);
      const requiredIds = new Set(pageData.targets.filter((target) => target.required !== false && !target.interaction).map((target) => target.id));
      if (!Array.isArray(foundTargetIds) || foundTargetIds.some((id) => typeof id !== 'string' || !requiredIds.has(id))) {
        return { error: 'invalid_targets' };
      }
      const uniqueIds = [...new Set(foundTargetIds)];
      const isComplete = [...requiredIds].every((id) => uniqueIds.includes(id));
      if (completed && !isComplete) return { error: 'page_incomplete' };
      upsertProgress.run(sessionId, pageId, JSON.stringify(uniqueIds), isComplete ? new Date().toISOString() : null);
      return this.getSession(sessionId);
    },
    advance(sessionId) {
      const session = getSession.get(sessionId);
      if (!session) return { error: 'session_not_found' };
      const pageRow = db.prepare('SELECT page_json FROM game_pages WHERE id = ? AND game_id = ?').get(session.current_page_id, session.game_id);
      if (!pageRow) return { error: 'page_not_found' };
      const page = JSON.parse(pageRow.page_json);
      const progress = getPageProgress.get(sessionId, session.current_page_id);
      if (!progress?.completed_at) return { error: 'page_incomplete' };
      const action = page.completion?.action ?? { type: 'complete_game' };
      if (action.type === 'complete_game') return { completed: true, session: this.getSession(sessionId) };
      if (action.type !== 'next_page' && action.type !== 'go_to_page') return { error: 'invalid_navigation' };
      const nextPageId = action.targetPageId;
      const exists = db.prepare('SELECT 1 FROM game_pages WHERE id = ? AND game_id = ?').get(nextPageId, session.game_id);
      if (!exists) return { error: 'next_page_not_found' };
      updateCurrentPage.run(nextPageId, sessionId);
      return { completed: false, session: this.getSession(sessionId) };
    },
  };
}

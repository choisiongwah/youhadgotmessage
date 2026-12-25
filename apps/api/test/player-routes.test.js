import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { runMigrations } from '../src/database.js';
import { createApp } from '../src/app.js';

test('player routes serve authored games, create/resume sessions, persist targets and complete pages', async () => {
  const db = new Database(':memory:');
  runMigrations(db);
  const page = { id: 'test-page', title: 'Test page', targets: [{ id: 'apple', name: 'Apple', required: true }], completion: { action: { type: 'complete_game' } } };
  db.prepare('INSERT INTO games (id,title,start_page_id,published_at) VALUES (?,?,?,CURRENT_TIMESTAMP)').run('test-game', 'Test game', page.id);
  db.prepare('INSERT INTO game_pages (id,game_id,display_order,page_json) VALUES (?,?,?,?)').run(page.id, 'test-game', 1, JSON.stringify(page));
  const app = createApp({ config: { corsOrigin: 'http://localhost:5173' }, db });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    assert.equal((await fetch(baseUrl + '/api/games/demo-hidden-room')).status, 404);
    const gameResponse = await fetch(baseUrl + '/api/games/test-game');
    assert.equal(gameResponse.status, 200);
    const game = await gameResponse.json();
    assert.equal(game.pages[0].id, game.start_page_id);

    const createResponse = await fetch(baseUrl + '/api/player/sessions', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gameId: game.id }),
    });
    assert.equal(createResponse.status, 201);
    const session = await createResponse.json();

    const targetIds = game.pages[0].targets.filter((target) => target.required !== false).map((target) => target.id);
    const saveResponse = await fetch(baseUrl + `/api/player/sessions/${session.id}/progress`, {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pageId: game.start_page_id, foundTargetIds: targetIds, completed: true }),
    });
    assert.equal(saveResponse.status, 200);

    const resumeResponse = await fetch(baseUrl + `/api/player/sessions/${session.id}`);
    const resumed = await resumeResponse.json();
    assert.equal(resumed.progress[0].completed, true);

    const advanceResponse = await fetch(baseUrl + `/api/player/sessions/${session.id}/advance`, { method: 'POST' });
    assert.equal(advanceResponse.status, 200);
    assert.equal((await advanceResponse.json()).completed, true);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  }
});

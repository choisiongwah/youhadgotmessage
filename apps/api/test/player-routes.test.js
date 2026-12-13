import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { runMigrations } from '../src/database.js';
import { createApp } from '../src/app.js';

test('player routes load game, create/resume session, persist targets and complete page', async () => {
  const db = new Database(':memory:');
  runMigrations(db);
  const app = createApp({ config: { corsOrigin: 'http://localhost:5173' }, db });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const gameResponse = await fetch(baseUrl + '/api/games/demo-hidden-room');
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

import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { createPlayerDataRepository, seedDemoGame } from '../src/player-data.js';

function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../migrations/002_player_progress.sql', import.meta.url), 'utf8'));
  seedDemoGame(db);
  return { db, repository: createPlayerDataRepository(db) };
}

test('seed migration corrects the legacy day/night hotspot to the visible sun', () => {
  const { db, repository } = setup();
  const page = repository.getGame('demo-hidden-room').pages[0];
  const control = page.targets.find((target) => target.id === 'day-night');
  assert.deepEqual(control.hitArea, { type: 'rectangle', x: 830, y: 75, width: 90, height: 90 });

  control.hitArea = { type: 'rectangle', x: 60, y: 95, width: 150, height: 95 };
  db.prepare('UPDATE game_pages SET page_json = ? WHERE id = ? AND game_id = ?')
    .run(JSON.stringify(page), page.id, 'demo-hidden-room');
  seedDemoGame(db);

  const migrated = repository.getGame('demo-hidden-room').pages[0].targets.find((target) => target.id === 'day-night');
  assert.deepEqual(migrated.hitArea, { type: 'rectangle', x: 830, y: 75, width: 90, height: 90 });
  db.close();
});

test('seed migration aligns the brass-key hotspot with the visible key', () => {
  const { db, repository } = setup();
  const page = repository.getGame('demo-hidden-room').pages[0];
  const key = page.targets.find((target) => target.id === 'brass-key');
  assert.deepEqual(key.hitArea, { type: 'rectangle', x: 725, y: 536, width: 72, height: 38 });
  key.hitArea = { type: 'rectangle', x: 680, y: 515, width: 140, height: 105 };
  db.prepare('UPDATE game_pages SET page_json = ? WHERE id = ? AND game_id = ?')
    .run(JSON.stringify(page), page.id, 'demo-hidden-room');
  seedDemoGame(db);
  const migrated = repository.getGame('demo-hidden-room').pages[0].targets.find((target) => target.id === 'brass-key');
  assert.deepEqual(migrated.hitArea, { type: 'rectangle', x: 725, y: 536, width: 72, height: 38 });
  db.close();
});

test('published demo game can be loaded and a player session resumes its page progress', () => {
  const { db, repository } = setup();
  const game = repository.getGame('demo-hidden-room');
  assert.equal(game.start_page_id, 'cosy-room');
  assert.equal(game.pages.length, 1);

  const session = repository.createSession(game.id);
  assert.equal(session.current_page_id, 'cosy-room');
  const saved = repository.saveProgress(session.id, 'cosy-room', ['apple', 'umbrella'], false);
  assert.deepEqual(saved.progress[0].foundTargetIds, ['apple', 'umbrella']);

  const resumed = repository.getSession(session.id);
  assert.equal(resumed.current_page_id, 'cosy-room');
  assert.deepEqual(resumed.progress[0].foundTargetIds, ['apple', 'umbrella']);
  db.close();
});

test('progress rejects unknown targets and cannot complete an unfinished page', () => {
  const { db, repository } = setup();
  const session = repository.createSession('demo-hidden-room');
  assert.equal(repository.saveProgress(session.id, 'cosy-room', ['not-a-target'], false).error, 'invalid_targets');
  assert.equal(repository.saveProgress(session.id, 'cosy-room', ['apple'], true).error, 'page_incomplete');
  db.close();
});

test('a completed final page returns a completed game instead of advancing by array order', () => {
  const { db, repository } = setup();
  const session = repository.createSession('demo-hidden-room');
  const allTargets = repository.getGame('demo-hidden-room').pages[0].targets.filter((target) => target.required !== false).map((target) => target.id);
  repository.saveProgress(session.id, 'cosy-room', allTargets, true);
  const result = repository.advance(session.id);
  assert.equal(result.completed, true);
  assert.equal(result.session.current_page_id, 'cosy-room');
  db.close();
});

test('advance follows the configured stable page ID rather than display order', () => {
  const { db, repository } = setup();
  const page = repository.getGame('demo-hidden-room').pages[0];
  page.completion.action = { type: 'next_page', targetPageId: 'garden-page' };
  db.prepare('UPDATE game_pages SET page_json = ? WHERE id = ?').run(JSON.stringify(page), page.id);
  const nextPage = { ...page, id: 'garden-page', title: 'The Garden', completion: { heading: 'Garden complete', message: 'You found them all.', buttonLabel: 'Finish', action: { type: 'complete_game' } } };
  db.prepare('INSERT INTO game_pages (id, game_id, display_order, page_json) VALUES (?, ?, ?, ?)')
    .run('garden-page', 'demo-hidden-room', 99, JSON.stringify(nextPage));

  const session = repository.createSession('demo-hidden-room');
  const targetIds = page.targets.filter((target) => target.required !== false).map((target) => target.id);
  repository.saveProgress(session.id, page.id, targetIds, true);
  const result = repository.advance(session.id);
  assert.equal(result.completed, false);
  assert.equal(result.session.current_page_id, 'garden-page');
  db.close();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { createPlayerDataRepository } from '../src/player-data.js';

const gameId = 'test-game';
const firstPageId = 'page-one';
const page = {
  id: firstPageId,
  title: 'First page',
  targets: [{ id: 'apple', name: 'Apple', required: true }, { id: 'key', name: 'Key', required: true }],
  completion: { action: { type: 'complete_game' } },
};

function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../migrations/002_player_progress.sql', import.meta.url), 'utf8'));
  db.prepare('INSERT INTO games (id,title,start_page_id,published_at) VALUES (?,?,?,CURRENT_TIMESTAMP)').run(gameId, 'Test game', firstPageId);
  db.prepare('INSERT INTO game_pages (id,game_id,display_order,page_json) VALUES (?,?,?,?)').run(firstPageId, gameId, 1, JSON.stringify(page));
  return { db, repository: createPlayerDataRepository(db) };
}

test('published game can be loaded and a player session resumes page progress', () => {
  const { db, repository } = setup();
  const game = repository.getGame(gameId);
  assert.equal(game.start_page_id, firstPageId);
  assert.equal(game.pages.length, 1);

  const session = repository.createSession(game.id);
  assert.equal(session.current_page_id, firstPageId);
  const saved = repository.saveProgress(session.id, firstPageId, ['apple'], false);
  assert.deepEqual(saved.progress[0].foundTargetIds, ['apple']);

  const resumed = repository.getSession(session.id);
  assert.equal(resumed.current_page_id, firstPageId);
  assert.deepEqual(resumed.progress[0].foundTargetIds, ['apple']);
  db.close();
});

test('progress rejects unknown targets and cannot complete an unfinished page', () => {
  const { db, repository } = setup();
  const session = repository.createSession(gameId);
  assert.equal(repository.saveProgress(session.id, firstPageId, ['not-a-target'], false).error, 'invalid_targets');
  assert.equal(repository.saveProgress(session.id, firstPageId, ['apple'], true).error, 'page_incomplete');
  db.close();
});

test('a completed final page returns a completed game instead of advancing by array order', () => {
  const { db, repository } = setup();
  const session = repository.createSession(gameId);
  repository.saveProgress(session.id, firstPageId, ['apple', 'key'], true);
  const result = repository.advance(session.id);
  assert.equal(result.completed, true);
  assert.equal(result.session.current_page_id, firstPageId);
  db.close();
});

test('advance follows the configured stable page ID rather than display order', () => {
  const { db, repository } = setup();
  const currentPage = structuredClone(page);
  const nextPage = { ...currentPage, id: 'garden-page', title: 'The Garden', completion: { action: { type: 'complete_game' } } };
  currentPage.completion.action = { type: 'next_page', targetPageId: nextPage.id };
  db.prepare('UPDATE game_pages SET page_json=? WHERE id=?').run(JSON.stringify(currentPage), firstPageId);
  db.prepare('INSERT INTO game_pages (id,game_id,display_order,page_json) VALUES (?,?,?,?)').run(nextPage.id, gameId, 99, JSON.stringify(nextPage));

  const session = repository.createSession(gameId);
  repository.saveProgress(session.id, firstPageId, ['apple', 'key'], true);
  const result = repository.advance(session.id);
  assert.equal(result.completed, false);
  assert.equal(result.session.current_page_id, nextPage.id);
  db.close();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createPlayerDataRepository, seedDemoGame } from '../src/player-data.js';

function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8'));
  db.exec(readFileSync(new URL('../migrations/002_player_progress.sql', import.meta.url), 'utf8'));
  seedDemoGame(db);
  return { db, repository: createPlayerDataRepository(db) };
}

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
  const allTargets = repository.getGame('demo-hidden-room').pages[0].targets.map((target) => target.id);
  repository.saveProgress(session.id, 'cosy-room', allTargets, true);
  const result = repository.advance(session.id);
  assert.equal(result.completed, true);
  assert.equal(result.session.current_page_id, 'cosy-room');
  db.close();
});

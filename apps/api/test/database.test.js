import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { runMigrations } from '../src/database.js';
test('applies all migrations once including editor drafts',()=>{const db=new Database(':memory:');try{runMigrations(db);runMigrations(db);const version=db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get();const migrations=db.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get();assert.equal(version.value,'1');assert.equal(migrations.count,4);assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='player_sessions'").get());assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='editor_drafts'").get());assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='assets'").get());}finally{db.close();}});

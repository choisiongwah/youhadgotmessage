import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { runMigrations } from '../src/database.js';

test('applies the initial migration once and enables the app metadata table', () => {
  const db = new Database(':memory:');
  try {
    runMigrations(db);
    runMigrations(db);

    const version = db.prepare(
      "SELECT value FROM app_metadata WHERE key = 'schema_version'"
    ).get();

    const migrations = db.prepare(
      'SELECT COUNT(*) AS count FROM schema_migrations'
    ).get();

    assert.equal(version.value, '1');
    assert.equal(migrations.count, 1);
  } finally {
    db.close();
  }
});

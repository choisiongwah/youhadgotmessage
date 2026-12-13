import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const migrationsDirectory = new URL('../migrations/', import.meta.url);

export function openDatabase(databasePath) {
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true });
  }

  const db = new Database(databasePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  runMigrations(db);
  return db;
}

export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const migrationPath = new URL('001_initial.sql', migrationsDirectory);
  const migrationSql = readFileSync(fileURLToPath(migrationPath), 'utf8');
  const alreadyApplied = db.prepare(
    'SELECT 1 FROM schema_migrations WHERE version = ?'
  ).get('001_initial');

  if (!alreadyApplied) {
    const apply = db.transaction(() => {
      db.exec(migrationSql);
      db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run('001_initial');
    });
    apply();
  }
}

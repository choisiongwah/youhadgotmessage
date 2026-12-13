import Database from 'better-sqlite3';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const migrationsDirectory = new URL('../migrations/', import.meta.url);
const migrations = ['001_initial', '002_player_progress'];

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

  for (const version of migrations) {
    const alreadyApplied = db.prepare(
      'SELECT 1 FROM schema_migrations WHERE version = ?'
    ).get(version);

    if (alreadyApplied) continue;

    const migrationPath = new URL(`${version}.sql`, migrationsDirectory);
    const migrationSql = readFileSync(fileURLToPath(migrationPath), 'utf8');
    const apply = db.transaction(() => {
      db.exec(migrationSql);
      db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run(version);
    });
    apply();
  }
}

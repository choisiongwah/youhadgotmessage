import { loadConfig } from './config.js';
import { openDatabase } from './database.js';
import { createApp } from './app.js';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp({ config, db });

const server = app.listen(config.port, config.host, () => {
  console.info(`API listening on http://${config.host}:${config.port}`);
});

function shutdown(signal) {
  console.info(`${signal} received; shutting down.`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

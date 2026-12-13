import 'dotenv/config';

export function loadConfig(env = process.env) {
  const port = Number(env.API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('API_PORT must be an integer between 1 and 65535.');
  }

  return Object.freeze({
    nodeEnv: env.NODE_ENV ?? 'development',
    host: env.HOST ?? '0.0.0.0',
    port,
    databasePath: env.DATABASE_PATH ?? './data/app.sqlite',
    corsOrigin: env.CORS_ORIGIN ?? 'http://localhost:5173',
  });
}

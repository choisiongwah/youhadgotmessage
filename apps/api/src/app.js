import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

export function createApp({ config, db }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_request, response) => {
    const database = db.prepare('SELECT 1 AS ok').get();
    response.status(200).json({
      status: 'ok',
      database: database?.ok === 1 ? 'ok' : 'error',
    });
  });

  app.use((error, _request, response, _next) => {
    const status = error.statusCode ?? 500;
    response.status(status).json({
      error: status === 500 ? 'Internal server error' : error.message,
    });
  });

  return app;
}

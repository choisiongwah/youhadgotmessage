import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createSystemRepository } from './repositories/system-repository.js';
import { createHealthService } from './services/health-service.js';

export function createApp({ config, db }) {
  const app = express();
  const healthService = createHealthService({ systemRepository: createSystemRepository(db) });

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_request, response) => {
    response.status(200).json(healthService.getHealth());
  });

  app.use((error, _request, response, _next) => {
    const status = error.statusCode ?? 500;
    response.status(status).json({
      error: status === 500 ? 'Internal server error' : error.message,
    });
  });

  return app;
}

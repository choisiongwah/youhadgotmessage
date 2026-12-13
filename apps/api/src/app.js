import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createSystemRepository } from './repositories/system-repository.js';
import { createHealthService } from './services/health-service.js';
import { createPlayerDataRepository, seedDemoGame } from './player-data.js';

export function createApp({ config, db }) {
  const app = express();
  const healthService = createHealthService({ systemRepository: createSystemRepository(db) });
  const playerData = createPlayerDataRepository(db);
  seedDemoGame(db);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_request, response) => {
    response.status(200).json(healthService.getHealth());
  });

  app.get('/api/games/:gameId', (request, response) => {
    const game = playerData.getGame(request.params.gameId);
    if (!game) return response.status(404).json({ error: 'Game not found' });
    response.json(game);
  });

  app.post('/api/player/sessions', (request, response) => {
    const gameId = request.body?.gameId;
    if (typeof gameId !== 'string' || !gameId.trim()) {
      return response.status(400).json({ error: 'gameId is required' });
    }
    const session = playerData.createSession(gameId);
    if (!session) return response.status(404).json({ error: 'Game not found' });
    response.status(201).json(session);
  });

  app.get('/api/player/sessions/:sessionId', (request, response) => {
    const session = playerData.getSession(request.params.sessionId);
    if (!session) return response.status(404).json({ error: 'Session not found' });
    response.json(session);
  });

  app.put('/api/player/sessions/:sessionId/progress', (request, response) => {
    const { pageId, foundTargetIds, completed = false } = request.body ?? {};
    if (typeof pageId !== 'string' || !pageId.trim() || !Array.isArray(foundTargetIds) || typeof completed !== 'boolean') {
      return response.status(400).json({ error: 'pageId, foundTargetIds and completed are required' });
    }
    const result = playerData.saveProgress(request.params.sessionId, pageId, foundTargetIds, completed);
    if (result.error === 'session_not_found') return response.status(404).json({ error: 'Session not found' });
    if (result.error === 'page_not_found') return response.status(404).json({ error: 'Page not found' });
    if (result.error) return response.status(400).json({ error: result.error });
    response.json(result);
  });

  app.post('/api/player/sessions/:sessionId/advance', (request, response) => {
    const result = playerData.advance(request.params.sessionId);
    if (result.error === 'session_not_found' || result.error === 'page_not_found' || result.error === 'next_page_not_found') {
      return response.status(404).json({ error: result.error });
    }
    if (result.error) return response.status(409).json({ error: result.error });
    response.json(result);
  });

  app.use((error, _request, response, _next) => {
    const status = error.statusCode ?? 500;
    response.status(status).json({
      error: status === 500 ? 'Internal server error' : error.message,
    });
  });

  return app;
}

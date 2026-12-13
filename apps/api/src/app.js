import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createHealthService } from './services/health-service.js';
import { createSystemRepository } from './repositories/system-repository.js';
import { createPlayerDataRepository, seedDemoGame } from './player-data.js';
import { createEditorRepository, validateEditorDraft } from './editor-data.js';
import { createAdminAuth } from './admin-auth.js';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function createApp({ config, db }) {
  const app = express();
  const healthService = createHealthService({ systemRepository: createSystemRepository(db) });
  const playerData = createPlayerDataRepository(db);
  const editor = createEditorRepository(db);
  const adminAuth = createAdminAuth({ password: config.adminPassword ?? 'test-admin-password-long-enough', secret: config.adminSessionSecret, secureCookie: config.nodeEnv === 'production' });
  seedDemoGame(db);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
  app.use(express.json({ limit: '9mb' }));
  const assetDirectory = config.assetDirectory ?? './data/uploads';
  mkdirSync(assetDirectory, { recursive: true });
  app.use('/uploads', express.static(assetDirectory, { fallthrough: false, immutable: true, maxAge: '1y' }));

  app.get('/api/health', (_request, response) => response.status(200).json(healthService.getHealth()));

  const requireSameOrigin = (request, response, next) => {
    const origin = request.headers.origin;
    if (origin && origin !== config.corsOrigin) return response.status(403).json({ error: 'Origin not allowed.' });
    next();
  };

  app.post('/api/admin/login', requireSameOrigin, (request, response) => {
    const token = adminAuth.login(request.body?.password);
    if (!token) return response.status(401).json({ error: 'Incorrect admin password.' });
    response.setHeader('Set-Cookie', adminAuth.setCookie(token));
    response.json({ authenticated: true });
  });
  app.post('/api/admin/logout', requireSameOrigin, adminAuth.requireAdmin, (_request, response) => {
    response.setHeader('Set-Cookie', adminAuth.clearCookie());
    response.json({ authenticated: false });
  });
  app.get('/api/admin/session', adminAuth.requireAdmin, (_request, response) => response.json({ authenticated: true }));
  app.get('/api/admin/draft', adminAuth.requireAdmin, (_request, response) => response.json(editor.getDraft()));
  app.put('/api/admin/draft', requireSameOrigin, adminAuth.requireAdmin, (request, response) => {
    const errors = validateEditorDraft(request.body);
    if (errors.length) return response.status(400).json({ error: 'Draft validation failed.', details: errors });
    response.json(editor.saveDraft(request.body));
  });
  app.post('/api/admin/assets', requireSameOrigin, adminAuth.requireAdmin, (request, response) => {
    const { data, mimeType } = request.body ?? {};
    const allowed = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
    if (!allowed[mimeType] || typeof data !== 'string' || data.length > 8 * 1024 * 1024) {
      return response.status(400).json({ error: 'Upload a PNG, JPEG or WebP image under 6 MB.' });
    }
    const buffer = Buffer.from(data, 'base64');
    const valid = mimeType === 'image/png' ? buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : mimeType === 'image/jpeg' ? buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
      : buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    if (!valid || buffer.length > 6 * 1024 * 1024) return response.status(400).json({ error: 'Image data is invalid or exceeds 6 MB.' });
    const extension = allowed[mimeType];
    const filename = randomUUID() + '.' + extension;
    writeFileSync(join(assetDirectory, filename), buffer, { flag: 'wx' });
    response.status(201).json({ asset: '/uploads/' + filename, mimeType, size: buffer.length });
  });

  app.get('/api/games/:gameId', (request, response) => {
    const game = playerData.getGame(request.params.gameId);
    if (!game) return response.status(404).json({ error: 'Game not found' });
    response.json(game);
  });
  app.post('/api/player/sessions', (request, response) => {
    const gameId = request.body?.gameId;
    if (typeof gameId !== 'string' || !gameId.trim()) return response.status(400).json({ error: 'gameId is required' });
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
    if (typeof pageId !== 'string' || !pageId.trim() || !Array.isArray(foundTargetIds) || typeof completed !== 'boolean') return response.status(400).json({ error: 'pageId, foundTargetIds and completed are required' });
    const result = playerData.saveProgress(request.params.sessionId, pageId, foundTargetIds, completed);
    if (result.error === 'session_not_found') return response.status(404).json({ error: 'Session not found' });
    if (result.error === 'page_not_found') return response.status(404).json({ error: 'Page not found' });
    if (result.error) return response.status(400).json({ error: result.error });
    response.json(result);
  });
  app.post('/api/player/sessions/:sessionId/advance', (request, response) => {
    const result = playerData.advance(request.params.sessionId);
    if (result.error === 'session_not_found' || result.error === 'page_not_found' || result.error === 'next_page_not_found') return response.status(404).json({ error: result.error });
    if (result.error) return response.status(409).json({ error: result.error });
    response.json(result);
  });

  app.use((error, _request, response, _next) => {
    const status = error.statusCode ?? 500;
    response.status(status).json({ error: status === 500 ? 'Internal server error' : error.message });
  });
  return app;
}

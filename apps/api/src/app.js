import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createHealthService } from './services/health-service.js';
import { createSystemRepository } from './repositories/system-repository.js';
import { createPlayerDataRepository } from './player-data.js';
import { createEditorRepository, validateEditorDraft } from './editor-data.js';
import { createAdminAuth } from './admin-auth.js';
import { randomUUID, createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { resolveAssetStorage } from './asset-storage.js';
import { resolve, sep } from 'node:path';

export function createApp({ config, db }) {
  const app = express();
  const healthService = createHealthService({ systemRepository: createSystemRepository(db) });
  const playerData = createPlayerDataRepository(db, { allowUnpublishedGame: config.allowUnpublishedGame === true });
  const editor = createEditorRepository(db);
  const adminAuth = createAdminAuth({ password: config.adminPassword ?? 'test-admin-password-long-enough', secret: config.adminSessionSecret, secureCookie: config.nodeEnv === 'production' });

  const sameRequestOrigin = request => {
    const protocol = request.get('x-forwarded-proto')?.split(',')[0]?.trim() || request.protocol;
    const host = request.get('x-forwarded-host')?.split(',')[0]?.trim() || request.get('host');
    return host ? protocol + '://' + host : null;
  };

  app.disable('x-powered-by');
  app.use(helmet());
  app.use((request, response, next) => cors({ origin: (origin, callback) => {
    if (!origin) return callback(null, false);
    callback(null, origin === config.corsOrigin || origin === sameRequestOrigin(request) ? origin : false);
  }, credentials: true })(request, response, next));
  app.use(express.json({ limit: '17mb' }));
  const assetDirectory = config.assetDirectory ?? './data/uploads';
  mkdirSync(assetDirectory, { recursive: true });
  app.use('/uploads', express.static(assetDirectory, { fallthrough: false, immutable: true, maxAge: '1y' }));

  app.get('/api/health', (_request, response) => response.status(200).json(healthService.getHealth()));

  const requireSameOrigin = (request, response, next) => {
    const origin = request.headers.origin;
    if (origin && origin !== config.corsOrigin && origin !== sameRequestOrigin(request)) return response.status(403).json({ error: 'Origin not allowed.' });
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
  app.get('/api/admin/games', adminAuth.requireAdmin, (_request, response) => response.json({ games: editor.listGames() }));
  app.post('/api/admin/games', requireSameOrigin, adminAuth.requireAdmin, (request, response) => {
    try {
      const draft = editor.createGame(request.body?.title);
      response.status(201).json({ game: { id: draft.id, title: draft.title, kind: 'Draft', status: 'Unpublished' }, draft });
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });
  app.get('/api/admin/draft', adminAuth.requireAdmin, (request, response) => {
    const draft = editor.getDraft(request.query.gameId ?? 'starter-game');
    if (!draft) return response.status(404).json({ error: 'Game not found.' });
    response.json(draft);
  });
  app.put('/api/admin/draft', requireSameOrigin, adminAuth.requireAdmin, (request, response) => {
    const errors = validateEditorDraft(request.body);
    if (errors.length) return response.status(400).json({ error: 'Draft validation failed.', details: errors });
    try {
      const saved = editor.saveDraft(request.body);
      if (!saved) return response.status(404).json({ error: 'Game not found.' });
      response.json(saved);
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });
  app.get('/api/admin/assets', adminAuth.requireAdmin, (_request, response) => {
    const rows = db.prepare("SELECT id, original_name AS originalName, mime_type AS mimeType, byte_size AS size, sha256, '/uploads/' || storage_name AS url, created_at AS createdAt, game_id AS gameId, page_id AS pageId, folder, asset_kind AS assetKind, metadata_json AS metadataJson FROM assets ORDER BY created_at DESC").all();
    const assets = rows.map(({ metadataJson, ...asset }) => ({ ...asset, metadata: JSON.parse(metadataJson || '{}') }));
    response.json({ assets });
  });
  app.delete('/api/admin/assets/:assetId', requireSameOrigin, adminAuth.requireAdmin, (request, response) => {
    const asset=db.prepare('SELECT id, storage_name, original_name FROM assets WHERE id=?').get(request.params.assetId);
    if(!asset)return response.status(404).json({error:'Asset not found.'});
    const assetUrl='/uploads/'+asset.storage_name.split('/').map(encodeURIComponent).join('/');
    const references=[];
    const inspect=(value,path,seen=new Set())=>{
      if(value===asset.id||value===assetUrl)return [path];
      if(!value||typeof value!=='object'||seen.has(value))return [];
      seen.add(value);
      const found=[];
      for(const [key,item] of Object.entries(value)){
        if((key.toLowerCase().endsWith('assetid')||key==='assetId')&&item===asset.id)found.push(path+'.'+key);
        else found.push(...inspect(item,path+'.'+key,seen));
      }
      return found;
    };
    for(const row of db.prepare('SELECT id,config_json FROM editor_drafts').all()){
      try{references.push(...inspect(JSON.parse(row.config_json),'draft:'+row.id));}catch{}
    }
    for(const row of db.prepare('SELECT id,game_id,page_json FROM game_pages').all()){
      try{references.push(...inspect(JSON.parse(row.page_json),'game:'+row.game_id+'/page:'+row.id));}catch{}
    }
    if(references.length)return response.status(409).json({error:'This asset is still used by game content. Remove its references before deleting it.',references:[...new Set(references)]});
    const root=resolve(assetDirectory),file=resolve(root,asset.storage_name);
    if(file!==root&&!file.startsWith(root+sep))return response.status(400).json({error:'Asset storage path is invalid.'});
    if(existsSync(file))unlinkSync(file);
    db.prepare('DELETE FROM assets WHERE id=?').run(asset.id);
    response.json({deleted:true,id:asset.id});
  });
  app.post('/api/admin/assets', requireSameOrigin, adminAuth.requireAdmin, (request, response) => {
    const { data, mimeType, originalName = 'uploaded-asset', gameId = 'starter-game', pageId = null, folder = 'shared', metadata = {} } = request.body ?? {};
    const folders = new Set(['background', 'props', 'hidden-objects', 'animations', 'audio', 'fonts', 'shared']);
    if (typeof gameId !== 'string' || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(gameId) ||
        (folder !== 'shared' && (typeof pageId !== 'string' || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(pageId))) ||
        !folders.has(folder) || !metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
      return response.status(400).json({ error: 'Invalid asset organization metadata.' });
    }
    if (metadata.animation && (!(metadata.animation.frameWidth > 0) || !(metadata.animation.frameHeight > 0) ||
        !(metadata.animation.frameRate > 0) || !Number.isInteger(metadata.animation.frameCount) || metadata.animation.frameCount < 1)) {
      return response.status(400).json({ error: 'Spritesheet metadata needs positive frame dimensions, frame rate and frame count.' });
    }
    const assetKind = mimeType?.startsWith('audio/') ? 'audio' : mimeType === 'font/woff2' ? 'font' : metadata.animation ? 'spritesheet' : 'image';
    const allowed = {
      'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp',
      'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav',
      'font/woff2': 'woff2'
    };
    if (!allowed[mimeType] || typeof data !== 'string' || data.length > 16 * 1024 * 1024) {
      return response.status(400).json({ error: 'Supported files: PNG, JPEG, WebP, MP3, OGG, WAV and WOFF2 (maximum 12 MB).' });
    }
    const buffer = Buffer.from(data, 'base64');
    const signatures = {
      'image/png': () => buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
      'image/jpeg': () => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
      'image/webp': () => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP',
      'audio/mpeg': () => buffer.length > 3 && (buffer.toString('ascii', 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)),
      'audio/ogg': () => buffer.toString('ascii', 0, 4) === 'OggS',
      'audio/wav': () => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE',
      'font/woff2': () => buffer.toString('ascii', 0, 4) === 'wOF2'
    };
    if (!buffer.length || buffer.length > 12 * 1024 * 1024 || !signatures[mimeType]()) return response.status(400).json({ error: 'File signature is invalid or file exceeds 12 MB.' });
    const filename = randomUUID() + '.' + allowed[mimeType];
    const storage = resolveAssetStorage(assetDirectory, { gameId, pageId, folder, filename });
    const { storageName, absolutePath, url } = storage;
    const assetId = randomUUID();
    const checksum = createHash('sha256').update(buffer).digest('hex');
    writeFileSync(absolutePath, buffer, { flag: 'wx' });
    db.prepare('INSERT INTO assets (id, original_name, storage_name, mime_type, byte_size, sha256, game_id, page_id, folder, asset_kind, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(assetId, String(originalName).slice(0, 180), storageName, mimeType, buffer.length, checksum, gameId, folder === 'shared' ? null : pageId, folder, assetKind, JSON.stringify(metadata));
    response.status(201).json({ id: assetId, asset: url, mimeType, size: buffer.length, sha256: checksum, gameId, pageId: folder === 'shared' ? null : pageId, folder, assetKind, metadata });

  });

  app.get('/api/games/default', (_request, response) => {
    const gameId = playerData.getDefaultGameId(config.defaultGameId);
    if (!gameId) return response.status(404).json({ error: 'No game is available as the default.' });
    response.json({ gameId });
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

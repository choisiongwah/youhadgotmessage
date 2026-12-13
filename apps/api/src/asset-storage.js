import { mkdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const GAME_OR_PAGE_ID = /^[a-z0-9][a-z0-9-]{1,62}$/;
const PAGE_FOLDERS = new Set(['background', 'props', 'hidden-objects', 'animations', 'audio', 'fonts']);

export function resolveAssetStorage(assetDirectory, { gameId, pageId = null, folder = 'shared', filename }) {
  if (typeof gameId !== 'string' || !GAME_OR_PAGE_ID.test(gameId)) {
    throw new TypeError('Invalid game id.');
  }
  if (folder !== 'shared' && !PAGE_FOLDERS.has(folder)) {
    throw new TypeError('Invalid asset folder.');
  }
  if (folder !== 'shared' && (typeof pageId !== 'string' || !GAME_OR_PAGE_ID.test(pageId))) {
    throw new TypeError('A valid page id is required for page assets.');
  }
  if (typeof filename !== 'string' || filename !== filename.split(/[\\/]/).pop() || !/^[a-f0-9-]+\\.[a-z0-9]+$/i.test(filename)) {
    throw new TypeError('Invalid asset filename.');
  }

  const relativePath = folder === 'shared'
    ? join(gameId, 'shared', filename)
    : join(gameId, 'pages', pageId, folder, filename);
  const root = resolve(assetDirectory);
  const absolutePath = resolve(root, relativePath);
  if (absolutePath !== root && !absolutePath.startsWith(root + sep)) {
    throw new TypeError('Asset path escapes the storage directory.');
  }

  mkdirSync(resolve(absolutePath, '..'), { recursive: true });
  return {
    absolutePath,
    storageName: relativePath.split(sep).join('/'),
    url: '/uploads/' + relativePath.split(sep).map(encodeURIComponent).join('/'),
  };
}

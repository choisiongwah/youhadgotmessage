import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveAssetStorage } from '../src/asset-storage.js';

test('stores page assets under their own game and page folders', () => {
  const root = mkdtempSync(join(tmpdir(), 'yhm-assets-'));
  try {
    const asset = resolveAssetStorage(root, {
      gameId: 'mystery-house',
      pageId: 'kitchen',
      folder: 'background',
      filename: '123e4567-e89b.png',
    });
    assert.equal(asset.storageName, 'mystery-house/pages/kitchen/background/123e4567-e89b.png');
    assert.equal(asset.url, '/uploads/mystery-house/pages/kitchen/background/123e4567-e89b.png');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('stores shared assets separately from page assets', () => {
  const root = mkdtempSync(join(tmpdir(), 'yhm-assets-'));
  try {
    const asset = resolveAssetStorage(root, {
      gameId: 'mystery-house',
      folder: 'shared',
      filename: '123e4567-e89b.png',
    });
    assert.equal(asset.storageName, 'mystery-house/shared/123e4567-e89b.png');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('rejects traversal and invalid page folders', () => {
  const root = mkdtempSync(join(tmpdir(), 'yhm-assets-'));
  try {
    assert.throws(() => resolveAssetStorage(root, {
      gameId: '../outside',
      pageId: 'kitchen',
      folder: 'background',
      filename: '123e4567-e89b.png',
    }), /Invalid game id/);
    assert.throws(() => resolveAssetStorage(root, {
      gameId: 'mystery-house',
      pageId: '../outside',
      folder: 'background',
      filename: '123e4567-e89b.png',
    }), /valid page id/);
    assert.throws(() => resolveAssetStorage(root, {
      gameId: 'mystery-house',
      folder: 'props',
      filename: '123e4567-e89b.png',
    }), /valid page id/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

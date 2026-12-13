import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGameConfig } from '../src/game-config.js';

test('accepts stable page IDs and explicit navigation targets', () => {
  const result = validateGameConfig({
    id: 'demo',
    startPageId: 'intro',
    pages: [
      { id: 'intro', nextPageId: 'garden' },
      { id: 'garden', nextPageId: null },
    ],
  });
  assert.deepEqual(result, { valid: true, errors: [] });
});

test('rejects duplicate IDs and unresolved navigation targets', () => {
  const result = validateGameConfig({
    id: 'demo',
    startPageId: 'missing',
    pages: [
      { id: 'intro', nextPageId: 'missing' },
      { id: 'intro', nextPageId: null },
    ],
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('Duplicate page ID')));
  assert.ok(result.errors.some((error) => error.includes('existing page')));
});

test('rejects an empty page collection', () => {
  assert.equal(validateGameConfig({ id: 'demo', pages: [] }).valid, false);
});

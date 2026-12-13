import test from 'node:test';
import assert from 'node:assert/strict';
import { APP_NAME, isNonEmptyString, assertStablePageId } from '../src/index.js';

test('exports the application name', () => {
  assert.equal(APP_NAME, 'You Had Got Message');
});

test('validates non-empty strings without coercion', () => {
  assert.equal(isNonEmptyString('page-01'), true);
  assert.equal(isNonEmptyString('   '), false);
  assert.equal(isNonEmptyString(123), false);
});

test('requires a stable, non-empty page ID', () => {
  assert.equal(assertStablePageId('chapter-one'), 'chapter-one');
  assert.throws(() => assertStablePageId('  '), /Page ID/);
});

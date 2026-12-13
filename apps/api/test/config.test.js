import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';

test('loads safe development defaults', () => {
  const config = loadConfig({});
  assert.equal(config.nodeEnv, 'development');
  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.port, 3000);
  assert.equal(config.corsOrigin, 'http://localhost:5173');
  assert.ok(Object.isFrozen(config));
});

test('rejects an invalid API port', () => {
  assert.throws(
    () => loadConfig({ API_PORT: 'not-a-port' }),
    /API_PORT must be an integer/
  );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHealthService } from '../src/services/health-service.js';

test('reports healthy status when repository confirms database readiness', () => {
  const service = createHealthService({
    systemRepository: { isDatabaseReady: () => true },
  });
  assert.deepEqual(service.getHealth(), { status: 'ok', database: 'ok' });
});

test('reports database error when repository is not ready', () => {
  const service = createHealthService({
    systemRepository: { isDatabaseReady: () => false },
  });
  assert.deepEqual(service.getHealth(), { status: 'ok', database: 'error' });
});

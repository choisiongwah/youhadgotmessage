import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';
test('loads safe development defaults including a development admin password',()=>{const config=loadConfig({});assert.equal(config.nodeEnv,'development');assert.equal(config.host,'0.0.0.0');assert.equal(config.port,3000);assert.equal(config.corsOrigin,'http://localhost:5173');assert.ok(config.adminPassword.length>=12);assert.equal(config.assetDirectory,'./data/uploads');assert.ok(Object.isFrozen(config));});
test('rejects invalid ports and weak production admin credentials',()=>{assert.throws(()=>loadConfig({API_PORT:'not-a-port'}),/API_PORT must be an integer/);assert.throws(()=>loadConfig({NODE_ENV:'production',ADMIN_PASSWORD:'short'}),/at least 12 characters/);});

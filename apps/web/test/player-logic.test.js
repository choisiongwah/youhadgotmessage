import test from 'node:test';
import assert from 'node:assert/strict';
import { pointInHitArea, screenToScene } from '@yhm/shared';
import { createGestureRecognizer } from '../src/player/gesture-recognizer.js';
import { createDeviceInputManager } from '../src/player/device-input-manager.js';

test('rectangle hit area includes its boundary and rejects outside points', () => {
  const area = { type: 'rectangle', x: 10, y: 20, width: 30, height: 40 };
  assert.equal(pointInHitArea({ x: 10, y: 20 }, area), true);
  assert.equal(pointInHitArea({ x: 41, y: 20 }, area), false);
});
test('ellipse hit area uses both radii', () => {
  const area = { type: 'ellipse', x: 50, y: 50, radiusX: 20, radiusY: 10 };
  assert.equal(pointInHitArea({ x: 70, y: 50 }, area), true);
  assert.equal(pointInHitArea({ x: 50, y: 61 }, area), false);
});
test('polygon hit area detects inside, outside and edge points', () => {
  const area = { type: 'polygon', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }] };
  assert.equal(pointInHitArea({ x: 5, y: 5 }, area), true);
  assert.equal(pointInHitArea({ x: 10, y: 5 }, area), true);
  assert.equal(pointInHitArea({ x: 15, y: 5 }, area), false);
});
test('screen coordinates map through camera zoom and scroll', () => {
  assert.deepEqual(screenToScene({ screenX: 120, screenY: 240, scrollX: 80, scrollY: 100, zoom: 0.75 }), { x: 240, y: 420 });
  assert.deepEqual(screenToScene({ screenX: 120, screenY: 240, scrollX: 80, scrollY: 100, zoom: 1.5 }), { x: 160, y: 260 });
  assert.throws(() => screenToScene({ screenX: 1, screenY: 2, zoom: 0 }), /zoom must be positive/);
});
test('shake recognizer emits after threshold and respects cooldown', () => {
  let time = 1000; const events = [];
  const recognizer = createGestureRecognizer({ thresholds: { shake: 5 }, cooldownMs: 500, smoothing: 1, now: () => time, onGesture: (type) => events.push(type) });
  recognizer.pushMotion({ x: 0, y: 0, z: 0 });
  assert.equal(recognizer.pushMotion({ x: 7, y: 0, z: 0 }), true);
  assert.equal(recognizer.pushMotion({ x: -7, y: 0, z: 0 }), false);
  time += 501;
  assert.equal(recognizer.pushMotion({ x: 7, y: 0, z: 0 }), true);
  assert.deepEqual(events, ['shake', 'shake']);
});
test('orientation recognizer detects tilt and flip', () => {
  const events = [];
  const recognizer = createGestureRecognizer({ cooldownMs: 0, onGesture: (type) => events.push(type) });
  assert.equal(recognizer.pushOrientation({ beta: 0, gamma: -40 }), true);
  assert.equal(recognizer.pushOrientation({ beta: 160, gamma: 0 }), true);
  assert.deepEqual(events, ['tilt_left', 'flip']);
});
test('device manager stays idle when gestures are not enabled', async () => {
  let listenerCount = 0;
  const fakeWindow = { addEventListener() { listenerCount += 1; }, removeEventListener() { listenerCount -= 1; } };
  const manager = createDeviceInputManager({ pageConfig: { deviceGestures: { enabled: false, mappings: { shake: { type: 'hint' } } } }, windowObject: fakeWindow });
  assert.equal(manager.enabled, false);
  assert.equal(await manager.requestAndStart(), false);
  assert.equal(listenerCount, 0);
});
test('device manager attaches sensor listeners only after explicit start', async () => {
  let listenerCount = 0;
  const fakeWindow = {
    DeviceMotionEvent: function DeviceMotionEvent() {},
    addEventListener() { listenerCount += 1; },
    removeEventListener() { listenerCount -= 1; },
  };
  const manager = createDeviceInputManager({ pageConfig: { deviceGestures: { enabled: true, mappings: { shake: { type: 'hint', targetId: 'apple' } } } }, windowObject: fakeWindow });
  assert.equal(manager.enabled, true);
  assert.equal(listenerCount, 0);
  assert.equal(await manager.requestAndStart(), true);
  assert.equal(listenerCount, 1);
  manager.stop();
  assert.equal(listenerCount, 0);
});

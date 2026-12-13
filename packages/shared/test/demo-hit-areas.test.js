import test from 'node:test';
import assert from 'node:assert/strict';
import { pointInHitArea } from '../src/hit-area.js';

const umbrella = {
  type: 'polygon',
  points: [
    { x: 700, y: 300 }, { x: 718, y: 282 }, { x: 755, y: 282 },
    { x: 790, y: 300 }, { x: 798, y: 338 }, { x: 780, y: 370 },
    { x: 770, y: 490 }, { x: 740, y: 490 }, { x: 725, y: 370 },
    { x: 708, y: 338 },
  ],
};
const brassKey = { type: 'rectangle', x: 680, y: 515, width: 140, height: 105 };

test('umbrella hit area covers the canopy and handle', () => {
  assert.equal(pointInHitArea({ x: 755, y: 310 }, umbrella), true);
  assert.equal(pointInHitArea({ x: 755, y: 420 }, umbrella), true);
  assert.equal(pointInHitArea({ x: 755, y: 510 }, umbrella), false);
});

test('revealed brass key hit area covers the visible key artwork', () => {
  assert.equal(pointInHitArea({ x: 725, y: 555 }, brassKey), true);
  assert.equal(pointInHitArea({ x: 795, y: 555 }, brassKey), true);
  assert.equal(pointInHitArea({ x: 650, y: 555 }, brassKey), false);
});

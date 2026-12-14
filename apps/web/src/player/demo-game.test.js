import test from 'node:test';
import assert from 'node:assert/strict';
import { demoGame } from './demo-game.js';
import { applyDayNightOverlay } from './day-night-overlay.js';
import { createInteractionState, applyInteraction, isObjectVisible } from '@yhm/shared';

const page = demoGame.page;
const target = (id) => page.targets.find((item) => item.id === id);

function contains(area, point) {
  if (area.type === 'rectangle') return point.x >= area.x && point.x <= area.x + area.width && point.y >= area.y && point.y <= area.y + area.height;
  if (area.type === 'ellipse') return ((point.x - area.x) ** 2 / area.radiusX ** 2) + ((point.y - area.y) ** 2 / area.radiusY ** 2) <= 1;
  if (area.type === 'polygon') {
    let inside = false;
    const points = area.points;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j];
      if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }
  return false;
}

test('star and apple hit areas are independent from the cupboard interaction area', () => {
  const cupboard = target('cupboard').hitArea;
  assert.equal(contains(cupboard, { x: 266, y: 422 }), false, 'apple centre must not hit the cupboard');
  assert.equal(contains(cupboard, { x: 160, y: 250 }), false, 'star centre must not hit the cupboard');
  assert.equal(contains(target('apple').hitArea, { x: 266, y: 422 }), true);
  assert.equal(contains(target('star').hitArea, { x: 160, y: 250 }), true);
});

test('umbrella remains a required collectible', () => {
  assert.equal(target('umbrella').name, 'Blue umbrella');
  assert.equal(target('umbrella').required, true);
  assert.equal(target('umbrella').hitArea.type, 'polygon');
});

test('demo puzzle reveals key, letter and final token in the intended order', () => {
  const interactions = page.targets.filter((item) => item.interaction).map((item) => item.interaction);
  const states = createInteractionState(interactions);
  let foundObjectIds = [];

  assert.equal(isObjectVisible(target('brass-key'), { states, foundObjectIds }), false);
  const cupboard = target('cupboard').interaction;
  const openedCupboard = applyInteraction(cupboard, states.cupboard, { states, foundObjectIds });
  assert.equal(openedCupboard.ok, true);
  states.cupboard = openedCupboard.state;
  assert.equal(isObjectVisible(target('brass-key'), { states, foundObjectIds }), true);

  foundObjectIds = ['brass-key'];
  const drawer = target('drawer').interaction;
  const openedDrawer = applyInteraction(drawer, states.drawer, { states, foundObjectIds });
  assert.equal(openedDrawer.ok, true);
  states.drawer = openedDrawer.state;
  assert.equal(isObjectVisible(target('letter'), { states, foundObjectIds }), true);

  const safe = target('safe').interaction;
  assert.equal(safe.password.expected, '4812');
  states.safe = safe.password.successState;
  assert.equal(isObjectVisible(target('final-token'), { states, foundObjectIds }), true);
});

test('every required demo target has a supported hit area', () => {
  const required = page.targets.filter((item) => item.required !== false);
  assert.equal(required.length, 7);
  for (const item of required) assert.ok(['rectangle', 'ellipse', 'polygon'].includes(item.hitArea?.type), item.id);
});

test('day/night hotspot covers the visible sun control in the scene artwork', () => {
  const control = target('day-night');
  assert.deepEqual(control.hitArea, { type: 'rectangle', x: 830, y: 75, width: 90, height: 90 });
  assert.equal(contains(control.hitArea, { x: 875, y: 120 }), true, 'sun centre must activate day/night');
  assert.equal(contains(control.hitArea, { x: 135, y: 142 }), false, 'old misplaced hotspot must not activate it');
});

test('brass key hotspot closely matches the visible key artwork', () => {
  const area=target('brass-key').hitArea;
  assert.deepEqual(area,{type:'rectangle',x:725,y:536,width:72,height:38});
  assert.equal(contains(area,{x:760,y:555}),true,'key shaft centre must be tappable');
  assert.equal(contains(area,{x:700,y:555}),false,'empty cupboard area must not collect the key');
});

test('day/night control toggles between day and night states', () => {
  const control = target('day-night').interaction;
  const states = createInteractionState([control]);
  assert.equal(states['day-night'], 'day');
  const night = applyInteraction(control, states['day-night'], { states, foundObjectIds: [] });
  assert.equal(night.ok, true);
  assert.equal(night.state, 'night');
  states['day-night'] = night.state;
  const day = applyInteraction(control, states['day-night'], { states, foundObjectIds: [] });
  assert.equal(day.ok, true);
  assert.equal(day.state, 'day');
});

test('day/night renderer applies visible opacity above all scene layers', () => {
  const calls = [];
  const overlay = {
    setFillStyle: (...args) => { calls.push(['fill', ...args]); return overlay; },
    setAlpha: (alpha) => { calls.push(['alpha', alpha]); return overlay; },
    setDepth: (depth) => { calls.push(['depth', depth]); return overlay; },
  };
  applyDayNightOverlay(overlay, 'night', 1001);
  assert.deepEqual(calls, [['fill', 0x101827, 1], ['alpha', 0.34], ['depth', 1001]]);
  calls.length = 0;
  applyDayNightOverlay(overlay, 'day', 1001);
  assert.deepEqual(calls, [['fill', 0x101827, 1], ['alpha', 0], ['depth', 1001]]);
});

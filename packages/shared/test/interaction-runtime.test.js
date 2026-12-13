import test from 'node:test';
import assert from 'node:assert/strict';
import { applyInteraction, createInteractionState, evaluateCondition, isObjectVisible } from '../src/interaction-runtime.js';

test('creates initial interaction states and respects saved states', () => {
  const definitions = [{ id: 'drawer', initialState: 'closed' }, { id: 'lamp', initialState: 'off' }];
  assert.deepEqual(createInteractionState(definitions, { lamp: 'on' }), { drawer: 'closed', lamp: 'on' });
});

test('toggles a two-state container and returns state effects', () => {
  const definition = { id: 'cupboard', states: [{ id: 'closed' }, { id: 'open' }], action: { type: 'toggle_state', effects: { open: [{ type: 'reveal', objectId: 'key' }] } } };
  assert.deepEqual(applyInteraction(definition, 'closed'), { ok: true, state: 'open', effects: [{ type: 'reveal', objectId: 'key' }] });
});

test('evaluates nested conditions without executing supplied code', () => {
  const context = { states: { light: 'on' }, foundObjectIds: ['brass-key'] };
  assert.equal(evaluateCondition({ type: 'all', conditions: [{ type: 'state_is', objectId: 'light', value: 'on' }, { type: 'object_found', objectId: 'brass-key' }] }, context), true);
  assert.equal(evaluateCondition({ type: 'unknown' }, context), false);
});

test('supports inspect, password and conditional visibility definitions', () => {
  const inspect = { id: 'letter', action: { type: 'inspect' }, modal: { title: 'A letter', body: 'The code is 4812.' } };
  assert.equal(applyInteraction(inspect, 'default').modal.body, 'The code is 4812.');
  const safe = { id: 'safe', action: { type: 'password' }, password: { expected: '4812', successState: 'unlocked' } };
  assert.equal(applyInteraction(safe, 'locked').password.expected, '4812');
  assert.equal(isObjectVisible({ visibleWhen: { type: 'state_is', objectId: 'cupboard', value: 'open' } }, { states: { cupboard: 'open' } }), true);
});

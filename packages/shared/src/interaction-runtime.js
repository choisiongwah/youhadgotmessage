/**
 * Pure interaction state helpers shared by the editor preview and player.
 * Definitions are data; this module never executes arbitrary script from a game.
 */
export function createInteractionState(definitions = [], saved = {}) {
  const state = {};
  for (const item of definitions) {
    const initial = item.initialState ?? item.states?.[0]?.id ?? 'default';
    state[item.id] = saved[item.id] ?? initial;
  }
  return state;
}

export function evaluateCondition(condition, context = {}) {
  if (!condition) return true;
  switch (condition.type) {
    case 'state_is': return context.states?.[condition.objectId] === condition.value;
    case 'object_found': return (context.foundObjectIds ?? []).includes(condition.objectId);
    case 'all': return (condition.conditions ?? []).every((item) => evaluateCondition(item, context));
    case 'any': return (condition.conditions ?? []).some((item) => evaluateCondition(item, context));
    case 'not': return !evaluateCondition(condition.condition, context);
    default: return false;
  }
}

export function applyInteraction(definition, currentState, context = {}) {
  if (!definition || !definition.id) return { ok: false, reason: 'invalid_interaction' };
  if (!evaluateCondition(definition.condition, context)) return { ok: false, reason: 'condition_not_met' };
  const action = definition.action ?? {};
  if (action.type === 'toggle_state') {
    const states = (definition.states ?? []).map((item) => item.id);
    if (states.length !== 2) return { ok: false, reason: 'toggle_requires_two_states' };
    const nextState = currentState === states[0] ? states[1] : states[0];
    return { ok: true, state: nextState, effects: action.effects?.[nextState] ?? [] };
  }
  if (action.type === 'set_state') {
    if (!(definition.states ?? []).some((item) => item.id === action.state)) return { ok: false, reason: 'unknown_state' };
    return { ok: true, state: action.state, effects: action.effects ?? [] };
  }
  if (action.type === 'inspect') return { ok: true, state: currentState, modal: definition.modal ?? null };
  if (action.type === 'password') return { ok: true, state: currentState, password: definition.password ?? null };
  if (action.type === 'reveal') return { ok: true, state: currentState, effects: action.effects ?? [] };
  return { ok: false, reason: 'unsupported_action' };
}

export function isObjectVisible(object, context = {}) {
  return evaluateCondition(object.visibleWhen, context);
}

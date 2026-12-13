export const APP_NAME = 'You Had Got Message';
export function isNonEmptyString(value) { return typeof value === 'string' && value.trim().length > 0; }
export function assertStablePageId(pageId) {
  if (!isNonEmptyString(pageId)) throw new TypeError('Page ID must be a non-empty string.');
  return pageId;
}
export { pointInHitArea, screenToScene } from './hit-area.js';

export { createInteractionState, evaluateCondition, applyInteraction, isObjectVisible } from './interaction-runtime.js';

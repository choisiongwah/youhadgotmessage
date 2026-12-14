export function applyDayNightOverlay(overlay, state, depth) {
  overlay.setFillStyle(0x101827, 1);
  overlay.setAlpha(state === 'night' ? 0.34 : 0);
  overlay.setDepth(depth);
}

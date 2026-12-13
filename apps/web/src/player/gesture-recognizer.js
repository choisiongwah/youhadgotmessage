const DEFAULTS = { shake: 17, tiltDegrees: 32, flipDegrees: 150, rotateDegrees: 82 };
export function createGestureRecognizer({ thresholds = {}, cooldownMs = 1200, smoothing = 0.25, onGesture = () => {}, now = () => Date.now() } = {}) {
  const limits = { ...DEFAULTS, ...thresholds };
  const lastTriggered = new Map();
  let previousMotion = null, smoothedMotion = null;
  function emit(type) {
    const time = now();
    if (time - (lastTriggered.get(type) ?? -Infinity) < cooldownMs) return false;
    lastTriggered.set(type, time); onGesture(type); return true;
  }
  return {
    pushMotion({ x = 0, y = 0, z = 0 } = {}) {
      const current = { x, y, z };
      if (!smoothedMotion) smoothedMotion = current;
      else smoothedMotion = {
        x: smoothedMotion.x + smoothing * (x - smoothedMotion.x),
        y: smoothedMotion.y + smoothing * (y - smoothedMotion.y),
        z: smoothedMotion.z + smoothing * (z - smoothedMotion.z),
      };
      if (!previousMotion) { previousMotion = smoothedMotion; return false; }
      const delta = Math.hypot(smoothedMotion.x - previousMotion.x, smoothedMotion.y - previousMotion.y, smoothedMotion.z - previousMotion.z);
      previousMotion = smoothedMotion;
      return delta >= limits.shake ? emit('shake') : false;
    },
    pushOrientation({ beta = 0, gamma = 0 } = {}) {
      if (Math.abs(beta) >= limits.flipDegrees) return emit('flip');
      if (Math.abs(gamma) >= limits.rotateDegrees) return emit('rotate');
      if (gamma <= -limits.tiltDegrees) return emit('tilt_left');
      if (gamma >= limits.tiltDegrees) return emit('tilt_right');
      if (beta <= -limits.tiltDegrees) return emit('tilt_forward');
      if (beta >= limits.tiltDegrees) return emit('tilt_backward');
      return false;
    },
    reset() { previousMotion = null; smoothedMotion = null; lastTriggered.clear(); },
  };
}

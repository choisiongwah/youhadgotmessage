import { createGestureRecognizer } from './gesture-recognizer.js';
export function createDeviceInputManager({ pageConfig, onGesture, windowObject = window, onStatus = () => {} }) {
  const gestureConfig = pageConfig?.deviceGestures;
  const mappings = gestureConfig?.mappings ?? {};
  const enabled = gestureConfig?.enabled === true && Object.keys(mappings).length > 0;
  const configured = new Set(Object.keys(mappings));
  let started = false, motionActive = false, orientationActive = false;
  const needsMotion = configured.has('shake');
  const needsOrientation = [...configured].some((type) => type !== 'shake');
  const recognizer = createGestureRecognizer({
    thresholds: gestureConfig?.thresholds, cooldownMs: gestureConfig?.cooldownMs,
    onGesture(type) { if (enabled && configured.has(type)) onGesture?.(type, mappings[type]); },
  });
  function handleMotion(event) {
    const value = event.accelerationIncludingGravity ?? event.acceleration;
    if (value) recognizer.pushMotion(value);
  }
  function handleOrientation(event) {
    if (Number.isFinite(event.beta) && Number.isFinite(event.gamma)) recognizer.pushOrientation({ beta: event.beta, gamma: event.gamma });
  }
  async function requestAndStart() {
    if (!enabled) { onStatus('Motion controls are not configured for this page.'); return false; }
    if (started) return true;
    try {
      const requests = [];
      if (needsMotion && typeof windowObject.DeviceMotionEvent?.requestPermission === 'function') requests.push(windowObject.DeviceMotionEvent.requestPermission());
      if (needsOrientation && typeof windowObject.DeviceOrientationEvent?.requestPermission === 'function') requests.push(windowObject.DeviceOrientationEvent.requestPermission());
      const permissions = await Promise.all(requests);
      if (permissions.some((permission) => permission !== 'granted')) {
        onStatus('Motion permission was not granted. You can still play using touch.'); return false;
      }
      if (needsMotion && 'DeviceMotionEvent' in windowObject) {
        windowObject.addEventListener('devicemotion', handleMotion, { passive: true }); motionActive = true;
      }
      if (needsOrientation && 'DeviceOrientationEvent' in windowObject) {
        windowObject.addEventListener('deviceorientation', handleOrientation, { passive: true }); orientationActive = true;
      }
      started = motionActive || orientationActive;
      onStatus(started ? 'Motion controls enabled.' : 'Motion sensors are unavailable. Touch controls remain available.');
      return started;
    } catch {
      onStatus('Motion access is unavailable. You can still play using touch.'); return false;
    }
  }
  function stop() {
    if (motionActive) windowObject.removeEventListener('devicemotion', handleMotion);
    if (orientationActive) windowObject.removeEventListener('deviceorientation', handleOrientation);
    motionActive = false; orientationActive = false; started = false; recognizer.reset();
  }
  return Object.freeze({ enabled, requestAndStart, stop });
}

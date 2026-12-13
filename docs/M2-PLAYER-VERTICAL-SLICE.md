# M2 — Player Vertical Slice

## Scope delivered
- Responsive portrait-first Phaser 3 player.
- Bundled single-image demonstration page, "The Cosy Room".
- Object checklist with found-state feedback and completion overlay.
- Rectangle, ellipse and polygon hit areas in scene coordinates.
- Camera fit, zoom controls, pinch zoom and one-finger pan.
- Optional page-configured device gestures through a shared Device Input Manager.
- Sensor permissions are requested only from an explicit user action when a page has enabled gesture mappings.
- Touch play remains available when sensor APIs or permissions are unavailable.
- Unit tests for hit geometry, camera coordinate conversion and gesture recognition.

## Demo fixture
The player can now load the published demo game and its page from the API. Anonymous session IDs are stored locally, progress is persisted per page, and the player restores found targets when resumed. M3 adds the first persistence/API slice; multi-page authoring and API route integration tests remain in progress. M6 introduces immutable published snapshots and public published-game delivery.

## Run locally
From the repository root:

~~~sh
pnpm install
pnpm dev
~~~

Open the Vite URL shown in the terminal.

## Gesture configuration
Gestures are opt-in per page. Example:

~~~js
deviceGestures: {
  enabled: true,
  cooldownMs: 1200,
  thresholds: { shake: 17, tiltDegrees: 32, flipDegrees: 150, rotateDegrees: 82 },
  mappings: {
    shake: { type: 'hint', targetId: 'target-id' },
    tilt_left: { type: 'hint', targetId: 'another-target-id' }
  }
}
~~~

The bundled demo enables two opt-in mappings: shake briefly highlights the apple, and tilt-left highlights the umbrella. The player displays an Enable motion controls button; no sensor permission or event listener is requested until the player taps it. The current player supports hint mappings that briefly highlight configured targets. Gesture thresholds are unit tested with simulated sensor readings. Real-device sensor behavior still requires manual Android/iOS validation.

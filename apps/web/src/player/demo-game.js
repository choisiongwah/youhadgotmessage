export const demoGame = {
  id: 'demo-hidden-room', title: 'The Cosy Room',
  page: {
    id: 'cosy-room', title: 'A Little Search',
    scene: { mode: 'single-image', asset: '/assets/cozy-room.svg', width: 960, height: 1280 },
    targets: [
      { id: 'apple', name: 'Red apple', required: true, hitArea: { type: 'ellipse', x: 258, y: 490, radiusX: 34, radiusY: 38 } },
      { id: 'umbrella', name: 'Blue umbrella', required: true, hitArea: { type: 'polygon', points: [{ x: 706, y: 365 }, { x: 780, y: 365 }, { x: 808, y: 500 }, { x: 681, y: 500 }] } },
      { id: 'key', name: 'Golden key', required: true, hitArea: { type: 'rectangle', x: 716, y: 1050, width: 92, height: 64 } },
      { id: 'cup', name: 'Green cup', required: true, hitArea: { type: 'ellipse', x: 493, y: 825, radiusX: 43, radiusY: 38 } },
      { id: 'star', name: 'Tiny star', required: true, hitArea: { type: 'polygon', points: [{ x: 160, y: 205 }, { x: 174, y: 235 }, { x: 207, y: 240 }, { x: 183, y: 263 }, { x: 190, y: 296 }, { x: 160, y: 280 }, { x: 131, y: 296 }, { x: 138, y: 263 }, { x: 113, y: 240 }, { x: 146, y: 235 }] } },
    ],
    deviceGestures: { enabled: true, cooldownMs: 1200, thresholds: { shake: 17, tiltDegrees: 32, flipDegrees: 150, rotateDegrees: 82 }, mappings: { shake: { type: 'hint', targetId: 'apple' }, tilt_left: { type: 'hint', targetId: 'umbrella' } } },
    completion: { heading: 'Wonderful searching!', message: 'You found every hidden object in the room.', buttonLabel: 'Next', action: { type: 'complete_game' } },
  },
};

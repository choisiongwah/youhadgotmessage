import Phaser from 'phaser';
import { PlayerScene } from './player-scene.js';
export function createPlayerGame({ parent, page, foundTargetIds = [], interactionStates = {}, onFound, onMiss, onReady, onInteraction }) {
  return new Phaser.Game({
    type: Phaser.AUTO, parent, backgroundColor: '#e8dfce', input: { activePointers: 2 },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 960, parent },
    render: { antialias: true, pixelArt: false, roundPixels: true },
    scene: [new PlayerScene({ page, foundTargetIds, interactionStates, onFound, onMiss, onReady, onInteraction })],
  });
}

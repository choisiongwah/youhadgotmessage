import './styles.css';
import { demoGame } from './player/demo-game.js';
import { createPlayerGame } from './player/create-game.js';
import { createDeviceInputManager } from './player/device-input-manager.js';
import { renderPlayerShell } from './player/player-ui.js';

const root = document.querySelector('#app');
if (root) {
  const ui = renderPlayerShell(root, demoGame);
  let scene = null;
  const game = createPlayerGame({
    parent: 'game-canvas',
    page: demoGame.page,
    onFound: (target) => ui.onFound(target),
    onMiss: () => ui.onMiss(),
    onReady: (instance) => { scene = instance; ui.setScene(instance); },
  });

  const deviceInput = createDeviceInputManager({
    pageConfig: demoGame.page,
    onGesture: (_gesture, action) => {
      if (action?.type === 'hint' && action.targetId) scene?.highlightTarget(action.targetId);
    },
    onStatus: (message) => ui.setStatus(message),
  });

  if (deviceInput.enabled) {
    const button = document.createElement('button');
    button.className = 'motion-button';
    button.textContent = 'Enable motion controls';
    button.addEventListener('click', () => deviceInput.requestAndStart());
    root.querySelector('.scene-tools').append(button);
  }

  window.addEventListener('pagehide', () => {
    deviceInput.stop();
    game.destroy(true);
  }, { once: true });
}

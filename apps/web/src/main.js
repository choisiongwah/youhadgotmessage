import './styles.css';
import { demoGame } from './player/demo-game.js';
import { createPlayerGame } from './player/create-game.js';
import { createDeviceInputManager } from './player/device-input-manager.js';
import { renderPlayerShell } from './player/player-ui.js';

const root = document.querySelector('#app');
const SESSION_KEY = 'yhm:demo-hidden-room:session';
const interactionKey = (pageId) => 'yhm:demo-hidden-room:interactions:' + pageId;

async function requestJson(url, options) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? 'Request failed');
  return response.json();
}

async function bootstrap() {
  if (!root) return;
  let game = demoGame;
  let session = null;
  let page = demoGame.page;
  let foundTargetIds = [];

  try {
    game = await requestJson('/api/games/demo-hidden-room');
    let sessionId = localStorage.getItem(SESSION_KEY);
    if (sessionId) {
      try { session = await requestJson('/api/player/sessions/' + encodeURIComponent(sessionId)); }
      catch { localStorage.removeItem(SESSION_KEY); }
    }
    if (!session) {
      session = await requestJson('/api/player/sessions', {
        method: 'POST', body: JSON.stringify({ gameId: game.id }),
      });
      localStorage.setItem(SESSION_KEY, session.id);
    }
    page = game.pages.find((item) => item.id === session.current_page_id) ?? game.pages.find((item) => item.id === game.start_page_id);
    foundTargetIds = session.progress.find((item) => item.pageId === page.id)?.foundTargetIds ?? [];
  } catch (error) {
    console.warn('Player API unavailable; starting bundled demo without saved progress.', error);
    game = demoGame;
    page = demoGame.page;
  }

  const pageGame = { ...game, page };
  let interactionStates = {};
  try { interactionStates = JSON.parse(localStorage.getItem(interactionKey(page.id)) ?? '{}'); } catch { localStorage.removeItem(interactionKey(page.id)); }
  const ui = renderPlayerShell(root, pageGame, {
    initialFoundIds: foundTargetIds,
    onInteractionState: (states) => localStorage.setItem(interactionKey(page.id), JSON.stringify(states)),
    onProgress: (ids, completed) => {
      if (!session) return;
      return requestJson('/api/player/sessions/' + encodeURIComponent(session.id) + '/progress', {
        method: 'PUT',
        body: JSON.stringify({ pageId: page.id, foundTargetIds: ids, completed }),
      });
    },
    onNext: async () => {
      if (!session) return { completed: true };
      return requestJson('/api/player/sessions/' + encodeURIComponent(session.id) + '/advance', { method: 'POST' });
    },
  });

  let scene = null;
  const gameInstance = createPlayerGame({
    parent: 'game-canvas',
    page,
    foundTargetIds,
    interactionStates,
    onFound: (target) => ui.onFound(target),
    onMiss: () => ui.onMiss(),
    onReady: (instance) => { scene = instance; ui.setScene(instance); },
    onInteraction: (event, instance) => ui.onInteraction(event, instance),
  });

  const deviceInput = createDeviceInputManager({
    pageConfig: page,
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
    gameInstance.destroy(true);
  }, { once: true });
}

bootstrap().catch((error) => {
  console.error(error);
  if (root) root.textContent = 'Unable to load this game right now. Please refresh to try again.';
});

import './styles.css';
import { createPlayerGame } from './player/create-game.js';
import { renderPlayerShell } from './player/player-ui.js';

const root = document.querySelector('#app');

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
  let gameId = new URLSearchParams(window.location.search).get('gameId');
  if (!gameId) {
    try {
      gameId = (await requestJson('/api/games/default')).gameId;
      const url = new URL(window.location.href);url.searchParams.set('gameId',gameId);history.replaceState(null,'',url);
    } catch {
      root.innerHTML = '<section class="admin-login"><div class="admin-brand">YHM <span>STUDIO</span></div><h1>No default game available</h1><p>Set DEFAULT_GAME_ID to a published game, or publish a game before opening the player.</p><a class="admin-primary" href="/admin.html">Open editor</a></section>';
      return;
    }
  }

  try {
    const game = await requestJson('/api/games/' + encodeURIComponent(gameId));
    const sessionKey = 'yhm:' + game.id + ':session';
    let session = null;
    let sessionId = localStorage.getItem(sessionKey);
    if (sessionId) {
      try { session = await requestJson('/api/player/sessions/' + encodeURIComponent(sessionId)); }
      catch { localStorage.removeItem(sessionKey); }
    }
    if (!session) {
      session = await requestJson('/api/player/sessions', {
        method: 'POST', body: JSON.stringify({ gameId: game.id }),
      });
      localStorage.setItem(sessionKey, session.id);
    }
    const page = game.pages.find(item => item.id === session.current_page_id) ?? game.pages.find(item => item.id === game.start_page_id);
    if (!page) throw new Error('This game has no playable page.');
    const foundTargetIds = session.progress.find(item => item.pageId === page.id)?.foundTargetIds ?? [];
    const interactionKey = 'yhm:' + game.id + ':interactions:' + page.id;
    let interactionStates = {};
    try { interactionStates = JSON.parse(localStorage.getItem(interactionKey) ?? '{}'); } catch { localStorage.removeItem(interactionKey); }

    const ui = renderPlayerShell(root, { ...game, page }, {
      initialFoundIds: foundTargetIds,
      onInteractionState: states => localStorage.setItem(interactionKey, JSON.stringify(states)),
      onProgress: (ids, completed) => requestJson('/api/player/sessions/' + encodeURIComponent(session.id) + '/progress', {
        method: 'PUT', body: JSON.stringify({ pageId: page.id, foundTargetIds: ids, completed }),
      }),
      onNext: () => requestJson('/api/player/sessions/' + encodeURIComponent(session.id) + '/advance', { method: 'POST' }),
      onReplay: async () => {
        localStorage.removeItem(interactionKey);
        const fresh = await requestJson('/api/player/sessions', {
          method: 'POST', body: JSON.stringify({ gameId: game.id }),
        });
        localStorage.setItem(sessionKey, fresh.id);
      },
    });

    const gameInstance = createPlayerGame({
      parent: 'game-canvas', page, foundTargetIds, interactionStates,
      onFound: target => ui.onFound(target), onMiss: () => ui.onMiss(),
      onReady: instance => ui.setScene(instance),
      onInteraction: (event, instance) => ui.onInteraction(event, instance),
    });
    window.addEventListener('pagehide', () => gameInstance.destroy(true), { once: true });
  } catch (error) {
    root.innerHTML = '<section class="admin-login"><div class="admin-brand">YHM <span>STUDIO</span></div><h1>Game unavailable</h1><p>' + escapeHtml(error.message) + '</p><a class="admin-primary" href="/admin.html">Open editor</a></section>';
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

bootstrap().catch(error => {
  console.error(error);
  if (root) root.textContent = 'Unable to load this game right now. Please refresh to try again.';
});

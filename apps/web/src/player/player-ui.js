export function renderPlayerShell(root, game, options = {}) {
  root.innerHTML = `
    <div class="player">
      <header class="topbar">
        <div class="brand-mark" aria-hidden="true">Y</div>
        <div class="brand-copy"><span class="eyebrow">A hidden-object adventure</span><h1>${escapeHtml(game.title)}</h1></div>
        <span class="level-pill">PAGE ${String((game.pages ?? []).findIndex((item) => item.id === game.page.id) + 1 || 1).padStart(2, '0')}</span>
      </header>
      <section class="intro"><p class="eyebrow">Look closely</p><h2>Find the little things</h2><p>Find all ${game.page.targets.filter((target) => target.required !== false).length} hidden objects on this page.</p></section>
      <section class="target-panel" aria-label="Objects to find">
        <div class="target-heading"><strong>Find these</strong><span id="progress-label">0 of 5 found</span></div>
        <div id="target-list" class="target-list"></div>
      </section>
      <section class="scene-section" aria-label="Hidden object scene">
        <div class="scene-frame"><div id="game-canvas"></div>
          <div id="completion" class="completion hidden" role="dialog" aria-modal="true" aria-labelledby="completion-title">
            <div class="completion-card"><span class="completion-sparkle">✦</span><p class="eyebrow">Page complete</p><h2 id="completion-title">${escapeHtml(game.page.completion.heading)}</h2><p>${escapeHtml(game.page.completion.message)}</p><button id="next-button" class="primary-button">${escapeHtml(game.page.completion.buttonLabel)}</button></div>
          </div>
        </div>
        <div class="scene-tools"><span id="scene-status" class="scene-status" role="status" aria-live="polite">Tap an object when you spot it.</span>
          <div class="zoom-tools"><button id="zoom-out" aria-label="Zoom out">−</button><button id="reset-view" aria-label="Reset view">Fit</button><button id="zoom-in" aria-label="Zoom in">+</button></div>
        </div>
      </section>
      <footer class="player-footer"><span>Take your time. There is no timer.</span><span>Made for curious eyes</span></footer>
      <div id="finish-screen" class="finish-screen hidden" role="dialog" aria-modal="true"><div class="finish-card"><span class="completion-sparkle">✦</span><p class="eyebrow">Adventure complete</p><h2>You found everything!</h2><p>Every little detail has been discovered. Well done.</p><button id="play-again" class="primary-button">Play again</button></div></div>
    </div>`;

  const list = root.querySelector('#target-list');
  const status = root.querySelector('#scene-status');
  const progress = root.querySelector('#progress-label');
  const completion = root.querySelector('#completion');
  const finish = root.querySelector('#finish-screen');
  const targets = game.page.targets.filter((target) => target.required !== false);
  const found = new Set(options.initialFoundIds ?? []);
  let scene = null;
  let progressSavePromise = Promise.resolve();

  list.innerHTML = targets.map((target) =>
    '<div class="target-chip" data-target="' + escapeHtml(target.id) + '"><span class="target-dot"></span><span>' + escapeHtml(target.name) + '</span></div>'
  ).join('');

  function updateProgress() {
    progress.textContent = found.size + ' of ' + targets.length + ' found';
    for (const chip of list.querySelectorAll('.target-chip')) chip.classList.toggle('found', found.has(chip.dataset.target));
  }

  updateProgress();
  if (found.size === targets.length && targets.length > 0) completion.classList.remove('hidden');

  root.querySelector('#zoom-in').addEventListener('click', () => scene?.zoomBy(1.2));
  root.querySelector('#zoom-out').addEventListener('click', () => scene?.zoomBy(1 / 1.2));
  root.querySelector('#reset-view').addEventListener('click', () => scene?.resetView());
  root.querySelector('#next-button').addEventListener('click', async () => {
    const button = root.querySelector('#next-button');
    button.disabled = true;
    try {
      await progressSavePromise;
      const result = await options.onNext?.();
      if (result && !result.completed) {
        window.location.reload();
        return;
      }
      completion.classList.add('hidden');
      finish.classList.remove('hidden');
    } catch (error) {
      status.textContent = 'Could not continue. Please try again.';
      button.disabled = false;
    }
  });
  root.querySelector('#play-again').addEventListener('click', () => window.location.reload());

  return {
    setScene(value) { scene = value; },
    onFound(target) {
      found.add(target.id);
      updateProgress();
      status.textContent = 'Found: ' + target.name + '!';
      status.classList.remove('miss');
      status.classList.add('success');
      const completed = found.size === targets.length;
      progressSavePromise = Promise.resolve(options.onProgress?.([...found], completed)).catch(() => {
        status.textContent = 'Progress could not be saved. Check your connection.';
        throw error;
      });
      if (completed) completion.classList.remove('hidden');
    },
    onMiss() {
      status.textContent = 'Not quite. Keep looking!';
      status.classList.remove('success');
      status.classList.add('miss');
    },
    setStatus(message) { status.textContent = message; },
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

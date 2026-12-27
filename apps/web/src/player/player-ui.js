export function renderPlayerShell(root, game, options = {}) {
  const requiredTargets = game.page.targets.filter(target => target.required !== false && !target.interaction);
  root.innerHTML = `
    <div class="player">
      <header class="topbar">
        <div class="brand-mark" aria-hidden="true">Y</div>
        <div class="brand-copy"><span class="eyebrow">A hidden-object adventure</span><h1>${escapeHtml(game.title)}</h1></div>
        <span class="level-pill">PAGE ${String((game.pages ?? []).findIndex(item => item.id === game.page.id) + 1 || 1).padStart(2, '0')}</span>
      </header>
      <section class="intro"><p class="eyebrow">Look closely</p><h2>Find the little things</h2><p>Find all ${requiredTargets.length} hidden objects on this page.</p></section>
      <section class="target-panel" aria-label="Objects to find">
        <div class="target-heading"><strong>Find these</strong><span id="progress-label">0 of ${requiredTargets.length} found</span><button id="toggle-target-list" class="target-list-toggle" type="button" aria-expanded="true" aria-controls="target-list" aria-label="Collapse object list"><span aria-hidden="true">⌃</span></button></div>
        <div id="target-list" class="target-list"></div>
      </section>
      <section class="scene-section" aria-label="Hidden object scene">
        <div class="scene-frame"><div id="game-canvas"></div>
          <div id="completion" class="completion hidden" role="dialog" aria-modal="true" aria-labelledby="completion-title">
            <div class="completion-card"><span class="completion-sparkle">✦</span><p class="eyebrow">Page complete</p><h2 id="completion-title">${escapeHtml(game.page.completion.heading)}</h2><p>${escapeHtml(game.page.completion.message)}</p><button id="next-button" class="primary-button">${escapeHtml(game.page.completion.buttonLabel)}</button></div>
          </div>
        </div>
        <div class="scene-tools"><span id="scene-status" class="scene-status" role="status" aria-live="polite">Tap an object when you spot it.</span>
          <div class="player-actions"><div class="zoom-tools"><button id="zoom-out" aria-label="Zoom out">−</button><button id="reset-view" aria-label="Reset view">Fit</button><button id="zoom-in" aria-label="Zoom in">+</button></div><button id="replay-button" class="replay-button" type="button">↻ Replay</button></div>
        </div>
      </section>
      <footer class="player-footer"><span>Take your time. There is no timer.</span><span>Made for curious eyes</span></footer>
      <div id="interaction-dialog" class="interaction-dialog hidden" role="dialog" aria-modal="true"><div class="interaction-card"><button id="interaction-close" class="interaction-close" aria-label="Close">×</button><div id="interaction-content"></div></div></div>
      <div id="finish-screen" class="finish-screen hidden" role="dialog" aria-modal="true"><div class="finish-card"><span class="completion-sparkle">✦</span><p class="eyebrow">Adventure complete</p><h2>You found everything!</h2><p>Every little detail has been discovered. Well done.</p><button id="play-again" class="primary-button">Play again</button></div></div>
    </div>`;

  const list = root.querySelector('#target-list');
  const status = root.querySelector('#scene-status');
  const progress = root.querySelector('#progress-label');
  const completion = root.querySelector('#completion');
  const finish = root.querySelector('#finish-screen');
  const requiredIds = new Set(requiredTargets.map(target => target.id));
  const found = new Set((options.initialFoundIds ?? []).filter(id => requiredIds.has(id)));
  let scene = null;
  let progressSavePromise = Promise.resolve();
  const dialog = root.querySelector('#interaction-dialog');
  root.querySelector('#interaction-close').addEventListener('click', () => dialog.classList.add('hidden'));

  list.innerHTML = requiredTargets.map(target => {
    const bounds = thumbnailBounds(target.hitArea);
    const scale = Math.min(38 / Math.max(1, bounds.width), 38 / Math.max(1, bounds.height));
    const pageScene = game.page.scene;
    const layer = pageScene.layers?.find(item => item.id === target.layerId);
    const thumbnail = layer?.asset
      ? '<img class="target-thumb" src="' + escapeHtml(layer.asset) + '" alt="">'
      : '<span class="target-thumb" style="' + (pageScene.asset ? 'background-image:url(' + escapeHtml(pageScene.asset) + ');background-size:' + (pageScene.width * scale) + 'px ' + (pageScene.height * scale) + 'px;background-position:' + (22 - bounds.centerX * scale) + 'px ' + (22 - bounds.centerY * scale) + 'px' : '') + '" aria-hidden="true"></span>';
    return '<div class="target-chip" data-target="' + escapeHtml(target.id) + '" data-name="' + escapeHtml(target.name) + '" role="img" aria-label="' + escapeHtml(target.name) + ' to find">' + thumbnail + '</div>';
  }).join('');

  function updateProgress() {
    progress.textContent = found.size + ' of ' + requiredTargets.length + ' found';
    for (const chip of list.querySelectorAll('.target-chip')) {
      const isFound = found.has(chip.dataset.target);
      chip.classList.toggle('found', isFound);
      chip.setAttribute('aria-label', chip.dataset.name + (isFound ? ' found' : ' to find'));
    }
  }

  const targetPanel=root.querySelector('.target-panel'),toggleTargetList=root.querySelector('#toggle-target-list');
  toggleTargetList.addEventListener('click',()=>{
    const collapsed=targetPanel.classList.toggle('is-collapsed');
    toggleTargetList.setAttribute('aria-expanded',String(!collapsed));
    toggleTargetList.setAttribute('aria-label',collapsed?'Expand object list':'Collapse object list');
    toggleTargetList.querySelector('span').textContent=collapsed?'⌄':'⌃';
    list.setAttribute('aria-hidden',String(collapsed));
    root.querySelector('.player').classList.toggle('target-list-collapsed',collapsed);
  });

  updateProgress();
  if (found.size === requiredTargets.length) {
    completion.classList.remove('hidden');
    if (requiredTargets.length === 0 && options.onProgress) {
      progressSavePromise = Promise.resolve(options.onProgress([], true)).catch(() => {
        status.textContent = 'Progress could not be saved. Check your connection.';
        throw new Error('Progress save failed');
      });
    }
  }
  root.querySelector('#zoom-in').addEventListener('click', () => scene?.zoomBy(1.2));
  root.querySelector('#zoom-out').addEventListener('click', () => scene?.zoomBy(1 / 1.2));
  root.querySelector('#reset-view').addEventListener('click', () => scene?.resetView());

  const replay = async () => {
    const button = root.querySelector('#replay-button');
    button.disabled = true;
    try {
      await progressSavePromise;
      await options.onReplay?.();
      window.location.reload();
    } catch (error) {
      status.textContent = 'Could not restart. Please try again.';
      button.disabled = false;
    }
  };
  root.querySelector('#replay-button').addEventListener('click', replay);
  root.querySelector('#play-again').addEventListener('click', replay);

  root.querySelector('#next-button').addEventListener('click', async () => {
    const button = root.querySelector('#next-button');
    button.disabled = true;
    try {
      await progressSavePromise;
      const result = await options.onNext?.();
      if (result && !result.completed) { window.location.reload(); return; }
      completion.classList.add('hidden');
      finish.classList.remove('hidden');
    } catch {
      status.textContent = 'Could not continue. Please try again.';
      button.disabled = false;
    }
  });

  return {
    setScene(value) { scene = value; },
    onFound(target) {
      found.add(target.id);
      scene?.hideFoundTarget(target.id);
      updateProgress();
      status.textContent = 'Found: ' + target.name + '!';
      status.classList.remove('miss');
      status.classList.add('success');
      const completed = found.size === requiredTargets.length;
      progressSavePromise = Promise.resolve(options.onProgress?.([...found], completed)).catch(() => {
        status.textContent = 'Progress could not be saved. Check your connection.';
        throw new Error('Progress save failed');
      });
      if (completed) completion.classList.remove('hidden');
    },
    onMiss() {
      status.textContent = 'Not quite. Keep looking!';
      status.classList.remove('success');
      status.classList.add('miss');
    },
    setStatus(message) { status.textContent = message; },
    onInteraction(event, sceneInstance) {
      const content = root.querySelector('#interaction-content');
      if (event.type === 'inspect') {
        content.innerHTML = '<p class="eyebrow">A closer look</p><h2>' + escapeHtml(event.modal.title ?? '') + '</h2><p>' + escapeHtml(event.modal.body ?? '') + '</p>';
        dialog.classList.remove('hidden');
      } else if (event.type === 'password') {
        content.innerHTML = '<p class="eyebrow">Locked</p><h2>' + escapeHtml(event.target.name) + '</h2><p>Enter the code to unlock it.</p><form id="safe-form"><input name="code" inputmode="numeric" autocomplete="off" aria-label="Passcode" required><button class="primary-button">Unlock</button><p id="safe-error" role="status"></p></form>';
        dialog.classList.remove('hidden');
        content.querySelector('#safe-form').addEventListener('submit', eventSubmit => {
          eventSubmit.preventDefault();
          const ok = sceneInstance.submitPassword(event.target.id, new FormData(eventSubmit.currentTarget).get('code'));
          if (!ok) content.querySelector('#safe-error').textContent = event.password.failureMessage ?? 'Incorrect code.';
        });
      } else if (event.type === 'blocked') status.textContent = event.message;
      else if (event.type === 'changed') { status.textContent = event.target.name + ' changed.'; options.onInteractionState?.({ ...sceneInstance.interactionStates }); }
      else if (event.type === 'erase-complete') { status.textContent = event.layer.name + ' cleared.'; options.onInteractionState?.({ ...sceneInstance.interactionStates }); }
      else if (event.type === 'drag-moved') options.onInteractionState?.({ ...sceneInstance.interactionStates });
      else if (event.type === 'password-success') { status.textContent = 'Unlocked!'; dialog.classList.add('hidden'); options.onInteractionState?.({ ...sceneInstance.interactionStates }); }
    },
  };
}

function thumbnailBounds(area) {
  if (area.type === 'rectangle') return { width: area.width, height: area.height, centerX: area.x + area.width / 2, centerY: area.y + area.height / 2 };
  if (area.type === 'ellipse') return { width: area.radiusX * 2, height: area.radiusY * 2, centerX: area.x, centerY: area.y };
  const xs = area.points.map(point => point.x), ys = area.points.map(point => point.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  return { width: right - left, height: bottom - top, centerX: (left + right) / 2, centerY: (top + bottom) / 2 };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

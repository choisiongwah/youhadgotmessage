const initialDraft = {
  id: 'starter-game', title: 'My Hidden Object Game', startPageId: 'page-1',
  pages: [{ id: 'page-1', title: 'First page', scene: { mode: 'single-image', asset: '', width: 720, height: 960 }, targets: [],
    completion: { heading: 'Wonderful searching!', message: 'You found every hidden object.', buttonLabel: 'Next', action: { type: 'complete_game' } } }],
};

export function createEditorRepository(db) {
  const get = db.prepare('SELECT id, title, config_json, updated_at FROM editor_drafts WHERE id = ?');
  const save = db.prepare(`INSERT INTO editor_drafts (id, title, config_json, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title, config_json=excluded.config_json, updated_at=CURRENT_TIMESTAMP`);
  if (!get.get(initialDraft.id)) save.run(initialDraft.id, initialDraft.title, JSON.stringify(initialDraft));
  function getDemoDraft() {
    const game = db.prepare('SELECT id,title,start_page_id FROM games WHERE id=?').get('demo-hidden-room');
    if (!game) return null;
    const pages = db.prepare('SELECT page_json FROM game_pages WHERE game_id=? ORDER BY display_order').all(game.id).map(row => JSON.parse(row.page_json));
    return { id: game.id, title: game.title, startPageId: game.start_page_id, pages };
  }
  return {
    listGames() {
      const starter = get.get(initialDraft.id);
      const demo = db.prepare('SELECT id,title FROM games WHERE id=?').get('demo-hidden-room');
      return [
        { id: 'starter-game', title: starter?.title ?? initialDraft.title, kind: 'Draft', status: 'Unpublished' },
        ...(demo ? [{ id: demo.id, title: demo.title, kind: 'Demo game', status: 'Playable' }] : []),
      ];
    },
    getDraft(id = 'starter-game') {
      if (id === 'demo-hidden-room') return getDemoDraft();
      const row = get.get(id);
      return row ? { ...JSON.parse(row.config_json), updatedAt: row.updated_at } : null;
    },
    saveDraft(config) {
      if (config.id === 'demo-hidden-room') {
        const current = getDemoDraft();
        if (!current) throw new Error('Demo game not found.');
        const update = db.transaction(() => {
          db.prepare('UPDATE games SET title=?, start_page_id=? WHERE id=?').run(config.title, config.startPageId, config.id);
          for (let i=0;i<config.pages.length;i++) {
            const page=config.pages[i];
            db.prepare('UPDATE game_pages SET page_json=?, display_order=? WHERE id=? AND game_id=?')
              .run(JSON.stringify(page), i+1, page.id, config.id);
          }
        });
        update();
        return this.getDraft(config.id);
      }
      save.run(config.id, config.title, JSON.stringify(config));
      return this.getDraft(config.id);
    },
  };
}

export function validateEditorDraft(config) {
  const errors = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) return ['Draft must be an object.'];
  if (!['starter-game', 'demo-hidden-room'].includes(config.id)) errors.push('Game ID is invalid.');
  if (typeof config.title !== 'string' || !config.title.trim()) errors.push('Game title is required.');
  if (!Array.isArray(config.pages) || config.pages.length === 0) errors.push('At least one page is required.');
  const pageIds = new Set();
  for (const page of config.pages ?? []) {
    if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(page.id ?? '') || pageIds.has(page.id)) errors.push('Each page needs a unique stable ID.');
    pageIds.add(page.id);
    if (!Number.isFinite(page.scene?.width) || !Number.isFinite(page.scene?.height) || page.scene.width < 1 || page.scene.height < 1) errors.push('Scene dimensions must be positive.');
    if (!page.scene?.asset) errors.push('Upload a background image before saving.');
    if (!Array.isArray(page.targets)) errors.push('Targets must be a list.');
    for (const layer of page.scene?.layers ?? []) {
      if (!layer.id || !layer.asset) errors.push('Each scene layer needs an ID and asset.');
      if (!Number.isFinite(layer.x ?? 0) || !Number.isFinite(layer.y ?? 0) || !Number.isFinite(layer.depth ?? 0)) errors.push('Scene layer position and depth must be numeric.');
      if (layer.animation && (!(layer.animation.frameWidth > 0) || !(layer.animation.frameHeight > 0) || !(layer.animation.frameRate > 0))) errors.push('Spritesheet layers need positive frame width, height and frame rate.');
      for (const [interactionId, states] of Object.entries(layer.stateOverrides ?? {})) {
        if (!interactionId || !states || typeof states !== 'object' || Array.isArray(states)) errors.push('Layer state overrides must be grouped by interaction and state.');
        for (const [stateId, transform] of Object.entries(states ?? {})) {
          if (!stateId || !transform || typeof transform !== 'object' || Array.isArray(transform)) { errors.push('Layer state overrides need a state and transform object.'); continue; }
          for (const key of ['x','y','scaleX','scaleY','rotation','duration']) if (transform[key] !== undefined && !Number.isFinite(transform[key])) errors.push('Layer state transform '+key+' must be numeric.');
          if (transform.visible !== undefined && typeof transform.visible !== 'boolean') errors.push('Layer state visibility must be boolean.');
        }
      }
    }
    const targetIds = new Set();
    for (const target of page.targets ?? []) {
      if (!target.id || targetIds.has(target.id) || !target.name?.trim()) errors.push('Every target needs a unique ID and name.');
      targetIds.add(target.id);
      const interaction = target.interaction;
      if (interaction) {
        if (!['container','toggle','inspect','password'].includes(interaction.kind)) errors.push('Unsupported interaction type for '+target.name+'.');
        if (!interaction.id) errors.push('Interactive objects need a stable interaction ID.');
        if (['container','toggle'].includes(interaction.kind) && (!Array.isArray(interaction.states) || interaction.states.length !== 2)) errors.push('Toggle and container interactions need exactly two states.');
        if (interaction.transition && (!Number.isFinite(interaction.transition.duration) || interaction.transition.duration < 0)) errors.push('Interaction transition duration must be a non-negative number.');
        if (interaction.transition?.ease !== undefined && typeof interaction.transition.ease !== 'string') errors.push('Interaction transition easing must be a string.');
        if (interaction.kind==='inspect' && (!interaction.modal?.title || !interaction.modal?.body)) errors.push('Inspect interactions need a modal heading and message.');
        if (interaction.kind==='password' && !interaction.password?.expected) errors.push('Password interactions need an expected passcode.');
      }
      const area=target.hitArea;
      if (!area || !['rectangle','ellipse','polygon'].includes(area.type)) errors.push('Each target needs a supported hit area.');
      if (area?.type==='rectangle' && !(area.width>0 && area.height>0)) errors.push('Rectangle hit areas need positive dimensions.');
      if (area?.type==='ellipse' && !(area.radiusX>0 && area.radiusY>0)) errors.push('Ellipse hit areas need positive radii.');
      if (area?.type==='polygon' && (!Array.isArray(area.points) || area.points.length<3)) errors.push('Polygon hit areas need at least three points.');
    }
  }
  if (!pageIds.has(config.startPageId)) errors.push('Start page must reference an existing page.');
  if (config.id==='demo-hidden-room' && config.pages.length!==1) errors.push('The demo currently supports editing its existing page only.');
  return errors;
}

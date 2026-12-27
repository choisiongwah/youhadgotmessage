import { randomUUID } from 'node:crypto';

const initialDraft = {
  id: 'starter-game', title: 'My Hidden Object Game', startPageId: 'page-1',
  pages: [{ id: 'page-1', title: 'First page', scene: { mode: 'single-image', asset: '', width: 720, height: 960 }, targets: [],
    completion: { heading: 'Wonderful searching!', message: 'You found every hidden object.', buttonLabel: 'Next', action: { type: 'complete_game' } } }],
};

export function createEditorRepository(db) {
  const get = db.prepare('SELECT id, title, config_json, updated_at FROM editor_drafts WHERE id = ?');
  const getAll = db.prepare('SELECT id, title FROM editor_drafts ORDER BY updated_at DESC, id');
  const save = db.prepare(`INSERT INTO editor_drafts (id, title, config_json, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET title=excluded.title, config_json=excluded.config_json, updated_at=CURRENT_TIMESTAMP`);
  if (!get.get(initialDraft.id)) save.run(initialDraft.id, initialDraft.title, JSON.stringify(initialDraft));
  return {
    listGames() {
      return getAll.all().map(game => ({ id: game.id, title: game.title, kind: 'Draft', status: 'Unpublished' }));
    },
    getDraft(id = 'starter-game') {
      const row = get.get(id);
      return row ? { ...JSON.parse(row.config_json), updatedAt: row.updated_at } : null;
    },
    saveDraft(config) {
      save.run(config.id, config.title, JSON.stringify(config));
      return this.getDraft(config.id);
    },
    createGame(title) {
      const cleanTitle = String(title ?? '').trim();
      if (!cleanTitle || cleanTitle.length > 100) throw new Error('Game title must be between 1 and 100 characters.');
      const slug = cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'game';
      let id;
      do { id = 'game-' + slug + '-' + randomUUID().replaceAll('-', '').slice(0, 12); } while (get.get(id));
      const draft = structuredClone(initialDraft);
      draft.id = id;
      draft.title = cleanTitle;
      draft.startPageId = 'page-1';
      draft.pages[0].title = 'Page 1';
      save.run(id, cleanTitle, JSON.stringify(draft));
      return this.getDraft(id);
    },
  };
}

export function validateEditorDraft(config) {
  const errors = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) return ['Draft must be an object.'];
  if (typeof config.id !== 'string' || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(config.id)) errors.push('Game ID is invalid.');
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
      if (layer.draggable !== undefined && typeof layer.draggable !== 'boolean') errors.push('Scene object draggable must be true or false.');
      if (layer.restoreAfterFailedDrop !== undefined && typeof layer.restoreAfterFailedDrop !== 'boolean') errors.push('Restore after failed drop must be true or false.');
      if (layer.erasable !== undefined && layer.erasable !== false) {
        if (!layer.erasable || typeof layer.erasable !== 'object' || Array.isArray(layer.erasable)) errors.push('Erasable scene object settings must be an object.');
        else {
          if (layer.animation) errors.push('Animated scene objects cannot be erasable.');
          if (layer.erasable.brushSize !== undefined && (!Number.isFinite(layer.erasable.brushSize) || layer.erasable.brushSize < 4 || layer.erasable.brushSize > 256)) errors.push('Eraser brush size must be between 4 and 256.');
          if (layer.erasable.completion !== undefined && (!Number.isFinite(layer.erasable.completion) || layer.erasable.completion < 0.5 || layer.erasable.completion > 1)) errors.push('Erasable completion must be between 0.5 and 1.');
        }
      }
      if (!Number.isFinite(layer.x ?? 0) || !Number.isFinite(layer.y ?? 0) || !Number.isFinite(layer.depth ?? 0)) errors.push('Scene layer position and depth must be numeric.');
      if (layer.animation && (!(layer.animation.frameWidth > 0) || !(layer.animation.frameHeight > 0) || !(layer.animation.frameRate > 0) || !Number.isInteger(layer.animation.frameCount) || layer.animation.frameCount < 1)) errors.push('Spritesheet layers need positive frame dimensions and frame rate, and a positive whole frame count.');
      if (layer.animation?.loop !== undefined && typeof layer.animation.loop !== 'boolean') errors.push('Spritesheet loop must be true or false.');
      if (layer.animation?.frameOnFound !== undefined && (!Number.isInteger(layer.animation.frameOnFound) || layer.animation.frameOnFound < 0 || layer.animation.frameOnFound >= layer.animation.frameCount)) errors.push('Spritesheet frame after find must be within its frame count.');
      if (layer.animation?.triggerFrame !== undefined && (!Number.isInteger(layer.animation.triggerFrame) || layer.animation.triggerFrame < 0 || layer.animation.triggerFrame >= layer.animation.frameCount)) errors.push('Spritesheet toggle frame must be within its frame count.');
      if (layer.animation?.triggerTargetId && !page.targets?.some(target => target.id === layer.animation.triggerTargetId && (!target.interaction || target.interaction.kind === 'toggle'))) errors.push('Spritesheet trigger must reference a hidden object or toggle on the same page.');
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
      if(target.dropTarget){
        if(interaction)errors.push('Drop targets cannot also have another interaction.');
        if(target.required!==false)errors.push('Drop targets must be optional for page completion.');
        if(!Array.isArray(target.dropTarget.acceptsLayerIds)||target.dropTarget.acceptsLayerIds.some(id=>!page.scene?.layers?.some(layer=>layer.id===id&&layer.draggable)))errors.push('Drop targets must accept existing draggable scene objects.');
        if(typeof (target.dropTarget.initialState??'waiting')!=='string'||typeof (target.dropTarget.successState??'placed')!=='string'||(target.dropTarget.initialState??'waiting')===(target.dropTarget.successState??'placed'))errors.push('Drop targets need distinct initial and successful states.');
      }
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
  return errors;
}

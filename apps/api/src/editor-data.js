const initialDraft = {
  id: 'starter-game',
  title: 'My Hidden Object Game',
  startPageId: 'page-1',
  pages: [{
    id: 'page-1',
    title: 'First page',
    scene: { mode: 'single-image', asset: '', width: 720, height: 960 },
    targets: [],
    completion: { heading: 'Wonderful searching!', message: 'You found every hidden object.', buttonLabel: 'Next', action: { type: 'complete_game' } },
  }],
};

export function createEditorRepository(db) {
  const get = db.prepare('SELECT id, title, config_json, updated_at FROM editor_drafts WHERE id = ?');
  const save = db.prepare(`INSERT INTO editor_drafts (id, title, config_json, updated_at)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET title = excluded.title, config_json = excluded.config_json, updated_at = CURRENT_TIMESTAMP`);
  if (!get.get(initialDraft.id)) save.run(initialDraft.id, initialDraft.title, JSON.stringify(initialDraft));
  return {
    getDraft() {
      const row = get.get(initialDraft.id);
      return { ...JSON.parse(row.config_json), updatedAt: row.updated_at };
    },
    saveDraft(config) {
      save.run(config.id, config.title, JSON.stringify(config));
      return this.getDraft();
    },
  };
}

export function validateEditorDraft(config) {
  const errors = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) return ['Draft must be an object.'];
  if (config.id !== 'starter-game') errors.push('Draft ID is invalid.');
  if (typeof config.title !== 'string' || !config.title.trim()) errors.push('Game title is required.');
  if (!Array.isArray(config.pages) || config.pages.length === 0) errors.push('At least one page is required.');
  const pageIds = new Set();
  for (const page of config.pages ?? []) {
    if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(page.id ?? '') || pageIds.has(page.id)) errors.push('Each page needs a unique stable ID.');
    pageIds.add(page.id);
    if (!Number.isFinite(page.scene?.width) || !Number.isFinite(page.scene?.height) || page.scene.width < 1 || page.scene.height < 1) errors.push('Scene dimensions must be positive.');
    if (!page.scene?.asset) errors.push('Upload a background image before saving.');
    if (!Array.isArray(page.targets)) errors.push('Targets must be a list.');
    const targetIds = new Set();
    for (const target of page.targets ?? []) {
      if (!target.id || targetIds.has(target.id) || !target.name?.trim()) errors.push('Every target needs a unique ID and name.');
      targetIds.add(target.id);
      const area = target.hitArea;
      if (!area || !['rectangle', 'ellipse', 'polygon'].includes(area.type)) errors.push('Each target needs a supported hit area.');
      if (area?.type === 'rectangle' && !(area.width > 0 && area.height > 0)) errors.push('Rectangle hit areas need positive dimensions.');
      if (area?.type === 'ellipse' && !(area.radiusX > 0 && area.radiusY > 0)) errors.push('Ellipse hit areas need positive radii.');
      if (area?.type === 'polygon' && (!Array.isArray(area.points) || area.points.length < 3)) errors.push('Polygon hit areas need at least three points.');
    }
  }
  if (!pageIds.has(config.startPageId)) errors.push('Start page must reference an existing page.');
  return errors;
}

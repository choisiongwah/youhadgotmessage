import { assertStablePageId, isNonEmptyString } from './index.js';

export function validateGameConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return { valid: false, errors: ['Game config must be an object.'] };
  }

  if (!isNonEmptyString(config.id)) errors.push('Game ID is required.');
  if (!Array.isArray(config.pages) || config.pages.length === 0) {
    errors.push('At least one page is required.');
  } else {
    const ids = new Set();
    for (const [index, page] of config.pages.entries()) {
      try {
        assertStablePageId(page?.id);
      } catch {
        errors.push(`Page at index ${index} must have a stable ID.`);
        continue;
      }
      if (ids.has(page.id)) errors.push(`Duplicate page ID: ${page.id}.`);
      ids.add(page.id);
    }

    if (config.startPageId && !ids.has(config.startPageId)) {
      errors.push('Start page ID must reference an existing page.');
    }
    for (const page of config.pages) {
      if (page?.nextPageId && !ids.has(page.nextPageId)) {
        errors.push(`Next page ID for ${page.id} must reference an existing page.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

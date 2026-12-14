import { randomUUID } from 'node:crypto';

const demoPage = {
  "id": "cosy-room",
  "title": "A Little Search",
  "scene": {
    "mode": "single-image",
    "asset": "/assets/cozy-room.svg",
    "width": 960,
    "height": 1280,
    "layers": [
      { "id": "layer-apple", "name": "Red apple", "asset": "/assets/target-apple.svg", "x": 0, "y": 0, "depth": 10, "visible": true },
      { "id": "layer-umbrella", "name": "Blue umbrella", "asset": "/assets/target-umbrella.svg", "x": 0, "y": 0, "depth": 11, "visible": true },
      { "id": "layer-cup", "name": "Green cup", "asset": "/assets/target-cup.svg", "x": 0, "y": 0, "depth": 12, "visible": true },
      { "id": "layer-star", "name": "Tiny star", "asset": "/assets/target-star.svg", "x": 0, "y": 0, "depth": 13, "visible": true },
      { "id": "layer-key", "name": "Golden key", "asset": "/assets/target-key.svg", "x": 0, "y": 0, "depth": 14, "visible": true }
    ]
  },
  "targets": [
    {
      "id": "apple",
      "name": "Red apple",
      "required": true,
      "layerId": "layer-apple",
      "hitArea": {
        "type": "ellipse",
        "x": 266,
        "y": 422,
        "radiusX": 32,
        "radiusY": 42
      }
    },
    {
      "id": "umbrella",
      "name": "Blue umbrella",
      "required": true,
      "layerId": "layer-umbrella",
      "layerId": "layer-umbrella",
      "hitArea": {
        "type": "polygon",
        "points": [
          { "x": 700, "y": 300 },
          { "x": 718, "y": 282 },
          { "x": 755, "y": 282 },
          { "x": 790, "y": 300 },
          { "x": 798, "y": 338 },
          { "x": 780, "y": 370 },
          { "x": 770, "y": 490 },
          { "x": 740, "y": 490 },
          { "x": 725, "y": 370 },
          { "x": 708, "y": 338 }
        ]
      }
    },
    {
      "id": "key",
      "name": "Golden key",
      "required": true,
      "layerId": "layer-key",
      "hitArea": {
        "type": "rectangle",
        "x": 716,
        "y": 1050,
        "width": 92,
        "height": 64
      }
    },
    {
      "id": "cup",
      "name": "Green cup",
      "required": true,
      "layerId": "layer-cup",
      "hitArea": {
        "type": "ellipse",
        "x": 493,
        "y": 825,
        "radiusX": 43,
        "radiusY": 38
      }
    },
    {
      "id": "star",
      "name": "Tiny star",
      "required": true,
      "layerId": "layer-star",
      "hitArea": {
        "type": "polygon",
        "points": [
          {
            "x": 160,
            "y": 205
          },
          {
            "x": 174,
            "y": 235
          },
          {
            "x": 207,
            "y": 240
          },
          {
            "x": 183,
            "y": 263
          },
          {
            "x": 190,
            "y": 296
          },
          {
            "x": 160,
            "y": 280
          },
          {
            "x": 131,
            "y": 296
          },
          {
            "x": 138,
            "y": 263
          },
          {
            "x": 113,
            "y": 240
          },
          {
            "x": 146,
            "y": 235
          }
        ]
      }
    },
    {
      "id": "cupboard",
      "name": "Wooden cupboard",
      "required": false,
      "hitArea": { "type": "rectangle", "x": 600, "y": 475, "width": 250, "height": 175
      },
      "interaction": {
        "id": "cupboard",
        "kind": "container",
        "initialState": "closed",
        "states": [
          {
            "id": "closed"
          },
          {
            "id": "open"
          }
        ],
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "drawer",
      "name": "Desk drawer",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 375,
        "y": 700,
        "width": 205,
        "height": 90
      },
      "interaction": {
        "id": "drawer",
        "kind": "container",
        "initialState": "closed",
        "states": [
          {
            "id": "closed"
          },
          {
            "id": "open"
          }
        ],
        "condition": {
          "type": "object_found",
          "objectId": "brass-key"
        },
        "blockedMessage": "Find the brass key first.",
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "switch",
      "name": "Wall light switch",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 815,
        "y": 280,
        "width": 75,
        "height": 105
      },
      "interaction": {
        "id": "switch",
        "kind": "toggle",
        "initialState": "off",
        "states": [
          {
            "id": "off"
          },
          {
            "id": "on"
          }
        ],
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "letter",
      "name": "Secret letter",
      "required": false,
      "visibleWhen": {
        "type": "state_is",
        "objectId": "drawer",
        "value": "open"
      },
      "hitArea": {
        "type": "rectangle",
        "x": 435,
        "y": 805,
        "width": 140,
        "height": 95
      },
      "interaction": {
        "id": "letter",
        "kind": "inspect",
        "initialState": "closed",
        "action": {
          "type": "inspect"
        },
        "modal": {
          "title": "A note from the owner",
          "body": "The safe code is 4812. The key is only the beginning…"
        }
      }
    },
    {
      "id": "safe",
      "name": "Combination safe",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 665,
        "y": 730,
        "width": 220,
        "height": 245
      },
      "interaction": {
        "id": "safe",
        "kind": "password",
        "initialState": "locked",
        "states": [
          {
            "id": "locked"
          },
          {
            "id": "unlocked"
          }
        ],
        "action": {
          "type": "password"
        },
        "password": {
          "expected": "4812",
          "successState": "unlocked",
          "failureMessage": "That code does not work. Check the letter again."
        }
      }
    },
    {
      "id": "day-night",
      "name": "Day / night control",
      "required": false,
      "hitArea": {
        "type": "rectangle",
        "x": 830,
        "y": 75,
        "width": 90,
        "height": 90
      },
      "interaction": {
        "id": "day-night",
        "kind": "toggle",
        "initialState": "day",
        "states": [
          {
            "id": "day"
          },
          {
            "id": "night"
          }
        ],
        "action": {
          "type": "toggle_state"
        }
      }
    },
    {
      "id": "brass-key",
      "name": "Brass key",
      "required": true,
      "visibleWhen": { "type": "state_is", "objectId": "cupboard", "value": "open" },
      "hitArea": { "type": "rectangle", "x": 725, "y": 536, "width": 72, "height": 38
      }
    },
    {
      "id": "final-token",
      "name": "Final token",
      "required": true,
      "visibleWhen": { "type": "state_is", "objectId": "safe", "value": "unlocked" },
      "hitArea": { "type": "ellipse", "x": 770, "y": 900, "radiusX": 38, "radiusY": 36
      }
    }
  ],
  "deviceGestures": {
    "enabled": true,
    "cooldownMs": 1200,
    "thresholds": {
      "shake": 17,
      "tiltDegrees": 32,
      "flipDegrees": 150,
      "rotateDegrees": 82
    },
    "mappings": {
      "shake": {
        "type": "hint",
        "targetId": "apple"
      },
      "tilt_left": {
        "type": "hint",
        "targetId": "umbrella"
      }
    }
  },
  "completion": {
    "heading": "Wonderful searching!",
    "message": "You found every hidden object in the room.",
    "buttonLabel": "Next",
    "action": {
      "type": "complete_game"
    }
  }
};

export function seedDemoGame(db) {
  const exists = db.prepare('SELECT 1 FROM games WHERE id = ?').get('demo-hidden-room');
  if (exists) {
    const row = db.prepare('SELECT page_json FROM game_pages WHERE id = ? AND game_id = ?').get(demoPage.id, 'demo-hidden-room');
    if (row) {
      const saved = JSON.parse(row.page_json);
      if (['/assets/cozy-room.svg','/assets/cozy-room-v2.svg'].includes(saved.scene?.asset) && !saved.scene.layers?.length) {
        saved.scene.asset = '/assets/cozy-room-v2.svg';
        saved.scene.layers = demoPage.scene.layers;
        for (const target of saved.targets) {
          const seeded = demoPage.targets.find(item => item.id === target.id);
          if (seeded?.layerId) target.layerId = seeded.layerId;
        }
        db.prepare('UPDATE game_pages SET page_json = ? WHERE id = ? AND game_id = ?').run(JSON.stringify(saved), demoPage.id, 'demo-hidden-room');
      }
      const umbrella = saved.targets.find(item => item.id === 'umbrella');
      const key = saved.targets.find(item => item.id === 'brass-key');
      const dayNight = saved.targets.find(item => item.id === 'day-night');
      let changed = false;
      if (umbrella?.hitArea?.type === 'polygon' && JSON.stringify(umbrella.hitArea.points) === JSON.stringify([{x:706,y:365},{x:780,y:365},{x:808,y:500},{x:681,y:500}])) {
        umbrella.hitArea = demoPage.targets.find(item => item.id === 'umbrella').hitArea; changed = true;
      }
      if (key?.hitArea?.type === 'rectangle' && (
        (key.hitArea.x === 695 && key.hitArea.y === 525 && key.hitArea.width === 105 && key.hitArea.height === 60) ||
        (key.hitArea.x === 680 && key.hitArea.y === 515 && key.hitArea.width === 140 && key.hitArea.height === 105)
      )) {
        key.hitArea = demoPage.targets.find(item => item.id === 'brass-key').hitArea; changed = true;
      }
      // Migrate the original misplaced hotspot to the visible sun in the room artwork.
      if (dayNight?.hitArea?.type === 'rectangle' && dayNight.hitArea.x === 60 && dayNight.hitArea.y === 95 && dayNight.hitArea.width === 150 && dayNight.hitArea.height === 95) {
        dayNight.hitArea = demoPage.targets.find(item => item.id === 'day-night').hitArea; changed = true;
      }
      if (changed) db.prepare('UPDATE game_pages SET page_json = ? WHERE id = ? AND game_id = ?').run(JSON.stringify(saved), demoPage.id, 'demo-hidden-room');
    }
    return;
  }
  const seed = db.transaction(() => {
    db.prepare('INSERT INTO games (id, title, start_page_id, published_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)')
      .run('demo-hidden-room', 'The Cosy Room', demoPage.id);
    db.prepare('INSERT INTO game_pages (id, game_id, display_order, page_json) VALUES (?, ?, ?, ?)')
      .run(demoPage.id, 'demo-hidden-room', 1, JSON.stringify(demoPage));
  });
  seed();
}

export function createPlayerDataRepository(db) {
  const getGame = db.prepare('SELECT id, title, start_page_id FROM games WHERE id = ? AND published_at IS NOT NULL');
  const getPages = db.prepare('SELECT page_json FROM game_pages WHERE game_id = ? ORDER BY display_order');
  const getSession = db.prepare('SELECT id, game_id, current_page_id, created_at, updated_at FROM player_sessions WHERE id = ?');
  const getProgress = db.prepare('SELECT page_id, found_target_ids, completed_at FROM page_progress WHERE session_id = ?');
  const getPageProgress = db.prepare('SELECT page_id, found_target_ids, completed_at FROM page_progress WHERE session_id = ? AND page_id = ?');
  const createSession = db.prepare('INSERT INTO player_sessions (id, game_id, current_page_id) VALUES (?, ?, ?)');
  const upsertProgress = db.prepare(`INSERT INTO page_progress (session_id, page_id, found_target_ids, completed_at, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(session_id, page_id) DO UPDATE SET
      found_target_ids = excluded.found_target_ids,
      completed_at = COALESCE(page_progress.completed_at, excluded.completed_at),
      updated_at = CURRENT_TIMESTAMP`);
  const updateCurrentPage = db.prepare('UPDATE player_sessions SET current_page_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');

  return {
    getGame(gameId) {
      const game = getGame.get(gameId);
      if (!game) return null;
      return { ...game, pages: getPages.all(gameId).map((row) => JSON.parse(row.page_json)) };
    },
    createSession(gameId) {
      const game = getGame.get(gameId);
      if (!game) return null;
      const id = randomUUID();
      createSession.run(id, gameId, game.start_page_id);
      return this.getSession(id);
    },
    getSession(sessionId) {
      const session = getSession.get(sessionId);
      if (!session) return null;
      return { ...session, progress: getProgress.all(sessionId).map((row) => ({
        pageId: row.page_id, foundTargetIds: JSON.parse(row.found_target_ids), completed: Boolean(row.completed_at),
      })) };
    },
    saveProgress(sessionId, pageId, foundTargetIds, completed) {
      const session = getSession.get(sessionId);
      if (!session) return { error: 'session_not_found' };
      const page = db.prepare('SELECT page_json FROM game_pages WHERE id = ? AND game_id = ?').get(pageId, session.game_id);
      if (!page) return { error: 'page_not_found' };
      const pageData = JSON.parse(page.page_json);
      const requiredIds = new Set(pageData.targets.filter((target) => target.required !== false).map((target) => target.id));
      if (!Array.isArray(foundTargetIds) || foundTargetIds.some((id) => typeof id !== 'string' || !requiredIds.has(id))) {
        return { error: 'invalid_targets' };
      }
      const uniqueIds = [...new Set(foundTargetIds)];
      const isComplete = requiredIds.size > 0 && [...requiredIds].every((id) => uniqueIds.includes(id));
      if (completed && !isComplete) return { error: 'page_incomplete' };
      upsertProgress.run(sessionId, pageId, JSON.stringify(uniqueIds), isComplete ? new Date().toISOString() : null);
      return this.getSession(sessionId);
    },
    advance(sessionId) {
      const session = getSession.get(sessionId);
      if (!session) return { error: 'session_not_found' };
      const pageRow = db.prepare('SELECT page_json FROM game_pages WHERE id = ? AND game_id = ?').get(session.current_page_id, session.game_id);
      if (!pageRow) return { error: 'page_not_found' };
      const page = JSON.parse(pageRow.page_json);
      const progress = getPageProgress.get(sessionId, session.current_page_id);
      if (!progress?.completed_at) return { error: 'page_incomplete' };
      const action = page.completion?.action ?? { type: 'complete_game' };
      if (action.type === 'complete_game') return { completed: true, session: this.getSession(sessionId) };
      if (action.type !== 'next_page' && action.type !== 'go_to_page') return { error: 'invalid_navigation' };
      const nextPageId = action.targetPageId;
      const exists = db.prepare('SELECT 1 FROM game_pages WHERE id = ? AND game_id = ?').get(nextPageId, session.game_id);
      if (!exists) return { error: 'next_page_not_found' };
      updateCurrentPage.run(nextPageId, sessionId);
      return { completed: false, session: this.getSession(sessionId) };
    },
  };
}

# Architecture Decision Records

## ADR-001 — JavaScript, no TypeScript
**Status:** Accepted  
Use JavaScript ES modules for all application and package source. Do not introduce TypeScript or TS build steps.

## ADR-002 — Vanilla frontend, no React
**Status:** Accepted  
Use HTML, CSS and vanilla JavaScript for routes, forms, panels and admin UI. Phaser 3 owns the interactive scene canvas. No React, Vue, Angular or comparable frontend framework.

## ADR-003 — Phaser 3 for player and editor canvas
**Status:** Accepted  
Use one Phaser-based rendering/input foundation for player scenes and editor scene preview. Keep editor controls such as toolbars, property panels and dialogs in semantic HTML/CSS. This avoids maintaining separate canvas coordinate systems.

## ADR-004 — SQLite initially, PostgreSQL migration possible
**Status:** Accepted  
Use SQLite for the initial deployment/development stage. Put persistence behind repository interfaces and business logic behind services. Keep SQL dialect-specific code inside the persistence adapter. Use migrations from the beginning. Do not make game engine or editor depend on database details.

## ADR-005 — Single-image and layered scene modes
**Status:** Accepted  
Represent both with one scene schema. Single-image mode uses a flattened background plus hit areas. Layered mode uses ordered asset layers with transforms. Define coordinate semantics explicitly: scene-relative geometry for fixed regions and layer-local geometry for targets that move with a layer.

## ADR-006 — Page-ID-based navigation
**Status:** Accepted  
A game has a designated startPageId. Every page has a completion action and optional targetPageId. Display order is separate from navigation. Never infer progression from array index or display order.

## ADR-007 — No score system
**Status:** Accepted  
No stars, points, rank, score, leaderboard or time-based scoring. Page completion is based on all required objects being found.

## ADR-008 — Explicit Next button and resume progress
**Status:** Accepted  
When all required objects are found, show the page completion message and a Next button; do not auto-advance. Save progress for anonymous player sessions and resume the last incomplete page.

## ADR-009 — Draft and immutable published snapshots
**Status:** Accepted  
Admin edits drafts. Publishing validates and creates an immutable snapshot. Public game endpoints serve published snapshots only.


## ADR-010 — Optional page-configured device gestures
**Status:** Accepted

Device motion and orientation are optional inputs configured independently per page. A shared Device Input Manager detects supported gestures (shake, tilt, flip and configured rotation) and emits normalized game events; page configuration maps those events to page actions. Sensor access is requested only when entering a page that requires it, and any browser-required permission prompt must be initiated by a direct player gesture. Denial, unsupported hardware or unusable readings must never block touch-based play. Do not request compass access unless explicitly needed. Apply filtering, thresholds and cooldowns. Raw sensor readings remain on-device and are not persisted or transmitted.

## ADR-011 — Unit tests only for current test scope
**Status:** Accepted

Use automated unit tests for the current development scope. Browser automation, Playwright and browser-based end-to-end tests are deferred unless the user explicitly changes this decision. Unit-test sensor gesture recognition with simulated readings; physical-device sensor validation can be a later manual acceptance activity if approved.

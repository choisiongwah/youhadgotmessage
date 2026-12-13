# Delivery Progress Tracker

**Project:** You Had Got Message  
**Baseline:** 2026-12-13  
**Current overall status:** M0 and M1 complete on `feature/m1-foundation`. GitHub Actions validation passed on 2026-12-13.

Update this file when work starts/completes. Every phase should have a status, deliverable, validation evidence and blockers. Do not mark a phase complete merely because files exist; run its acceptance checks.

## Status legend
- `NOT STARTED`
- `IN PROGRESS`
- `BLOCKED`
- `DONE`

## Phase summary

| Phase | Scope | Status | Exit evidence |
|---|---|---|---|
| M0 | PRD, design brief, architecture decisions, phase tracker | DONE | Baseline approved to proceed |
| M1 | JavaScript workspace, Vite, Express, SQLite migrations, shared validation and unit tests | DONE | [GitHub Actions run](https://github.com/choisiongwah/youhadgotmessage/actions/runs/49049661904): install, unit tests, API/SQLite health smoke check and build all passed |
| M2 | Phaser player vertical slice | NOT STARTED | Android Chrome gameplay and coordinate tests |
| M3 | Page flow, completion button and resume | NOT STARTED | Explicit page routing and progress restore tests |
| M4 | Single-image visual editor | NOT STARTED | Admin creates and previews page without coding |
| M5 | Layered scene editor | NOT STARTED | Transforms, z-order and target hit testing verified |
| M6 | Admin publishing and version snapshots | NOT STARTED | Draft/published isolation tests |
| M7 | Mobile hardening, backups and deployment | NOT STARTED | E2E suite, restore test and deployment smoke test |

## Testing policy

- Automated unit tests only for the current development phase.
- Browser automation, Playwright and browser-based end-to-end tests are deferred.
- Do not add browser-test dependencies unless the user changes this decision.

## Detailed checklist

### M0 — Product baseline
- [x] Confirm JavaScript only.
- [x] Confirm no React or frontend framework.
- [x] Confirm Phaser 3 for player and editor canvas.
- [x] Confirm SQLite initially; PostgreSQL migration later.
- [x] Confirm classic hidden-object gameplay only for v1.
- [x] Confirm single-image and layered scene modes.
- [x] Confirm admin-only editor.
- [x] Confirm portrait-first player.
- [x] Remove scoring, stars and leaderboard.
- [x] Confirm completion message + explicit Next button.
- [x] Confirm designated start page and page-ID-based next destination.
- [x] Confirm progress resume.
- [ ] User review of PROJECT-BRIEF.html and PRD.md.
- [ ] Resolve remaining PRD open questions.

### M1 — Foundation
- [x] Create pnpm workspace and JavaScript package boundaries.
- [x] Configure Vite frontend shell.
- [x] Configure Express API and health endpoint.
- [x] Add SQLite database bootstrap and idempotent initial migration.
- [x] Add shared game configuration validation for stable page IDs and explicit navigation targets.
- [x] Add environment example and local data gitignore.
- [x] Add Node.js built-in unit test setup; no browser test dependencies.
- [x] Add initial repository/service separation for system health checks before feature persistence is implemented.
- [x] Verify clean clone -> dependency installation in GitHub Actions.
- [x] Run unit tests in GitHub Actions.
- [x] Start Express API and verify `/api/health` reports database `ok`.
- [x] Build all workspace packages in GitHub Actions.

### M2 — Player vertical slice
- [ ] Phaser bootstrap and responsive portrait viewport.
- [ ] Load one single-image scene.
- [ ] Render object checklist.
- [ ] Implement polygon/rectangle/ellipse hit detection.
- [ ] Correct/wrong tap feedback.
- [ ] Camera zoom/pan and coordinate conversion.
- [ ] Shared Device Input Manager for page-configured shake/tilt/flip/rotation gestures.
- [ ] Permission-on-demand flow with tap-triggered request where required.
- [ ] Touch fallback for denied, unsupported or unavailable sensors.
- [ ] Unit tests for gesture thresholds, smoothing, cooldown and permission-state handling using simulated readings.
- [ ] Completion panel and explicit Next button.
- [ ] Android Chrome test.
- [ ] Coordinate tests at multiple viewport sizes and zoom levels.

### M3 — Page flow and progress
- [ ] Multiple pages per game.
- [ ] Designated start page.
- [ ] Configured target page by stable ID.
- [ ] Final completion screen.
- [ ] Anonymous player session.
- [ ] Save found-object IDs and current page.
- [ ] Resume last incomplete page.
- [ ] Validate broken/deleted page destinations.

### M4 — Single-image editor
- [ ] Admin shell and authentication.
- [ ] Game/page list and page settings.
- [ ] Background upload and preview.
- [ ] Add/edit/delete hidden objects.
- [ ] Polygon, rectangle and ellipse drawing/editing.
- [ ] Thumbnail and hint properties.
- [ ] Undo/redo and unsaved-change state.
- [ ] Preview in shared player runtime.
- [ ] Save/load editor configuration.

### M5 — Layered editor
- [ ] Add/remove/reorder layers.
- [ ] Position, scale, rotation, opacity and depth.
- [ ] Visibility and lock controls.
- [ ] Layer-local hit geometry.
- [ ] Validate transforms and hit-test mapping.
- [ ] Preview layered scene on mobile.

### M6 — Publishing
- [ ] Draft/published lifecycle.
- [ ] Pre-publish validation.
- [ ] Immutable version snapshot.
- [ ] Public game and page endpoints.
- [ ] Ensure public API never serves drafts.
- [ ] Rollback/re-publish prior snapshot.

### M7 — Hardening
- [ ] Asset type/size/dimension validation.
- [ ] SQLite backup/restore.
- [ ] Mobile touch and viewport testing.
- [ ] Performance and memory testing.
- [ ] PWA/offline strategy.
- [ ] Production configuration and deployment.
- [ ] End-to-end regression suite.

## Decision/change log

| Date | Decision | Status |
|---|---|---|
| 2026-12-13 | JavaScript ES modules, no TypeScript | Confirmed |
| 2026-12-13 | Vanilla HTML/CSS/JS, no React | Confirmed |
| 2026-12-13 | Phaser 3 player and editor canvas | Confirmed |
| 2026-12-13 | SQLite first; repository layer for future PostgreSQL | Confirmed |
| 2026-12-13 | Single-image and layered illustration modes | Confirmed |
| 2026-12-13 | Admin-only authoring | Confirmed |
| 2026-12-13 | Portrait-first player | Confirmed |
| 2026-12-13 | No stars, points, scoring or leaderboard | Confirmed |
| 2026-12-13 | Completion message with explicit Next button | Confirmed |
| 2026-12-13 | Configured start page and stable page-ID navigation | Confirmed |
| 2026-12-13 | Save/resume player progress | Confirmed |
| 2026-12-13 | Unit tests only; defer browser automation and Playwright | Confirmed |
| 2026-12-13 | Optional device gestures configured per page; permission-on-demand and touch fallback | Confirmed |

## Working agreement

1. Keep this tracker updated at the end of each implementation milestone.
2. Link commits, PRs, test runs or screenshots as evidence.
3. Record blockers explicitly; do not silently change scope.
4. Update PRD and architecture decisions when requirements change.
5. A milestone is DONE only when its acceptance criteria pass.

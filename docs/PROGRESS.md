# Delivery Progress Tracker

**Project:** You Had Got Message  
**Baseline:** 2026-12-13  
**Current overall status:** M0 and M1 complete; M2 implementation is in review with device validation outstanding; M3 player persistence API is under development on feature/m3-page-flow.

## Phase summary
| Phase | Scope | Status | Exit evidence |
|---|---|---|---|
| M0 | PRD, design brief, architecture decisions, phase tracker | DONE | Baseline recorded |
| M1 | JavaScript workspace, Vite, Express, SQLite migrations, shared validation and unit tests | DONE | [Successful CI run](https://github.com/choisiongwah/youhadgotmessage/actions/runs/49049661904) |
| M2 | Phaser player vertical slice | IN PROGRESS | [M2 implementation branch](https://github.com/choisiongwah/youhadgotmessage/tree/feature/m2-player-slice); [CI passed](https://github.com/choisiongwah/youhadgotmessage/actions/runs/49050601161); manual mobile validation pending |
| M3 | Page flow, completion button and resume | IN PROGRESS | Player game/session/progress APIs and repository tests added; multi-page player UI integration remains |
| M4 | Single-image visual editor | NOT STARTED | Admin creates and previews page without coding |
| M5 | Layered scene editor | NOT STARTED | Transforms, z-order and target hit testing verified |
| M6 | Admin publishing and version snapshots | NOT STARTED | Draft/published isolation tests |
| M7 | Mobile hardening, backups and deployment | NOT STARTED | Regression, restore and deployment smoke tests |

## Testing policy
- Automated unit tests only for the current development phase.
- Browser automation, Playwright and browser-based end-to-end tests are deferred.

## M0 — Product baseline
- [x] JavaScript only, vanilla frontend, Phaser 3, SQLite first.
- [x] Classic hidden-object gameplay, single-image and layered scenes.
- [x] Admin-only editor, portrait-first player and no scoring.
- [x] Completion message with explicit Next button.
- [x] Configured start page and stable page-ID navigation.
- [x] Anonymous progress resume.
- [ ] User review of PROJECT-BRIEF.html and PRD.md.
- [ ] Resolve remaining PRD open questions.

## M1 — Foundation
- [x] pnpm workspace, Vite frontend and Express API.
- [x] SQLite migration bootstrap and repository/service separation.
- [x] Shared game configuration validation and unit test setup.
- [x] CI install, unit tests, API/SQLite health smoke test and workspace build.

## M2 — Player vertical slice
- [x] Phaser bootstrap and responsive portrait viewport.
- [x] Load one bundled single-image scene.
- [x] Object checklist and found state.
- [x] Polygon, rectangle and ellipse hit detection.
- [x] Correct/wrong tap feedback.
- [x] Camera fit, zoom controls, pinch zoom and pan.
- [x] Optional page-configured shake/tilt/flip/rotation gesture recognizer.
- [x] Permission-on-demand flow and touch fallback.
- [x] Unit tests for geometry, camera mapping, gesture thresholds and permission flow.
- [ ] Manual Android Chrome test and physical sensor validation.
- [x] CI install, unit tests, API/SQLite smoke test and production build passed.
- [ ] Manual Android Chrome test and physical sensor validation.

## M3 — Page flow and progress
- [x] Database schema for games, pages, anonymous sessions and per-page progress.
- [x] Published game lookup and designated start-page data API.
- [x] Anonymous session creation and resume lookup API.
- [x] Persist and validate found target IDs; reject incomplete page completion.
- [x] Explicit server-side advance endpoint uses configured target page ID, never display order.
- [ ] Multi-page seed/content authoring and player UI integration.
- [ ] API route integration tests and full milestone regression.

## M4 — Single-image editor
- [ ] Admin shell, authentication, background upload and hidden-object editor.
- [ ] Polygon, rectangle and ellipse editing, undo/redo and preview.

## M5 — Layered editor
- [ ] Layer transforms, ordering, visibility and layer-local hit areas.

## M6 — Publishing
- [ ] Draft/published lifecycle, validation and immutable snapshots.

## M7 — Hardening
- [ ] Asset validation, backups, mobile hardening and deployment.

## Working agreement
1. Update this tracker at the end of each milestone.
2. Link commits, PRs and CI evidence.
3. Do not mark a milestone complete before its exit criteria pass.
4. Browser automation and Playwright remain out of scope unless explicitly approved.

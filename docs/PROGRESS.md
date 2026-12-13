# Delivery Progress Tracker

**Project:** You Had Got Message  
**Baseline:** 2026-12-13  
**Current overall status:** M1–M5 merged to main. M5.1 visual asset and object authoring is in progress on `feature/m5-1-visual-asset-authoring`. Manual Android/player validation remains a follow-up.

## Phase summary
| Phase | Scope | Status | Exit evidence |
|---|---|---|---|
| M0 | PRD, design brief, architecture decisions | DONE | Product baseline recorded |
| M1 | JavaScript workspace, Vite, Express, SQLite, shared validation | DONE | [PR #1](https://github.com/choisiongwah/youhadgotmessage/pull/1) |
| M2 | Phaser player vertical slice | MERGED; device validation pending | [PR #2](https://github.com/choisiongwah/youhadgotmessage/pull/2) |
| M3 | Page flow, progress persistence and resume API | MERGED; multi-page authoring remains | [PR #3](https://github.com/choisiongwah/youhadgotmessage/pull/3) |
| M4 | Single-image visual editor | DONE | [PR #4](https://github.com/choisiongwah/youhadgotmessage/pull/4) |
| M5 | Interactive layered scene editor | DONE | [PR #5](https://github.com/choisiongwah/youhadgotmessage/pull/5), [CI run](https://github.com/choisiongwah/youhadgotmessage/actions/runs/49069077092) |
| M5.1 | Visual asset & object authoring | PR OPEN; CI PASS | [PR #6](https://github.com/choisiongwah/youhadgotmessage/pull/6), [CI run](https://github.com/choisiongwah/youhadgotmessage/actions/runs/49070562527) |
| M6 | Publishing | NOT STARTED | Draft/published lifecycle and immutable snapshots |
| M7 | Hardening | NOT STARTED | Asset validation, backups, mobile hardening and deployment |

## Testing policy
- Automated unit tests only for the current development phase.
- Browser automation, Playwright and browser-based end-to-end tests are deferred.

## M1 — Foundation
- [x] pnpm workspace, Vite frontend and Express API.
- [x] SQLite migration bootstrap and shared config validation.
- [x] CI install, unit tests, API/SQLite health smoke test and workspace build.

## M2 — Player vertical slice
- [x] Portrait-first Phaser player, bundled demo scene and target checklist.
- [x] Polygon, rectangle and ellipse hit detection.
- [x] Correct/wrong tap feedback, zoom, pinch and pan.
- [x] Optional motion gesture manager with permission-on-demand and touch fallback.
- [x] Unit tests and CI.
- [ ] Manual Android Chrome test and physical sensor validation.

## M3 — Page flow and progress
- [x] Games/pages, anonymous sessions and per-page progress schema.
- [x] Published game lookup, session create/resume and progress persistence APIs.
- [x] Server-side completion validation and stable-page-ID navigation.
- [x] Player UI integration, route tests and CI.
- [ ] Multi-page authoring and end-to-end content flow.

## M4 — Single-image editor
- [x] Admin login/session protection and draft persistence foundation.
- [x] Raster background upload with type/signature/size validation.
- [x] Phaser canvas editor for rectangle, ellipse and polygon hit areas.
- [x] Target list, rename, required flag, move and delete.
- [x] Undo/redo, save validation and player preview.
- [ ] Automated API/editor logic tests and CI validation.
- [ ] Manual admin workflow validation on desktop and mobile.
- [ ] Accessibility and keyboard refinements.

## M5 — Layered editor
- [x] Layer transforms, ordering, visibility and scene interaction runtime.

## M5.1 — Visual asset and object authoring
- [x] Logical asset folders by game/page and category, with shared assets.
- [x] Asset library reuses existing uploads by stable asset ID.
- [x] Place assets on the canvas and drag selected layers to position them.
- [x] Create linked hidden-object targets and hit areas from placed layers.
- [x] Keep linked hit areas aligned when layer position/scale changes.
- [x] Hide linked collectible layers after discovery and restore that state on resume.
- [x] Spritesheet metadata validation and reusable frame/FPS/loop settings.
- [x] CI unit tests, API/admin smoke test and production workspace build.
- [ ] Manual desktop/Android validation.

## M6 — Publishing
- [ ] Draft/published lifecycle, validation and immutable snapshots.

## M7 — Hardening
- [ ] Asset validation, backups, mobile hardening and deployment.

## Working agreement
1. Update this tracker at the end of each milestone.
2. Link commits, PRs and CI evidence.
3. Do not mark a milestone complete before exit criteria pass.
4. Browser automation and Playwright remain out of scope unless explicitly approved.

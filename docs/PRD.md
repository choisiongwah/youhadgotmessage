# Product Requirements Document (PRD)
## You Had Got Message — v0.1

**Status:** Draft for review  
**Date:** 2026-12-13  
**Product type:** Mobile-first hidden-object web game platform

## 1. Purpose

Provide an admin-only authoring platform to create classic hidden-object games from custom illustrations. Players access published games through mobile browsers, find all required objects on each page, read a completion message and explicitly continue to the configured next page.

## 2. Goals

1. Admin can create multiple games and multiple pages per game without coding.
2. Admin can use either a single flattened illustration or a layered scene.
3. Admin can define hidden objects and accurate interactive hit areas.
4. Admin controls the starting page and each page's completion destination.
5. Players can play on portrait mobile browsers, zoom/pan and resume progress.
6. Published game versions remain stable while drafts are edited.
7. Initial persistence uses SQLite, with a repository boundary for future PostgreSQL migration.

## 3. Non-goals for v1

- React, TypeScript, Vue, Angular or another frontend framework.
- Stars, points, rankings, leaderboard or score-based progression.
- Timed scoring or competitive multiplayer.
- Spot-the-difference and other puzzle modes.
- Public user-generated game authoring.
- In-app purchases or monetization.
- AI scene generation.

## 4. Users and permissions

### Admin
- Authenticate to the private admin area.
- Create/edit/delete games and pages.
- Upload and manage assets.
- Draw/edit hidden-object hit areas.
- Configure page order, start page and navigation.
- Design completion screens.
- Preview, validate, save and publish.

### Player
- Open a public game URL without creating an account.
- Play the published version.
- Find required objects.
- Use zoom and pan.
- See a completion message and press Next when another page is configured.
- Resume saved progress for the same anonymous player session.

## 5. Functional requirements

### FR-01 Game management
- Create, edit, archive and list games.
- Each game has a stable ID, title, slug, status and configuration version.
- A game has one designated start page.
- A game can contain multiple pages.

### FR-02 Page management
- Create, edit, duplicate, reorder and delete pages.
- Page order is an authoring/display property, not an implicit navigation rule.
- Start page is selected explicitly by page ID.
- A page has a stable ID, title, scene definition, hidden objects and completion settings.

### FR-03 Scene modes
- Single-image mode: one background image plus independent target hit areas.
- Layered mode: background plus ordered image layers with transforms and visibility.
- Scene dimensions define the logical coordinate space.
- Asset references use stable asset IDs/storage keys.

### FR-04 Hidden objects
- Each object has stable ID, name, thumbnail, required flag and hit area.
- Supported hit-area types: polygon, rectangle and ellipse.
- Hit areas are persisted in scene coordinates or layer-local coordinates according to the documented transform model.
- Optional hint text may be configured.
- Found objects cannot be counted twice.

### FR-05 Player interaction
- Portrait-first responsive layout.
- Tap to select objects.
- Pinch zoom and pan.
- Display remaining object checklist and found state.
- Correct/wrong feedback.
- No points, stars, rankings or score calculation.
- All required objects must be found before page completion.

### FR-06 Completion and navigation
- On completion, show a completion message and a Next button; do not auto-advance.
- Supported actions: `next_page`, `go_to_page`, `complete_game`.
- Navigation targets are stable page IDs, not array indexes.
- Final completion screen is configurable (background, heading, description, button label/action).
- Publishing validation blocks missing/invalid target references.

### FR-07 Progress
- Anonymous player session.
- Save current page and found-object IDs.
- Resume the last incomplete page when the same session is used.
- Completed pages remain completed when resuming.
- Starting a new game session can reset progress through an explicit player action or game policy.

### FR-08 Admin editor
- Phaser-based canvas editor, with HTML/CSS admin panels.
- Add/select/move/resize/delete objects and layers.
- Draw/edit polygon, rectangle and ellipse hit areas.
- Undo/redo.
- Save state and unsaved-change indicator.
- Preview in a portrait player viewport.
- Replace assets without silently discarding geometry or placement.

### FR-09 Publishing
- Draft and published states.
- Validate assets, required objects, start page, navigation and completion-screen references.
- Create immutable published snapshots.
- Public player API serves published snapshots only.
- Editing draft does not change currently published gameplay.

### FR-10 Device gesture input (page-configured, optional)
- Each page may independently declare whether it uses device motion and/or orientation input.
- Supported gesture types for the initial capability: shake, tilt left/right, tilt forward/backward, flip upside down and rotate through a configured angle.
- A page that does not declare sensor gestures must not request sensor access or listen for device sensor events.
- Request access only when entering a page that requires it. Where the browser requires permission, trigger the request from a direct player tap (for example, an “Enable motion controls” action).
- Explain why access is needed before requesting it. Do not repeatedly prompt when access is already granted or denied for the current browser session.
- If permission is denied, the API is unavailable, or sensor readings are unusable, retain touch interaction and show a non-blocking fallback notice.
- Do not request compass/magnetometer access unless a future page explicitly requires heading/direction.
- Use configurable thresholds, smoothing and cooldown/debounce rules to prevent accidental or repeated gesture activation.
- Emit normalized gesture events through a shared Device Input Manager; page-specific game logic maps configured gestures to actions.
- Keep raw sensor readings local to the browser; do not persist or transmit them.

### FR-11 Storage
- SQLite for metadata and progress.
- Local asset storage for development, behind a storage adapter.
- JSON import/export and backup snapshots.
- Database access through repositories/services to support later PostgreSQL migration.

## 6. Non-functional requirements

- JavaScript ES modules only.
- No frontend framework.
- Mobile-first performance and touch usability.
- Coordinate accuracy across screen sizes, camera zoom and pan.
- Validate uploaded file type, size and dimensions.
- Admin write endpoints require authentication and authorization.
- Public endpoints expose published content only.
- Use SQLite transactions and documented backup/restore.
- Automated unit tests are the current test scope. Browser automation and browser-based end-to-end tests are deferred until explicitly approved.
- Version game configuration schema from the beginning.

## 7. Acceptance criteria

### Player
- A player can open a published game on Android Chrome.
- Tapping inside a configured target hit area marks exactly that object found.
- Incorrect taps do not change progress.
- Same scene targets remain tappable after responsive scaling, zoom and pan.
- Finding all required objects shows the completion message.
- Player must press Next to proceed.
- Next opens the configured target page, not merely the next array item.
- Final page opens the configured completion screen.
- Refresh/revisit restores saved progress for the same session.
- Sensor-enabled pages request access only when entered; denied/unavailable sensors never block touch-based play.
- Pages without configured gestures never request sensor access.

### Admin
- Admin can create a game and designate its starting page.
- Admin can create a page with a single background and hidden targets.
- Admin can draw and edit all three hit-area shapes.
- Admin can configure a page's next-page or final-completion action.
- Admin can configure optional device gestures and map each gesture to a supported page action.
- Admin can preview the page in the player runtime.
- Invalid page references block publishing.
- Published content remains unchanged when a draft is edited.

## 8. Delivery phases

See [PROGRESS.md](PROGRESS.md) for phase ownership, status, tasks and test evidence.

- M0 Product baseline and review.
- M1 JavaScript monorepo, Express, SQLite and shared config.
- M2 Playable player vertical slice.
- M3 Page navigation and resume.
- M4 Single-image editor.
- M5 Layered editor.
- M6 Admin publishing and version snapshots.
- M7 Mobile hardening, backup and deployment.

## 9. Open questions to resolve during implementation

1. Should game progress be tied to a browser-local anonymous ID, a shareable session token, or both? Initial recommendation: browser-local ID with server-side session record.
2. Should the player be able to reset/restart a game? Initial recommendation: yes, with an explicit confirmation.
3. Should a page allow zero required objects? Initial recommendation: no, unless explicitly configured as an intro/information page.
4. For layered targets, should hit geometry follow its layer? Initial recommendation: support layer-local hit geometry and transform it with the layer.
5. Should a Next button be displayed only after all required objects are found? Yes for v1.

## 10. Change control

Any change to confirmed decisions (JavaScript, no React, SQLite first, no scoring, portrait-first, button-based page transition, resume progress) must be recorded in ARCHITECTURE-DECISIONS.md and reflected in this PRD and PROJECT-BRIEF.html.

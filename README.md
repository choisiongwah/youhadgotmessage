# You Had Got Message

A mobile-first, classic hidden-object web game platform with an admin-only visual editor.

## Project direction

- Vanilla JavaScript (ES modules), HTML and CSS. No React and no TypeScript.
- Phaser 3 powers both the player scene and the editor canvas.
- Node.js + Express backend.
- SQLite for the initial database, accessed through a repository/service layer so PostgreSQL can be introduced later.
- Single-image and layered illustration scenes.
- Admin-authored pages with an explicit starting page and configurable page navigation.
- No stars, points, score, timer scoring or leaderboard.
- After finding all required objects, show a completion message and a **Next** button (per the agreed initial UX). Final pages show a designed completion screen.
- Player progress is saved and can resume from the last incomplete page.

## Project documentation

- [Project design brief (HTML)](docs/PROJECT-BRIEF.html) — visual architecture, detailed design decisions, file structure and workflows.
- [Product requirements (PRD)](docs/PRD.md) — scope, user stories, requirements and acceptance criteria.
- [Phase progress tracker](docs/PROGRESS.md) — milestones, status and validation checklist.
- [Architecture decisions](docs/ARCHITECTURE-DECISIONS.md) — key technical decisions and rationale.

The HTML brief is intended to be opened directly from GitHub for convenient review.

## Current status

Planning and documentation baseline. Implementation has not started.

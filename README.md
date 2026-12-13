# You Had Got Message

A mobile-first, classic hidden-object web game platform with an admin-only visual editor.

## Project direction
- Vanilla JavaScript (ES modules), HTML and CSS. No React and no TypeScript.
- Phaser 3 powers both the player scene and editor canvas.
- Node.js + Express backend; SQLite initially behind a repository/service layer.
- Single-image and layered illustration scenes.
- Admin-authored pages with explicit start page and configured page navigation.
- No stars, points, score, timer scoring or leaderboard.
- Players find all required objects, then explicitly press Next.
- Anonymous player progress can resume.

## Project documentation
- [Project design brief](docs/PROJECT-BRIEF.html)
- [Product requirements](docs/PRD.md)
- [Phase progress tracker](docs/PROGRESS.md)
- [Architecture decisions](docs/ARCHITECTURE-DECISIONS.md)
- [Runtime data and asset storage](docs/RUNTIME-DATA.md)

## Local development
Requirements: Node.js 18.16.1 or newer and pnpm 9.15.4.

```bash
corepack enable
pnpm install
cp .env.example .env
# Change ADMIN_PASSWORD and ADMIN_SESSION_SECRET in .env.
pnpm dev
```

- Player: http://localhost:5173/
- Admin studio: http://localhost:5173/admin.html
- API health: http://localhost:3000/api/health

The development-only default admin password is `local-development-only-change-me`. Change it in `.env`. Production startup requires an `ADMIN_PASSWORD` of at least 12 characters. Use a separate random `ADMIN_SESSION_SECRET` in production. Admin sessions are signed, HttpOnly and SameSite=Strict. Runtime SQLite data is stored under `data/` and excluded from Git. Uploaded assets are stored under `ASSET_DIRECTORY` (default `./data/uploads`) in per-game and per-page folders; see [Runtime data and asset storage](docs/RUNTIME-DATA.md).

## Tests
```bash
pnpm test:unit
pnpm build
```
Browser automation and Playwright remain deferred. M4 does not include publishing or layered-scene editing; those are M5–M6.


## Interactive scene authoring

The M5 interaction schema and worked example are documented in [`docs/INTERACTIVE-SCENE-EDITOR-MANUAL.html`](docs/INTERACTIVE-SCENE-EDITOR-MANUAL.html). The example configuration is [`docs/examples/mystery-room.interactions.json`](docs/examples/mystery-room.interactions.json). Interactive scene definitions are data-driven; the shared interaction runtime evaluates state changes and safe declarative conditions without executing game-authored JavaScript.

# Runtime data and asset storage

Runtime content is deliberately kept outside source control. The repository contains application code, migrations, documentation and source-controlled demo fixtures; it must not contain a developer's SQLite database or admin-uploaded game content.

## Default local layout

```text
data/                         # ignored by Git
├── app.sqlite                # SQLite database (DATABASE_PATH)
├── app.sqlite-wal            # SQLite write-ahead log, when present
├── app.sqlite-shm            # SQLite shared-memory file, when present
└── uploads/                  # asset storage root (ASSET_DIRECTORY)
    ├── <game-id>/
    │   ├── shared/
    │   └── pages/
    │       └── <page-id>/
    │           ├── background/
    │           ├── props/
    │           ├── hidden-objects/
    │           ├── animations/
    │           ├── audio/
    │           └── fonts/
    └── ...
```

The SQLite database stores asset IDs, metadata, checksums and relative storage names. Binary uploads are written under the matching game/page directory. The API continues to expose them through `/uploads/` URLs.

Shared assets are stored under `<game-id>/shared/`. Page-specific assets are stored under `<game-id>/pages/<page-id>/<asset-folder>/`.

## Configuration

- `DATABASE_PATH`: SQLite database file; defaults to `./data/app.sqlite`.
- `ASSET_DIRECTORY`: root directory for uploaded binaries; defaults to `./data/uploads`.

Both paths can be moved to a persistent volume in deployment. Back up the SQLite database and the asset directory together because the database references the files by relative storage name.

## Existing uploads

Existing assets stored directly in the configured asset directory remain available at their current URLs. New uploads use the per-game/per-page folder structure. No database migration is required for this storage-name change.

## Source-controlled content

Demo fixtures, application code and SQL migrations remain in Git. Admin-created drafts, SQLite databases, uploaded binaries and generated runtime content do not. Do not place user-authored game assets under source-controlled application or public asset directories.

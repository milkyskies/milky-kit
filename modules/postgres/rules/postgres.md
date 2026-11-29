---
paths:
  - "**/db/**/*.ts"
  - "**/db/**/*.rs"
  - "**/drizzle/**"
  - "**/drizzle.config.ts"
  - "docker-compose.yml"
---

# Postgres

This module ships a root `docker-compose.yml` for a local Postgres and the mise tasks for the database lifecycle. The query runtime belongs to the template's own rules: `effect-sql.md` for Effect projects, `hono-patterns.md` for Hono.

## Local Postgres

- `mise run db:up` runs `docker compose up -d --wait` and returns when the server accepts connections.
- `mise run db:reset` deletes the volume, starts a fresh server, runs `db:migrate`, then runs `db:seed` if the project defines one.
- `mise run db:migrate` applies pending migrations. A template that ships its own task keeps it (`axum-api` runs its cargo migrator). Otherwise the task runs the `db:migrate` script of every workspace package that has one.
- The image is `pgvector/pgvector:pg18`. Postgres 18 images mount the volume at `/var/lib/postgresql`, not `/var/lib/postgresql/data`.
- User, password and database name all default to the project name, so the local URL is `postgres://<project>:<project>@localhost:5432/<project>`.
- Override `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` or `POSTGRES_PORT` in a `.env` file next to `docker-compose.yml`. Change the app's `DATABASE_URL` to match.

## Vector columns

The image carries the `vector` extension. A migration enables it with `CREATE EXTENSION IF NOT EXISTS vector;`. `drizzle-orm/effect-postgres` 1.0.0-rc.6 throws on reading a `vector` column, so an Effect project reads vectors through plain `sql` statements.

## Migrations

`drizzle-kit generate` writes migrations from `schema.ts`. The schema is the single source of truth.

### Parallel branches, drizzle-kit 1.0

drizzle-kit 1.0 writes one folder per migration: `<timestamp>_<name>/migration.sql` plus `snapshot.json`. Run `pnpm exec drizzle-kit check` (or `bun run drizzle-kit check`) from the app directory after merging main.

- `check` passes when the two branches changed unrelated things. Keep both folders.
- `check` reports a conflict when the two branches changed the same thing. Delete the folder your branch added, run `db:generate`, and re-apply your hand edits.
- Do not run `drizzle-kit generate --fix-conflicts` once main's migration has run on a shared database. The flag deletes the folders of both branches.

### Parallel branches, drizzle-kit 0.31

drizzle-kit 0.31 writes `NNNN_name.sql`, `meta/NNNN_snapshot.json` and an entry in the shared `meta/_journal.json`. Two branches that each add a migration off the same base collide in `meta/`. Never hand-merge `_journal.json` or a snapshot.

1. `git merge origin/main`.
2. Take main's meta folder whole: `git checkout origin/main -- apps/api/drizzle/migrations/meta/`.
3. Delete the `.sql` file your branch added, plus any snapshot in `meta/` that main does not have.
4. Run `db:generate` from the app directory. drizzle-kit writes a fresh migration at the next free index.
5. Re-apply the hand edits that `generate` cannot infer, such as backfills and data moves.
6. Run `mise run db:reset` to prove the migrations apply from scratch.

Git can merge two branches cleanly and still leave a type error: main adds a fixture for a type, and your branch adds a required field to the same type. Run the typecheck after the merge.

### Adding a `NOT NULL` column to a table with rows

`drizzle-kit generate` emits `ADD COLUMN ... NOT NULL`, which fails on a table with rows. Pick one fix:

- Give the column a `.default(...)` in `schema.ts`. The generated statement carries the default and runs in one step.
- Edit the generated SQL into three steps: add the column as nullable, `UPDATE` to backfill, then `ALTER COLUMN ... SET NOT NULL`.

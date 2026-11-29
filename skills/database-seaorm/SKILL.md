---
name: database-seaorm
description: Database operations — create migrations, modify schema, check migration status, and manage PostgreSQL tables (SeaORM). Use when adding/changing tables, fields, indexes, constraints, or working with migrations.
argument-hint: <action> (e.g. "add a tasks table", "add field to agent", "create migration for reminders", "status")
---

# Database: $ARGUMENTS

Perform database schema and migration operations for **$ARGUMENTS**.

## How the database works

- **PostgreSQL** connected via `DATABASE_URL` in the project root's `.env`
- **SeaORM** — entity-based ORM, async-native, no database connection needed to compile
- **Migrations** are Rust files in `apps/db/src/` implementing `MigrationTrait`, listed in `apps/db/src/lib.rs`

Run every command from the project root. Start the local server with `mise run db:up`.

## Creating a new migration

### Step 1 — Generate the migration stub

```bash
sea-orm-cli migrate generate -d apps/db <name>
```

The command creates `apps/db/src/m<timestamp>_<name>.rs` and registers the migration in `apps/db/src/lib.rs`.

### Step 2 — Fill in the up/down methods

Replace both `todo!()` bodies in the new file.

### Step 3 — Apply the migration

```bash
mise run db:migrate
```

### Step 4 — Regenerate entities

```bash
sea-orm-cli generate entity \
    --output-dir packages/infrastructure/src/db/entities \
    --with-serde both \
    --date-time-crate time
```

`sea-orm-cli` reads `DATABASE_URL` from `.env`.

### Step 5 — Add the repository

- Domain model in `packages/domain/src/models/`
- Repository trait in `packages/domain/src/repositories/`
- Implementation in `packages/infrastructure/src/db/repositories/` using SeaORM
- Declare each new file in the `.rs` file named after its directory (`models.rs`, `repositories.rs`)

### Step 6 — Verify

```bash
mise run fmt
mise run check
```

## Status and rollback

| Command | Effect |
|---|---|
| `mise run db:status` | Show which migrations are applied |
| `cargo run -p <project>-db -- rollback` | Revert the last migration |
| `cargo run -p <project>-db -- reset` | Drop every table and its data, then apply all migrations |

## Modifying an existing table

**Never edit an existing migration file.** Create a new migration that alters the table.

## Schema conventions

- Use `IF NOT EXISTS` for idempotency
- Always add `created_at` and `updated_at`
- Use `CHECK` constraints for enum-like fields
- Add indexes for fields used in WHERE clauses

## Checklist

- [ ] Migration file created via `sea-orm-cli migrate generate`
- [ ] Up and down methods filled in
- [ ] Migration listed in `apps/db/src/lib.rs`
- [ ] Migration applied
- [ ] Entities regenerated
- [ ] Repository trait + implementation added
- [ ] `mise run check` passes

---
paths:
  - "**/*.rs"
  - "**/*.sql"
  - "migrations/**"
---

# Database: PostgreSQL + sqlx

## ORM

- **sqlx** — compile-time checked SQL queries
- Queries use `sqlx::query!()` / `sqlx::query_as!()` macros that verify SQL against the real schema at build time
- A build without `DATABASE_URL` checks queries against `.sqlx/` instead. Set `SQLX_OFFLINE=true` to force the same when `DATABASE_URL` is set (CI)
- `.sqlx/` directory contains offline query metadata — committed to git
- sqlx 0.9 takes two separate features for the runtime and TLS: `cargo add sqlx --features postgres,runtime-tokio,tls-rustls,macros,migrate`
- Install the CLI at the same version as the `sqlx` crate: `cargo install --locked sqlx-cli@<version> --no-default-features --features postgres,rustls`

## Migrations

Migration files are `.sql` files with timestamp-based names.

### Creating migrations

```bash
sqlx migrate add --source packages/infrastructure/pg_migrations add_notifications
```

The command creates `<timestamp>_add_notifications.sql`. Add `-r` for a reversible `.up.sql` and `.down.sql` pair. Write the SQL into the new file:

```sql
CREATE TABLE IF NOT EXISTS notification (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    message     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Schema conventions

- Always use `IF NOT EXISTS` for all CREATE statements (idempotency)
- Always add `created_at` and `updated_at` with `DEFAULT now()`
- Use `CHECK` constraints for enum-like fields
- Use `TEXT` for string fields, `JSONB` for structured data
- Add indexes for fields used in WHERE clauses

### After schema changes

```bash
sqlx migrate run --source packages/infrastructure/pg_migrations
cargo sqlx prepare --workspace -- --all-targets   # regenerate .sqlx/ offline metadata, including queries in tests
```

## Repository pattern

- **Domain models** (`packages/domain/src/models/`) — pure Rust, no sqlx imports
- **Repository traits** (`packages/domain/src/repositories/`) — async traits
- **Repository implementations** (`packages/infrastructure/src/db/pg_repositories/`) — use `sqlx::query!()` macros

## sqlx query rules

- Use `&val` for `String` parameters, `.as_deref()` for `Option<String>`
- Row structs don't need `#[derive(sqlx::FromRow)]` — the macro handles field mapping
- Only SELECT columns you actually use
- `query()` and `query_scalar()` accept only `&'static str`. Wrap SQL built at runtime in `sqlx::AssertSqlSafe`, and only after checking that no user input reaches the string. Values always go through bind parameters

## Migration rules

- **Never edit an existing migration file.** Create a new migration instead.
- **Always create migration files with `sqlx migrate add`**, never by hand.
- **Never run raw DDL against the database.** Always use migration files.
- **Never delete `.sqlx/` directory.**

# templates/axum-api

Rust + Axum API with SeaORM + Postgres. Clean-architecture split: `domain/` → `application/use_case/` → `infrastructure/` → `presentation/`. Tracked migrations + entity types via SeaORM's codegen.

The Rust counterpart to `effect-api` — same domain/use-case discipline, different paradigm. Result-typed errors instead of Effect's typed channel; trait objects + `tower::Layer` instead of `Layer`/`Context`.

## Capabilities

| Capability | Status | Source |
|---|:---:|---|
| HTTP server | ✓ | Axum |
| OpenAPI spec | ✓ | `utoipa` derive macros + `utoipa-axum` |
| Swagger UI | ✓ | `utoipa-swagger-ui` mounted at `/swagger-ui` |
| Postgres | ✓ | SeaORM + sqlx pool |
| Migrations | ✓ | SeaORM Migrator (`apps/db` workspace member) |
| Entity codegen | ✓ | `sea-orm-cli generate entity` |
| Typed errors | ✓ | `Result<T, AppError>` + `thiserror` |
| Tracing | ✓ | `tracing` + `tower-http`'s `TraceLayer` |
| Tower middleware | ✓ | CORS and tracing via `tower-http` |
| Tests | ✓ | `cargo nextest`; `proptest` and `tokio` test time are added when needed |

## Stack

- **Runtime**: Tokio
- **Language**: Rust 2024 edition, stable toolchain (1.94 or newer, which SeaORM 2 requires)
- **HTTP**: `axum`
- **DB**: `sea-orm` 2 (entities + queries) + `sea-orm-migration` (migrations), on `sqlx` underneath
- **OpenAPI**: `utoipa` + `utoipa-axum` + `utoipa-swagger-ui`
- **Test**: `cargo nextest run`
- **Format**: `cargo fmt`
- **Lint**: `cargo clippy -- -D warnings`

## Workspace layout

Each clean-architecture layer is its own crate; cross-layer dependencies are enforced at the Cargo workspace level (the `domain` crate has no dependency on `infrastructure`, etc.). Each package is named `{{project_name}}-<directory>`, and `[lib] name` keeps the directory name, so code imports `domain::`.

```
Cargo.toml                  Workspace manifest
docker-compose.yml          Local Postgres
packages/
├── domain/                 Pure crate: models, repository traits, errors
│   └── src/
│       ├── lib.rs
│       ├── models.rs       Plain Rust structs (newtypes welcome)
│       ├── repositories.rs Repository traits (interfaces)
│       └── errors.rs       Domain error types
├── application/            Use cases: <verb>_<resource>.rs orchestrations
│   └── src/
│       ├── lib.rs
│       ├── use_case.rs
│       └── use_case/
└── infrastructure/         SeaORM-backed repository impls
    └── src/
        ├── lib.rs
        ├── db.rs
        └── db/
            ├── entities/   Generated entity types (sea-orm-cli output)
            └── repositories/  Trait impls
apps/
├── api/                    HTTP server: presentation only
│   └── src/
│       ├── config.rs
│       ├── lib.rs          AppState and the public modules
│       ├── main.rs         Composition root (wires packages together)
│       └── presentation.rs Routes, DTOs, error → HTTP mapping
└── db/                     SeaORM migrator binary
    └── src/
        ├── lib.rs          Migrator: the ordered migration list
        ├── main.rs         migrate | status | rollback | reset
        └── m<timestamp>_<name>.rs
```

## First-run

Install the two cargo tools once:

```bash
cargo install sea-orm-cli@2.0.4
cargo install --locked cargo-nextest
```

Then, from the project root:

```bash
cp .env.example .env
docker compose up -d
mise run db:migrate
mise run dev:api
```

Open `http://localhost:3000/swagger-ui` for Swagger UI.

After schema changes:

```bash
mise run db:migrate
sea-orm-cli generate entity \
    --output-dir packages/infrastructure/src/db/entities \
    --with-serde both \
    --date-time-crate time
```

`sea-orm-cli` reads `DATABASE_URL` from `.env`.

## The discipline

The `clean-architecture.md` rule file enforces:

- **`domain/` is pure**: no SeaORM, no Axum, no Tokio. Plain Rust + std + minimal helpers.
- **Use cases own orchestration**: `application/use_case/<verb>_<resource>.rs`. Take repository traits as parameters.
- **Repositories are traits**: defined in `domain/repositories/`, implemented in `infrastructure/db/`.
- **Handlers in `presentation/` are shims**: extract input → call use case → map result. Never inline business logic.
- **`AppError` maps once**: `From<RepositoryError> for AppError`, then `IntoResponse for AppError` — error wire shape lives in one place.

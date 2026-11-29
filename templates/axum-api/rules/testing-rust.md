---
paths:
  - "**/*.rs"
  - "Cargo.toml"
---

# Rust testing conventions

This file is the Rust-specific tool layer for `modules/core/rules/testing.md`. Read that first for when a test is worth writing and the three tiers. Anything below is Rust-flavor — `cargo nextest`, `proptest`, `sqlx::test`, `tokio::test`.

## Domain-tier tests

All no-I/O tests live inline in the source file via `#[cfg(test)] mod tests`. This covers pure functions on models, domain services, and use cases with stubbed repositories.

Pure functions on models (`packages/domain/src/models/<resource>.rs`):

```rust
impl Post {
    pub fn is_edited(&self) -> bool {
        self.updated_at > self.created_at
    }
}

#[cfg(test)]
mod tests {
    use time::{Duration, OffsetDateTime};

    use super::*;

    #[test]
    fn post_changed_after_creation_counts_as_edited() {
        let post = Post {
            id: "post-1".to_string(),
            title: "Title".to_string(),
            body: "Body".to_string(),
            created_at: OffsetDateTime::UNIX_EPOCH,
            updated_at: OffsetDateTime::UNIX_EPOCH + Duration::SECOND,
        };

        assert!(post.is_edited());
    }
}
```

Domain services (`packages/domain/src/services/<concept>.rs`): same `#[cfg(test)] mod tests` pattern at the bottom of the source file.

Use cases with stubbed repositories (`packages/application/src/use_case/<verb>_<resource>.rs`). The crate needs `async-trait` and `tokio` (features `macros`, `rt`) as dev-dependencies; the scaffold ships both.

```rust
#[cfg(test)]
mod tests {
    use async_trait::async_trait;

    use super::*;

    struct EchoPostRepository;

    #[async_trait]
    impl PostRepository for EchoPostRepository {
        async fn create(&self, post: &Post) -> RepositoryResult<Post> {
            Ok(post.clone())
        }

        // Stub every other trait method with `unimplemented!()`.
    }

    #[tokio::test]
    async fn new_post_has_never_been_edited() {
        let input = CreatePostInput {
            title: "Title".to_string(),
            body: "Body".to_string(),
        };

        let post = create_post(&EchoPostRepository, input)
            .await
            .expect("the stub repository never fails");

        assert_eq!(post.created_at, post.updated_at);
    }
}
```

- `#[tokio::test]` for async, `#[test]` for sync. Group related tests in the same `mod tests`. One `use super::*` at the top.
- Stub repositories by impl'ing the trait inline. No mocking library required: the trait abstraction makes hand-rolled stubs trivial.
- Test names are `snake_case` sentences about behaviour. `mise run check` builds with `-D warnings`, so an upper-case prefix fails the `non_snake_case` lint.

## Integration-tier tests

Integration tests live in `apps/api/tests/`, because `apps/api` is the one crate that depends on every layer. Cargo discovers each `.rs` file directly under `tests/`. Test the use case against a real Postgres. Don't write isolated repository tests; testing the use case exercises the repository transitively.

```bash
cargo add -p <project>-api --dev sqlx --features postgres,runtime-tokio,macros,migrate
cargo add -p <project>-api --dev <project>-db --path apps/db
```

Keep the `sqlx` version on the same minor release as the one `sea-orm` depends on (`cargo tree -i sqlx`).

```rust
// apps/api/tests/create_post.rs
use application::use_case::create_post::{CreatePostInput, create_post};
use db::{Migrator, MigratorTrait};
use domain::repositories::post_repository::PostRepository;
use infrastructure::db::repositories::post_repository::SeaPostRepository;
use sea_orm::SqlxPostgresConnector;
use sqlx::PgPool;

#[sqlx::test(migrations = false)]
async fn created_post_can_be_read_back(pool: PgPool) {
    let connection = SqlxPostgresConnector::from_sqlx_postgres_pool(pool);
    Migrator::up(&connection, None)
        .await
        .expect("migrations apply to an empty database");
    let repository = SeaPostRepository::new(connection);
    let input = CreatePostInput {
        title: "Title".to_string(),
        body: "Body".to_string(),
    };

    let created = create_post(&repository, input).await.expect("create");
    let stored = repository.find_by_id(&created.id).await.expect("find");

    assert_eq!(stored.title, "Title");
}
```

- `#[sqlx::test]` creates a fresh database for each test on the server in `DATABASE_URL`, so tests run in parallel. The database role needs permission to create databases.
- `migrations = false` turns off sqlx's own migration runner. `Migrator::up` applies the SeaORM migrations instead.
- One file per use case (`create_post.rs`, `checkout_order.rs`).

## E2E-tier tests (opt-in)

Drive the real router through `axum_test::TestServer`. The setup is the integration-tier setup plus two dev-dependencies:

```bash
cargo add -p <project>-api --dev axum-test serde_json
```

```rust
// apps/api/tests/posts_e2e.rs
use api::AppState;
use api::presentation::routes::app_router;
use axum::http::StatusCode;
use axum_test::TestServer;
use db::{Migrator, MigratorTrait};
use sea_orm::SqlxPostgresConnector;
use serde_json::json;
use sqlx::PgPool;

#[sqlx::test(migrations = false)]
async fn posting_a_post_returns_created(pool: PgPool) {
    let db = SqlxPostgresConnector::from_sqlx_postgres_pool(pool);
    Migrator::up(&db, None)
        .await
        .expect("migrations apply to an empty database");
    let server = TestServer::new(app_router(AppState { db }));

    let response = server
        .post("/api/posts")
        .json(&json!({ "title": "Title", "body": "Body" }))
        .await;

    response.assert_status(StatusCode::CREATED);
}
```

- `TestServer::new` panics when the server cannot start. `TestServer::try_new` returns the error instead.
- One file per resource or per user flow.
- Only add when the wire matters separately from the use case.

## Property tests

Use `proptest` (`cargo add -p <project>-domain --dev proptest`) for functions with wide input spaces (parsers, serialization round-trips, state machines):

```rust
use proptest::prelude::*;

proptest! {
    #[test]
    fn money_addition_is_commutative(a: i32, b: i32) {
        let x = Money::cents(a.into());
        let y = Money::cents(b.into());
        prop_assert_eq!(x + y, y + x);
    }
}
```

Add when a domain-tier test feels like it's only covering the happy path.

## Keep tests fast

- No network in domain-tier tests. External clients go through trait abstractions; stub the trait.
- No `std::thread::sleep`. Use `#[tokio::test(start_paused = true)]` for time-dependent logic, and `tokio::time::advance(duration)` to move the test clock. Both need tokio's `test-util` feature as a dev-dependency.
- `cargo test --release` for property tests that are slow under default optimization; default profile is fine otherwise.
- `cargo nextest run` for parallelism and better output. `mise run check` uses it, so install it once with `cargo install --locked cargo-nextest`.

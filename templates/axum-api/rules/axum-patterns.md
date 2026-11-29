---
paths:
  - "**/presentation/**/*.rs"
---

# Axum Patterns

## Handler conventions

- Handlers live in `apps/api/src/presentation/` -- one file per resource (e.g. `post_handler.rs`).
- Handlers are thin: extract input, call the repository or use case, return a response. No business logic.
- Use `axum::extract::State` to access the database pool (or an app state struct).
- Use `axum::extract::Path` for URL parameters, `axum::extract::Json` for request bodies.
- Return `axum::Json<T>` for success, or use `axum::response::IntoResponse` for error types.

## Route registration

- `app_router(state)` in `presentation/routes.rs` builds the whole router.
- Register handlers with `utoipa_axum`'s `OpenApiRouter` and `routes!`. One call serves the route and adds it to the OpenAPI document. Handlers that share a path go in the same `routes!` call:
  ```rust
  let (router, api) = OpenApiRouter::with_openapi(ApiDoc::openapi())
      .routes(routes!(post_handler::list_posts, post_handler::create_post))
      .routes(routes!(
          post_handler::get_post,
          post_handler::update_post,
          post_handler::delete_post
      ))
      .with_state(state)
      .split_for_parts();
  ```
- The path and method come from each handler's `#[utoipa::path(...)]`. Path parameters use braces: `/api/posts/{id}`.

## Middleware

- **CORS**: use `tower_http::cors::CorsLayer`. The scaffold starts with `CorsLayer::very_permissive()`; set the allowed origins, methods, and headers before deploying.
- **Tracing**: use `tower_http::trace::TraceLayer` for request/response logging.
- Apply middleware as layers on the router in `main.rs`:
  ```rust
  app_router(state).layer(TraceLayer::new_for_http()).layer(cors)
  ```

## State

- `AppState` in `apps/api/src/lib.rs` holds the `sea_orm::DatabaseConnection`.
- `app_router` passes it in via `.with_state(state)`.
- Handlers extract it with `State(state): State<AppState>`.

## Error handling

- `AppError` in `presentation/error.rs` wraps domain errors and implements `IntoResponse`. Handlers return `Result<T, AppError>` and propagate with `?`.
- Map domain errors to HTTP status codes in that one place (e.g. `RepositoryError::NotFound` to 404).
- Never expose internal error details to clients: log them, return a generic message.

## OpenAPI

- Annotate every handler with `#[utoipa::path(...)]`. `routes!` collects the paths and the schemas the paths reference.
- `presentation/openapi.rs` holds only document-level metadata.
- Swagger UI is served at `/swagger-ui` via `utoipa_swagger_ui::SwaggerUi`.

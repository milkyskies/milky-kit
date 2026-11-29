use application::use_case::create_post::{self, CreatePostInput};
use application::use_case::update_post::{self, UpdatePostInput};
use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use domain::repositories::post_repository::PostRepository;
use infrastructure::db::repositories::post_repository::SeaPostRepository;

use super::dto::{CreatePostRequest, PostDto, PostListResponse, UpdatePostRequest};
use super::error::AppError;
use crate::AppState;

#[utoipa::path(
    get,
    path = "/api/posts",
    responses(
        (status = 200, description = "List all posts", body = PostListResponse)
    )
)]
pub async fn list_posts(State(state): State<AppState>) -> Result<Json<PostListResponse>, AppError> {
    let repository = SeaPostRepository::new(state.db);
    let posts = repository.find_all().await?;

    Ok(Json(PostListResponse {
        posts: posts.into_iter().map(PostDto::from).collect(),
    }))
}

#[utoipa::path(
    get,
    path = "/api/posts/{id}",
    params(
        ("id" = String, Path, description = "Post ID")
    ),
    responses(
        (status = 200, description = "Post found", body = PostDto),
        (status = 404, description = "Post not found")
    )
)]
pub async fn get_post(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<PostDto>, AppError> {
    let repository = SeaPostRepository::new(state.db);
    let post = repository.find_by_id(&id).await?;

    Ok(Json(post.into()))
}

#[utoipa::path(
    post,
    path = "/api/posts",
    request_body = CreatePostRequest,
    responses(
        (status = 201, description = "Post created", body = PostDto)
    )
)]
pub async fn create_post(
    State(state): State<AppState>,
    Json(payload): Json<CreatePostRequest>,
) -> Result<(StatusCode, Json<PostDto>), AppError> {
    let repository = SeaPostRepository::new(state.db);
    let input = CreatePostInput {
        title: payload.title,
        body: payload.body,
    };
    let post = create_post::create_post(&repository, input).await?;

    Ok((StatusCode::CREATED, Json(post.into())))
}

#[utoipa::path(
    patch,
    path = "/api/posts/{id}",
    params(
        ("id" = String, Path, description = "Post ID")
    ),
    request_body = UpdatePostRequest,
    responses(
        (status = 200, description = "Post updated", body = PostDto),
        (status = 404, description = "Post not found")
    )
)]
pub async fn update_post(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Json(payload): Json<UpdatePostRequest>,
) -> Result<Json<PostDto>, AppError> {
    let repository = SeaPostRepository::new(state.db);
    let input = UpdatePostInput {
        title: payload.title,
        body: payload.body,
    };
    let post = update_post::update_post(&repository, &id, input).await?;

    Ok(Json(post.into()))
}

#[utoipa::path(
    delete,
    path = "/api/posts/{id}",
    params(
        ("id" = String, Path, description = "Post ID")
    ),
    responses(
        (status = 204, description = "Post deleted"),
        (status = 404, description = "Post not found")
    )
)]
pub async fn delete_post(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<StatusCode, AppError> {
    let repository = SeaPostRepository::new(state.db);
    repository.delete(&id).await?;

    Ok(StatusCode::NO_CONTENT)
}

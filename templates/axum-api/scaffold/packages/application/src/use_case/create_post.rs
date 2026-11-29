use domain::errors::RepositoryResult;
use domain::models::post::Post;
use domain::repositories::post_repository::PostRepository;
use time::OffsetDateTime;
use uuid::Uuid;

pub struct CreatePostInput {
    pub title: String,
    pub body: String,
}

pub async fn create_post(
    repository: &dyn PostRepository,
    input: CreatePostInput,
) -> RepositoryResult<Post> {
    let now = OffsetDateTime::now_utc();
    let post = Post {
        id: Uuid::new_v4().to_string(),
        title: input.title,
        body: input.body,
        created_at: now,
        updated_at: now,
    };

    repository.create(&post).await
}

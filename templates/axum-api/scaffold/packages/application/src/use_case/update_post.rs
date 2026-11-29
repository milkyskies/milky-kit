use domain::errors::RepositoryResult;
use domain::models::post::Post;
use domain::repositories::post_repository::PostRepository;
use time::OffsetDateTime;

pub struct UpdatePostInput {
    pub title: Option<String>,
    pub body: Option<String>,
}

pub async fn update_post(
    repository: &dyn PostRepository,
    id: &str,
    input: UpdatePostInput,
) -> RepositoryResult<Post> {
    let existing = repository.find_by_id(id).await?;
    let updated = Post {
        title: input.title.unwrap_or(existing.title),
        body: input.body.unwrap_or(existing.body),
        updated_at: OffsetDateTime::now_utc(),
        ..existing
    };

    repository.update(&updated).await
}

#[cfg(test)]
mod tests {
    use async_trait::async_trait;

    use super::*;

    struct StubPostRepository;

    #[async_trait]
    impl PostRepository for StubPostRepository {
        async fn find_all(&self) -> RepositoryResult<Vec<Post>> {
            unimplemented!()
        }

        async fn find_by_id(&self, id: &str) -> RepositoryResult<Post> {
            Ok(Post {
                id: id.to_string(),
                title: "Old title".to_string(),
                body: "Old body".to_string(),
                created_at: OffsetDateTime::UNIX_EPOCH,
                updated_at: OffsetDateTime::UNIX_EPOCH,
            })
        }

        async fn create(&self, _post: &Post) -> RepositoryResult<Post> {
            unimplemented!()
        }

        async fn update(&self, post: &Post) -> RepositoryResult<Post> {
            Ok(post.clone())
        }

        async fn delete(&self, _id: &str) -> RepositoryResult<()> {
            unimplemented!()
        }
    }

    #[tokio::test]
    async fn omitted_fields_keep_their_stored_values() {
        let input = UpdatePostInput {
            title: Some("New title".to_string()),
            body: None,
        };

        let updated = update_post(&StubPostRepository, "post-1", input)
            .await
            .expect("the stub repository never fails");

        assert_eq!(updated.title, "New title");
        assert_eq!(updated.body, "Old body");
        assert_eq!(updated.created_at, OffsetDateTime::UNIX_EPOCH);
        assert!(updated.updated_at > OffsetDateTime::UNIX_EPOCH);
    }
}

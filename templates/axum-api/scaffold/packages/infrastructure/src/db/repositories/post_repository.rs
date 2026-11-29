use async_trait::async_trait;
use sea_orm::ActiveValue::{NotSet, Set, Unchanged};
use sea_orm::{ActiveModelTrait, DatabaseConnection, DbErr, EntityTrait, QueryOrder, SqlErr};

use domain::errors::{RepositoryError, RepositoryResult};
use domain::models::post::Post;
use domain::repositories::post_repository::PostRepository;

use crate::db::entities::posts;

pub struct SeaPostRepository {
    connection: DatabaseConnection,
}

impl SeaPostRepository {
    pub fn new(connection: DatabaseConnection) -> Self {
        Self { connection }
    }
}

fn to_domain(model: posts::Model) -> Post {
    Post {
        id: model.id,
        title: model.title,
        body: model.body,
        created_at: model.created_at.to_utc(),
        updated_at: model.updated_at.to_utc(),
    }
}

fn to_repository_error(error: DbErr) -> RepositoryError {
    if let Some(SqlErr::UniqueConstraintViolation(message)) = error.sql_err() {
        return RepositoryError::Conflict(message);
    }

    match error {
        DbErr::RecordNotFound(message) => RepositoryError::NotFound(message),
        DbErr::RecordNotUpdated => RepositoryError::NotFound("no row was updated".to_string()),
        other => RepositoryError::Internal(other.to_string()),
    }
}

#[async_trait]
impl PostRepository for SeaPostRepository {
    async fn find_all(&self) -> RepositoryResult<Vec<Post>> {
        let models = posts::Entity::find()
            .order_by_desc(posts::Column::CreatedAt)
            .all(&self.connection)
            .await
            .map_err(to_repository_error)?;

        Ok(models.into_iter().map(to_domain).collect())
    }

    async fn find_by_id(&self, id: &str) -> RepositoryResult<Post> {
        posts::Entity::find_by_id(id)
            .one(&self.connection)
            .await
            .map_err(to_repository_error)?
            .map(to_domain)
            .ok_or_else(|| RepositoryError::NotFound(format!("post {id}")))
    }

    async fn create(&self, post: &Post) -> RepositoryResult<Post> {
        let active_model = posts::ActiveModel {
            id: Set(post.id.clone()),
            title: Set(post.title.clone()),
            body: Set(post.body.clone()),
            created_at: Set(post.created_at.into()),
            updated_at: Set(post.updated_at.into()),
        };

        active_model
            .insert(&self.connection)
            .await
            .map(to_domain)
            .map_err(to_repository_error)
    }

    async fn update(&self, post: &Post) -> RepositoryResult<Post> {
        let active_model = posts::ActiveModel {
            id: Unchanged(post.id.clone()),
            title: Set(post.title.clone()),
            body: Set(post.body.clone()),
            created_at: NotSet,
            updated_at: Set(post.updated_at.into()),
        };

        active_model
            .update(&self.connection)
            .await
            .map(to_domain)
            .map_err(to_repository_error)
    }

    async fn delete(&self, id: &str) -> RepositoryResult<()> {
        let result = posts::Entity::delete_by_id(id)
            .exec(&self.connection)
            .await
            .map_err(to_repository_error)?;

        if result.rows_affected == 0 {
            return Err(RepositoryError::NotFound(format!("post {id}")));
        }

        Ok(())
    }
}

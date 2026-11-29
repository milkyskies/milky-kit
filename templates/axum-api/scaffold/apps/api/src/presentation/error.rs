use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use domain::errors::RepositoryError;

pub struct AppError(RepositoryError);

impl From<RepositoryError> for AppError {
    fn from(error: RepositoryError) -> Self {
        Self(error)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match &self.0 {
            RepositoryError::NotFound(_) => (StatusCode::NOT_FOUND, self.0.to_string()),
            RepositoryError::Conflict(_) => (StatusCode::CONFLICT, self.0.to_string()),
            RepositoryError::Internal(_) => {
                tracing::error!("{}", self.0);
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error".to_string(),
                )
            }
        };

        (status, message).into_response()
    }
}

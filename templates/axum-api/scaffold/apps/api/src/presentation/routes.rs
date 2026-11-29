use axum::Router;
use utoipa::OpenApi;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use utoipa_swagger_ui::SwaggerUi;

use super::openapi::ApiDoc;
use super::post_handler;
use crate::AppState;

pub fn app_router(state: AppState) -> Router {
    let (router, api) = OpenApiRouter::with_openapi(ApiDoc::openapi())
        .routes(routes!(post_handler::list_posts, post_handler::create_post))
        .routes(routes!(
            post_handler::get_post,
            post_handler::update_post,
            post_handler::delete_post
        ))
        .with_state(state)
        .split_for_parts();

    router.merge(SwaggerUi::new("/swagger-ui").url("/api-docs/openapi.json", api))
}

use utoipa::OpenApi;

#[derive(OpenApi)]
#[openapi(info(title = "{{project_name}}"))]
pub struct ApiDoc;

//! HTTP application for the Saka server.

mod config;
mod transport;

use axum::Router;

/// Builds the application router: Connect RPC, REST, and the SPA, plus Storybook on `/storybook`
/// unless `APP_MODE` is `production` (the default).
///
/// # Errors
///
/// When `APP_MODE` holds an unknown mode, or the SPA document cannot be set up (an `index.html`
/// without `</head>`, a bad `VITE_DEV_SERVER`).
pub fn build_app(base_url: Option<&str>) -> Result<Router, Box<dyn std::error::Error + Send + Sync>> {
    let https = transport::security::is_https(base_url);
    Ok(transport::router(config::AppMode::from_env()?, https)?)
}

/// Binds `addr` and serves the application until Ctrl-C; `APP_MODE` is read as in [`build_app`].
/// A `base_url` that starts with `https://` makes every response carry `Strict-Transport-Security`.
pub async fn serve(addr: &str, base_url: Option<&str>) -> std::io::Result<()> {
    let mode = config::AppMode::from_env().map_err(std::io::Error::other)?;
    transport::server::serve(addr, mode, transport::security::is_https(base_url)).await
}

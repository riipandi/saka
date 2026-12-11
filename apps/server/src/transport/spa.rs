//! The SPA. The server renders the whole document through vixum (the shell in `stub/head.html`
//! and `stub/body.html`, each page's head and status, the entry's tags); in a debug build started
//! by the Vite plugin (`VITE_DEV_SERVER` set) modules and assets are proxied to Vite, otherwise
//! they are served from `apps/server/frontend` (see `build.rs`).

use axum::Router;
use axum::extract::Request;
use axum::http::request::Parts;
use axum::http::{HeaderValue, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::Response;
use memory_serve::CacheControl;
use vixum::{Page, Route, Shell, Vixum};

use super::security;

fn shell() -> Shell {
    Shell::new("en")
        // The theme boot script goes after the markup that carries `<meta charset>` (which must sit
        // in the first 1024 bytes) and before every stylesheet the page adds, so the stored theme
        // is on `<html>` before the first paint. It is empty until the SPA is built.
        .head(concat!(
            include_str!("../../stub/head.html"),
            "<script>",
            include_str!("../../frontend/theme-boot.js"),
            "</script>"
        ))
        .body(include_str!("../../stub/body.html"))
        // The body and code faces; the other Allo obliques load only where a page uses them.
        .preload_fonts(&[
            "allo-font/fonts/webfonts/AlloVariableFriendly.woff2",
            "reddit-mono/files/reddit-mono-latin-wght-normal.woff2",
        ])
}

pub(super) fn router() -> Result<Router, vixum::Error> {
    #[cfg(debug_assertions)]
    if let Ok(origin) = std::env::var("VITE_DEV_SERVER") {
        return Ok(Vixum::dev(shell(), &origin, "/app/main.tsx")?.into_router(page));
    }
    let assets = memory_serve::load!()
        .index_file(None)
        .cache_control(CacheControl::NoCache)
        .html_cache_control(CacheControl::NoCache)
        .into_router()
        .layer(middleware::from_fn(immutable_assets));
    let manifest = include_str!("../../frontend/.vite/manifest.json");
    let routes = include_str!("../../frontend/routes.json");
    // Only this document carries the policy: Vite's dev document needs inline module scripts and
    // an HMR socket, and `/storybook` is a separate development surface.
    let theme_boot_hash = include_str!("../../frontend/theme-boot.sha256").trim();
    Ok(Vixum::embedded(shell(), manifest, routes, assets)?
        .document_header(
            header::CONTENT_SECURITY_POLICY,
            security::content_security_policy(theme_boot_hash),
        )
        .into_router(page))
}

/// The head and status for each navigation. The title and description are the route's
/// `staticData` (`pageTitle`, `pageDescription`) from the SPA, with the same template
/// `__root.tsx` uses, so a crawler reads what the browser shows; a path TanStack Router has no
/// route for answers 404 (the SPA still renders its not-found page). For data-driven pages,
/// match on `route.pattern` and load by `route.param(...)` here.
async fn page(_parts: Parts, route: Route) -> Page {
    let title = route
        .title()
        .map_or_else(|| "Saka".to_owned(), |title| format!("{title} - Saka"));
    let page = Page::new(title)
        .description(route.description().unwrap_or("Saka web application"))
        .noindex(true);
    match route {
        Route::NotFound => page.status(StatusCode::NOT_FOUND),
        Route::Matched { .. } | Route::Unknown => page,
    }
}

/// Vite content-hashes everything under `/assets/`, so a file there never changes. Every other file
/// (`favicon.*`, `manifest.json`) keeps its name across builds and is served `no-cache` above: the
/// browser revalidates with the ETag, so an unchanged file costs a 304 and a changed one lands at once.
async fn immutable_assets(req: Request, next: Next) -> Response {
    let hashed = req.uri().path().starts_with("/assets/");
    let mut res = next.run(req).await;
    if hashed && res.status().is_success() {
        res.headers_mut().insert(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=31536000, immutable"),
        );
    }
    res
}

#[cfg(test)]
mod tests {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use tower::ServiceExt;

    #[tokio::test]
    async fn a_page_renders_the_server_document() {
        let res = crate::transport::router(crate::config::AppMode::Production, false)
            .unwrap()
            .oneshot(Request::get("/").body(Body::empty()).unwrap())
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        assert!(
            res.headers()[header::CONTENT_TYPE]
                .to_str()
                .unwrap()
                .starts_with("text/html")
        );
        let html = to_bytes(res.into_body(), usize::MAX).await.unwrap();
        let html = String::from_utf8_lossy(&html);
        // "Home - Saka" from the SPA's route table, or "Saka" from a stub build without one.
        assert!(html.contains("<title>Home - Saka</title>") || html.contains("<title>Saka</title>"));
        assert!(html.contains("s-loader"));
        assert!(html.contains("<script type=\"module\""));
    }

    async fn get(path: &str, etag: Option<&axum::http::HeaderValue>) -> axum::response::Response {
        let mut req = Request::get(path);
        if let Some(etag) = etag {
            req = req.header(header::IF_NONE_MATCH, etag);
        }
        crate::transport::router(crate::config::AppMode::Production, false)
            .unwrap()
            .oneshot(req.body(Body::empty()).unwrap())
            .await
            .unwrap()
    }

    // `favicon.*` and `manifest.json` keep one name across builds, so any `max-age` lets a browser
    // keep a changed file for that long. `no-cache` makes it revalidate against the ETag, which
    // answers 304 while nothing changed. Only content-hashed `/assets/*` is cached for good.
    #[tokio::test]
    async fn unhashed_files_revalidate_and_hashed_assets_are_immutable() {
        let built = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("frontend");
        // The stub build has no public files, only its entry; a built SPA has the favicons and the
        // manifest. `routes.json` and `.vite/` are build metadata the router answers 404 for.
        let unhashed: Vec<String> = std::fs::read_dir(&built)
            .unwrap()
            .flatten()
            .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
            // An empty file is not served: the stub build's empty theme boot script is one.
            .filter(|entry| entry.metadata().is_ok_and(|meta| meta.len() > 0))
            .map(|entry| entry.file_name().to_string_lossy().into_owned())
            .filter(|name| name != "routes.json")
            .map(|name| format!("/{name}"))
            .collect();
        for path in unhashed {
            let res = get(&path, None).await;
            assert_eq!(res.status(), StatusCode::OK, "{path}");
            assert_eq!(res.headers()[header::CACHE_CONTROL], "no-cache", "{path}");

            let etag = res.headers()[header::ETAG].clone();
            let revalidated = get(&path, Some(&etag)).await;
            assert_eq!(revalidated.status(), StatusCode::NOT_MODIFIED, "{path}");
        }

        // The entry script, not whatever `read_dir` lists first: the stub build also writes an empty
        // font, and an empty file is not served, so picking it made the test depend on dir order.
        let asset = std::fs::read_dir(built.join("assets"))
            .unwrap()
            .flatten()
            .find(|entry| entry.file_name().to_string_lossy().ends_with(".js"))
            .expect("the build has at least its entry script");
        let path = format!("/assets/{}", asset.file_name().to_string_lossy());
        let res = get(&path, None).await;
        assert_eq!(res.status(), StatusCode::OK, "{path}");
        assert_eq!(
            res.headers()[header::CACHE_CONTROL],
            "public, max-age=31536000, immutable",
            "{path}"
        );
    }
}

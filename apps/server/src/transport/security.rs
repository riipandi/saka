//! The response headers every answer carries, whatever sends it.

use axum::extract::{Request, State};
use axum::http::{HeaderName, HeaderValue, header};
use axum::middleware::Next;
use axum::response::Response;

const BASELINE: [(HeaderName, HeaderValue); 4] = [
    (header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff")),
    (
        header::REFERRER_POLICY,
        HeaderValue::from_static("strict-origin-when-cross-origin"),
    ),
    (
        HeaderName::from_static("permissions-policy"),
        HeaderValue::from_static("camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
    ),
    (
        HeaderName::from_static("cross-origin-opener-policy"),
        HeaderValue::from_static("same-origin"),
    ),
];

/// Pinning a plain `http` origin would lock a developer's `localhost` out of it for a year, so
/// `Strict-Transport-Security` goes out only when the configured base URL is `https://`.
const HSTS: HeaderValue = HeaderValue::from_static("max-age=31536000; includeSubDomains");

/// Whether a configured base URL (`serve --base-url`) says the app is served over HTTPS.
pub(crate) fn is_https(base_url: Option<&str>) -> bool {
    base_url.is_some_and(|url| url.trim_start().to_ascii_lowercase().starts_with("https://"))
}

/// Sets the baseline headers on every response, including the ones a panic handler or a fallback
/// produces. `State` is whether to add `Strict-Transport-Security` ([`is_https`]).
pub(super) async fn baseline(State(https): State<bool>, req: Request, next: Next) -> Response {
    let mut res = next.run(req).await;
    let headers = res.headers_mut();
    for (name, value) in BASELINE {
        headers.insert(name, value);
    }
    if https {
        headers.insert(header::STRICT_TRANSPORT_SECURITY, HSTS);
    }
    res
}

#[cfg(test)]
mod tests {
    use axum::body::Body;
    use axum::http::{Request, header};
    use axum::response::Response;
    use tower::ServiceExt;

    use super::is_https;
    use crate::config::AppMode;

    async fn get(path: &str, https: bool) -> Response {
        crate::transport::router(AppMode::Production, https)
            .unwrap()
            .oneshot(Request::get(path).body(Body::empty()).unwrap())
            .await
            .unwrap()
    }

    fn assert_baseline(res: &Response, path: &str) {
        let headers = res.headers();
        assert_eq!(headers[header::X_CONTENT_TYPE_OPTIONS], "nosniff", "{path}");
        assert_eq!(headers[header::REFERRER_POLICY], "strict-origin-when-cross-origin", "{path}");
        assert_eq!(
            headers["permissions-policy"], "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
            "{path}"
        );
        assert_eq!(headers["cross-origin-opener-policy"], "same-origin", "{path}");
    }

    fn entry_asset() -> String {
        let built = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("frontend/assets");
        let name = std::fs::read_dir(built)
            .unwrap()
            .flatten()
            .map(|entry| entry.file_name().to_string_lossy().into_owned())
            .find(|name| name.ends_with(".js"))
            .expect("the build has at least its entry script");
        format!("/assets/{name}")
    }

    #[tokio::test]
    async fn every_kind_of_response_carries_the_baseline_headers() {
        let asset = entry_asset();
        for path in [
            "/",
            "/no/such/page",
            asset.as_str(),
            "/healthz",
            "/rpc/no.Such/Method",
            "/api/nope",
        ] {
            let res = get(path, false).await;
            assert_baseline(&res, path);
            assert!(!res.headers().contains_key(header::STRICT_TRANSPORT_SECURITY), "{path}");
        }
    }

    #[tokio::test]
    async fn hsts_follows_the_scheme_of_the_base_url() {
        let res = get("/healthz", true).await;
        assert_baseline(&res, "/healthz");
        assert_eq!(
            res.headers()[header::STRICT_TRANSPORT_SECURITY],
            "max-age=31536000; includeSubDomains"
        );

        assert!(is_https(Some("https://saka.example")));
        assert!(is_https(Some(" HTTPS://saka.example")));
        assert!(!is_https(Some("http://localhost:3000")));
        assert!(!is_https(Some("https.example")));
        assert!(!is_https(None));
    }
}

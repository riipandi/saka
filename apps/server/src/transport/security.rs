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

/// The policy of the production SPA document. `theme_boot_hash` is the base64 SHA-256 of the inline
/// theme boot script (`theme-boot.sha256`, written by the webapp build); it is the only inline
/// script, so `script-src` needs neither `'unsafe-inline'` nor a nonce.
///
/// Why each source:
/// - `style-src 'unsafe-inline'`: StyleX writes dynamic values as inline `style` attributes, which
///   a nonce cannot cover, and Base UI and the shell add `<style>` elements.
/// - `img-src https:`: Portext images come from any HTTPS host; `data:` and `blob:` are inlined
///   assets and FileUpload previews.
/// - `frame-src`: the hosts Portext embeds (`embed.ts`); a snippet frame is `srcdoc`, not a source.
/// - `connect-src 'self'`: RPC and REST are same-origin.
pub(crate) fn content_security_policy(theme_boot_hash: &str) -> HeaderValue {
    let policy = format!(
        "default-src 'self'; \
         script-src 'self' 'sha256-{theme_boot_hash}'; \
         style-src 'self' 'unsafe-inline'; \
         img-src 'self' https: data: blob:; \
         font-src 'self'; \
         connect-src 'self'; \
         frame-src https://www.youtube.com https://player.vimeo.com https://platform.twitter.com \
         https://codepen.io https://www.figma.com; \
         media-src 'self' https: blob:; \
         object-src 'none'; \
         base-uri 'self'; \
         form-action 'self'; \
         frame-ancestors 'none'"
    );
    HeaderValue::from_str(&policy).expect("the policy is printable ASCII: the hash is base64")
}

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
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, header};
    use axum::response::Response;
    use tower::ServiceExt;

    use super::is_https;
    use crate::config::AppMode;

    /// SHA-256 (FIPS 180-4), because the workspace has no digest crate and the hash test must not
    /// lean on the webapp build's own implementation.
    fn sha256(data: &[u8]) -> [u8; 32] {
        const K: [u32; 64] = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
            0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
            0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
            0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
            0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
            0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
            0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
            0xc67178f2,
        ];
        let mut h: [u32; 8] = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
        ];
        let mut message = data.to_vec();
        message.push(0x80);
        while message.len() % 64 != 56 {
            message.push(0);
        }
        message.extend_from_slice(&(data.len() as u64 * 8).to_be_bytes());
        for block in message.chunks(64) {
            let mut w = [0u32; 64];
            for (i, word) in block.chunks(4).enumerate() {
                w[i] = u32::from_be_bytes([word[0], word[1], word[2], word[3]]);
            }
            for i in 16..64 {
                let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
                let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
                w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
            }
            let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
            for i in 0..64 {
                let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
                let ch = (e & f) ^ (!e & g);
                let t1 = hh
                    .wrapping_add(s1)
                    .wrapping_add(ch)
                    .wrapping_add(K[i])
                    .wrapping_add(w[i]);
                let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
                let maj = (a & b) ^ (a & c) ^ (b & c);
                let t2 = s0.wrapping_add(maj);
                hh = g;
                g = f;
                f = e;
                e = d.wrapping_add(t1);
                d = c;
                c = b;
                b = a;
                a = t1.wrapping_add(t2);
            }
            for (state, value) in h.iter_mut().zip([a, b, c, d, e, f, g, hh]) {
                *state = state.wrapping_add(value);
            }
        }
        let mut out = [0u8; 32];
        for (chunk, word) in out.chunks_mut(4).zip(h) {
            chunk.copy_from_slice(&word.to_be_bytes());
        }
        out
    }

    fn base64(bytes: &[u8]) -> String {
        const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut out = String::new();
        for chunk in bytes.chunks(3) {
            let n = chunk
                .iter()
                .enumerate()
                .fold(0u32, |n, (i, b)| n | u32::from(*b) << (16 - 8 * i));
            for i in 0..=chunk.len() {
                out.push(char::from(ALPHABET[(n >> (18 - 6 * i) & 63) as usize]));
            }
            out.push_str(&"=".repeat(3 - chunk.len()));
        }
        out
    }

    fn sha256_base64(text: &str) -> String {
        base64(&sha256(text.as_bytes()))
    }

    #[test]
    fn the_digest_helper_matches_known_vectors() {
        assert_eq!(sha256_base64(""), "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=");
        assert_eq!(sha256_base64("abc"), "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=");
        // A message that spills into a second block.
        assert_eq!(
            sha256_base64("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
            "JI1qYdIGOLjlwCaTDD5gOaM85Flk/yFn9uzt1BnbBsE="
        );
    }

    async fn body(res: Response) -> String {
        String::from_utf8(to_bytes(res.into_body(), usize::MAX).await.unwrap().to_vec()).unwrap()
    }

    fn policy(res: &Response) -> Option<String> {
        res.headers()
            .get(header::CONTENT_SECURITY_POLICY)
            .map(|value| value.to_str().unwrap().to_owned())
    }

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

    // The inline script is allowed by hash alone, so the hash in the header must be the hash of the
    // bytes the document inlines. A build that changes the script but not the hash blocks the theme
    // boot in every browser and the page flashes the wrong theme.
    #[tokio::test]
    async fn the_policy_allows_exactly_the_inline_theme_boot_script() {
        let res = get("/", false).await;
        let csp = policy(&res).expect("the production document carries a policy");
        let html = body(res).await;
        let script = html
            .split("<script>")
            .nth(1)
            .and_then(|rest| rest.split("</script>").next())
            .expect("the shell head inlines the theme boot script");

        let hash = sha256_base64(script);
        assert!(csp.contains(&format!("script-src 'self' 'sha256-{hash}';")), "{csp}");
        let built = std::fs::read_to_string(
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("frontend/theme-boot.sha256"),
        )
        .unwrap();
        assert_eq!(built.trim(), hash, "theme-boot.sha256 is not the hash of theme-boot.js");

        for forbidden in ["'unsafe-eval'", "script-src 'self' 'unsafe-inline'", "'strict-dynamic'"] {
            assert!(!csp.contains(forbidden), "{forbidden}");
        }
        assert!(csp.contains("frame-ancestors 'none'") && csp.contains("object-src 'none'"));
    }

    #[tokio::test]
    async fn only_the_spa_document_carries_the_policy() {
        let asset = entry_asset();
        let unknown_page = get("/no/such/page", false).await;
        assert!(policy(&unknown_page).is_some(), "a 404 document is still the SPA");
        for path in [asset.as_str(), "/healthz", "/rpc/no.Such/Method", "/api/nope"] {
            assert!(policy(&get(path, false).await).is_none(), "{path}");
        }
    }

    #[cfg(storybook)]
    #[tokio::test]
    async fn the_development_storybook_has_no_policy_and_the_built_document_keeps_it() {
        let router = |path| async move {
            crate::transport::router(AppMode::Development, false)
                .unwrap()
                .oneshot(
                    Request::get(path)
                        .header(header::ACCEPT, "text/html")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap()
        };
        assert!(policy(&router("/storybook/").await).is_none());
        assert!(policy(&router("/").await).is_some());
    }
}

---
status: done
created: 2026-12-11T18:10:55+07:00
updated: 2026-12-11T18:41:21+07:00
phases:
    - id: 1
      title: Security headers on every response
      status: done
      note: "`transport/security.rs`; `--base-url` wired (it was parsed and ignored)"
    - id: 2
      title: Content-Security-Policy on the production document
      status: done
      note: "frame-src gained three embed hosts D3 missed; backend.md synced here, the rest in phase 4"
    - id: 3
      title: Prove the policy in every engine
      status: done
      note: "no violation on 31 routes x 2 schemes in 4 engines; negative controls pass; srcdoc inheritance verified"
    - id: 4
      title: Docs sync, ledger close, handover
      status: done
      note: "issue-00019 and this plan archived; handover-00029"
    - id: 5
      title: Final validation
      status: done
      note: "all gates green, e2e in four projects; numbers in handover-00029"
---

# Send security headers and a Content-Security-Policy — close issue-00019

## Objective

`issue-00019` found that the server sends no security headers and no Content-Security-Policy. The owner asked on 2026-12-11 to act on it now instead of waiting for the first deploy. After this plan every response carries the baseline security headers, the production SPA document carries an enforced CSP that allows exactly what the app loads, and an end-to-end check fails on any CSP violation in Chromium, Firefox, and WebKit. Dev mode and the dev-only Storybook mount keep working unchanged.

## Current state (verified in the tree, 2026-12-11)

- **No headers.** `document` in `crates/vixum/src/lib.rs` (~172-183) sets only `content-type` and `cache-control: no-cache`. `apps/server/src/transport/mod.rs:20-33` builds the router (RPC, REST, Storybook outside production, the SPA) with `CatchPanicLayer` and `TraceLayer` only.
- **Inline script.** `apps/server/src/transport/spa.rs:15-26` writes `<script>` plus `include_str!("../../frontend/theme-boot.js")` into the shell head; `packages/webapp/scripts/theme-boot.ts:34` emits that file during the webapp build; `apps/server/build.rs` writes an empty stub when the SPA is not built.
- **Dev mode.** `spa.rs:37` uses `Vixum::dev(...)` behind Vite, which injects inline module scripts and opens an HMR websocket.
- **What the app loads** (from `issue-00019`): self-hosted fonts only, Portext images from any HTTPS host, Portext embeds from `www.youtube.com/embed` and `player.vimeo.com` (`packages/uilibs/src/portext/core/embed.ts:110-116`), the snippet frame as a `srcdoc` frame with its own policy, FileUpload previews as `blob:` URLs, StyleX dynamic values as inline `style` attributes, and Base UI `<style>` elements.
- **Dependencies.** `tower-http` 0.7.1 with `catch-panic` and `trace` only; no `sha2` or `base64` crate in the workspace.
- **Embed hosts (corrected 2026-12-11).** D3's `frame-src` listed YouTube and Vimeo; `packages/uilibs/src/portext/core/embed.ts:110-123` also builds frames for `platform.twitter.com`, `codepen.io`, and `www.figma.com`, so the policy allows all five (an embed the editor accepts must render). `media-src` and `blob:` stay for FileUpload previews and the viewer's media. The isolated-snippet `srcdoc` frame inherits this policy: verified in Chromium on 2026-12-11 with `playwright-cli` (an inline `<script>` in a sandboxed `srcdoc` frame did not run and logged `Executing inline script violates … script-src`). No webapp route renders a snippet today; a route that does needs its own answer (recorded in phase 4's docs).
- **Base URL (corrected 2026-12-11).** The plan assumed a configured base URL; the tree had only `serve --base-url` in `apps/server/src/cmd/serve.rs`, parsed into `Args` and never read. Phase 1 passes it to `saka_server::serve` and `build_app`; HSTS follows `transport::security::is_https`. No environment variable was added (a new config key is the owner's call); behind a TLS-terminating proxy the flag is how the server learns it is public over HTTPS.

## Decisions

- **D1 (2026-12-11): baseline headers on every response, set by one `axum` middleware in `apps/server`** (not a new `tower-http` feature): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `Cross-Origin-Opener-Policy: same-origin`. `Strict-Transport-Security: max-age=31536000; includeSubDomains` only when the configured base URL is `https://` (it would pin a dev `http` origin otherwise). Rejected: `X-Frame-Options` (superseded by `frame-ancestors`), `X-XSS-Protection` (obsolete).
- **D2 (2026-12-11): the CSP is enforced on the production SPA document only.** Dev mode (Vite's inline scripts and HMR) and the dev-only `/storybook` mount send none. API and asset responses do not need one (`nosniff` covers them). Rejected: report-only first (no reporting endpoint exists; the end-to-end check in phase 3 is the safety net).
- **D3 (2026-12-11): the policy.** `default-src 'self'; script-src 'self' 'sha256-<theme-boot>'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; font-src 'self'; connect-src 'self'; frame-src https://www.youtube.com https://player.vimeo.com; media-src 'self' https: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. Phase 2 confirms each source against the tree and drops any the app does not need. Rejected: a per-request style nonce (StyleX's inline `style` attributes are not nonce-able, so `style-src-attr` would need `'unsafe-inline'` anyway; style injection is the lower-risk class) — recorded for a later tightening.
- **D4 (2026-12-11): the theme-boot hash is computed by the webapp build, not by Rust.** The `theme-boot.ts` Vite plugin emits `theme-boot.sha256` (base64 SHA-256 of the exact inline body) next to `theme-boot.js` with Node's `crypto`; the server `include_str!`s it and `build.rs` stubs it beside the empty script. No new crate. A unit test in Rust checks the hash matches the inlined bytes at build time of the test.
- **D5 (2026-12-11): the CSP lives in `apps/server`, passed to `vixum` as data.** `vixum` stays a generic shell crate: it gains an optional document-header hook (or `Shell` setting) and knows nothing of the app's sources.

## Execution rules

- The owner's request on 2026-12-11 authorizes every phase, run in order, one commit per phase with the message below, pushed to `fix/security-headers-and-csp`; stop after phase 5 and recommend the PR.
- No new dependency (crate or package). No migration.
- A server change gets a probe against a running binary (`target/debug/saka-server serve` after `pnpm --filter webapp build` and `cargo build -p saka-server`): `curl -I` the document, an asset, `/healthz`, and an RPC path.
- Each Rust phase passes `just verify`; each phase touching the webapp passes `pnpm lint`, `just typecheck`, `just test-web`, `pnpm --filter webapp build && just size`.

## Phases

1. **Security headers on every response.**
   - What lands: the D1 middleware in `apps/server/src/transport/mod.rs` (or a sibling module), HSTS gated on the base URL scheme; Rust tests asserting the headers on the document, an asset, `/healthz`, and an RPC error.
   - Validation: the tests fail before the change; the probe shows the headers.
   - _Commit: `feat(server): send baseline security headers`._
2. **Content-Security-Policy on the production document.**
   - What lands: `theme-boot.sha256` from the webapp build and its `build.rs` stub; the `vixum` document-header hook; the D3 policy built in `apps/server` with the hash; no CSP in dev mode or on `/storybook`; Rust tests for the header and that the hash matches the inlined script.
   - Validation: the probe shows the CSP on `/` and a deep route and none on `/healthz`; the hash test fails when the script changes without the hash.
   - _Commit: `feat(server): enforce a content security policy on the app document`._
3. **Prove the policy in every engine.**
   - What lands: an e2e helper that collects `securitypolicyviolation` events and console CSP errors, asserted empty on every route of `packages/e2e/utils/routes.ts` (both themes), plus a Portext page with an image, a YouTube embed, and a snippet if a route shows one; fixes for any violation found (tighten or extend the policy with a recorded reason).
   - Validation: `just e2e-test` passes in Chromium, Firefox, Safari, and Mobile Safari with zero violations; a deliberately injected inline script in a test page is reported (the check is not vacuous).
   - _Commit: `test(e2e): fail on content security policy violations`._
4. **Docs sync, ledger close, handover.**
   - What lands: `docs/deployment.md` (the headers, HSTS behind HTTPS, how to extend the CSP), `backend.md` (where the headers and policy live, the hash flow), `architecture.md` record (D1–D5), `CHANGELOG.md` `[Unreleased]` Added; `issue-00019` resolved and archived; this plan archived with its index row; a handover.
   - _Commit: `docs: record the security headers and the content security policy`._
5. **Final validation.**
   - Validation: `just verify`, `pnpm lint`, `just typecheck`, full `pnpm --filter uilibs test`, `just test-web`, `just size`, `just e2e-test` in all four projects.
   - _Commit: none if green._

## Test matrix

| Check | Command | Expected |
| --- | --- | --- |
| Header tests | `cargo nextest run -p saka-server` | headers on every response kind; CSP only on the production document |
| Hash | Rust test | the CSP hash equals the inlined theme-boot body |
| Probe | `curl -I` against a running binary | D1 headers everywhere, D3 CSP on documents |
| Violations | `just e2e-test` (4 projects) | zero CSP violations on every route |
| Unit and stories | `pnpm --filter uilibs test`, `just test-web` | unchanged, all pass |
| Size | `just size` | within budgets |

## Explicitly out of scope

- A per-request style nonce and `'strict-dynamic'` (D3 records why); CSP reporting endpoints (`report-to`).
- CORS, cookies, and auth headers (no auth endpoint exists yet).

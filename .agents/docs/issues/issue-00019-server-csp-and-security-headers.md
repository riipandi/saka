---
status: considering
created: 2026-12-08T21:01:16+07:00
updated: 2026-12-08T21:01:16+07:00
summary: "The server sends no Content-Security-Policy or other security headers (`crates/vixum/src/lib.rs:172-175` sets only content-type and cache-control); the list of what a policy has to allow is recorded, and the work waits for the first deploy beyond local dev."
count: 1
---

# Server security headers and a Content-Security-Policy

## The shell sends no CSP or security headers

- status: considering (trigger: the first deploy beyond local dev)
  area: backend/vixum, backend/apps-server, frontend/webapp
  summary: `document` in `crates/vixum/src/lib.rs:172-175` sets `content-type` and `cache-control` and nothing else, so the SPA shell has no `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, or `Strict-Transport-Security` (audit-00006 F-36, verified 2026-12-08). It is a cross-area change (the Rust server, the shell, and the webapp's `UIProvider` nonce), so plan-00023 left it out of scope.
  plan: none yet
  trigger: the first deploy beyond local dev; then a plan covers the header layer in `vixum` (or `apps/server`) and the webapp nonce.
  note: what a CSP has to allow, as of plan-00023 phase 10 (the policy is the work of the plan; this is the input).
  - `script-src 'self'` plus the `sha256-` hash of the inline `<script>` body that `apps/server/src/transport/spa.rs` writes into the shell head (the contents of `apps/server/frontend/theme-boot.js`). The hash changes with every build that changes a compiled dark class name, so the server computes it from the built file at startup or build time; it is never stored by hand.
  - `font-src 'self'`: all three faces are self-hosted since plan-00023 phase 8, and the built CSS has no `cdn.jsdelivr.net`.
  - `style-src`: the shell's inline style and the style tags Base UI adds. `UIProvider` takes a `nonce`, but `packages/webapp/app/routes/__root.tsx` does not pass one yet; a per-request nonce needs the server to write it into the document and the header.
  - `img-src https: data:`: Portext images come from any HTTPS host, and the sandboxed snippet frame carries its own policy in its `srcdoc` (`snippetContentSecurityPolicy`).
  - `frame-src www.youtube.com player.vimeo.com`: the Portext embed hosts (`embed.ts`); the snippet frame is a `srcdoc` frame with its own policy.
  - No CDN origin anywhere. The shell is served only by the server, so `default-src 'self'` is the base.

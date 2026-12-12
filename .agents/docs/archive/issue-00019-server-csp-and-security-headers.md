---
status: resolved
created: 2026-12-08T21:01:16+07:00
updated: 2026-12-11T18:41:21+07:00
summary: "The server sent no Content-Security-Policy or other security headers (audit-00006 F-36); resolved 2026-12-11 by plan-00025: baseline headers on every response and an enforced policy on the SPA document."
count: 1
---

# Server security headers and a Content-Security-Policy

## The shell sends no CSP or security headers

- status: resolved (2026-12-11)
  area: backend/vixum, backend/apps-server, frontend/webapp
  summary: `document` in `crates/vixum/src/lib.rs:172-175` sets `content-type` and `cache-control` and nothing else, so the SPA shell has no `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, or `Strict-Transport-Security` (audit-00006 F-36, verified 2026-12-08). It is a cross-area change (the Rust server, the shell, and the webapp's `UIProvider` nonce), so plan-00023 left it out of scope.
  plan: plan-00025-security-headers-and-csp
  resolution: the owner asked on 2026-12-11 to act now. `apps/server/src/transport/security.rs` sets the baseline headers on every response and builds the policy; `Vixum::document_header` puts it on the embedded SPA document only; the webapp build writes `theme-boot.sha256` for the inline script. `packages/e2e/screens/security/csp.spec.ts` proves zero violations on every route in four engines. No per-request nonce was needed: the policy allows the one inline script by hash, and StyleX's inline `style` attributes cannot take a nonce (record in `architecture.md`).
  trigger: None — closed.
  note: what a CSP has to allow, as of plan-00023 phase 10 (the policy is the work of the plan; this is the input).
  - `script-src 'self'` plus the `sha256-` hash of the inline `<script>` body that `apps/server/src/transport/spa.rs` writes into the shell head (the contents of `apps/server/frontend/theme-boot.js`). The hash changes with every build that changes a compiled dark class name, so the server computes it from the built file at startup or build time; it is never stored by hand.
  - `font-src 'self'`: all three faces are self-hosted since plan-00023 phase 8, and the built CSS has no `cdn.jsdelivr.net`.
  - `style-src`: the shell's inline style and the style tags Base UI adds. `UIProvider` takes a `nonce`, but `packages/webapp/app/routes/__root.tsx` does not pass one yet; a per-request nonce needs the server to write it into the document and the header.
  - `img-src https: data:`: Portext images come from any HTTPS host, and the sandboxed snippet frame carries its own policy in its `srcdoc` (`snippetContentSecurityPolicy`).
  - `frame-src www.youtube.com player.vimeo.com`: the Portext embed hosts (`embed.ts`); the snippet frame is a `srcdoc` frame with its own policy.
  - No CDN origin anywhere. The shell is served only by the server, so `default-src 'self'` is the base.

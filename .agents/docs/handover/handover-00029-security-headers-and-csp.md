---
status: done
created: 2026-12-11T20:38:53+07:00
plan: plan-00025-security-headers-and-csp
---

# Handover: security headers and an enforced CSP shipped, plan 00025 closed

## What this session did

The owner asked on 2026-12-11 to act on `issue-00019` instead of waiting for the first deploy. Plan 00025 ran in five phases on `fix/security-headers-and-csp`, pushed after each commit, no pull request opened. Every response now carries `nosniff`, a referrer policy, a permissions policy, and `Cross-Origin-Opener-Policy`; `Strict-Transport-Security` follows `serve --base-url` being `https://`; the embedded SPA document (never Vite's dev document or `/storybook`) carries an enforced Content-Security-Policy whose only inline script is allowed by the hash the webapp build writes (`theme-boot.sha256`). The e2e sweep fails on any violation in four engines.

Ledger moves: `issue-00019` resolved and archived, `plan-00025` and `handover-00028` archived, the index rows moved, `architecture.md` has the record (D1 to D5 with the corrections), `CHANGELOG.md` has the `[Unreleased]` entry.

## Commits (this slice)

- `feat(server): send baseline security headers` (`transport/security.rs`, `--base-url` wired through `serve` and `build_app`, `router(mode, https)`).
- `feat(server): enforce a content security policy on the app document` (`Vixum::document_header`, `content_security_policy`, `theme-boot.sha256` from `scripts/theme-boot.ts`, the `build.rs` stub, the hash test).
- `test(e2e): fail on content security policy violations` (`utils/csp.ts`, `screens/security/csp.spec.ts`, axe injected through `evaluate`).
- `docs: record the security headers and the content security policy` (this handover and the ledger moves).

## What stayed open / the trap

- Open: the sandboxed snippet `srcdoc` frame inherits the policy, so an isolated snippet's inline scripts do not run (verified in Chromium). No route renders one; the route that does needs the frame served from its own path with its own policy. Recorded in `architecture.md` and `docs/deployment.md`.
- Open: HSTS needs `--base-url https://…`; there is no environment variable (a new config key is the owner's call).
- Trap: `page.addScriptTag({ content })` is an inline script the policy blocks, so the axe sweep injects with `page.evaluate`; do not set `bypassCSP`, it blinds the policy sweep.
- Trap: `build.rs` stops on a built `theme-boot.js` with no `theme-boot.sha256` (a stale local build): run `pnpm --filter webapp build`.
- Trap: the e2e suite is load sensitive in WebKit; two different Safari tests failed once each while another heavy browser job shared the machine, and passed on repeat. Run `just e2e-test` on a quiet machine.
- Trap: BSD `sed -i -E` treats `-E` as the backup suffix on macOS; use `sed -i '' -E`.

## Final gate numbers

`just verify` green (38 Rust tests); `pnpm lint`, `just typecheck`, `just check-ui-docs` clean; `just test-web` 75 passed; `just test-ui` 281 files, 2770 tests; `just size` entry 470.3 KB (limit 480), 147.7 KB gzip (152), CSS 67.8 KB (74.4), fonts 415.1 KB (457); `just e2e-test` Chromium 252, Firefox 128 (124 skipped by design), Safari 127, Mobile Safari 107 passed, zero CSP violations.

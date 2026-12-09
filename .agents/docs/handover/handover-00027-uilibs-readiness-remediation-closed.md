---
status: partial
created: 2026-12-08T21:01:55+07:00
plan: plan-00023-uilibs-readiness-remediation
---

# Handover: uilibs readiness plan closed, install check pending

## What this session did

The owner asked for every phase of `plan-00023-uilibs-readiness-remediation.md` (the fix plan of `audit-00006-ui-uilibs-readiness.md`, 36 findings) to run in order on `fix/uilibs-readiness-remediation`, one commit per phase, pushed after each. Phases 1 to 12 landed earlier (see the commits below); phase 13 synced the docs and closed the ledger: `architecture.md` gained two records (fonts, the size check, and the update bot: D5, D13, D15; the WCAG 2.2 AA and four-browser target with the token policy: D1, D6, D12), `frontend.md` gained the targets and token-policy rules and the dependency note, the `[Unreleased]` section of `CHANGELOG.md` was rewritten as one coherent set, every audit finding has its final status (35 fixed, 1 deferred), and the audit is `completed` and archived.

Ledger moves: `audit-00006` and `handover-00026` moved to `archive/`; `issue-00019-server-csp-and-security-headers.md` was filed for F-36; `issue-00018` stays live (the Slider `size` is `considering` for `plan-00024-slider-size.md`, the light Calendar surface is `wontfix`); `plan-00023` closed with phase 14 and moved to `archive/`.

## Commits (this slice)

- `300e4402` chore(deps): update webapp and uilibs dependencies to latest (phase 1).
- `08349273` fix(uilibs): calendar dropdowns, selector escaping, and input edge cases (phase 2), and `5b312b5b` fix(uilibs): keep picked files in the native form (its follow-up).
- `702b042a` fix(theme): boot the theme from the shell before first paint (phase 3).
- `5afeabd4` fix(uilibs): draw selection states in forced colors and calm reorder motion (phase 4).
- `9b8994e4` fix(uilibs): name every control and announce errors and status (phase 5).
- `21043bf5` and `77d92126`: the grid range edge and slash row cue, and the nav gap hit areas (owner-requested, outside the phases).
- `ae0ca9ce` fix(styles): separate warning from primary and lift edges to 3:1 (phase 6), with `83e6d0b7` (the painter review kept the light warning tokens in gamut).
- `00143010` refactor(uilibs): name change callbacks onValueChange (phase 7).
- `c771f0d2` perf(fonts): ship the friendly Allo cut and self-host Arabic (phase 8).
- `62224458` perf(uilibs): lazy phone flags and cached portext conversion (phase 9).
- `7ca1171c` fix(uilibs): harden author content and tidy dependencies (phase 10).
- `329f4552` refactor(uilibs): drop dead CSS and duplicated story helpers (phase 11).
- `a8732701` docs(uilibs): getting started, accessibility sections, and test gaps (phase 12).
- `f87b7f21` docs: close the uilibs readiness audit (phase 13).
- `docs(plan): close the uilibs readiness plan` (phase 14: the plan's result, this handover, and the archive moves; see `git log`).

The branch also carries `docs/uilibs-readiness-audit`'s commits (the audit, the plan, the `.claude/settings.json` allowlist), which have no pull request of their own.

## What stayed open / the trap

- Phase 14 ran on 2026-12-08 and every gate was green with no fix: `pnpm lint`, `pnpm format:check`, `just format-check`, `rumdl check .`, `just typecheck`, `just check-ui-docs`, `check:docs:render` over a fresh Storybook build (893 entries, 85 of 85 docs), `pnpm --filter uilibs test` (281 files, 2768 tests), `just test-web` (75 tests), `just size` (470.4 of 480 KB, 147.7 of 152 KB gzip, CSS 67.8 and 18.6, fonts 415.1 of 457 KB), `just verify` (31 Rust tests), `pnpm audit --prod` clean; E2E Chromium 187 passed, Firefox 63 passed (124 skipped), Safari 62 passed (125 skipped), Mobile Safari 42 passed (145 skipped); the skips are the specs' own engine and touch skips.
- Still pending, the one open item: `pnpm install --frozen-lockfile`. pnpm's default one-day release age rejects a lockfile entry published within the day (the newest, `@tanstack/react-hotkeys` 0.35.0, ages out at 2026-12-08T20:00Z), so run it after 20:05Z and record the result here; add no exclusion. That is why this handover stays `partial`.
- `issue-00019`: the server CSP and security headers, `considering` until the first deploy beyond local dev; the issue holds what a policy must allow.
- `issue-00018`: the Slider `size` waits for the owner to approve `plan-00024-slider-size.md`.
- Owner checks still waiting: hand-check the Storybook Interactions toolbar after the Storybook upgrade (phase 1); the real screen reader pass (RI-1) and the Windows High Contrast pass (RI-2) stay parked.
- Trap: `vite dev` has no theme boot script of its own, so a dev reload shows one frame of the default theme and a stale `apps/server/frontend/theme-boot.js` bakes old class names.
- Trap: a value `onChange` or `docToPt` returns shares the blocks an edit did not touch with the previous value, so a consumer must not mutate it (documented, not frozen).
- Trap: `country-flag-icons` stays in `dependencies` (InputPhone reads its files through `import.meta.glob` at the consumer's Vite build).
- Trap: a `forced-colors` rule written beside a `[data-disabled]` key in the same `stylex.create` value loses to it; nest the disabled branch inside the media query. In the `unit` project StyleX class names are per style, so a unit test cannot prove which of two styles wins: use a story.
- Trap: `getPinningStyles` still returns `transform` and `zIndex` but the library's `pinning` style ignores them and `pinnedSticky` writes the same two values, so change both together; the row status text lives in the row's first cell, so a grid that virtualizes columns loses it when that cell scrolls out.
- Trap: `check-docs.ts` finds popups by `PopupShell` or `.Positioner` in a folder's own sources or a base import, so a new overlay built another way escapes the `Open` rule.
- Trap: a `Highlight` fill under text needs `forcedColorAdjust: 'none'` on a Toggle or a Button-based part, or Chromium paints a `Canvas` backplate behind the label.
- Flaky under load, pass alone: `reorder-motion.test.tsx` (a timing-based drop animation) and `portext-nodes.test.tsx` (15 s unit limit).
- `oxc-transform-react` 0.158 is above `@vitejs/plugin-react`'s optional peer range; kept because every gate passes.

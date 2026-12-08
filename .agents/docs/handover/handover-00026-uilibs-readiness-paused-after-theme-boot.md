---
status: partial
created: 2026-12-08T14:01:44+07:00
plan: plan-00023-uilibs-readiness-remediation
---

# Handover: uilibs readiness phases 1 to 4 landed, next is phase 5

## What this session did

The owner asked for a readiness audit of `packages/uilibs` (`audit-00006-ui-uilibs-readiness.md`, 36 findings), answered its questions (uilibs stays private, English stays the default, no SSR ever, the rest follows the recommendations), and approved `plan-00023-uilibs-readiness-remediation.md` with a dependency update of webapp and uilibs added as phase 1. On 2026-12-08 the owner authorized every phase in order. The owner then paused the work at 14:01 (+07:00) on the same day; phase 4 had started and was stopped with no file changed (the tree was clean at `702b042a`).

## Commits (branch `fix/uilibs-readiness-remediation`, pushed)

- `300e4402` chore(deps): update webapp and uilibs dependencies to latest (phase 1).
- `08349273` fix(uilibs): calendar dropdowns, selector escaping, and input edge cases (phase 2).
- `5b312b5b` fix(uilibs): keep picked files in the native form (the phase 2 FileUpload follow-up: the input clears when the picker opens, not after reading).
- `702b042a` fix(theme): boot the theme from the shell before first paint (phase 3: `theme-boot.js` built by the webapp, inlined by `apps/server/src/spa.rs`, `ThemeScript` removed).
- `5afeabd4` fix(uilibs): draw selection states in forced colors and calm reorder motion (phase 4: `highlightedItem` and `ring` carry the forced-colors cue, `expectForcedColors` proves it, `Sortable` and `Kanban` read reduced motion, read-only gets the default cursor).

The branch sits on `docs/uilibs-readiness-audit` (audit, plan, and the `.claude/settings.json` allowlist), which has no PR yet.

## Resume

1. Phase 4 ("Forced colors, reduced motion, read-only": F-04, F-20, the read-only part of F-23) is done: commit `fix(uilibs): draw selection states in forced colors and calm reorder motion` (`5afeabd4`), pushed.
2. Run phase 5 ("Names, live regions, labels": F-07, F-08, F-21, F-22, the ThemeSwitcher part of F-23, F-24) through the `executor` agent next, then continue phases 6 to 14 in order, one commit per phase, push after each; stop after phase 14 and recommend the PR.

## What stayed open / the trap

- `vite dev` has no theme boot script of its own: it serves whatever the last build left in `apps/server/frontend/theme-boot.js`, so a dev reload shows one frame of the default theme and a stale file bakes old class names.
- A future CSP must hash the inline boot script (F-36, phase 10).
- `oxc-transform-react` 0.158 is above `@vitejs/plugin-react`'s optional peer range (`<0.157`); kept because every gate passes.
- `bootTheme` is exported only from the subpath `uilibs/theme/theme-boot`, not the `uilibs/theme` barrel, so the barrel does not pull it in.
- Firefox, Safari, and Mobile Safari e2e runs wait for phase 14.
- `issue-00017` holds two gaps phase 4 found and left: the data grid selection overlay computes `position: static` on an unpinned cell (range edge and anchor ring draw on no range in any mode), and the Portext slash row has no highlight cue in forced colors. The owner decides; phase 14 should list them.
- A `Highlight` fill under text needs `forcedColorAdjust: 'none'` on a Toggle or a Button-based part, or Chromium paints a `Canvas` backplate behind the label (`frontend.md`, "Proving motion").
- The new `extra/_tests_/reorder-motion.test.tsx` rests on `useMediaQuery` caching its list: the test stands one list in for the query, so a hook that stops caching needs the test revisited.
- Owner checks still waiting: hand-check the Storybook Interactions toolbar after the Storybook upgrade (phase 1).

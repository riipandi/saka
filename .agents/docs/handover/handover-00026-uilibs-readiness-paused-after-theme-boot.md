---
status: partial
created: 2026-12-08T14:01:44+07:00
plan: plan-00023-uilibs-readiness-remediation
---

# Handover: uilibs readiness phases 1 to 5 landed, next is phase 6

## What this session did

The owner asked for a readiness audit of `packages/uilibs` (`audit-00006-ui-uilibs-readiness.md`, 36 findings), answered its questions (uilibs stays private, English stays the default, no SSR ever, the rest follows the recommendations), and approved `plan-00023-uilibs-readiness-remediation.md` with a dependency update of webapp and uilibs added as phase 1. On 2026-12-08 the owner authorized every phase in order. The owner then paused the work at 14:01 (+07:00) on the same day; phase 4 had started and was stopped with no file changed (the tree was clean at `702b042a`).

## Commits (branch `fix/uilibs-readiness-remediation`, pushed)

- `300e4402` chore(deps): update webapp and uilibs dependencies to latest (phase 1).
- `08349273` fix(uilibs): calendar dropdowns, selector escaping, and input edge cases (phase 2).
- `5b312b5b` fix(uilibs): keep picked files in the native form (the phase 2 FileUpload follow-up: the input clears when the picker opens, not after reading).
- `702b042a` fix(theme): boot the theme from the shell before first paint (phase 3: `theme-boot.js` built by the webapp, inlined by `apps/server/src/spa.rs`, `ThemeScript` removed).
- `5afeabd4` fix(uilibs): draw selection states in forced colors and calm reorder motion (phase 4: `highlightedItem` and `ring` carry the forced-colors cue, `expectForcedColors` proves it, `Sortable` and `Kanban` read reduced motion, read-only gets the default cursor).
- Phase 5 (`fix(uilibs): name every control and announce errors and status`): see `git log` for the hash. `FieldError` is polite live, `ScrollArea` names its viewport, the labels moved into `labels` (`notifications`, `selectionClear`, the pager group names, `cellDirty`, `cellInvalid`, `CommandInput` `search`, the portext link and image placeholders), Kanban columns are groups, `AccessibleName` makes an icon-only `Button` and a `ResizableHandle` need a name by type, ThemeSwitcher keeps one name and a polite status.

The branch sits on `docs/uilibs-readiness-audit` (audit, plan, and the `.claude/settings.json` allowlist), which has no PR yet.

## Resume

1. Phase 5 ("Names, live regions, labels": F-07, F-08, F-21, F-22, F-24, the ThemeSwitcher part of F-23) is done and pushed.
2. The entry CSS budget may rise (D15, phase 8).
3. Run phase 6 ("Color tokens and contrast": F-09, F-10, F-11, the scrim, outline, `theme-color`, and Calendar-surface parts of F-34) through the `executor` agent next, with `painter` reviewing, then continue phases 7 to 14 in order, one commit per phase, push after each; stop after phase 14 and recommend the PR.

## What stayed open / the trap

- `vite dev` has no theme boot script of its own: it serves whatever the last build left in `apps/server/frontend/theme-boot.js`, so a dev reload shows one frame of the default theme and a stale file bakes old class names.
- A future CSP must hash the inline boot script (F-36, phase 10).
- `oxc-transform-react` 0.158 is above `@vitejs/plugin-react`'s optional peer range (`<0.157`); kept because every gate passes.
- `bootTheme` is exported only from the subpath `uilibs/theme/theme-boot`, not the `uilibs/theme` barrel, so the barrel does not pull it in.
- Firefox, Safari, and Mobile Safari e2e runs wait for phase 14.
- `issue-00017` is resolved and archived: the owner asked for the fix, built in a worktree and cherry-picked after phase 5 together with the nav gap hit areas (each nav item owns the gap before it, `gapHitArea` in `styles/utils.stylex.ts`); see plan D16. The pinning style no longer carries `position`, so the grid corner mark trap below is covered too. `transform` and `zIndex` in the same dynamic `pinning` style are `null` for an unpinned cell and may strip a drag style's own values: unverified.
- A `Highlight` fill under text needs `forcedColorAdjust: 'none'` on a Toggle or a Button-based part, or Chromium paints a `Canvas` backplate behind the label (`frontend.md`, "Proving motion").
- The new `extra/_tests_/reorder-motion.test.tsx` rests on `useMediaQuery` caching its list: the test stands one list in for the query, so a hook that stops caching needs the test revisited.
- Owner checks still waiting: hand-check the Storybook Interactions toolbar after the Storybook upgrade (phase 1).
- Phase 5 traps: a bare `<Button />` stays legal because it is the `render` target of a trigger (`AccessibleName` bites only `icon` with no children); `aria-invalid` is set only on a `grid` cell, since a plain table's `cell` does not allow it; `FieldError` `aria-live='polite'` on a newly mounted element is the owner's choice (D9) and still wants the real screen reader pass (RI-1); the data grid corner mark follows the cell status now, but with `columnsPinnable` the dynamic pinning `null` can drop the mark's `position: relative` (fixed with `issue-00017`); row-level new, dirty, and deleted tints still have no hidden text; the webapp notifications `ScrollArea` (`components/notifications.tsx`) is unnamed, so it stays a silent tab stop until it gets a message and an `aria-label`.

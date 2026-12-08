---
status: partial
created: 2026-12-08T14:01:44+07:00
plan: plan-00023-uilibs-readiness-remediation
---

# Handover: uilibs readiness phases 1 to 10 landed, next is phase 11

## What this session did

The owner asked for a readiness audit of `packages/uilibs` (`audit-00006-ui-uilibs-readiness.md`, 36 findings), answered its questions (uilibs stays private, English stays the default, no SSR ever, the rest follows the recommendations), and approved `plan-00023-uilibs-readiness-remediation.md` with a dependency update of webapp and uilibs added as phase 1. On 2026-12-08 the owner authorized every phase in order. The owner then paused the work at 14:01 (+07:00) on the same day; phase 4 had started and was stopped with no file changed (the tree was clean at `702b042a`).

## Commits (branch `fix/uilibs-readiness-remediation`, pushed)

- `300e4402` chore(deps): update webapp and uilibs dependencies to latest (phase 1).
- `08349273` fix(uilibs): calendar dropdowns, selector escaping, and input edge cases (phase 2).
- `5b312b5b` fix(uilibs): keep picked files in the native form (the phase 2 FileUpload follow-up: the input clears when the picker opens, not after reading).
- `702b042a` fix(theme): boot the theme from the shell before first paint (phase 3: `theme-boot.js` built by the webapp, inlined by `apps/server/src/spa.rs`, `ThemeScript` removed).
- `5afeabd4` fix(uilibs): draw selection states in forced colors and calm reorder motion (phase 4: `highlightedItem` and `ring` carry the forced-colors cue, `expectForcedColors` proves it, `Sortable` and `Kanban` read reduced motion, read-only gets the default cursor).
- Phase 6 (`fix(styles): separate warning from primary and lift edges to 3:1`): see `git log` for the hash. The light `foregroundWarning` is an ochre (`oklch(0.5 0.105 95)`), `borderWarning` is `oklch(0.65 0.14 78)`, the dark `scrim` is 0.7 black, Progress, Meter, and Slider tracks draw a `borderControl` outline hairline, an outline Button and Toggle take `borderControl`, a highlighted Badge composes `buttonHighlighted`, `theme-color` and the manifest are `#0d0d0d`, and `rebrand.ts` warns near the status hues.
- Phase 5 (`fix(uilibs): name every control and announce errors and status`): see `git log` for the hash. `FieldError` is polite live, `ScrollArea` names its viewport, the labels moved into `labels` (`notifications`, `selectionClear`, the pager group names, `cellDirty`, `cellInvalid`, `CommandInput` `search`, the portext link and image placeholders), Kanban columns are groups, `AccessibleName` makes an icon-only `Button` and a `ResizableHandle` need a name by type, ThemeSwitcher keeps one name and a polite status.

The branch sits on `docs/uilibs-readiness-audit` (audit, plan, and the `.claude/settings.json` allowlist), which has no PR yet.

## Resume

1. Phase 6 ("Color tokens and contrast": F-09, F-10, F-11, the scrim, outline, and `theme-color` parts of F-34) is done and pushed (`fix(styles): separate warning from primary and lift edges to 3:1`, see `git log`); `painter` reviews its look next and decides the light Calendar surface.
2. The entry CSS budget may rise (D15, phase 8); it measured 18.566 KB gzip against 18.6 after phase 6.
3. Phase 7 ("Callback names and defaults": F-35) is done (`refactor(uilibs): name change callbacks onValueChange`, see `git log`). Commit `83e6d0b7` (`fix(styles): keep the light warning tokens in gamut`, the painter review of phase 6) moved the light `foregroundWarning` to `oklch(0.5 0.105 95)` and `borderWarning` to `oklch(0.65 0.14 78)`, both in gamut.
4. Phase 8 ("Fonts and the size budget in CI": F-03, F-12, F-13) is done (`perf(fonts): ship the friendly Allo cut and self-host Arabic`, see `git log`): the friendly cut, a bundled Arabic face, fonts and the raised CSS limits in `entry-size.mjs`, and `ci-webapp.yml`. Phase 9 ("InputPhone flags and portext conversion": F-17, F-26) is done (`perf(uilibs): lazy phone flags and cached portext conversion`, see `git log`): the flags are `country-flag-icons/string/3x2` files loaded per country (the React flags are one module and cannot split), and `docToPt` caches blocks per node. Phase 10 ("Security and supply chain": F-27, the rest of F-28, F-29, F-30) is done (`fix(uilibs): harden author content and tidy dependencies`, see `git log`): `referrerPolicy='no-referrer'` at four image sites and a lazy snippet frame, the opt-in `escapeFormulas` for grid copy, the `href`, MIME, and no-mutation notes, `minimumReleaseAge` removed, `.github/dependabot.yml`, the install list, `@dnd-kit` as RI-7; `country-flag-icons` stays in `dependencies`. Run phase 11 ("Global CSS and cleanup": F-31, the remaining F-34 items, the cleanup table) through the `executor` agent next, then continue phases 12 to 14 in order, one commit per phase, push after each; stop after phase 14 and recommend the PR.

## What stayed open / the trap

- Phase 9 traps: a value `onChange` or `docToPt` returns shares the blocks an edit did not touch with the previous value, so a consumer must not mutate it (documented, not frozen); `country-flag-icons` is read through `import.meta.glob` on its `node_modules` path (`phone-flags.ts`), which needs Vite and a package layout where `packages/uilibs/node_modules/country-flag-icons` exists, and it stays in `dependencies` (phase 10 kept it there: a consumer's Vite reads it at build); `reorder-motion.test.tsx` `slides the other items and animates the drop by default` failed once in a full `pnpm --filter uilibs test` run and passed alone and on the rerun (a timing-based drop animation under load).

- Phase 6 traps: the dark `foregroundWarning` is still 7.9 from primary (D6 names only the light token); an outline Badge neutral edge is `borderNeutralFaded` (1.2:1, text carries it; a Badge is not a control); the light Calendar has no visible surface because `backgroundElevationBase` is the page color in light, and `painter` decides whether it gets a border; the range-middle fill (1.07:1) belongs to phase 11; the dark scrim threshold in `contrast.test.ts` (6:1 between the page text under the scrim and the dialog text) is a design choice, not a WCAG bar.
- `vite dev` has no theme boot script of its own: it serves whatever the last build left in `apps/server/frontend/theme-boot.js`, so a dev reload shows one frame of the default theme and a stale file bakes old class names.
- A future CSP must hash the inline boot script (F-36); the full list of what it must allow is in the audit (F-36 status), and phase 13 files the issue.
- Phase 10 traps: `minimumReleaseAge` is gone, so pnpm 12 rejects a lockfile entry published within the last day: `pnpm install --frozen-lockfile` (and `--offline`) failed on 2026-12-08 for 14 entries from phase 1 (newest, `@tanstack/react-hotkeys` 0.35.0, ages out at 20:00Z) and passes after; `escapeFormulas` is a `DataGridCellSelection` prop, not a `DataGrid` prop; the editor `ImageView` is a fourth image site beyond the plan's three; the snippet `srcdoc` has no referrer meta (opaque origin).
- `oxc-transform-react` 0.158 is above `@vitejs/plugin-react`'s optional peer range (`<0.157`); kept because every gate passes.
- `bootTheme` is exported only from the subpath `uilibs/theme/theme-boot`, not the `uilibs/theme` barrel, so the barrel does not pull it in.
- Firefox, Safari, and Mobile Safari e2e runs wait for phase 14.
- `issue-00017` is resolved and archived: the owner asked for the fix, built in a worktree and cherry-picked after phase 5 together with the nav gap hit areas (each nav item owns the gap before it, `gapHitArea` in `styles/utils.stylex.ts`); see plan D16. The pinning style no longer carries `position`, so the grid corner mark trap below is covered too. `transform` and `zIndex` in the same dynamic `pinning` style are `null` for an unpinned cell and may strip a drag style's own values: unverified.
- A `Highlight` fill under text needs `forcedColorAdjust: 'none'` on a Toggle or a Button-based part, or Chromium paints a `Canvas` backplate behind the label (`frontend.md`, "Proving motion").
- The new `extra/_tests_/reorder-motion.test.tsx` rests on `useMediaQuery` caching its list: the test stands one list in for the query, so a hook that stops caching needs the test revisited.
- Owner checks still waiting: hand-check the Storybook Interactions toolbar after the Storybook upgrade (phase 1).
- Phase 5 traps: a bare `<Button />` stays legal because it is the `render` target of a trigger (`AccessibleName` bites only `icon` with no children); `aria-invalid` is set only on a `grid` cell, since a plain table's `cell` does not allow it; `FieldError` `aria-live='polite'` on a newly mounted element is the owner's choice (D9) and still wants the real screen reader pass (RI-1); the data grid corner mark follows the cell status now, but with `columnsPinnable` the dynamic pinning `null` can drop the mark's `position: relative` (fixed with `issue-00017`); row-level new, dirty, and deleted tints still have no hidden text; the webapp notifications `ScrollArea` (`components/notifications.tsx`) is unnamed, so it stays a silent tab stop until it gets a message and an `aria-label`.

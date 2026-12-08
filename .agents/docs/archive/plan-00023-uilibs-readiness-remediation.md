---
status: done
created: 2026-12-08T04:23:45+07:00
updated: 2026-12-08T21:11:57+07:00
phases:
    - id: 1
      title: Update every webapp and uilibs dependency to latest, majors included
      status: done
      note: 24 packages moved (react-hotkeys 0.35, paraglide 3.5, valibot 1.6, router 1.171, Storybook 11.0.3, oxc-transform-react 0.158, tsrs 7.1.0-rc.1); hotkeys 0.47 rejects Shift+symbol, so two bindings became physical [Slash]/[Comma] and the shortcut components resolve platform bindings; oxc-transform-react 0.158 exceeds plugin-react's optional peer range
    - id: 2
      title: Behavior defects (Calendar, selectors, InputPhone, FileUpload, edge cases)
      status: done
      note: F-01, F-06, F-16, F-19, F-25 fixed, each with a play that failed first; Command is documented (decide `selected` once); the pager only reproduces with autoResetPageIndex false; FileUpload empties the input when the picker opens (follow-up commit 5b312b5b), so a native form submit keeps a picked file and a drop reaches the app only through `onChange`
    - id: 3
      title: Theme boot from the shell; drop ThemeScript
      status: done
      note: F-02, F-05 fixed and the theme parts of F-28 and F-32; one `writeRootTheme` serves the boot script and the provider, `theme-boot.js` (2.1 KB) is inlined in the shell head, and a Playwright probe finds the dark theme before React mounts; commit 5b312b5b (FileUpload keeps picked files in the native form, the owner's follow-up to phase 2) landed before it
    - id: 4
      title: Forced colors, reduced-motion reorder, read-only look
      status: done
      note: commit 5afeabd4; F-04, F-20, and the read-only part of F-23 fixed, each with a play or unit test that failed first; `ring` gives every shadowed popup a 1px CanvasText outline (the audit named only Combobox, but every popup lost its edge), Toggle and the grid's page button need forcedColorAdjust none because Chromium backs a Highlight fill's label with Canvas; two gaps went to issue-00017 (the grid selection overlay is unpositioned in every mode, and the Portext slash row keeps no cue)
    - id: 5
      title: Names, live regions, labels
      status: done
      note: "commit 9b8994e4; F-07, F-08, F-21, F-22, F-24 and the ThemeSwitcher part of F-23 fixed, each with a play or type test that failed first; an icon-only `Button` is the one with `icon` and no children (a bare `<Button />` is a `render` target whose parent gives the text, dozens of call sites), `aria-invalid` only on a `grid` cell (a plain table's `cell` may not carry it), the grid corner mark followed the row status and now follows the cell, and the image dialog placeholder moved to a label with the link one; row-level new/dirty/deleted tints still have no text twin"

    - id: 6
      title: Color tokens and contrast pairs
      status: done
      note: "commit ae0ca9ce (and 83e6d0b7); F-09, F-10, F-11 fixed and the scrim, outline, `theme-color`, and rebrand parts of F-34, each proved by a `contrast.test.ts` case that failed first (the Warning edge pair, the track hairline, the dark scrim, the outline edges, the warning distance; every other `border<Role>` pair already passed); light `foregroundWarning` `oklch(0.5 0.105 95)` (ΔE 11.1 from primary), light `borderWarning` `oklch(0.65 0.14 78)` (both in gamut after the painter review), dark `scrim` 0.7 black; Badge `highlighted` composes `buttonHighlighted`; the light Calendar surface is left (the token is the page color by design, a surface needs a border or shadow) until `painter` confirms; the rest of F-34 stays for phase 11; entry CSS 18.566 KB gzip, unchanged"
    - id: 7
      title: Change-callback names and defaults
      status: done
      note: "commit 00143010; F-35 fixed: `onValueChange(value, details?)` on InputPhone, FileUpload (`(files, { name, event })`), Carousel, and the Portext language picker with no shim (the webapp used none of the four); `InputPassword` defaults `current-password`; Toast 5 s default and the `useMediaQuery` React 19.3 floor documented; `useCopy` re-announces a repeat copy (test failed first)"
    - id: 8
      title: Fonts and the size budget in CI
      status: done
      note: "commit c771f0d2; F-03, F-12, F-13 fixed: `allo-font/friendly` (preload 946,988 B to 384,604 B, 384.6 KB is the 384 KB cut the plan names), the Arabic face bundled from `@fontsource-variable/noto-sans-arabic` (the one D5 dependency, no CDN left in the built CSS), `entry-size.mjs` counts the preloaded fonts (read from `spa.rs`, 415.1 KB against 457) and the CSS limits rose to 74.4 / 20.4 KB (measured 67.6 / 18.5, D15), and the new `ci-webapp.yml` runs build and size (no workflow built the webapp before, so it is a new file, not a job in an existing one); the lazy oblique faces were already lazy, so nothing changed there
    - id: 9
      title: InputPhone flags and portext conversion cache
      status: done
      note: "commit 62224458; F-17 and F-26 fixed: InputPhone loads `country-flag-icons/string/3x2/<XX>.js` per country (the React flags are one module, so a per-country dynamic import of them still pulled the 229 KB barrel into every flag chunk; measured, so the plan's `lazy per-country flags` needed the string files), a list row loads its flag when it scrolls into view, and the `input-phone` chunk went from 445,849 B to 257,121 B (188,728 B, plan asked 150 KB) with 257 flag chunks of 0.2 to 5.4 KB; `docToPt` caches blocks per node (`WeakMap`, only blocks that generated no key, a hit whose key a sibling took is converted again) and reads the document's stored keys lazily: 2.1 ms to 0.29 ms after a one-block edit at 5,000 blocks (0.6 to 0.05 ms at 1,000), first conversion 2.2 to 3.2 ms; selection-only transactions already skipped the emit, so that bullet was already true and the shell re-render stays because the toolbar reads the selection; an emitted value now shares untouched blocks with the previous one (documented as read-only, not frozen)"
    - id: 10
      title: Security and supply-chain hardening
      status: done
      note: "commit 7ca1171c; F-27, F-28, F-29, F-30 fixed. `referrerPolicy='no-referrer'` at four image sites (the plan's three plus the editor `ImageView`), `loading='lazy'` on the snippet frame, opt-in `DataGridCellSelection` `escapeFormulas` (default off; `escapeDataGridFormulas` exported, plain numbers exempt), `isSafeLinkHref`, MIME, and no-mutation notes, `.github/dependabot.yml`, the install list. Deviations: `country-flag-icons` stays in `dependencies` (phase 9 made it a runtime dependency read through Vite, so D13's move to `devDependencies` would break a consumer's InputPhone build); `minimumReleaseAge` is deleted as planned, and pnpm 12 then fails `pnpm install --frozen-lockfile` on a lockfile entry younger than a day (14 entries from phase 1 until 2026-12-08T20:00Z); a hostile-name test found that `titled` read `$&` in the country name as a replacement pattern (fixed); the `@dnd-kit` roadmap entry (RI-7) landed here, not in phase 13"
    - id: 11
      title: Global CSS and cleanup candidates
      status: done
      note: "commit 329f4552; F-31 and F-34 fixed, each with a play or unit test that failed first (the Button `Colors` forced-edge read, the Slider `States` disabled range, the Calendar `Modes` middle-day edge, PreviewCard `Open` radius, the `FullPageCallerStyle` story, `global-css.test.ts`). Beyond the plan's list: solid and faded Buttons draw `ButtonBorder` in forced colors (`forcedEdge`, issue-00018), a disabled Slider range no longer vanishes there (a `[data-disabled]` key out-ranks a sibling media query, so the disabled branch nests inside it), and Calendar range-middle days draw a `borderPrimary` edge (1.07:1 fill); the neutral Alert and outline Badge edges stay and are recorded as exempt in `design-system.mdx` and `contrast.test.ts`; the body takes `--color-page` and `--color-text` (`pageColorName`, no new value); `highlightedOption` and `highlightedIndex` in `contracts/overlay.ts` serve 7 story files (the plan said 8: `portext-nodes` and `_helpers.ts` read other things) and `live` is one `DndLiveRegion` reader. Not done: Slider `size` (a public API change) and a light Calendar surface (a look decision) went to issue-00018 as open owner decisions; the `*::before` entries of the two universal reset rules are dropped by the parser and left alone (a border style on pseudo-elements would change them); `portext-nodes.test.tsx` timed out twice in one full run under load and passed alone and on the rerun (15 s unit limit)
    - id: 12
      title: Docs pages, rules, and test gaps
      status: done
      note: "commit a8732701; F-14, F-15, F-18, F-32, F-33 fixed and the three issue-00018 items closed. The introduction has a \"Compile and import\" section; D11 is in `packages/uilibs/AGENTS.md` (the root `AGENTS.md` has no `centered` text); 17 pages (the 11 plus Separator, Badge Anchor, Description List, Kbd, Skeleton, Stack) have `## Accessibility`; `check-docs.ts` enforces the section, the `Keyboard` story, and the `Open` story (one `known` exception, the data grid); `rebrand.test.ts` (CI runs it); 65 canvases have `docs.source.code`. Each new story or test failed first and found something: the InputPhone country list was an unnamed dialog (named by `labels.selectCountry`), the viewer and the editor mirrored code on a right to left page (`direction: ltr`), the footer stories put totals under Status, a deleted grid row was 4.2:1 (opacity 0.7), and a dragged unpinned column lost its transform to the pinning style (moved to `pinnedSticky`; rows disproved). Row tints say `labels.rowNew`, `rowDirty`, `rowDeleted`; the notifications list is `aria-labelledby` its heading; the Calendar has an `Open` story. Deviations: one commit, not two; `getPinningStyles` keeps its return shape (the plan said move to static styles; a public helper with a unit test)"
    - id: 13
      title: Docs sync, ledger close, handover
      status: done
      note: "commit: see `git log` (`docs: close the uilibs readiness audit`); `architecture.md` gained two records (fonts, size check, and update bot; the WCAG 2.2 AA and four-browser target with the token policy; D3, D4, and D10 already had records from phases 3 and 7), `frontend.md` gained the targets and token-policy rules, `CHANGELOG.md` `[Unreleased]` was rewritten as one set, every audit finding has its final status (35 fixed, 1 deferred: F-36 filed as `issue-00019-server-csp-and-security-headers`), `audit-00006` is `completed` and archived with `handover-00026`, `handover-00027` is written (partial until phase 14), and `issue-00018` stays live (one considering, one wontfix); the plan's own nested lists were re-indented so `rumdl check .agents/docs` is clean"
    - id: 14
      title: Final validation
      status: done
      note: "commit: the closing ledger commit (`docs(plan): close the uilibs readiness plan`); every gate green on the final tree with no fix needed: `pnpm lint`, `pnpm format:check`, `just format-check`, `rumdl check .` (222 files), `just typecheck`, `just check-ui-docs` (78 pages, 112 story files, 7 known exceptions), `check:docs:test` 6 of 6, `check:docs:render` (893 index entries, 85 of 85 docs) over a fresh Storybook build, `pnpm --filter uilibs test` (281 files, 2768 tests), `just test-web` (75 tests), `pnpm --filter webapp build` and `just size` (470.4 of 480 KB, 147.7 of 152 KB gzip, CSS 67.8 of 74.4 KB and 18.6 of 20.4 KB gzip, fonts 415.1 of 457 KB), `just verify` (31 Rust tests), `pnpm audit --prod` clean; E2E Chromium 187 passed, Firefox 63 passed and 124 skipped, Safari 62 passed and 125 skipped, Mobile Safari 42 passed and 145 skipped (the skips are the specs' own `test.skip` by engine or touch); `pnpm install --frozen-lockfile` is pending: the lockfile holds an entry published within the last day until 2026-12-08T20:00Z, so it runs after 20:05Z (no exclusion added)"
---

# Make uilibs ready for adoption: fix the findings of audit-00006

## Objective

`audit-00006-ui-uilibs-readiness` found 36 defects that the green gates do not catch. The worst are a broken Calendar dropdown, a theme applied after first paint, a 947 KB font preload, and five states that vanish under forced colors. After this plan, each finding is fixed and proved by a story play, a unit test, or a measurement, or it is recorded as out of scope with a trigger. The plan does not add a CSP to the server, publish `uilibs`, or add server rendering.

## Current state (verified in the tree, 2026-12-08)

- **Every gate is green.** Lint, typecheck, 2642 story and unit tests, docs render, `pnpm audit --prod`, and the secret scan all pass (audit-00006 "Baseline").
- **Calendar dropdown.** `packages/uilibs/src/extra/calendar/calendar.tsx:110-112` sets `.value` on a `<select>` with no options, so react-day-picker reads `''`. Repro in Chromium (audit-00006 F-01).
- **Theme boot.**
  - `src/theme/theme-script.tsx:1,113` renders TanStack `ScriptOnce`, which returns `null` in the client build. `src/theme/theme.tsx:181` applies the theme in `useEffect`.
  - `apps/server/stub/head.html` has no theme script. `packages/webapp/app/main.tsx:35` uses `createRoot`.
  - The dark class names are compiled StyleX hashes: `src/styles/themes.ts:147`, `darkThemeClass`.
  - `@tanstack/react-router` appears in non-story `uilibs` source only in `theme-script.tsx`. It also appears in `link.stories.tsx`, `link.mdx`, `button.mdx`, and `introduction.mdx`.
- **Shell.**
  - The shell head is `include_str!("../../stub/head.html")` (`apps/server/src/transport/spa.rs:17`).
  - The font preload resolves the manifest key `allo-font/fonts/webfonts/AlloVariable.woff2` (`spa.rs:20-23`). `apps/server/build.rs:33` writes the same key into the stub manifest.
- **Forced colors.** States drawn only by background or shadow:
  - `src/styles/popup.stylex.ts:102-124`
  - `src/base/radio/radio.stylex.ts:37-48`
  - `src/base/toggle/toggle.stylex.ts:30-70`
  - `src/extra/calendar/calendar.stylex.ts:114-134`
  - `src/data-grid/data-grid.stylex.ts:125-260`
  - These break the contract at `.agents/docs/frontend.md:36`. The proof is byte-identical screenshots under emulation (audit-00006 F-04).
- **Entry budget.** The entry is at 97–98% of every budget. No workflow in `.github/workflows/` runs `just size`.
- **Remaining findings.** F-05 to F-35 carry `file:line` evidence in the audit report and are not repeated here.

## Decisions

The owner answered on 2026-12-08:

- `uilibs` stays private.
- English is the default language.
- There is no SSR; the app is an SPA in a Rust shell.
- Every other question follows the audit's recommendation.

The recommendation-based decisions are written out below so no phase guesses.

- **D1 (2026-12-08): the target is WCAG 2.2 AA.**
  - Reduced-motion reorder (F-20, an AAA criterion) is still fixed because the fix is cheap.
  - Disabled text (F-34) stays as is, because WCAG exempts inactive controls.
  - Rejected: 2.1 AA. It misses the 2.2 target-size and focus-appearance checks the library already meets.
- **D2 (2026-12-08): forced-colors states are fixed now.** The fix follows the existing `frontend.md:36` contract and does not wait for roadmap RI-2.
  - RI-2 stays parked for the real-OS pass.
  - Rejected: waiting. The defects show in emulation, so RI-2 cannot be the gate.
- **D3 (2026-12-08): the theme boots from the shell.**
  - The webapp build writes the boot script with the compiled dark class names baked in, as `apps/server/frontend/theme-boot.js`.
  - The server inlines it into the shell head at compile time.
  - `apps/server/build.rs` writes an empty stub when the SPA is not built.
  - `ThemeScript`, `ScriptOnce`, and the runtime `@tanstack/react-router` dependency leave `uilibs`. The dependency moves to `devDependencies` if the stories still need it.
  - The cost is that a script now crosses the package boundary. A future CSP must hash it (out of scope, F-36).
  - Rejected: `useLayoutEffect` in the library. It still paints one wrong frame.
  - Rejected: a docs-only fix. It leaves the flash and the dev-mode crash (F-05).
- **D4 (2026-12-08): no SSR is planned.**
  - `isServer` guards may stay where they are cheap.
  - Docs stop promising server behavior.
  - No SSR smoke test is added. F-32's `renderToString` idea is dropped.
- **D5 (2026-12-08): fonts.**
  - Switch to `allo-font/friendly`. Same family name, 384 KB, no `ROND` axis.
  - Obliques stay as `@font-face` rules, so the browser fetches one only when italic is used.
  - Self-host the Arabic face with `@fontsource-variable/noto-sans-arabic` (OFL, no dependencies). The owner approved it through the recommendation; phase 8 confirms it at go-ahead.
  - Add font bytes to `packages/webapp/scripts/entry-size.mjs`.
  - Rejected: a fonttools subset pipeline. It is a new build tool, which is more than this plan needs.
- **D6 (2026-12-08): token policy.**
  - Light `foregroundWarning` moves off the primary hue: ΔE ×100 ≥ 10 against `foregroundPrimary`, contrast ≥ 4.5:1.
  - Light `borderWarning` becomes `oklch(0.65 0.14 78)` (in gamut) or darker, for ≥ 3:1 on the page and on its faded fill.
  - Outline Button, outline Toggle, and the Progress, Meter, and Slider tracks reach 3:1. Edges use `borderControl`; tracks get a `borderControl` hairline.
  - Badge `highlighted` uses the `background*Highlighted` tokens instead of opacity.
  - The dark `scrim` gets its own value.
  - `contrast.test.ts` gains every `border<Role>` pair and the track-to-page pair.
  - Rejected: leaving tracks and outlines quiet. That contradicts D1 (1.4.11).
- **D7 (2026-12-08): English stays the default for `labels`.** Every user-visible string still moves into `labels`: the Toast region, `DataGridSelectionBar`, the Command and InputPhone search names, and the link placeholder.
  - Calendar keeps react-day-picker's function `labels` and documents that its aria names stay English unless `labels` supplies them.
  - Rejected: a string `CalendarLabels` wrapper. It is a wider change than the finding needs.
- **D8 (2026-12-08): portext author content is treated as untrusted.**
  - Remote images get `referrerPolicy='no-referrer'`.
  - Snippet frames get `loading='lazy'`.
  - Click-to-run snippets are out of scope.
- **D9 (2026-12-08): `FieldError` always announces.** The default branch gets `aria-live='polite'`, matching the `errors=` branch.
  - Rejected: opt-in, like `Alert announce`. A silent error is the worse default.
- **D10 (2026-12-08): change callbacks are named `onValueChange(value, details?)`.**
  - This covers InputPhone, FileUpload, Carousel, and the portext LanguagePicker. Every caller is updated in the same phase, with no compatibility shim.
  - Calendar keeps `onSelect`, because its props pass through to react-day-picker.
  - `InputPassword` defaults `autoComplete` to `current-password`; a sign-up form sets `new-password`.
- **D11 (2026-12-08): `frontend.md` wins on `layout: 'centered'` for compact-control stories.**
  - `packages/uilibs/AGENTS.md:10` and the root `AGENTS.md` change to match.
  - The 53 story files stay.
  - Rejected: banning it, because that means rewriting 53 files the decorator already supports.
- **D12 (2026-12-08): supported browsers are the four Playwright projects**, latest stable: Chromium, Firefox, Safari, and Mobile Safari. Supported assistive technology follows RI-1: VoiceOver with Safari, NVDA with Firefox.
- **D13 (2026-12-08): supply chain.**
  - `just size` runs in CI.
  - `minimumReleaseAge` returns to pnpm's default by deleting the line.
  - A `.github/dependabot.yml` is added for npm, cargo, and actions.
  - `country-flag-icons` moves to `devDependencies`. Superseded 2026-12-08 (phase 10): phase 9 made it a runtime dependency read through Vite at the consumer's build, so it stays in `dependencies`.
  - `@dnd-kit` stays and gets a roadmap entry; its unlock is an advisory or a React break.
- **D14 (2026-12-08): every dependency of `packages/webapp` and `packages/uilibs` moves to its latest release, majors and 0.x minors included, before any fix lands.** The owner asked for it. It runs first so every later fix targets the updated APIs.
  - Most versions come from the `catalog:` in `pnpm-workspace.yaml`. A catalog bump also moves `packages/emails`, `packages/e2e`, and `packages/plugins`, so their gates run too.
  - A pre-release pin (`tsrs` `7.1.0-beta.tsrs8`) moves to the newest pre-release of the same line. `pnpm outdated` reports none of the direct dependencies a major behind on 2026-12-08; `@tanstack/react-hotkeys` goes from 0.29.6 to 0.35.0, which can break.
  - Rejected: patch-only updates, which the owner declined.
- **D15 (2026-12-08): the entry CSS budget may rise.** The owner allowed it after the nav gap fix left the entry CSS at 18.5 of 18.6 KB gzip. Phase 8 sets the CSS limits from the measured build plus about 10% and states the numbers in its commit.
- **D16 (2026-12-08): two owner-requested fixes ride the branch outside the phases.** `issue-00017` (grid selection overlay positioned on its cell, Portext slash row cue in forced colors) landed as `21043bf5`, and the nav gap hit areas (each nav item owns the gap before it, so a pointer between two links still hits one) as `77d92126`. Both were built in worktrees and cherry-picked after phase 5.

## Shape and enforcement points

| What | Where | The record |
| --- | --- | --- |
| Theme boot from the shell | `architecture.md` (theme section), `theming.mdx` | D3, D4; the client-only model |
| Forced-colors states | `frontend.md:36`, each component's stories | a play or probe per state from phase 4 |
| Token values | `DESIGN.md`, `design-system.mdx`, `contrast.test.ts` | D6 values and the new pairs |
| Callback names | `frontend.md` ("UI library"), each `<name>.mdx` | D10 |
| Font budget | `frontend.md` (entry budget), `entry-size.mjs`, CI workflow | D5, D13 |
| Story layout rule | `AGENTS.md`, `packages/uilibs/AGENTS.md` | D11 |
| Supported targets | `frontend.md` | D1, D12 |
| Audit closure | `audit-00006` → `completed`, archived | statuses per finding |

## Execution rules

- **One atomic commit per phase.** Each phase heading names its message. The owner's go-ahead for a phase authorizes that phase's commit and nothing else.
- **Execution order.** On 2026-12-08 the owner authorized every phase, run in order, each with its own commit. After the last phase the agent stops and recommends the PR.
- **Branch.** `fix/uilibs-readiness-remediation`, created from `docs/uilibs-readiness-audit` (the owner's word, 2026-12-08). Each phase goes to the `executor` agent, and `painter` reviews phases 4 and 6.
- **No compatibility shims (early-stage rule).** A renamed prop or removed export updates every caller in `packages/webapp` and `uilibs` in the same phase.
- **No new dependency beyond D5's Arabic font package.** Anything else stops the phase and asks.
- **Per-phase validation runs before the commit.**
  - `pnpm lint`, `just typecheck`, `just check-ui-docs`, and `pnpm --filter uilibs test`, never with Storybook running.
  - Plus each phase's own check.
  - A phase that changes what renders gets a live check in Storybook in light and dark.
- **E2E runs only where the shell or webapp changes.** That is phases 1, 3, 7, and 8. Elsewhere it is recorded as n/a.
- **Stop and ask** when:
  - a finding turns out wrong in the tree (mark it `false_positive` in the audit with evidence);
  - a fix needs a token value outside D6;
  - a phase needs a file outside `packages/uilibs`, `packages/webapp`, `apps/server`, `.github`, `pnpm-workspace.yaml`, or the docs.

## Phases

1. **Update dependencies** (D14).
   - What lands:
     - `pnpm up --latest` for `packages/webapp` and `packages/uilibs`, through the catalog where a version lives there, with the lockfile.
     - Every break the updates cause is fixed at the call site, following each package's changelog for the locked version. Examples: `@tanstack/react-hotkeys`, `@inlang/paraglide-js`, `valibot`, the TanStack router packages, Storybook 11.0.x, `tsrs`, and `oxc-transform-react`.
     - Generated files are regenerated: the route tree and the paraglide output.
   - Validation:
     - `pnpm outdated --filter webapp --filter uilibs` prints nothing.
     - `pnpm install --frozen-lockfile` passes.
     - The full matrix passes in Chromium: lint, `just typecheck`, the story gate, `just test-web`, `just check-ui-docs`, `check:docs:render`, `just size`, and e2e.
     - The `emails` gates pass (`just email-check`).
   - Undo: revert the commit, which restores the lockfile.
   - _Commit: `chore(deps): update webapp and uilibs dependencies to latest`._
2. **Behavior defects** (F-01, F-06, F-16, F-19, F-25).
   - What lands:
     - Calendar's `selectChangeEvent` returns a target that carries the value.
     - `CSS.escape` wraps every id interpolated into a selector in Sortable and Kanban.
     - InputPhone renders the International entry and maps it to `onChange(undefined)`. Phase 7 renames the callback.
     - FileUpload resets `input.value` after reading, adds `onReject(files)` and a polite status line, and stops overriding `inputAttributes.onChange`.
     - Command keeps one root across a `selected` toggle, or its docs forbid the toggle, whichever is smaller.
     - Carousel reads the direction at use time.
     - Kanban docs require non-integer column ids.
     - The grid pager clamps `pageIndex` and documents `recordCount` as the filtered count.
   - Validation:
     - New plays: Calendar picks March and 2020 and asserts the caption; Sortable and Kanban drag an item whose id contains `"`; InputPhone selects International; FileUpload rejects a `.exe` on an `accept='.pdf'` zone and announces it; the pager is shown with a filter.
     - Each new play is written and run first, and fails, before its fix lands.
   - _Commit: `fix(uilibs): calendar dropdowns, selector escaping, and input edge cases`._
3. **Theme boot from the shell** (F-02, F-05, theme parts of F-28, F-32).
   - What lands:
     - The webapp build emits `theme-boot.js`: the IIFE from `themeScript` with `darkThemeClass` resolved, the stored value checked against the theme list, and the cookie key escaped.
     - `spa.rs` inlines it into the head before any stylesheet. `build.rs` writes an empty stub.
     - `ThemeScript` and `theme-script.tsx` are removed. `@tanstack/react-router` moves out of `uilibs` runtime dependencies.
     - `ThemeProvider` validates stored values.
     - A unit test proves `applyTheme` and the boot script produce the same `<html>` for each case: stored light, dark, or system; cookie or local storage; a bad stored value.
     - `theming.mdx`, `introduction.mdx`, and the comment in `packages/webapp/app/routes/-boundaries.tsx` describe the shell boot.
   - Validation:
     - The parity test passes.
     - `cargo build -p saka-server` runs, then `target/debug/saka-server serve`.
     - A Playwright probe with stored `dark` reads `data-theme` and the background color in the first frame (a `DOMContentLoaded` hook) and finds the dark values.
     - `ThemeProvider` mounts without a router under the `development` condition.
     - The e2e Chromium project passes.
   - Undo: revert the commit. The shell script is additive, and the provider still applies the theme on mount.
   - _Commit: `fix(theme): boot the theme from the shell before first paint`._
4. **Forced colors, reduced motion, read-only** (F-04, F-20, the read-only part of F-23).
   - What lands:
     - `forced-colors` branches using `Highlight`, `HighlightText`, and `CanvasText` for:
       - the shared highlighted item, the Combobox popup edge, the checked Radio dot, and pressed Toggle and ToggleGroup items;
       - the selected Calendar day and range, and the grid cell selection and focused cell;
       - the grid active page and the FileUpload drag-over state.
     - Sortable and Kanban drop the inline transition and use `dropAnimation={null}` under reduced motion.
     - A `[data-readonly]` look in `controlBase` and `controlPress`: a neutral cursor and no hover.
     - A story helper asserts each state's forced-colors rule through `mediaRules` (`src/contracts/motion.ts`), because a play cannot emulate the media query.
   - Validation:
     - The new plays.
     - Re-running the audit's Chromium forced-colors screenshot probe (`/tmp/ui-a11y-audit`, recreated if gone) shows each state differing before and after.
     - `painter` reviews in light and dark.
   - _Commit: `fix(uilibs): draw selection states in forced colors and calm reorder motion`._
5. **Names, live regions, labels** (F-07, F-08, F-21, F-22, the ThemeSwitcher part of F-23, F-24).
   - What lands:
     - The default `FieldError` is polite live (D9).
     - ScrollArea passes `aria-label` to the viewport and gets `role='region'` while it overflows.
     - `labels` gains: `notifications` for Toast; `selectionClear` and use of `filterSelectedCount` for the grid; a search name for Command and InputPhone; the link placeholder `https://example.com`; the pager group names; and a Badge dismiss name built from the badge text.
     - Kanban columns become `role='group'` with a name.
     - `ResizableHandle` and an icon-only `Button` require a name by type.
     - ThemeSwitcher keeps one name and announces the current theme.
     - Invalid grid cells get `aria-invalid` plus a screen-reader-only status word from `labels`.
     - The Alert docs say that tone needs `icon` or text.
     - Calendar docs cover the English aria names (D7).
   - Validation:
     - Plays assert each name and live region.
     - The type tests fail to compile an unnamed handle or icon-only button.
     - `just check-ui-docs` stays clean.
   - _Commit: `fix(uilibs): name every control and announce errors and status`._
6. **Color tokens and contrast** (F-09, F-10, F-11, the scrim, outline, `theme-color`, and Calendar-surface parts of F-34).
   - What lands:
     - The D6 values in `colors.stylex.ts` and `themes.ts`.
     - Badge `highlighted` uses the highlighted tokens.
     - The data grid column-visibility checkbox uses `borderControl` with no opacity.
     - `head.html` and `manifest.json` `theme-color` match the dark page.
     - The light Calendar gets the surface the dark one has, if `painter` confirms it was unintended.
     - `rebrand.ts` warns within about 15 degrees of the critical, warning, and positive hues.
     - `DESIGN.md` and `design-system.mdx` prose follow the values.
   - Validation:
     - `contrast.test.ts` with the new pairs passes in both themes.
     - A scratch ΔE check reports at least 10 for warning against primary.
     - `pnpm --filter uilibs rebrand` dry run on hues 20 and 150 prints the warning.
     - `painter` reviews in light and dark.
   - _Commit: `fix(styles): separate warning from primary and lift edges to 3:1`._
7. **Callback names and defaults** (F-35).
   - What lands:
     - `onValueChange` per D10 on InputPhone, FileUpload, Carousel, and LanguagePicker, with every caller in `uilibs` and `packages/webapp` updated.
     - `InputPassword` defaults to `current-password`, and the webapp sign-up field sets `new-password`.
     - The Toast docs state the 5 s default.
     - `useCopy` re-announces a repeated copy.
     - `useMediaQuery` documents its React 19.3 floor.
   - Validation:
     - `grep -rn "onChange="` finds none of the four components outside native elements.
     - `just typecheck` and `just test-web` pass, and so does the e2e Chromium project.
   - _Commit: `refactor(uilibs): name change callbacks onValueChange`._
8. **Fonts and the budget in CI** (F-03, F-12, F-13).
   - What lands:
     - `fontface.css` imports `allo-font/friendly`.
     - The preload key in `spa.rs` and the stub manifest key in `build.rs` follow the new file.
     - The Arabic face is self-hosted through the D5 package, and the "self-hosted" header becomes true.
     - `entry-size.mjs` counts preloaded font bytes against a font budget set from the new measurement plus 10%.
     - The CSS limits rise to the measured entry CSS plus about 10% (D15).
     - The `frontend.md` budget numbers match the script.
     - A CI job runs `pnpm --filter webapp build && pnpm --filter webapp size`.
   - Validation:
     - `just size` before and after, with numbers in the commit body.
     - The preloaded font is 384 KB or less.
     - The built CSS contains no `cdn.jsdelivr.net`.
     - The server probe shows the preload `href` resolves (200).
     - The e2e Chromium project passes.
   - _Commit: `perf(fonts): ship the friendly Allo cut and self-host Arabic`._
9. **InputPhone flags and portext conversion** (F-17, F-26).
   - What lands:
     - InputPhone loads flags per country, lazily.
     - `docToPt` caches `blockToPt` per ProseMirror node in a `WeakMap`.
     - Selection-only transactions skip the emit.
   - Validation:
     - The Storybook build shows the `input-phone` chunk at least 150 KB smaller.
     - A benchmark test at 5,000 blocks shows the second `docToPt` under 1 ms after a one-block edit.
     - Every existing portext conversion and round-trip test passes unchanged.
   - Undo: revert. The cache is internal, so no API changes.
   - _Commit: `perf(uilibs): lazy phone flags and cached portext conversion`._
10. **Security and supply chain** (F-27, the rest of F-28, F-29, F-30).
    - What lands:
      - `referrerPolicy='no-referrer'` at the three remote-image sites.
      - Snippet frames get `loading='lazy'`.
      - An opt-in `escapeFormulas` for grid copy.
      - `link.mdx` and `breadcrumb.mdx` point to `isSafeLinkHref`.
      - The `file-upload.mdx` note that the server validates content.
      - `minimumReleaseAge` is deleted.
      - `.github/dependabot.yml` is added.
      - `country-flag-icons` stays in `dependencies` (phase 9 made it a runtime dependency; the move would break a consumer's InputPhone build).
      - The reddit-mono package joins the install list.
    - Validation:
      - Unit tests for `escapeFormulas` and the sanitizer attribute.
      - `pnpm install --frozen-lockfile` passes after the dependency move.
      - `pnpm audit --prod` stays clean.
    - _Commit: `fix(uilibs): harden author content and tidy dependencies`._
11. **Global CSS and cleanup** (F-31, the remaining F-34 items, the cleanup table).
    - What lands:
      - The dead `reset.css` rules are deleted.
      - `globals.css` uses `100dvh` and gives the body the page background and neutral text.
      - The portext frame applies the caller `style` last.
      - PreviewCard uses `radius.medium`.
      - `hitSize`, `minTarget`, and `measureControl` are no longer exported.
      - One `highlightedOption()` helper serves the 8 story files, and the two `live()` helpers merge.
      - `otp-field` and `file-upload` reuse `visuallyHidden`.
    - Validation:
      - The built CSS has no `:where(){`.
      - The story gate passes.
      - A grep shows no duplicate finder.
    - _Commit: `refactor(uilibs): drop dead CSS and duplicated story helpers`._
12. **Docs, rules, test gaps** (F-14, F-15, F-18, the remaining F-32, F-33).
    - What lands:
      - A "Compile and import" section in `introduction.mdx`, covering the plugin, `globals.css`, layers, `:dir()`, and where providers mount.
      - D11 in both `AGENTS.md` files.
      - `## Accessibility` sections for the 11 pages; `Open` and `Keyboard` stories for InputPhone; a `Keyboard` story for charts.
      - `scripts/check-docs.ts` enforces the section and stories.
      - Tests for `rebrand.ts`; portext `RightToLeft` stories; plays for `data-grid-footers`; the 400 ms bound in `portext-presets.stories.tsx:979` replaced by a state wait.
      - Comments that cite audit or issue IDs reworded.
      - `heatmap.stories.tsx` stops using `StoryObj`.
      - `docs.source.code` for the 64 canvases.
      - The `shape.md` counts updated.
      - The catalog links to `portext.mdx` instead of listing props.
      - A hooks section in the catalog.
      - The three items of `issue-00018`: hidden text for grid row status tints, a name for the webapp notifications `ScrollArea`, and a check (fix if it reproduces) that the dynamic pinning style keeps a drag style's `transform` and `zIndex` (the owner asked on 2026-12-08).
    - Validation:
      - `just check-ui-docs` passes with the new rules, and `check:docs:test` passes with a case per new rule.
      - `check:docs:render` passes.
      - `grep -rn "audit-0\|issue-0\|F-1[0-9]" packages/uilibs/src packages/uilibs/vite.config.ts` returns nothing.
    - _Commit: `docs(uilibs): getting started, accessibility sections, and test gaps`._
13. **Docs sync, ledger close, handover.**
    - What lands:
      - `architecture.md` records D3, D4, D5, D10, D12.
      - `frontend.md` records D1, D6, D10, D12, D13.
      - `CHANGELOG.md` `[Unreleased]` lists the user-visible fixes.
      - Each audit-00006 finding flips to `fixed`, `deferred`, or `false_positive` with evidence, and the report goes to `completed` and is archived.
      - An issue for the server CSP (F-36); the `@dnd-kit` roadmap entry (RI-7) landed in phase 10.
      - The `index.md` rows are updated, the handover is written, and this plan is archived.
    - Validation: the index agrees with the tree, and `grep -c '^- status'` matches the counts.
    - _Commit: `docs: close the uilibs readiness audit`._
14. **Final validation.**
    - The matrix below over the final tree.
    - _Commit: none if green; the ledger note rides phase 13._ Ran on 2026-12-08, green, and the plan closed in `docs(plan): close the uilibs readiness plan`.

## Test matrix

| What | How | Green |
| --- | --- | --- |
| Lint and types | `pnpm lint`, `just typecheck` | 0 findings |
| Story gate | `pnpm --filter uilibs test` (axe light and dark, 390 px overflow) | all pass, no new flake |
| Unit | `pnpm --filter uilibs test` unit project; `just test-web` | new tests for F-01, F-06, theme parity, `escapeFormulas`, rebrand, conversion cache |
| Docs | `just check-ui-docs`, `check:docs:test`, `storybook:build` and `check:docs:render` | clean |
| Contrast | `src/styles/_tests_/contrast.test.ts` with the new border and track pairs | all ≥ target |
| Forced colors | the audit's Chromium screenshot probe over the five states | before and after differ |
| Size | `pnpm --filter webapp build && just size`, also in CI | within the JS, CSS, and font budgets |
| Server probe | `target/debug/saka-server serve`; first-frame theme probe; preload `href` returns 200 | dark first frame, 200 |
| E2E | `just e2e-test` Chromium; Firefox, Safari, and Mobile Safari once at phase 14 | all pass (designed skips aside) |
| Rust | `just verify` for the `apps/server` change | green |
| Dependencies | `pnpm audit --prod`, `pnpm install --frozen-lockfile` | clean |

## Explicitly out of scope

- **A server CSP and security headers (F-36).** This is a cross-area server change. Phase 13 files it as an issue; the trigger is the first deploy beyond local dev.
- **Click-to-run snippets (F-27).** The trigger is untrusted authors in production.
- **Virtualizing the InputPhone country list (F-17).** The trigger is a measured jank on a low-end phone.
- **Replacing `@dnd-kit` (F-29).** It goes to the roadmap; the trigger is an advisory or a React incompatibility.
- **Slider `size`, a disabled-text token change, and wide-gamut color checks (F-34).** These are new feature work or exempt by D1.
- **Real screen reader, Windows High Contrast, and device passes.** They stay parked as RI-1 to RI-3.
- **Publishing `uilibs`, SSR, and a `Since` sweep over older components.** D4 and the owner's answers settle these.

---
title: "Audit: uilibs readiness before adoption"
status: completed
created_at: 2026-12-08T01:51:24+07:00
updated_at: 2026-12-08T21:01:05+07:00
completed_at: 2026-12-08T21:01:05+07:00
scope:
    type: feature
    feature: "packages/uilibs (whole package)"
    paths:
        - packages/uilibs/src
        - packages/uilibs/.storybook
        - packages/uilibs/scripts
    exclusions:
        - packages/webapp routes (only its use of uilibs was read)
        - real screen reader, real Windows High Contrast, physical devices (roadmap-00001 RI-1..RI-3)
stack:
    languages: [TypeScript, CSS]
    frameworks: [React 19, Base UI, StyleX, Storybook 11, Vitest, TanStack Router/Table/Virtual/Charts, ProseMirror, CodeMirror, dnd-kit]
    datastores: [localStorage, cookie (theme only)]
repo:
    branch: "docs/uilibs-readiness-audit"
    commit: "49598b65"
    working_tree_clean: true
environment:
    executed: [lint, typecheck, check-ui-docs, check-docs-test, story-a11y-gate-with-coverage, storybook-build, check-docs-render, dependency-scan, outdated, secret-scan, webapp-build, entry-size, visual-sample-chromium, forced-colors-emulation, reduced-motion-emulation, scratch-repros]
    not_run: [firefox-webkit-visual, real-screen-reader, real-forced-colors-os, physical-devices, e2e-route-sweep]
baseline:
    build: pass
    tests: pass
    lint: pass
    dependency_scan: pass
    secret_scan: pass
    race_detector: not_available
findings:
    total: 36
    by_severity: { critical: 0, high: 3, medium: 16, low: 15, info: 2 }
    by_status:
        { open: 0, fixed: 35, deferred: 1, wont_fix: 0, false_positive: 0 }
    verified: 36
    unverified: 0
cleanup_candidates: 6
optimization_opportunities: 3
open_questions: 14
tests_added: 0
standards: [WCAG 2.2 AA, OWASP Top 10:2021]
generated_by: ui-audit
---

# Audit: uilibs readiness before adoption

## Executive summary

- Every gate passes: lint, typecheck, 2642 story and unit tests (axe in light and dark), and the docs render. Coverage is 87% of statements, and the dependency and secret scans are clean. The contracts in the docs hold: tokens, StyleX hygiene, focus trap and return, and reduced motion in CSS. The defects that remain are ones the gates cannot see. Forced-colors states fail, one Calendar interaction is broken, theme boot and font weight hurt first paint, and the docs a new page author needs are missing.
- 36 findings: 0 critical, 3 high, 16 medium, 15 low, 2 info.
- Fix first:
  1. F-01, the Calendar month and year dropdowns. Picking either jumps the calendar to January 1900.
  2. F-02, the theme is not applied before first paint. Dark users likely get a light flash, and the docs claim the opposite.
  3. F-04, five interactive states that vanish under forced colors. One shared edit covers every popup option.

## Scope and flow inventory

- **Scope:** `packages/uilibs`: 34 `base`, 39 `extra`, `data-grid`, `charts`, `portext` (editor and viewer), `theme`, `hooks`, `styles`, `assets`, Storybook config, and scripts. That is about 61.8k lines of non-story TypeScript.
- **Flows audited:**
  - control in a form, then submit, then error, then focus
  - overlay open, then keyboard, then close, then focus return
  - date pick by grid and by dropdown
  - drag reorder (sortable, kanban, grid rows)
  - grid select, copy, edit, and paginate
  - editor typing, paste, and convert to Portable Text
  - theme boot, switch, and cross-tab sync
  - font loading
  - the consumer setup a new page author follows
- **Trust boundaries:**
  - author content into portext (HTML paste, markdown, snippet frame, embeds, images)
  - user text into the data grid copy
  - `localStorage` and cookie into theme
  - files into FileUpload
  - consumer `href` into Link
- **Assumptions:**
  - Client-only SPA: `packages/webapp/app/main.tsx:35` uses `createRoot`, and `crates/vixum` renders only the shell.
  - `uilibs` is private and compiled from source.
  - Settled decisions in `architecture.md` are not findings, and neither is anything audits 00001 to 00005 closed.

## Baseline

| Gate | Command | Result | Counts |
| --- | --- | --- | --- |
| Lint | `pnpm lint` | pass | no findings |
| Types | `just typecheck` | pass | no diagnostics |
| Docs props | `just check-ui-docs`, `check:docs:test` | pass | 78 pages, 112 story files, 6 known exceptions; 2 of 2 tests |
| Story a11y gate with coverage | `pnpm --filter uilibs test:coverage` | pass | 275 files, 2642 tests, 0 failures, 0 flaky; 87.0% statements, 78.7% branches, 90.2% functions, 89.1% lines |
| Storybook build and docs render | `storybook:build`, `check:docs:render`, `check:docs:render:test` | pass | 869 index entries, 85 of 85 docs |
| Dependency scan | `pnpm audit --prod` | pass | no known vulnerabilities (23 in `packages/emails`, none in uilibs) |
| Outdated | `pnpm outdated --filter uilibs` | 16 behind | none a major behind; `@tanstack/react-hotkeys` 0.29.6 to 0.34.1 is a 0.x minor |
| Secret scan | grep over `src`, `.storybook`, `scripts` | pass | 0 hits |
| Entry budget | `pnpm --filter webapp build`, `just size` | pass, little headroom | JS 469.7/480 KB raw, 147.8/152 KB gzip; CSS 66.5/68.9 KB raw, 18.3/18.6 KB gzip |
| Visual sample | Playwright Chromium, 390 and 1440 px, light and dark, reduced motion, forced colors | 61 captures inspected | no page overflow, no console errors; defects in F-04 |

Captures and scratch repros live in `/tmp/uilibs-audit/`, `/tmp/uiaudit/`, and `/tmp/ui-a11y-audit/`. None are committed.

## Findings

| ID | Severity | Category | Location | Title | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | high | defect | `src/extra/calendar/calendar.tsx:110-112` | Calendar month and year dropdowns jump to January or 1900 | verified | fixed |
| F-02 | high | defect / docs | `src/theme/theme-script.tsx:1,113`, `theme.tsx:181` | Theme is never applied before first paint in the SPA; docs claim it is | verified (mechanism) | fixed |
| F-03 | high | performance | `src/assets/fontface.css:5`, `apps/server/src/transport/spa.rs:20-23` | A 947 KB font is preloaded on every first visit, plus 720 KB of obliques, outside the budget | verified | fixed |
| F-04 | medium | a11y (forced colors) | `src/styles/popup.stylex.ts:102-124` and others | Highlighted option, checked Radio, pressed Toggle, selected day, and grid selection vanish in forced colors | verified | fixed |
| F-05 | medium | defect | `src/theme/theme-script.tsx:1` | `ThemeProvider` throws outside a `RouterProvider` in development builds | verified | fixed |
| F-06 | medium | defect | `src/extra/sortable/sortable.tsx:236,413`, `src/extra/kanban/kanban.tsx:530-531` | Unescaped ids in CSS selectors crash drag | verified | fixed |
| F-07 | medium | a11y | `src/base/field/field.tsx:152-156` | Default `FieldError` is not announced | verified | fixed |
| F-08 | medium | a11y | `src/base/scroll-area/scroll-area.tsx:44-49` | ScrollArea viewport is a focusable, unnamed div that cannot be named | verified | fixed |
| F-09 | medium | color | `src/styles/colors.stylex.ts` (`foregroundWarning`) | Light warning text is nearly the same color as primary (ΔE 2.9) | verified | fixed |
| F-10 | medium | contrast | `badge.stylex.ts:19`, `colors.stylex.ts:46`, `data-grid.stylex.ts:578-595` | Badge `highlighted`, `borderWarning`, and grid column checkbox fall below WCAG | verified | fixed |
| F-11 | medium | contrast | `colors.stylex.ts:33` (`backgroundTrack`) | Progress, Meter, and Slider tracks are 1.2:1 against the page | verified | fixed |
| F-12 | medium | performance | `packages/webapp/scripts/entry-size.mjs`, `.github/workflows/` | Entry has about 2% headroom and the budget is not enforced in CI | verified | fixed |
| F-13 | medium | privacy / supply chain | `src/assets/fontface.css:23` | Arabic face loads from jsDelivr on a floating tag; the header says self-hosted | verified | fixed |
| F-14 | medium | DX / docs | `.storybook/stories/introduction.mdx:16` | Getting started omits the StyleX compiler, CSS entry, layers, `:dir()`, and fonts | verified | fixed |
| F-15 | medium | rules drift | `packages/uilibs/AGENTS.md:10` vs `.agents/docs/frontend.md:40` | Contradiction on `layout: 'centered'` (53 story files) | verified | fixed |
| F-16 | medium | defect | `src/extra/input-phone/input-phone.tsx:146,176,236` | `addInternationalOption` has no effect | verified | fixed |
| F-17 | medium | performance | `src/extra/input-phone/input-phone.tsx:14,111` | InputPhone bundles every flag (232 KB raw, 50 KB gzip) and renders about 250 SVGs | verified | fixed |
| F-18 | medium | docs / tests | `input-phone.mdx`, `file-upload.mdx`, `alert.mdx`, `charts.mdx`, and others | Components with naming rules or keys lack an Accessibility section or a Keyboard or Open story | verified | fixed |
| F-19 | medium | defect / a11y | `src/extra/file-upload/file-upload.tsx:80-106` | FileUpload leaves the input stale, omits dropped files from the form, and rejects silently | verified | fixed |
| F-20 | low | a11y (motion) | `sortable.tsx:379-381`, `kanban.tsx:138-160` | Reorder slide ignores `prefers-reduced-motion` | verified | fixed |
| F-21 | low | i18n | `toast.tsx:157-196`, `calendar.tsx:238`, `data-grid-cell-editor.tsx:196,232`, `link-popover.tsx:73` | English strings outside `labels` | verified | fixed |
| F-22 | low | a11y (names) | `kanban.tsx:660-700`, `data-grid-table-pager.tsx:113-148`, `badge.tsx:94-100`, `command.tsx:127`, `resizable.tsx:67-70` | Missing or generic accessible names | verified (plan-00023) | fixed |
| F-23 | low | a11y / UX | `theme-switcher.tsx:46-72`, all `*.stylex.ts` | ThemeSwitcher name changes with state; read-only is never drawn | verified | fixed |
| F-24 | low | a11y (color only) | `data-grid-table.stylex.ts:306-345`, `alert.tsx` | Grid row and cell status and Alert tone rely on color | verified (plan-00023) | fixed |
| F-25 | low | defect | `command.tsx:41-62`, `carousel.tsx:133`, `kanban.tsx:263`, `data-grid-table-pager.tsx:66-67` | Edge cases: Command remount, stale Carousel RTL, Kanban key order, pager count mismatch | verified | fixed |
| F-26 | low | performance | `portext/react/use-portext-view.ts:~160`, `portext/core/convert.ts:797-805` | Full `docToPt` on every transaction | verified | fixed |
| F-27 | low | security | `portext/core/sanitize.ts:176-177,249-290`, `snippet-frame.tsx:68-74` | Snippet frame residuals; remote images without `referrerpolicy` | verified | fixed |
| F-28 | low | security | `theme.tsx:76-78`, `theme-script.tsx:34`, `data-grid-cell-ops.ts:67-74`, `link.tsx:63-67` | Unvalidated stored theme, unescaped key regex, spreadsheet formula copy, raw `href` | verified | fixed |
| F-29 | low | supply chain | `pnpm-workspace.yaml:12`, `@dnd-kit/*` | `minimumReleaseAge: 0`; dnd-kit unmaintained since 2024-12; no update bot | verified | fixed |
| F-30 | low | hygiene | `packages/uilibs/package.json`, `introduction.mdx:24` | `country-flag-icons` is a runtime dependency used only by a story; reddit-mono is missing from the install list | verified | fixed |
| F-31 | low | CSS | `src/assets/reset.css:91-100`, `globals.css:20-25` | Invalid `:where(::placeholder)` rules; `100vh`; no body color or background | verified | fixed |
| F-32 | low | tests | `src/theme/*`, `scripts/rebrand.ts`, `src/portext`, `data-grid-footers.stories.tsx` | Theme runtime, rebrand, and portext RTL untested; low-coverage files | verified | fixed |
| F-33 | low | docs hygiene | various | Comments cite audit IDs; `StoryObj`; 64 Canvas without snippet; stale counts and budgets | verified | fixed |
| F-34 | low | design | various tokens and stylex files | Smaller visual consistency items | verified (plan-00023) | fixed |
| F-35 | info | API | various | Inconsistent change-callback names and surprising defaults | verified | fixed |
| F-36 | info | security (cross-area) | `crates/vixum/src/lib.rs:172-175` | No CSP or security headers; `UIProvider` nonce unused | verified | deferred |

### F-01 Calendar month and year dropdowns jump to January or 1900

- **Category:** defect
- **Location:** `packages/uilibs/src/extra/calendar/calendar.tsx:110-112`, used at `:160`.
- **Problem:** `selectChangeEvent` sets `target.value` on a fresh `<select>` that has no `<option>`. The browser ignores the assignment and `value` stays `''`. react-day-picker reads `Number(e.target.value)` (`DayPicker.js:205-212`).
- **Scenario:** With `captionLayout='dropdown'`, choosing "March" moves the calendar to January. Choosing "2020" moves it to January 1900, clamped by `startMonth`.
- **Impact:** Every date picker that uses the dropdowns.
- **Evidence:** verified. A scratch repro against react-day-picker 10.0.2 in Chromium showed month 5 becoming 0 and the year 2026 becoming 1900. No story picks an option; the plays only count comboboxes (`calendar.stories.tsx:242-253`).
- **Fix:** Pass `{ target: { value }, currentTarget: { value } }`, or add `new Option(value, value, true, true)` before setting the value. Add a play that picks March and asserts the caption.
- **Confidence:** high.
- **Status:** fixed (plan-00023 phase 2). `selectChangeEvent` appends the option to its detached `<select>`; the `Caption dropdowns` story picks March and 2020 and asserts the caption, and failed before the fix (`January 2026`).

### F-02 Theme is never applied before first paint

- **Category:** defect, docs.
- **Location:** `src/theme/theme-script.tsx:1,113`; `src/theme/theme.tsx:181-183`; `.storybook/stories/theming.mdx:30,227`; `packages/webapp/app/routes/-boundaries.tsx:26-29`; `apps/server/stub/head.html`.
- **Problem:**
  - `ThemeScript` renders TanStack `ScriptOnce`, which returns `null` on the client. `isServer` is `false` at build time in the client build.
  - The app is client-only, and the shell has no theme script.
  - The theme is applied in a passive `useEffect`, after the first paint.
- **Scenario:** A user with `dark` stored, or with a stored theme that differs from the system setting, reloads the page. The first frame paints with the light default tokens.
- **Impact:** Every load for those users. `theming.mdx` and the webapp comment promise the opposite. `theme-script.tsx` is dead weight in the entry, about 1.2 KB, and has 17% coverage.
- **Evidence:** verified that the script never renders: the built `main-*.js` contains no script body. The visible flash was not measured.
- **Fix:** Owner decision (Q3). The recommended fix inlines the `themeScript` IIFE in `apps/server/stub/head.html` at build time and drops `ScriptOnce`, which also fixes F-05. The cheaper alternative is to apply the theme in `useLayoutEffect`, which still leaves a one-frame flash.
- **Confidence:** high on the mechanism.
- **Status:** fixed (plan-00023 phase 3). The webapp build emits `theme-boot.js` (`bootTheme` bundled with the app's StyleX, 2.1 KB), `spa.rs` inlines it in the shell head after `stub/head.html` and before every stylesheet, and `ThemeScript` is removed. `theme-boot.test.tsx` proves the boot script and `ThemeProvider` leave `<html>` the same; a Playwright probe against `saka-server` with stored `dark` reads the dark `data-theme`, classes, and background before the entry script runs. `theming.mdx`, `introduction.mdx`, and the `-boundaries.tsx` comment describe the shell boot and no longer promise server behavior.

### F-03 Font weight on first visit

- **Category:** performance.
- **Location:** `src/assets/fontface.css:5` imports the full `allo-font`; `apps/server/src/transport/spa.rs:20-23` preloads `AlloVariable.woff2`.
- **Problem:** The preloaded file is 946,988 B, about 6.4 times the gzipped entry JS. It carries the unused `ROND` axis. Nine oblique faces add about 720 KB. Fonts are not part of `entry-size.mjs`, so `just size` cannot see them. `allo-font/friendly` uses the same family name and is 384 KB.
- **Scenario:** On a 400 kbps link the preload competes with the 148 KB of JS and takes about 19 s. `font-display: swap` has no size-matched fallback, so layout shift is likely (hypothesis).
- **Fix:** Switch to `allo-font/friendly`, which saves about 563 KB. Load obliques only where Portext needs italic. Add font bytes to the budget. Owner decision (Q6).
- **Confidence:** high, measured.

### F-04 Interactive states vanish under forced colors

- **Category:** a11y, WCAG 1.4.11 and 2.4.7.
- **Location and states:**
  - `src/styles/popup.stylex.ts:102-124`: the highlighted option or item in Select, Combobox, Autocomplete, the menus, and Command. The Combobox popup also loses its edge (`combobox.stylex.ts:143`).
  - `src/base/radio/radio.stylex.ts:37-48`: the checked dot.
  - `src/base/toggle/toggle.stylex.ts:30-70`: pressed Toggle and ToggleGroup items.
  - `src/extra/calendar/calendar.stylex.ts:114-134`: the selected day and range.
  - `src/data-grid/data-grid.stylex.ts:125-260`: cell selection and the focused cell. The active page button (`data-grid-table.stylex.ts:928`) and the FileUpload drag-over state lose their cue the same way.
- **Problem:** Each state is drawn only by `backgroundColor` or `box-shadow`, and forced colors repaint both to Canvas. `frontend.md:36` already requires an outline or a system color. Tabs, Progress, Switch, Slider, and Step-dots follow it; these do not.
- **Evidence:** verified in Chromium with `forcedColors: 'active'`. Element screenshots before and after each state change were byte-identical, and the same runs without forced colors differed. The highlight bar computed to `rgb(255,255,255)` on a white canvas.
- **Scope note:** This is not roadmap RI-2. That item parks a real-OS pass; these defects show in emulation.
- **Fix:** Add `'@media (forced-colors: active)'` branches that use `Highlight` or `CanvasText`, either as an outline or as the fill. Add a forced-colors check to the story gate for these states. The axe gate cannot see them.
- **Confidence:** high.
- **Status:** fixed (plan-00023 phase 4). `highlightedItem` and the critical menu item draw their bar in `Highlight`; `ring` draws a 1px `CanvasText` outline for its dropped shadow (the tree shows every `PopupShell` popup lost its edge, not only Combobox); the Radio dot, the pressed Toggle and ToggleGroup item (fill `Highlight`, label `HighlightText`, with `forcedColorAdjust: none` because Chromium backs a `Highlight` fill's label with a `Canvas` plate), the Calendar day and range, the grid's active cell (inset `Highlight` outline) and current page button, and the FileUpload drag-over (2px `Highlight` outline) take system colors. `expectForcedColors` (`contracts/motion.ts`) reads the shipped rules, and 18 stories failed before the fix. Chromium emulation (`forcedColors: 'active'`, light and dark) shows each state differing from rest. Two gaps are in `issue-00017`: the grid range edge has the right CSS but the selection overlay is unpositioned in every mode, and the Portext slash row keeps no cue.

### F-05 `ThemeProvider` throws outside a `RouterProvider` in development

- **Location:** `src/theme/theme-script.tsx:1`; `package.json:56`, where `@tanstack/react-router` is a hard dependency used only for `ScriptOnce`.
- **Problem:** Under the `development` export condition, `ScriptOnce` reads `router.isServer` on a `null` router.
- **Evidence:** verified with a scratch bundle using `--conditions=development`, which threw `Cannot read properties of null (reading 'isServer')`.
- **Impact:** Any non-router host in dev or in Vitest.
- **Fix:** Removed together with F-02.
- **Confidence:** high.
- **Status:** fixed (plan-00023 phase 3). `ScriptOnce` and the runtime `@tanstack/react-router` dependency of `uilibs` are gone (it stays a devDependency for the Link stories); a unit test mounts `ThemeProvider` without a router.

### F-06 Unescaped ids in CSS selectors

- **Location:** `src/extra/sortable/sortable.tsx:236`, `:413` (a layout effect at drag start); `src/extra/kanban/kanban.tsx:530-531`.
- **Problem:** `[data-value="${value}"]` is built without `CSS.escape`. The data grid already escapes (`data-grid-cell.tsx`).
- **Scenario:**
  - An item id such as `Harry "Nimbus" Potter` makes `querySelector` throw `SyntaxError` at drag start.
  - An id that contains a backslash selects the wrong element.
- **Evidence:** verified in Chromium.
- **Fix:** Wrap each interpolated value in `CSS.escape(String(id))`. There are four call sites.
- **Confidence:** high.
- **Status:** fixed (plan-00023 phase 2). `selectorValue` in `sortable/drag-announcements.ts` wraps all four sites (it calls `globalThis.CSS.escape`, because both files import dnd-kit's `CSS`, which has no `escape`). The `Quoted ids` stories of Sortable and Kanban lift an item and a column whose ids hold `"`, `\`, and `]`, and failed before the fix with the `SyntaxError`.

### F-07 Default `FieldError` is not announced

- **Location:** `src/base/field/field.tsx:152-156`. Only the `errors=` branch, at `:141`, adds `role='alert'`.
- **Scenario:** With `validationMode='onBlur'` or `'onChange'`, a screen reader user tabs away and the error appears without being announced. On submit, focus moves to the invalid input, so that path is covered.
- **Evidence:** verified in `form--submit-flow`: the document had no live region.
- **Fix:** Add `aria-live='polite'` (or `role='alert'`) to the default branch. The default policy is Q10.
- **Confidence:** high.
- **Status:** fixed (plan-00023 phase 5). The default branch passes `aria-live='polite'` (`field.tsx`); the `States` story of `Field` asserts it.

### F-08 ScrollArea viewport cannot be named

- **Location:** `src/base/scroll-area/scroll-area.tsx:44-49`. Props go to `Root`, never to `Viewport`.
- **Problem:** The viewport is `<div tabindex="0">` with no role and no name.
- **Scenario:** A keyboard user's Tab lands on a silent stop.
- **Comparison:** `Table` solves the same problem with `role='region'` and `labels.region`.
- **Fix:** Add an `aria-label` pass-through to the viewport, and `role='region'` while it overflows.
- **Confidence:** high, verified.
- **Status:** fixed (plan-00023 phase 5). `ScrollArea` takes `aria-label` and `aria-labelledby` and puts them on the viewport, which is `role='region'` only while it overflows and is named (`scroll-area.tsx`, a `render` over the viewport state); the `Keyboard` story asserts the region, and that a non-overflowing viewport keeps no name.

### F-09 Warning text and primary text look the same in light mode

- **Values:** `foregroundPrimary` is `#a44a2a`. `foregroundWarning` is `oklch(0.52 0.22 80)`, which clips to `#a74e00` in Chromium, Firefox, and WebKit.
- **Distance:** OKLab ΔE ×100 is 2.9, where about 2 is just noticeable. In dark mode it is 7.9.
- **Impact:** Alert, Badge, Toast, and Button variants for warning and primary are hard to tell apart. Status then leans on the icon or label alone.
- **Fix:** Token decision (Q7). Lower the chroma and shift the hue of the light `foregroundWarning`.
- **Confidence:** high, measured.
- **Status:** fixed (plan-00023 phase 6). The light `foregroundWarning` is `oklch(0.5 0.105 95)` (`#766200`, an ochre inside sRGB; `oklch(0.5 0.14 100)` was out of gamut and rendered as C 0.104 H 95): OKLab ΔE 11.1 from `foregroundPrimary` (was 2.9), 5.99:1 on the page and 5.56:1 on its faded fill. `contrast.test.ts` fails below ΔE 10. The dark pair stays at 7.9 (D6 names only the light token).

### F-10 Contrast misses in three places

- **Badge `highlighted`:** `badge.stylex.ts:19` uses `opacity: 0.8`. Solid badges then drop to 3.57 (primary), 3.51 (critical), and 3.24 (positive) in light mode, and 4.02 (critical) in dark mode. Fix: use the existing `background*Highlighted` tokens, as Button does.
- **Light `borderWarning`:** `oklch(0.78 0.22 80)`, which is `#ffa100`. It reaches 2.03:1 on white and 1.88:1 on its faded fill. It is used by outline Button, Badge, Alert, Toast, and Toggle. The test checks only `borderControl`, although `DESIGN.md` says "a test checks every pair". Needed value: `oklch(0.65 0.22 80)` (`#d47800`) or darker.
- **Data grid column-visibility checkbox:** `data-grid.stylex.ts:578-580,595` uses `borderNeutralFaded`, 1.20:1, then `opacity: 0.5` on top. Its comment says it matches Checkbox, which uses `borderControl`.
- **Evidence:** measured.
- **Fix:** Add `border<Role>` pairs to `contrast.test.ts`. Token values are the owner's decision.
- **Status:** fixed (plan-00023 phase 6). The light `borderWarning` is `oklch(0.65 0.14 78)` (`#bd8200`, in gamut and the hue of the text; 3.29:1 on the page, 3.06:1 on its faded fill; was 2.03 and 1.88; `oklch(0.65 0.22 80)` rendered as plain orange `#d27700`), and `contrast.test.ts` has a `border<Role>` pair per role, in both themes (only Warning failed). Badge `highlighted` composes `buttonHighlighted[variant][color]` instead of `opacity: 0.8` (solid fills 3.24 to 3.57:1 in light, 4.02 critical in dark, become 4.55 to 6.47:1; the `States` story asserts opacity 1 and a changed fill). The grid column-visibility checkbox draws `borderControl` (4.28:1 light, 5.77:1 dark; was 1.20:1 at half opacity) and `optionBoxUnchecked` is gone.

### F-11 Progress, Meter, and Slider tracks barely show

- **Location:** `colors.stylex.ts:33`, `backgroundTrack`.
- **Measurements:** 1.19:1 in light and 1.21:1 in dark against the page.
- **Problem:** The test checks the fill against the track, not the track against the page.
- **Scenario:** At 0% or 30%, nothing shows where the bar ends.
- **Fix:** Design policy (Q7). Either add a `borderControl` hairline or darken the track.
- **Status:** fixed (plan-00023 phase 6). `track` in `progress.stylex.ts` (Progress and Meter) and `slider.stylex.ts` draws a 1px `borderControl` outline (4.28:1 light, 5.77:1 dark against the page; forced colors keep `CanvasText`); `backgroundTrack` stays, so the primary fill still reads against it (X-04). `contrast.test.ts` asserts a track is either 3:1 or carries the hairline.

### F-12 Entry budget headroom and CI

- **Measurements:** JS is 97.9% of the raw limit and 97.2% of the gzip limit. CSS is 96.5% of the raw limit and 98.4% of the gzip limit.
- **Problem:** No workflow in `.github/workflows/` builds the webapp or runs the size check; `shape.md:59` says it is not part of `verify`. One root-route import can break the budget without anyone noticing.
- **Fix:** Add a CI job that runs `pnpm --filter webapp build && pnpm --filter webapp size`.

### F-13 Arabic face from a CDN

- **Location:** `src/assets/fontface.css:23` loads `https://cdn.jsdelivr.net/fontsource/fonts/noto-sans-arabic:vf@5/...`.
- **Problems:**
  - The URL follows a floating major tag, and no integrity check is possible for fonts.
  - The file header claims fonts are self-hosted.
  - Every page with Arabic text makes a third-party request that exposes the reader's IP.
  - A strict `font-src 'self'` policy (F-36) falls back silently.
- **Fix:** Self-host the face. `@fontsource-variable/noto-sans-arabic` is a new dependency and needs approval. Committing a subset file is the alternative.

### F-14 Getting started is incomplete

- **Location:** `.storybook/stories/introduction.mdx:16` says only "let your bundler compile its StyleX".
- **Missing:**
  - The `plugins/stylex` options (`packages/plugins/src/stylex.ts:14-31`: layers before `reset`, `DirSelector`).
  - The `uilibs/assets/globals.css` import.
  - The `:dir()` requirement.
  - Where `Toaster`, `TooltipProvider`, and `ThemeProvider` mount.
  - The reddit-mono package (F-30).
- **Impact:** Without these, RTL breaks silently and style order is undefined.
- **Fix:** Add a "Compile and import" section.
- **Status:** fixed (plan-00023 phase 12). `introduction.mdx` has a "Compile and import" section: the StyleX plugin with CSS layers (`reset` before the plugin's own) and the real `:dir()` selector (`lightningcss` `Features.DirSelector`), `import 'uilibs/assets/globals.css'` once at the entry (reset, the three self-hosted font faces, the `base` layer), the `dir` attribute and `UIProvider direction`, and where `TooltipProvider` and `ToastProvider` with one `Toaster` mount. The install line already lists reddit-mono and the Arabic face (phase 10). `check:docs:render` renders the page.

### F-15 Contradiction on `layout: 'centered'`

- **The two rules:** `packages/uilibs/AGENTS.md:10` bans it. `.agents/docs/frontend.md:40` allows it for compact controls, and `.storybook/decorator.tsx:38-43` implements that allowance.
- **Impact:** 53 story files follow `frontend.md`, so every audit run against `AGENTS.md` flags them.
- **Fix:** The owner picks one rule (Q12) and the other text changes.
- **Status:** fixed (plan-00023 phase 12, D11). `packages/uilibs/AGENTS.md` now says what `frontend.md` and `.storybook/decorator.tsx` already did: a file of compact controls or a lone overlay trigger sets `layout: 'centered'` on its `meta`, and a file that fills the width stays `padded`. The root `AGENTS.md` carries no `centered` text (verified), so it needed no edit.

### F-16 InputPhone international option never shows

- **Location:** `input-phone.tsx:146`, where `if (next) onChange(next)` drops `''`; `:176`, where a falsy value renders `null`; `:236`.
- **Problem:** The international entry has `value: undefined`, which becomes `''` and is filtered out at both points.
- **Impact:** The documented prop `addInternationalOption` (`input-phone.mdx:57`) has no effect. The `International` story asserts nothing.
- **Evidence:** verified in Chromium: the `International option` story found no such option.
- **Fix:** Render the entry and map it to `onChange(undefined)`, or remove the prop.
- **Status:** fixed (plan-00023 phase 2). The entry renders with the empty value and reports `undefined` through `onCountryChange`; the `International option` story selects it and asserts the callback and the trigger name, and failed before the fix.

### F-17 InputPhone flag weight

- **Location:** `input-phone.tsx:14` imports `react-phone-number-input/flags` wholesale; `:111` indexes it dynamically.
- **Cost:** 232 KB raw and 50 KB gzip, on top of the library's 49 KB gzip. The Storybook chunk is 446 KB.
- **Second problem:** The country popup renders about 250 SVG items without virtualization.
- **Fix:** Lazy per-country flags, or virtualize the list.
- **Status:** fixed (plan-00023 phase 9). `extra/input-phone/phone-flags.ts` loads `country-flag-icons/string/3x2/<XX>.js` per country (a dynamic import of the React flags does not work: they are one module, so every flag chunk imported the same 229 KB barrel, measured in a Storybook build). The Storybook `input-phone` chunk is 257,121 B (60,958 gzip) against 445,849 B (106,169 gzip), 188,728 B smaller; the 257 flag chunks are 0.2 to 5.4 KB. A live check in Chromium: opening the field fetched `US.js` only, opening the list fetched the 9 rows in view, scrolling to the end 17 rows in all, of 246. The list stays unvirtualized (out of scope until a measured jank). The `Lazy flags` story and `phone-flags.test.ts` guard it.

### F-18 Missing Accessibility sections and stories

- **Sections:** The naming rules sit under Caveats instead of `## Accessibility` in `input-phone`, `input-group`, `textarea`, `file-upload`, `step-dots`, `alert` (`announce`), `loader-text`, `table`, `icon`, `spinner`, and `image`. The `image` page never mentions `alt`.
- **Stories:**
  - `input-phone` has a popup but no `Open` or `Keyboard` story.
  - `charts.mdx` lists 7 keys, but no `Keyboard` story exists; only Tab is asserted.
- **Fix:** Add the sections and stories. Extend `scripts/check-docs.ts` to require the section and the stories so the gap cannot reopen.
- **Status:** fixed (plan-00023 phase 12). The 11 pages have `## Accessibility` (their naming rules moved out of Caveats), and so do six more that kept a naming or announcement note in Caveats (Separator, Badge Anchor, Description List, Kbd, Skeleton, Stack). InputPhone has `Open` and `Keyboard` stories; the `Open` story failed axe first (`aria-dialog-name`: the country list is a `dialog` with no name), and the popup now takes `labels.selectCountry(name)`. Charts have a `Keyboard` story (Tab, the arrows, `Home`, `End`, `Enter` pinning, `Escape`). Calendar gained an `Open` story for its month list. `scripts/check-docs.ts` fails a page with a `Key` table or a naming note in Caveats and no section, a section with keys and no `Keyboard` story, and a popup folder with no `Open` story (`check-docs.test.ts` has a case per rule; the data grid is the one `known` exception).

### F-19 FileUpload state and feedback

- **Location:** `file-upload.tsx:90-106`.
- **Problems:**
  - `event.target.value` is never reset, so re-picking a removed file fires no change.
  - Dropped files never reach `input.files`, so a native form submit omits them.
  - `inputAttributes.onChange` is overridden.
  - Files outside `accept` or `multiple` are dropped silently, with no reject callback and no live status.
- **Evidence:** verified in Chromium: the input kept its value after a pick, a rejected drop was silent, and `inputAttributes.onChange` never ran.
- **Fix:** Reset the value, add `onReject`, document that the form value comes from `onChange`, and add a polite status.
- **Status:** fixed (plan-00023 phase 2). A picked file stays in the input (it is emptied when the picker opens, so the same file is a change again, and a dropped file reaches the app only through `onChange`); `onReject` and a polite `labels.rejected` status report turned-away files on a drop and on a pick, and `inputAttributes.onChange` runs first. The `Rejects files` and `Picked files` stories failed before the fix.

### F-20 to F-36 (short form)

- **F-20 Reorder slides ignore reduced motion.**
  - dnd-kit's inline `transition: transform 200ms` beats the StyleX reduce branch, and `dropAnimation` is unconditional.
  - Verified with emulated `reducedMotion: 'reduce'`.
  - Fix: drop the transition when `matchMedia` reports reduce, and pass `dropAnimation={null}`.
  - **Status:** fixed (plan-00023 phase 4). `Sortable` and `Kanban` read the media query through `useMediaQuery` and pass `transition: null` to `useSortable` (no inline slide, no layout animation) and `dropAnimation={null}` to `DragOverlay`. `extra/_tests_/reorder-motion.test.tsx` fails without either half (the slide stays `transform 200ms`, `Element.animate` runs on drop) and passes with both, for both components.
- **F-21 English strings outside `labels`.**
  - The Toast viewport name is Base UI's hard-coded "Notifications".
  - Calendar `labels` is react-day-picker's function map, and its aria names stay English under `locale`.
  - `DataGridSelectionBar` has `'Clear'` and `${count} selected`.
  - The portext link placeholder is `https://hogwarts.edu`, a real domain banned by `rules.md`.
  - **Status:** fixed (plan-00023 phase 5). `ToasterLabels.notifications` names the viewport; `DataGridLabels` gained `selectionClear`, `previousPageGroup`, `nextPageGroup`, `cellDirty`, `cellInvalid`, and the selection bar reads `labels.filterSelectedCount`; `PortextEditorLabels.linkPlaceholder` and `imageUrlPlaceholder` (`https://example.com`, a reserved host; the image dialog had the same real-domain placeholder); Calendar keeps react-day-picker's function `labels` and `calendar.mdx` lists the fixed English names (D7).
- **F-22 Names.**
  - Kanban columns have no `role='group'`, so a card has no column context.
  - The grid pager has two identical "…" buttons.
  - Badge dismiss reads a generic "Dismiss" (ComboboxChip uses "Remove <text>").
  - `CommandInput` and the InputPhone search are named by their placeholder only.
  - `ResizableHandle` and icon-only `Button` do not require a name by type.
  - **Status:** fixed (plan-00023 phase 5). Kanban columns are `role='group'` named by `aria-label` (else `value`); the pager ellipsis buttons are named for their target page; the Badge dismiss is `Dismiss <text>`; `CommandInput` has `labels.search` and the InputPhone search is named by `labels.searchCountry`; `AccessibleName` makes `ResizableHandle` and a `Button` with `icon` and no children fail to compile unnamed (`styles/_tests_/accessible-name.test.tsx`). A bare `<Button />` stays legal because it is the `render` target of a trigger whose parent supplies the text.
- **F-23 State without a stable name or cue.**
  - ThemeSwitcher's `aria-label` changes with state and the result is never announced.
  - No `[data-readonly]` style exists anywhere, so read-only Checkbox, Radio, and Switch look live.
  - **Status:** read-only part fixed (plan-00023 phase 4): `controlPress` and `controlBase` give a read-only control (`[data-readonly]`, or the native `readonly` attribute) `cursor: default`; the `States` stories of Checkbox, Radio, Switch, and Input gained a `read only` row that failed before. The ThemeSwitcher name part is fixed in phase 5: the button keeps one name (`labels.switch`), the theme in use is its `aria-description` and a polite `role='status'` next to it; the `Default`, `Labels`, and `Keyboard` stories assert the stable name and the status.
- **F-24 Color carries meaning.**
  - Grid `dirty`, `new`, and `invalid` are tints or a 5 px triangle, with no `aria-invalid` and no text.
  - Alert tone has no non-color cue without `icon`, and the docs do not warn.
  - **Status:** fixed (plan-00023 phase 5) for cells and Alert. A cell `getCellStatus` marks says `Edited` or `Invalid` in hidden text (`labels.cellDirty`, `labels.cellInvalid`), an invalid cell of a `grid` carries `aria-invalid` (a plain table's `cell` may not), and `alert.mdx` says a tone needs an `icon` or text. The corner mark also followed the row status instead of the cell status (`data-grid-table-body.tsx`); it follows the cell now. Row-level `new`, `dirty`, and `deleted` tints still have no text twin (`deleted` has a line-through).
- **F-25 Edge cases.**
  - Command swaps `Autocomplete.Root` for `Combobox.Root` when `selected` moves between `undefined` and a value, which remounts the subtree.
  - Carousel caches `rtl` until the slide count changes.
  - Kanban `Object.keys` reorders integer-like column ids.
  - The grid pager mixes the `recordCount` prop with the table's page count, which can produce "51–7 of 7".
  - **Status:** fixed (plan-00023 phase 2).
    - Command: `selected` must be decided once; the prop's doc comment and `command.mdx` say so (the smaller of the two options).
    - Carousel: the key handler reads the direction when the key is pressed and `measure` refreshes the cached one; the `Direction change` story failed before.
    - Kanban: `kanban.mdx` requires column ids that do not look like integers.
    - Pager: the page is clamped to the last page of `recordCount`, and a state that stays past it is moved back (not while loading or empty); `recordCount` is documented as the filtered count. It only reproduces with `autoResetPageIndex: false` (server paging), since TanStack resets the page when client data changes; the `Pagination, filtered` story uses that and failed before.
- **F-26 Portext conversion on every transaction.**
  - `docToPt` walks the whole document on every transaction: 1.47 ms at 1,000 blocks and 6.8 ms at 5,000 on Apple Silicon, roughly 4 to 6 times slower on phones.
  - Selection-only transactions also re-render the shell.
  - Fix: a per-node `WeakMap` cache.
  - **Status:** fixed (plan-00023 phase 9), except the last claim. `docToPt` caches each top-level block per ProseMirror node in a `WeakMap` and reads the document's stored keys only when a key is generated (that scan of every node was a large part of the cost). At 5,000 blocks in Chromium on Apple Silicon the conversion measured 2.2 ms (2.1 ms after a one-block edit) before and 0.29 ms after the edit, 0.05 ms against 0.6 ms at 1,000 blocks; the first conversion of a document is 3.2 ms (a cost of about 40% for the cache write). This machine measured 2.2 ms where the audit's run read 6.8 ms. Selection-only transactions already skipped the emit (`use-portext-view.ts:182`, `transaction.docChanged`); the shell re-renders on them because the toolbar and floating menus read `state.selection`, so that part is not a defect and stays. The `convert.test.ts` block cache tests guard identity, invalidation, generated keys, a duplicate a cached block meets, plain data in the cache, and the 1 ms budget.
- **F-27 Snippet frame residuals.**
  - The sandbox itself is sound.
  - An author's snippet can still loop forever, navigate the frame to a phishing page, and run offscreen (no `loading='lazy'`).
  - Remote images carry no `referrerPolicy='no-referrer'` (`sanitize.ts:176-177`, `inline-html.tsx:52`, `portext-viewer.tsx:371-381`).
  - Severity depends on Q9.
  - **Status:** fixed (plan-00023 phase 10), with the residual below accepted (D8, Q9 treats author content as untrusted). Verified in the tree before the change: `sanitize.ts` set `loading='lazy'` on an `img` and no `referrerpolicy`, `inline-html.tsx` and the viewer `ImageView` set `loading` only, and `snippet-frame.tsx` rendered the `iframe` with no `loading`. Now `sanitize.ts` writes `referrerpolicy='no-referrer'` on every `img` it keeps, `inline-html.tsx` and the viewer `ImageView` set `referrerPolicy='no-referrer'`, the editor `ImageView` (`node-views/simple-views.tsx`, a fourth site the audit did not list) does too, and `PortextSnippetFrame` is `loading='lazy'`. Each has a test that failed with the line removed (`sanitize.test.ts`, `portext-views.test.tsx`, `portext-nodes.test.tsx`). Residual: an `isolated` author script can still loop or navigate its own frame; click-to-run is out of scope. The snippet document's own images (`img-src https:` in `snippetContentSecurityPolicy`) send whatever referrer a `srcdoc` frame carries and have no `referrer` meta: left unchanged, since the frame has an opaque origin.
- **F-28 Smaller security notes.**
  - A stored theme value is not checked against `themes`; with `attribute='class'`, a value containing a space throws at `theme-utils.ts:37`. Fixed in plan-00023 phase 3: `ThemeProvider`, its cross-tab handler, and the boot script accept only `themes` plus `system`.
  - The cookie regex in `theme-script.tsx:34` is unescaped. Fixed in phase 3: the script is gone and the boot reads the escaping `cookieStorageAdapter`.
  - Grid copy does not neutralize `=`, `+`, `-`, or `@` at the start of a cell.
  - `Link` and Breadcrumb pass `href` through as given (document `isSafeLinkHref`).
  - FileUpload and portext image intake trust the client MIME type; the server must validate.
  - **Status:** fixed (plan-00023 phase 10; the theme parts in phase 3). Verified before the change: `serializeDataGridClipboardText` wrote a field as is (`data-grid-cell-ops.ts:66-71`), `Link` and `BreadcrumbLink` spread `href` untouched, and `acceptsFile` reads the client's `file.type` (`file-upload.tsx:63`), as does the portext image intake (`portext-editor.tsx:482`). Now `DataGridCellSelection` takes an opt-in `escapeFormulas` (default off, since the apostrophe survives a paste back into the grid) that runs `escapeDataGridFormulas` over the copy and cut grid, and the function is exported (OWASP list plus a number exemption, so `-12.5` stays; `data-grid-cell-ops.test.ts` cases, and the `CopyEscapesFormulas` play reads the text a copy event writes). `link.mdx` and `breadcrumb.mdx` point to `isSafeLinkHref` (exported from `uilibs/portext`), and `file-upload.mdx` says the server validates the content.
- **F-29 Supply chain.**
  - `pnpm-workspace.yaml:12` sets `minimumReleaseAge: 0`; pnpm's default is 1440.
  - `@dnd-kit/*` was last published between 2023-11 and 2024-12, with one maintainer.
  - No Dependabot or Renovate configuration exists.
  - All 46 runtime dependencies are MIT or OFL-1.1, and no install scripts run.
  - **Status:** fixed (plan-00023 phase 10), the `@dnd-kit` part parked. `pnpm-workspace.yaml` no longer sets `minimumReleaseAge` (pnpm 12.25.1 then applies its default of one day, and `pnpm install --frozen-lockfile` fails on a lockfile entry younger than that: the 14 entries phase 1 locked from 2026-12-07 were rejected on 2026-12-08T11:25Z, the newest, `@tanstack/react-hotkeys` 0.35.0, ages out at 2026-12-08T20:00Z), `.github/dependabot.yml` covers npm, cargo, and the workflows and composite actions, and `roadmap-00001` RI-7 holds `@dnd-kit` (core 6.3.1 and sortable 10.0.0 last published 2024-12-04/05, utilities 3.2.2 on 2023-11-06; `pnpm audit --prod` reports no known vulnerabilities on 2026-12-08). The unlock is an advisory or a React break.
- **F-30 Install list.**
  - `country-flag-icons` is imported only by `data-grid/stories/_mocks.tsx:3`; it belongs in devDependencies.
  - `@fontsource-variable/reddit-mono` is missing from the install list in `introduction.mdx`.
  - **Status:** fixed (plan-00023 phase 10), and the first claim is superseded. Phase 9 made `country-flag-icons` a runtime dependency (InputPhone reads `string/3x2/<XX>.js` through `import.meta.glob`, so a consumer's Vite needs the package), so it stays in `dependencies` (D13's move to `devDependencies` would break the field in a consumer's build); `introduction.mdx` lists it under Input Phone, and the Arabic face `@fontsource-variable/noto-sans-arabic` (imported by `fontface.css`, missing the same way) joins `reddit-mono` in the install list.
- **F-31 Global CSS.**
  - `reset.css:91-100` puts a pseudo-element inside `:where()`, so the rule compiles to `:where(){…}` and never applies. It also references a non-existent `--color-text-secondary` and a literal `#9ca3af`.
  - `globals.css:23` uses `100vh`, which overflows on iOS.
  - No body background or text color is set, so bare pages use browser defaults.
  - **Status:** fixed (plan-00023 phase 11). All three verified in the tree. `reset.css` lost the placeholder and search-decoration rules (a pseudo-element cannot sit in `:where()`; the built CSS holds no `:where(){`; Firefox, Chromium, and WebKit render `::placeholder` at opacity 1 without it, probed), `globals.css` sizes the body by `min-height: 100dvh` and paints it with `var(--color-page)` and `var(--color-text)` (`pageColorName`, `colors.stylex.ts`, one `defineVars` with `--` keys; computed in light and dark in Storybook), and `src/assets/_tests_/global-css.test.ts` guards all three (it failed on the old files). The `*::before` and `*::after` entries of the two universal reset rules are dropped by the same parser rule and were left alone (`globals.css` sets `box-sizing` on pseudo-elements; a border style on them would draw a border for any pseudo that sets only a width).
- **F-32 Test gaps.**
  - Only theme storage is tested; `theme-script.tsx` is at 17% coverage and `theme-utils.ts` at 50%. Fixed in plan-00023 phase 3: `theme-boot.test.tsx` covers the boot script and the provider.
  - No parity test between `themeScript` and `applyTheme`. Fixed in phase 3 (one `writeRootTheme` serves both, and the test compares their `<html>`).
  - `scripts/rebrand.ts` is untested.
  - Portext has no RTL story.
  - `data-grid-footers.stories.tsx` has no play.
  - Low coverage: `embed-dialog.tsx` 12%, `data-grid-column.tsx` 48%, `data-grid-cell.tsx` 52%, `kanban.tsx` 59%.
  - `portext-presets.stories.tsx:979` uses a 400 ms upper-bound wait, which risks a flake.
  - Remaining after phase 3: everything above except the theme runtime (phase 12).
  - **Status (plan-00023 phase 12):** fixed. `scripts/rebrand.test.ts` runs the script over a fixture folder (`rebrand <hue> <dir>`; seven cases: usage errors, the offsets of every primary token, luminance kept, a second run, the wrap past 360, the status-hue warning, a missing token) and CI runs it. Portext has `RightToLeft` stories for the editor and the viewer; they found that the viewer's `pre` and the editor's CodeMirror code took the page's `rtl` and now read left to right. `data-grid-footers.stories.tsx` has a play per story; they found that the totals and aggregates sat under the Status column and one footer row covered four of five columns, and the stories now align under Price. The 400 ms bound in `portext-presets.stories.tsx` waits for Base UI's `data-instant="delay"` instead. The low-coverage files stay what `just test-ui-coverage` reports (a gap finder, no threshold).
- **F-33 Docs hygiene.**
  - Comments cite audit or issue IDs, which `rules.md` bans: `vite.config.ts:20`, `focus-visible.stories.tsx:132,153,184`, `menubar.stories.tsx:34,361`, `menubar.mdx:143`, `data-grid-rows.stories.tsx:1148`, and two portext tests.
  - `heatmap.stories.tsx:1,133` uses `StoryObj`.
  - 64 of 392 `Canvas` blocks lack `docs.source.code`, 47 of them in `portext.mdx`.
  - `shape.md` says 817 and 80 entries; the measured counts are 869 and 85.
  - `frontend.md:153` gives a CSS budget of 73 and 19.3 KB; the script uses 68.9 and 18.6.
  - The catalog's portext prop sentence has drifted.
  - The hooks have no docs page.
  - **Status (plan-00023 phase 12):** fixed. The comments that cited audit or issue IDs are reworded (`grep -rnE "audit-0|issue-0|F-[0-9]{2}" packages/uilibs/src packages/uilibs/vite.config.ts` finds none), `heatmap.stories.tsx` and `data-grid-columns.stories.tsx` no longer import `StoryObj`, the 65 `Canvas` blocks without a snippet (the audit counted 64; 49 are in `portext.mdx`) have `docs.source.code` (a scan over every page finds 0 of 394 without), `shape.md` says 893 index entries and 85 docs entries (measured by `check:docs:render`), the catalog links to the Portext page instead of listing its props and has a Hooks section, and the CSS budget numbers in `frontend.md` match the script (phase 8).
- **F-34 Visual consistency.**
  - **Status (plan-00023 phase 6):** the outline Button edge (`borderNeutralFaded`, 1.20:1; the 1.32 figure is `borderNeutral`, the pressed outline Toggle edge) and the outline Toggle edge are `borderControl` now; the dark `scrim` is its own value (`oklch(0 0 0 / 0.7)`); `theme-color`, the dark `theme-color` media entry in `apps/server/stub/head.html`, and the manifest are `#0d0d0d`; `rebrand.ts` warns within 15 degrees of the critical, warning, and positive hues. Not changed: the light Calendar has `backgroundElevationBase`, which is the page color in light by token design (a surface would need a border or shadow, so it waits for `painter`), the range-middle fill (1.07:1) and the other items wait for phase 11. Disabled text stays exempt (D1).
  - **Status (plan-00023 phase 11):** fixed, with two items parked in `issue-00018`. Verified and fixed: the range-middle days (1.07:1 measured) draw a `borderPrimary` edge above and below (`dayBtnRangeMiddle`, 3:1 in both themes, `contrast.test.ts` and the `Modes` play), the Portext frame composes the caller's `style` last (`portext-editor.tsx:1114`; the `FullPageCallerStyle` story failed first on `0px`), and PreviewCard is `radius.medium` (`Open` failed first on `10px`). Verified and left: the Slider takes no `size` while Progress and Meter do (`slider.tsx`; adding the prop is a public API change the plan does not name), and the light Calendar has no surface because `backgroundElevationBase` is the page color in light (a surface needs a border or shadow, a look decision for the owner). Both are in `issue-00018`.
  - **Final disposition (plan-00023 phase 13):** fixed. The Slider `size` is `considering` in `issue-00018` (the owner deferred it to `plan-00024-slider-size`); the light Calendar surface is `wontfix` there (the owner kept the bare light Calendar unframed). Nothing else of F-34 is open.
  - Outline Button's edge is 1.32:1 next to Input's 4.28:1.
  - Disabled text is 2.61:1 in dark mode (exempt, but faint).
  - The dark `scrim` is not themed.
  - Slider has no `size` prop.
  - `rebrand.ts` lets hues near 20 or 150 collide with critical or positive.
  - `theme-color` and the manifest use `#0f172a` (blue slate) against a `#0d0d0d` page.
  - The light Calendar has no surface while the dark one does.
  - The range-middle days are 1.07:1.
  - The portext frame does not apply the caller `style` last (`portext-editor.tsx:1114`).
  - PreviewCard uses `radius.large` while other anchored popups use `radius.medium`.
- **F-35 API notes.**
  - Change callbacks are named three ways: `onValueChange` in the Base UI wrappers; `onChange` with differing shapes in InputPhone, FileUpload, Carousel, and LanguagePicker; and `onSelect` in Calendar.
  - `InputPassword` defaults `autoComplete='new-password'`, which blocks autofill on sign-in.
  - The 5 s Toast auto-dismiss is undocumented.
  - `useCopy` does not announce a re-copy.
  - `useMediaQuery` calls `use()` outside render; it works on React 19.3 but is undocumented.
  - **Status:** fixed (plan-00023 phase 7). All five verified in the tree. InputPhone `input-phone.tsx:34`, FileUpload `file-upload.tsx:40` (`(files, { name, event })`, `FileUploadChangeDetails`), Carousel `carousel.tsx:49`, and the Portext `PortextLanguagePicker` `language-picker.tsx:56` take `onValueChange`; the `InputPhone` `ReportsValue` story, the FileUpload and Carousel stories, and the portext language test prove each. `InputPassword` `input-password.tsx:93` defaults `autoComplete` to `current-password` (the `AutoComplete` story failed first; an undefined prop keeps the default, and the webapp already sets `new-password` in the sign-up and reset routes). `toast.mdx` states the 5 s default, `use-media-query.ts:93-98` states the React 19.3 floor, and `useCopy` (`copy-button.tsx`) clears its status for 100 ms before a repeat copy (`use-copy.test.tsx` failed first). `onCountryChange`, `onVisibleChange`, Calendar `onSelect`, and the Portext editor `onChange` keep their names.
- **F-36 No CSP or security headers (cross-area).**
  - `crates/vixum` sets only content-type and cache-control.
  - A future CSP must allow for the shell's inline style, Base UI's style tags, the `UIProvider` nonce (not passed by `__root.tsx:30`), F-13, embed frames, and `img-src https:`.
  - **Status:** deferred to `issue-00019-server-csp-and-security-headers` (filed in plan-00023 phase 13; out of scope for the plan, the trigger is the first deploy beyond local dev). What a CSP has to allow as of plan-00023 phase 10: `script-src 'self'` plus the `sha256-` hash of the inline `<script>` body that `apps/server/src/transport/spa.rs` writes into the shell head (the contents of `apps/server/frontend/theme-boot.js`; the hash changes with every build that changes a compiled dark class name, so it is computed from the built file, not stored); `font-src 'self'` (all three faces are self-hosted since phase 8, and the built CSS has no `cdn.jsdelivr.net`); `style-src` for the shell's inline style and the style tags Base UI adds (pass a nonce through `UIProvider`, which `__root.tsx` does not do yet); `img-src` with `https:` and `data:` for portext images and the sandboxed snippet frame's own policy; `frame-src` for the embed hosts `www.youtube.com` and `player.vimeo.com` (`embed.ts`), and the snippet frame, whose `srcdoc` carries its own CSP; no CDN origin anywhere.

## Optimization opportunities

- **Fonts (F-03).**
  - Before: a 947 KB preload plus 720 KB of obliques.
  - Proposal: `allo-font/friendly` and lazy obliques.
  - Benefit: about 563 KB less on every first visit.
  - Risk: low. Effort: S.
- **InputPhone flags (F-17).**
  - Before: 50 KB gzip for all flags.
  - Proposal: lazy per-country flags.
  - Benefit: about 45 KB gzip for any page using InputPhone.
  - Risk: low. Effort: S.
- **Portext conversion (F-26).**
  - Before: 6.8 ms per keystroke at 5,000 blocks on a desktop.
  - Proposal: a per-node cache.
  - Benefit: typing stays under 1 ms.
  - Risk: medium, because conversion must stay exact. Effort: M.

## Cleanup candidates

| Item | Type | Evidence of non-use | Confidence | Proposal | Status |
| --- | --- | --- | --- | --- | --- |
| `theme-script.tsx` (in the CSR app) | dead | never renders on the client (F-02) | high | replace per Q3 | done (phase 3: removed) |
| `reset.css:91-100` placeholder and search rules | dead | compiled to `:where(){…}` | high | delete | done (phase 11: deleted; `global-css.test.ts`) |
| `country-flag-icons` runtime dependency | stale | only a story mock imports it | high | move to devDependencies | disproved (phase 10: InputPhone now reads it at runtime, so it stays in `dependencies`) |
| `hitSize`, `minTarget`, `measureControl` exports | dead export | used only in their own files | medium | un-export | done (phase 11: un-exported; `rg` finds users only in `hit-area.ts` and `control-sizes.tsx`) |
| Duplicated "highlighted item" finder in 8 story files; two `live()` helpers | duplication | grep | high | one helper in `contracts/overlay.ts` | done (phase 11: `highlightedOption` and `highlightedIndex` in `contracts/overlay.ts` serve 7 story files; the audit counted 8, and `portext-nodes` reads inside a dialog and `_helpers.ts` reads `aria-activedescendant`, which are other finders; the two data grid `live()` copies and the `[aria-live]` one are now one `DndLiveRegion` reader) |
| `otp-field.stylex.ts:47-57`, `file-upload.stylex.ts:~98-108` | duplication | repeat `visuallyHidden.root` | high | reuse the shared recipe | done (phase 11: both use `visuallyHidden.root`; the OTP label also loses its `margin: -1`, which pushed past the page edge in RTL) |

## Decisions log

- 2026-12-08: the owner answered Q4 (no SSR; SPA in the Rust shell), Q5 (uilibs stays private), and Q8 (English stays the default), and took the recommendation on every other question. The resolved choices are D1 to D13 in `plan-00023-uilibs-readiness-remediation.md`.

## Coverage and limitations

- **Audited:** every component folder, read for source and contract; the theme, fonts, and global CSS; the docs pages, by sample plus scripts; the stories, by scripts; and the webapp's import shape and entry build.
- **Visual sample:** 61 captures, Chromium only. Forced colors and reduced motion were emulated, not real OS modes.
- **Not run:**
  - Firefox and WebKit visuals.
  - The e2e route sweep: it is webapp scope, and uilibs is not yet used by most routes.
  - A real screen reader, Windows High Contrast, and phones (roadmap RI-1 to RI-3).
  - Timing on a real phone.
  - Wide-gamut color rendering.
- **Read only:** The portext and data-grid internals were read where findings pointed. Audits 00003 to 00005 cover the rest. About 40 smaller components were not read line by line for effect or ref issues.

## Open questions

1. Target accessibility standard: WCAG 2.2 AA (recommended) or 2.1 AA, and is AAA in scope? This decides F-20, F-24, and F-34.
2. Should forced-colors states follow the existing `frontend.md:36` contract now (recommended), or wait for the RI-2 OS pass? This decides F-04.
3. Where should the theme boot script live? Options: inline in `apps/server/stub/head.html` (recommended, which also removes the router dependency), `useLayoutEffect` in the library, or a docs-only correction. This decides F-02 and F-05.
4. Is server rendering or TanStack Start ever planned, or does the shell-only model stay?
5. Will uilibs ever be published outside the monorepo? This decides the `exports` array fallback, the "Since" rule, and the README depth.
6. What are the target devices, network, and font budget? Allo Friendly, lazy obliques, a self-hosted Arabic face (a new dependency), and fonts in the size budget are all on the table. This decides F-03 and F-13.
7. Token policy: the warning hue (F-09), whether every outlined or track control reaches 3:1 with `borderControl` (F-10, F-11, F-34), disabled legibility, and the dark scrim.
8. Which locales must ship, and should `labels` defaults stay English-only? This decides F-21 and the Calendar names.
9. Is portext HTML, snippet, or Portable Text content ever authored by someone other than its reader? This decides F-27.
10. Should the default `FieldError` always announce politely (recommended), or opt in like `Alert announce`?
11. Should change callbacks be aligned on `onValueChange` now, while no compatibility constraint exists? This decides F-35.
12. Which rule wins on `layout: 'centered'`: `AGENTS.md` or `frontend.md`? This decides F-15.
13. Which browsers and assistive technologies are supported? A `browserslist` is parked as RI-6.
14. Supply chain: should the size check run in CI (F-12), should `minimumReleaseAge` return to its default, should an update bot be added, and should dnd-kit be replaced (F-29)?

## Change log

- 2026-12-08T01:51:24+07:00: status set to draft. Six parallel passes ran: baseline, a11y, design system, correctness, performance and security, and docs and hygiene.
- 2026-12-08T04:23:45+07:00: status in_review to approved; fix plan `plan-00023-uilibs-readiness-remediation.md` written, awaiting the per-phase go-ahead.
- 2026-12-08T05:39:40+07:00: F-01, F-06, F-16, F-19, and F-25 fixed in plan-00023 phase 2, each proved by a play that failed first. F-16, F-19, and F-25 moved from unverified to verified.
- 2026-12-08T13:59:58+07:00: F-02 and F-05 fixed in plan-00023 phase 3, and the theme parts of F-28 (stored value checked, cookie key escaped) and F-32 (theme runtime tested, parity test); F-28 and F-32 stay open for phases 10 and 12. FileUpload follow-up to F-19: the input is emptied when the picker opens, so a native submit keeps a picked file.
- 2026-12-08T18:00:00+07:00: F-03, F-12, and F-13 fixed in plan-00023 phase 8. `fontface.css:5` imports `allo-font/friendly` (the preloaded Allo file is 384,604 B, was 946,988 B), and `spa.rs:29`, `build.rs:33` and the manager head follow the file. The Arabic face is bundled from `@fontsource-variable/noto-sans-arabic` (no `cdn.jsdelivr.net` in the built CSS; the Calendar `ArabicLeftToRight` story fetched the local file in light and dark). `entry-size.mjs` counts the preloaded fonts (415.1 KB against 457) and the CSS limits rose to 74.4 / 20.4 KB; `.github/workflows/ci-webapp.yml` runs build and size.
- 2026-12-08T18:27:40+07:00: F-27, F-28, F-29, and F-30 fixed in plan-00023 phase 10 (F-27 and F-28 were unverified and are now verified). Referrer policy at four image sites and a lazy snippet frame, an opt-in `escapeFormulas` for grid copy, `isSafeLinkHref` and server-validation notes, `minimumReleaseAge` removed (the install now rejects a lockfile entry younger than a day), `.github/dependabot.yml`, the install list, and RI-7 for `@dnd-kit`. F-30's `devDependencies` move is superseded: phase 9 made `country-flag-icons` a runtime dependency. A hostile-name probe found a real defect in the flag title (`$&` in the replacement string), fixed with a replacer function. F-36 stays open with the CSP requirements recorded.
- 2026-12-08T02:10:01+07:00: status draft to in_review. Findings consolidated and deduplicated across the passes. The F-01 and F-02 mechanisms were spot-checked in source.
- 2026-12-08T19:31:37+07:00: F-14, F-15, F-18, F-32, and F-33 fixed in plan-00023 phase 12 (see each finding). The audit's only open finding is F-36, filed in phase 13.
- 2026-12-08T21:01:05+07:00: F-36 deferred to `issue-00019-server-csp-and-security-headers` (a cross-area server change, out of scope for plan-00023); F-22, F-24, and F-34 moved from unverified to verified (each was checked in the tree by phases 5, 6, and 11). Every other finding is fixed: 35 fixed, 1 deferred. Status set to completed and the report archived.

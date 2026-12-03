---
title: "Audit: Portext on phones and tablets (responsive layout and touch)"
status: completed
created_at: 2026-12-03T19:27:30+07:00
updated_at: 2026-12-03T20:45:16+07:00
completed_at: 2026-12-03T20:45:16+07:00
scope:
    type: feature
    feature: "Portext responsive layout and touch (PortextEditor, PortextViewer, toolbar, tab bar, menus, dialogs, node views, full page, zen)"
    paths: [packages/uilibs/src/portext/react, packages/uilibs/src/contracts/story-axes.tsx, packages/uilibs/.storybook/preview.tsx]
    exclusions: [core (no layout), real iOS and Android devices, Firefox and WebKit, forced-colors and reduced-motion emulation, RTL, issue-00012 separator indent (already filed)]
stack:
    languages: [TypeScript]
    frameworks: [React 19, ProseMirror, CodeMirror 6, StyleX 0.19, Base UI, Storybook 11, Playwright 1.65 (Chromium)]
    datastores: []
repo:
    branch: "fix/portext-mobile-layout"
    commit: "a5abb85e"
    working_tree_clean: true
environment:
    executed: [lint, typecheck, portext-story-gate (storybook-tools test run, 5 files), playwright-metrics-sweep (104 stories x 6 widths, touch emulation), playwright-captures (46, light and dark)]
    not_run: [full-uilibs-gate, webkit, firefox, real-device-ios, real-device-android, entry-budget]
baseline:
    build: not_run
    tests: pass
    lint: pass
    dependency_scan: not_run
    secret_scan: not_run
    race_detector: not_available
findings:
    total: 15
    by_severity: { critical: 0, high: 2, medium: 6, low: 6, info: 1 }
    by_status:
        { open: 0, fixed: 13, deferred: 2, wont_fix: 0, false_positive: 0 }
    verified: 11
    unverified: 4
cleanup_candidates: 0
optimization_opportunities: 0
open_questions: 0
tests_added: 9
standards: [WCAG 2.2 AA (1.4.10, 2.5.8), Apple HIG 44 pt touch target]
generated_by: ui-audit
---

# Audit: Portext on phones and tablets

## Executive summary

- Portext works on a phone-sized window: none of the 104 stories widens the page at 390 px, every popup stays inside the viewport, and the viewer is clean at 360 px. The defects show up in three places: a host where the editor is narrower than the window (a card, a sidebar, a docs column), tablet widths from 660 to about 1100 px in full page mode, and touch-only details. The owner's example (a 390 px wide editor, with the plain text button past the frame and a three-row toolbar) belongs to the first group. The editor picks its layout from the window width, not from its own width.
- 15 findings: 0 critical, 2 high, 6 medium, 6 low, 1 info. 11 are verified by measurement and capture, 4 are hypotheses (real-device behaviour).
- Fix first: M-01 (the full page toolbar puts buttons under the zen and exit buttons at every width from 660 to about 1100 px, Redo included at 1024), M-02 (the layout follows the window, not the editor: the overflowing button and the three-row toolbar), then M-14 (the gate, so the first two stay fixed).
- The 390 px overflow gate passed all 104 stories, and axe found nothing. It missed these defects for three reasons, set out in M-14. It measures only `document.documentElement.scrollWidth`. It renders only at 390 px, where the media queries already pick the phone layout. And the stories that show the broken states set the `desktop` viewport, which skips the phone check and has no tablet width.

## Scope and flow inventory

- Every story in `Rich Editor/*` (editor 29, menus and output 25, nodes 18, presets 21, viewer 8 = 104 in total) at 360, 390, 430, 768, 820, and 1024 px, with `hasTouch` and `isMobile` (Chromium matches `(hover: none)`, checked in the page). The sweep measured document overflow, every element past its editor frame and outside a scroller, every element past the viewport, clipped elements, controls under 24 px, inputs under 16 px, and scroll containers (`/tmp/portext-mobile/sweep.mjs`, `sweep.json`, `analyze.py`).
- Open states captured after each story's own `play` (`interactions:on`): slash, mention, context, language, snippet and table menus, the image dialog, the link bubble, the style picker, full page, and zen. The floating toolbar was captured on a selection at the inline end of a line (`a-select-edge.mjs`). Full page toolbar geometry was measured at 360, 390, 430, 660, 700, 768, 820, 1024, 1200, and 1280 px (`a-fullbar.mjs`).
- Owner decision received during the audit: the default `contentWidth` changes from `narrow` to `full`. The narrow default is not reported. How `full` composes is covered by M-15.
- All captures and scripts are in `/tmp/portext-mobile/`. File names are `<story>--<width>-<theme>.png` unless noted.

## Baseline

| Gate | Result |
| --- | --- |
| `pnpm lint` | pass (oxlint, exit 0) |
| `just typecheck` | pass |
| `just storybook-tools test run src/portext/react/stories/*.stories.tsx` (5 files) | 104 passed, 104 checked by axe, no violations: the gate is green over every defect below |
| Full `pnpm --filter uilibs test`, other engines, entry budget | not run (scope is Portext layout; no bundle change) |

## Findings

| ID | Severity | Category | Location | Title | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| M-01 | high | layout | `react/portext-editor.stylex.ts:199`, `react/toolbar/portext-toolbar.tsx:311` | Full page toolbar buttons sit under the zen and exit buttons from 660 to ~1100 px | verified | fixed (4a0fc653) |
| M-02 | high | layout | `react/portext-editor.component.tsx:1041-1064`, `react/portext-editor.stylex.ts:44-55` | The layout follows the window, not the editor: button past the frame, toolbar in 3+ rows | verified | fixed (0af8efc2) |
| M-03 | medium | layout | `react/portext-editor.stylex.ts:112-127`, `react/portext-editor.component.tsx:1130-1151` | The tab list never shrinks or scrolls; a fourth tab crosses the frame and the page | verified | fixed (0af8efc2) |
| M-04 | medium | layout | `react/portext-editor.stylex.ts:56-57`, `react/toolbar/portext-toolbar.tsx:352-368` | A toolbar group wider than the frame overflows it when the toolbar wraps | verified | fixed (0af8efc2) |
| M-05 | medium | layout | `react/portext-editor.stylex.ts:180-187` | Full page toolbar is four rows (133 px) on a phone | verified | fixed (4a0fc653) |
| M-06 | medium | layout | `react/prose.stylex.ts:238-243`, `react/prose-dom.ts:318-324` | A wide table scrolls the whole writing area sideways, cut flush at the frame | verified | fixed (21a74761) |
| M-07 | medium | touch | `react/prose.stylex.ts:41-44`, `react/portext-editor.component.tsx:310` | Editable text and the dialog and popover fields are 14 px: iOS zooms on focus | unverified (measured 14 px; iOS behaviour not run) | fixed (014f17a4; device check in issue-00014) |
| M-14 | medium | tooling | `.storybook/preview.tsx:137-160,225-231` | The overflow gate cannot see an element that crosses its frame, or tablet widths | verified | fixed (d631740b, 0af8efc2, 7cb38500) |
| M-08 | low | touch | `react/portext-editor.component.tsx:379`, `react/portext-editor.stylex.ts:103` | The drag handle gutter takes 32 px on touch screens, where the handle cannot be used | verified | fixed (21a74761) |
| M-09 | low | layout | `react/portext-editor.stylex.ts:197-207` | The sticky end group covers scrolled buttons with no edge; one leaves half a glyph | verified | fixed (21a74761, then 7cb38500 and 21af6e1b) |
| M-10 | low | touch | `react/portext-editor.stylex.ts:150-159` | Full page under the iOS keyboard: fixed `inset: 0` keeps the footer and text under it | unverified | deferred (issue-00014) |
| M-11 | low | touch | `react/menus/drag-handle.tsx:54-60`, `react/menus/context-menu.tsx` | No touch path to move a block on iOS; the context menu shows key hints on touch | unverified | deferred (issue-00014) |
| M-12 | low | touch | `react/portext-editor.stylex.ts:80-86`, base `Toolbar`/`Tabs` `xsmall`/`small` | Touch targets: toolbar, tabs, and bubbles are 28 px; the task checkbox is 16 px | verified | fixed (014f17a4) |
| M-13 | low | stories | `src/contracts/story-axes.tsx:15,16,24`, `react/stories/portext-editor.stories.tsx:535-559` | The phone story is narrower than a phone (label column plus a 360 px cap) | verified | fixed (80dc3d5c) |
| M-15 | info | design | `react/portext-editor.stylex.ts:171-176,264-268` | With `full` as the default, full page and zen have no line length cap on tablets | verified (by reading; no capture of `full` in full page) | fixed (90d40dda, owner decision: no cap) |

### M-01 Full page toolbar buttons sit under the zen and exit buttons from 660 to ~1100 px

- **Category**: layout
- **Location**: `react/portext-editor.stylex.ts:199` (`toolbarHasEnd: { paddingInlineEnd: 0 }`), applied at `react/toolbar/portext-toolbar.tsx:311` (`style={[s.toolbar, end ? s.toolbarHasEnd : null, style]}`), against `fullPageBar.paddingInline: unit.x16` (`:185`) and the absolute end group `fullPageEnd` (`:188-195`).
- **Problem**: full page reserves 64 px on each side so the absolute zen and exit group (60 px) never covers a button. StyleX gives the `paddingInlineEnd` longhand of `toolbarHasEnd` priority over the `paddingInline` shorthand of `fullPageBar`, whatever the merge order. The computed padding is `64px 0px`, so nothing is reserved at the end, and the last button of each row runs under the end group.
- **Scenario**: open full page on any window from 660 to about 1100 px wide. Covered buttons, measured as boxes that intersect the end group: 660 Justify; 700 Justify; 768 Numbered list and Task list; 820 Task list; 1024 Redo. None at 360 to 430 (the rows end earlier) or at 1200 and 1280.
- **Impact**: on an iPad in portrait or landscape and on small laptops, a formatting button is drawn under the zen icon. A tap on the overlap hits zen, not the button. Captures: `fp-bar--1024-light.png` (Redo and zen overlap, top right), `editor--full-page-open--768-dark.png` (task list under zen), `fp-bar--768-light.png`.
- **Evidence**: `a-fullbar.mjs` output (`padding: "64px 0px"`, `overlaps: ["Redo"]` at 1024). verified.
- **Why the story missed it**: `FullPageToolbarOneRow` (`portext-editor.stories.tsx:866-902`) runs only at the 1200 px `desktop` viewport, where the centered row ends before the end group. Its centering tolerance is `< 96` px, wide enough to accept the lost end padding.
- **Fix**: in full page, do not apply `toolbarHasEnd` (pass `end` styles only for the inline toolbar), or state `paddingInlineStart` and `paddingInlineEnd` as longhands in `fullPageBar`. Prove it with a story at a tablet viewport (see M-14) that asserts no toolbar button's box intersects the zen or exit button at 768 and 1024.
- **Confidence**: high

### M-02 The layout follows the window, not the editor (owner's example)

- **Category**: layout
- **Location**: `react/portext-editor.component.tsx:1041-1064` (`const narrow = useMediaQuery('max-medium')`, then `{narrow ? undefined : plainTextLabel}`); `react/portext-editor.stylex.ts:44-55` (`flexWrap: { default: 'nowrap', [breakpoints.medium]: 'wrap' }`, `overflowX: { default: 'auto', [breakpoints.medium]: 'visible' }`); `react/portext-editor.stylex.ts:112-127` (header `flexWrap: 'nowrap'`).
- **Problem**: two layout switches read the window width (660 px, `breakpoints.medium`): whether the plain text button shows its label, and whether the toolbar wraps or scrolls in one row. The editor's own width is not considered. In a box narrower than about 400 px on a window of 660 px or more, the editor gets the wide layout:
  - The header row does not wrap, the tab list has `min-width: auto`, and the labelled button cannot shrink. Tabs (135 px), button (185 px), gap, and padding come to 344 px in a 277 px frame, so the button paints 58 px past the frame's right edge. The frame does not clip, and the page does not overflow, so nothing reports it.
  - The toolbar wraps by whole group. The style picker group (110 px), its separator (1 px plus two 4 px gaps), and the marks group (166 px) need 285 px in a 269 px content box. The picker ends up alone on line 1, and the toolbar takes three lines (`a-toolbar.mjs`). The separator's kept room (issue-00012) adds to this but is already filed.
- **Scenario**: the owner viewed `Content Widths Phone` on the `Rich Editor/Editor` docs page (`portext.mdx:82` embeds it). The docs iframe is wider than 660 px, while the story's `Axis` caps it at 360 px (M-13). In the canvas at a real 390 px window the same story is correct (icon-only button, one scrolling row: `rich-editor-editor--content-widths-phone--390-light.png` in `shots/`). The same defect hits any product host that puts the editor in a sidebar, card, dialog, or split pane on a tablet or desktop.
- **Impact**: the label overlaps whatever sits beside the editor, and the toolbar takes 3 to 4 rows above a short writing area. Captures: `shots/rich-editor-editor--content-widths-phone--768-light.png`, `editor--views--390-dark.png` (the label column pushes the frame to 277 px).
- **Evidence**: sweep `escapesFrame` at 768, 820, and 1024: `<button Switch to plain text editing> right 434 > frame 376`. verified.
- **Fix**: switch on the editor's width, not the window's. Put `containerType: 'inline-size'` on the frame and turn the two conditions into `@container` queries. StyleX 0.19 supports them (`stylex-authoring.md:190`). For the button, always render the label in a span that a container query hides, and keep the `aria-label`, which drops `useMediaQuery` here. Independently, give the header's button `flexShrink: 0` and let the tab list shrink (M-03), so no width can push the button out. Prove it with a story that renders the editor in a 300 px box at the `desktop` viewport and asserts that every descendant of `[data-portext=editor]` outside a scroller ends inside the frame, and that the toolbar is one row.
- **Confidence**: high

### M-03 The tab list never shrinks or scrolls

- **Category**: layout
- **Location**: `react/portext-editor.stylex.ts:112-127` (header `nowrap`), `react/portext-editor.component.tsx:1130-1151` (`TabsList` with no `minWidth: 0` or `overflowX`).
- **Problem**: with four tabs (full preset with `outputView`), the list needs about 345 px. In a narrower frame the Output tab crosses the frame. At a 360 px window inside the `Axis` it also widens the page by 21 px (`ContentWidths`, which sets `desktop`, so the gate skips it at phone width).
- **Scenario**: a full editor with Output in a card on a 360 px phone (16 px page padding plus card padding leaves a frame under 330 px).
- **Impact**: the Output tab is cut off ("Outpu"), and the page scrolls sideways. Capture: `editor--content-widths--360-dark.png`.
- **Evidence**: sweep `pastViewport` and `escapesFrame` at 360 and 390 (`<button tab "Output"> right 381 > frame 344`), `docOverflow: 21`. verified.
- **Fix**: `minWidth: 0` and `overflowX: 'auto'` (thin scrollbar) on the tab list inside the header, as the snippet's own tab list already does (it scrolls 228/232 at 360 px), with the button at `flexShrink: 0`. Prove it with a 300 px box story asserting that the last tab is reachable and that the frame contains the list.
- **Confidence**: high

### M-04 A toolbar group wider than the frame overflows it when the toolbar wraps

- **Category**: layout
- **Location**: `react/portext-editor.stylex.ts:56-57` (`toolbarGroup: { flexShrink: 0 }`), the marks group of the full preset (`react/toolbar/portext-toolbar.tsx:352-368`, 8 buttons).
- **Problem**: once the toolbar wraps (window of 660 px or more, M-02), a group never breaks and never shrinks. A group wider than the frame's content box sticks out. In `Wrapping` at `xsmall`, the Link button ends 17 px past the frame.
- **Impact**: a toolbar button drawn outside the editor, over the host's content. Capture: `editor--wrapping--768-light.png` (top cell, link icon on the frame's edge).
- **Evidence**: sweep `escapesFrame` at 768, 820, and 1024 (`<button Link> right 370 > frame 353`). The `Wrapping` play checks that groups are whole but not that they fit. verified.
- **Fix**: the container switch of M-02 removes the case (a frame this narrow gets the scrolling row). Also add a containment assertion to `Wrapping`.
- **Confidence**: high

### M-05 Full page toolbar is four rows on a phone

- **Category**: layout
- **Location**: `react/portext-editor.stylex.ts:180-187` (`fullPageBar`: `flexWrap: 'wrap'`, `overflowX: 'visible'`, `paddingInline: unit.x16` at every width).
- **Problem**: full page replaces the phone's one-row scrolling toolbar with a wrapping one at every width, and reserves 64 px at the start even on a 360 px screen. The full preset then takes four rows: 133 px of toolbar, plus a 37 px tab row and a 33 px footer, out of 844 px. With an iOS keyboard up (about 330 px), about 300 px are left for text.
- **Impact**: the mode meant for focused writing has the least writing room on a phone. Capture: `editor--full-page-open--390-light.png`.
- **Evidence**: `a-fullbar.mjs` at 360, 390, and 430: `rows: 4, toolbarHeight: 133`. verified.
- **Fix**: apply the wrap, the centering, and the side padding of `fullPageBar` from `breakpoints.medium` (or the container condition of M-02). Below it, keep the scrolling row with the sticky end group, as the inline toolbar does. Prove it with a full page story at the phone viewport asserting a one-row toolbar of 28 px plus padding.
- **Confidence**: high

### M-06 A wide table scrolls the whole writing area

- **Category**: layout
- **Location**: `react/prose.stylex.ts:238-243` (`tableWrapper` has no `overflowX`, with the comment "A wide table is scrolled by the writing area"), `react/prose-dom.ts:318-324`.
- **Problem**: in the editor, a table wider than the column (fixed column widths after a resize, or many columns) overflows the ProseMirror column. The writing surface, which is `overflowY: auto` and so scrolls on x too, scrolls everything sideways. At 390 px the table runs flush into the frame edge with the third column hidden, past the column's 12 px end padding. The viewer gives each table its own named scroll region, and that works (`viewer--manuscript`, scroller 328/396).
- **Scenario**: `Tables` at 390 px. The surface's `scrollWidth` is 432 for a `clientWidth` of 356. Swiping the table also moves every paragraph.
- **Impact**: on a phone, reading or editing beside a table pans the whole document sideways, and the hidden column has no visible cue. Capture: `nodes--tables--390-light.png`, `float-edge--360-dark.png`.
- **Evidence**: `a-table.mjs` output (`tableWrapper ox=visible sw=400 cw=312`; surface `ox=auto sw=432 cw=356`). verified.
- **Fix**: `overflowX: 'auto'` on `tableWrapper`, which is the wrapper `prosemirror-tables` already intends as the scroller. The comment's worry (a scroll region with nothing focusable) does not hold for editable cells: moving the caret scrolls the nearest scroller. Confirm the axe `scrollable-region-focusable` result in the gate. This is a reversal of a stated choice, so it is an owner question (Q2).
- **Confidence**: high on the behaviour, medium on the fix's axe result.

### M-07 Editable text and fields are 14 px, so iOS zooms on focus

- **Category**: touch
- **Location**: `react/prose.stylex.ts:41-44` (`small` and `medium` are `fontSize.body2`, 0.875rem); the default `size = 'medium'` (`react/portext-editor.component.tsx:310`); CodeMirror content, the source textarea, the image and embed dialog inputs, the link form, and the language search are all 14 px.
- **Problem**: iOS Safari zooms the page when a focused text field (contenteditable included) has a computed font size under 16 px. The zoom does not reset when focus leaves.
- **Impact**: on an iPhone, tapping into the default editor zooms the page. The toolbar and the frame's edges leave the screen until the user pinches back.
- **Evidence**: sweep `smallInputs`: every editable element at 14 px, every dialog input at 14 px (`nodes--image-dialog-open--390-light.png`). The zoom itself was not reproduced (no device run): unverified.
- **Fix**: the size is a token and a library-wide decision (base `Input` is also 14 px), so it is reported, not fixed here. Options: 16 px editable text under `(pointer: coarse)`, or `size='large'` as the touch default. Q1.
- **Confidence**: medium

### M-14 The overflow gate cannot see an element that crosses its frame, or tablet widths

- **Category**: tooling
- **Location**: `.storybook/preview.tsx:137-160` (`assertNoHorizontalOverflow` compares only `document.documentElement.scrollWidth` with `clientWidth`), `:166-171` (viewports `phone` 390, `desktop` 1200, `short`), `:225-231` (the phone global only under test).
- **Problem**: why the owner's bug passed:
  1. It renders at 390 px. There the window media queries already choose the phone layout, so the defect (M-02) never appears. It needs a window of 660 px or more with a narrow editor.
  2. It measures the page, not containers. The button that sticks out ends at 434 px on a 768 px page, inside the viewport. An element painted past its frame, which does not clip, is invisible to `scrollWidth`.
  3. The stories that show the broken states set `globals: tablet` (`desktop`, 1200 px): `ContentWidths` (`portext-editor.stories.tsx:450`), `Wrapping` (`:326`), `FullPageToolbarOneRow` (`:867`), `ZenOpen` (`:1121`), and six in nodes and presets. At 1200 px they skip the phone check, and no viewport exists between 390 and 1200. The full page overlap (M-01) lives in exactly that gap.
  4. `ContentWidthsPhone`'s play (`:547-558`) checks only the textbox's right edge against the window, not the header or the toolbar.
- **Impact**: layout regressions inside the editor frame, and every tablet-only defect, pass CI.
- **Evidence**: all 104 Portext stories pass the gate (baseline) while M-01 to M-05 reproduce. verified.
- **Fix**: (a) add a `tablet` viewport (768 x 1024) to `parameters.viewport.options`, and move the stories that need room to it, or add tablet twins of them; (b) add a Portext play helper, `expectInsideFrame(frame)`, that fails on any visible descendant whose right edge passes the frame's and that is not inside an `overflow-x: auto | scroll` box. Call it in `ContentWidthsPhone`, `Wrapping`, `Views`, and the full page stories. Both are story or preview changes, not production code.
- **Confidence**: high

### M-08 The drag handle gutter takes 32 px on touch screens

- **Category**: touch
- **Location**: `react/portext-editor.component.tsx:379` (`features.dragHandle && !fullPage && s.gutter`), `react/portext-editor.stylex.ts:103` (`paddingInlineStart: unit.x8`).
- **Problem**: the handle follows `mousemove` (`react/menus/drag-handle.tsx:66-80`) and is "for the pointer". On a touch screen it cannot be dragged, yet the full preset keeps a 32 px start gutter. The text starts 44 px in and ends 12 px from the edge, which costs about 10% of a 358 px frame. A tap fires a synthetic mousemove, so the grip shows after a tap anyway (`float-edge--360-dark.png`, beside "Harry Potter").
- **Impact**: shorter lines and a lopsided column on phones, plus a grip that does nothing when pressed.
- **Evidence**: captures `presets--full--390-light.png`, `nodes--code-block--390-light.png`. verified.
- **Fix**: apply `gutter`, and draw the handle, only under `@media (hover: hover) and (pointer: fine)`.
- **Confidence**: high

### M-09 The sticky end group covers scrolled buttons with no edge

- **Category**: layout
- **Location**: `react/portext-editor.stylex.ts:197-207` (`toolbarEnd`: sticky, `backgroundColor: colors.backgroundPage`, no edge).
- **Problem**: in the scrolling row, the zen and full page group sits on the page color with no divider or fade. A half-covered button reads as a broken glyph ("Ⅰ" beside the zen icon). In a 328 px frame only Bold and Italic show before the end group, and nothing tells the user the row scrolls.
- **Impact**: weak discoverability of the rest of the toolbar on phones. Captures: `editor--views--390-dark.png`, `editor--content-widths--360-dark.png`.
- **Evidence**: captures (inspected). verified.
- **Fix**: give `toolbarEnd` a start border (`stroke.ring1`, `colors.borderNeutralFaded`) or a short gradient from tokens. Reaching the full set is M-02 and M-05.
- **Confidence**: medium (a judgement on the look)

### M-10 Full page under the iOS keyboard (hypothesis)

- **Category**: touch
- **Location**: `react/portext-editor.stylex.ts:150-159` (`position: fixed`, `insetBlock: 0`).
- **Problem**: on iOS the keyboard shrinks the visual viewport, not the layout viewport. A fixed box with `inset: 0` keeps its full height, so the footer and the bottom of the surface sit under the keyboard. iOS then pans the visual viewport to the caret, which can take the toolbar off screen. `100dvh` does not fix this either, because dynamic units ignore the keyboard.
- **Impact**: while typing in full page on an iPhone, the toolbar may scroll away, and text near the end hides behind the keyboard.
- **Evidence**: reasoning from the platform's behaviour. No device run: unverified.
- **Fix**: size the frame to `visualViewport.height` (a CSS variable updated on `visualViewport` `resize`), or document `interactive-widget=resizes-content` in the host's viewport meta (Chromium on Android only). Confirm on a device first.
- **Confidence**: low

### M-11 No touch path to move a block on iOS (hypothesis)

- **Category**: touch
- **Location**: `react/menus/drag-handle.tsx:54-60` (pointer only), `react/menus/context-menu.tsx` (Move up and Move down, Duplicate).
- **Problem**: the drag handle is for the mouse, and the keyboard path is Alt+Shift+Arrow. On touch, the remaining path is the context menu, opened by `contextmenu`. iOS Safari shows its own callout on a long press in editable text and is not expected to fire `contextmenu` there. Android Chrome does fire it. When the menu does open on touch, it lists key hints (⌘X, ⌥⇧↑) that mean nothing without a keyboard (`menus-and-output--context-menu-open--390-dark.png`).
- **Impact**: an iPhone user without a keyboard may have no way to reorder or duplicate blocks.
- **Evidence**: menu capture verified. iOS long-press behaviour not run: unverified.
- **Fix**: confirm on a device. If confirmed, add Move up and Move down to the slash menu or the floating toolbar under `(pointer: coarse)`, and hide `menuShortcut` under `(hover: none)`.
- **Confidence**: low

### M-12 Touch targets: toolbar, tabs, and bubbles are 28 px; the task checkbox is 16 px

- **Category**: touch
- **Location**: toolbar buttons `size='xsmall'` and `styleSelect.height: unit.x7` (`react/portext-editor.stylex.ts:80-86`), link bubble and table bar buttons (28 x 28, measured), the compact send button (28 px), the task checkbox (16 x 16).
- **Problem**: everything passes WCAG 2.5.8's 24 px minimum. The checkbox passes through the spacing exception, since its rows sit 28 px apart. Nothing reaches the 44 pt touch size for primary actions (Send, zen exit, toolbar buttons).
- **Impact**: mis-taps on a dense phone toolbar, especially between B, I, U, and S at 28 px with a 4 px gap.
- **Evidence**: `a-popups.mjs` target sizes, sweep `smallTargets` (only the checkbox, inline links, and Base UI's 1 x 1 hidden inputs are under 24). verified.
- **Fix**: a `(pointer: coarse)` step up to `unit.x9` or `unit.x10` for toolbar buttons and the send button, or a larger hit area through padding with the same glyph. This is a design-system decision (Q3).
- **Confidence**: high on the sizes, medium on priority

### M-13 The phone story is narrower than a phone

- **Category**: stories
- **Location**: `src/contracts/story-axes.tsx:15` (`rootNarrow: { maxWidth: 360 }` when not `wide`), `:16` and `:24` (the label keeps `minWidth: '9ch'` on the same row as the cell), `react/stories/portext-editor.stories.tsx:535-559` (`ContentWidthsPhone` uses `Axis` without `wide`).
- **Problem**: the row label (about 70 px with the gap) stays beside the cell at every width. A 390 px canvas gives the editor 290 px, and a docs page gives it 277 px (the 360 px cap). A story meant to show "a phone" shows a narrower box, and on the docs page it shows the wide layout in that box (M-02).
- **Impact**: misleading docs and stories. This is the owner's "label column eats width" report. Captures: `shots/rich-editor-editor--content-widths-phone--390-light.png`, `editor--views--390-dark.png`.
- **Evidence**: measured frame widths 279 px (docs and wide window) and 275 px toolbar (390 px). verified.
- **Fix**: stack the label above the cell under `breakpoints.medium` in `Axis` (row `flexDirection: column`), which affects every story, so check the other components' axes. Alternatively, render `ContentWidthsPhone` with `wide`, or with no `Axis`, three editors labelled by their `aria-label` captions.
- **Confidence**: high

### M-15 With `full` as the default, full page and zen have no line length cap

- **Category**: design (owner decision context)
- **Location**: `react/portext-editor.stylex.ts:264-268` (`full: { maxWidth: 'none' }`), `:171-176` (`fullPageColumn: paddingInline: unit.x6` at every width).
- **Problem**: on phones, `full` and `narrow` render the same (`ContentWidthsPhone`), so the new default changes nothing there. On a tablet or a laptop in full page or zen, `full` spans the window minus 24 px a side: about 120 characters a line at 1024 px and about 170 at 1440 px at the 16 px size, where `narrow` gives about 70. The inline editor fills its host, which is the point of the change. Full page and zen are the window, so the line length follows the window.
- **Impact**: long lines in the two modes meant for long-form writing, once the default flips.
- **Evidence**: from the styles; the `ZenOpen` capture at 820 px (`editor--zen-open--820-light.png`, `wide`) shows a 772 px line. No capture of `full` in full page: verified by reading.
- **Fix**: keep a measure in full page and zen when `contentWidth='full'` (for example `wideMeasure`), or document it as intended. The owner decides.
- **Confidence**: medium

## Checked and fine

- No document overflow at 360, 390, 430, 768, 820, or 1024 px in any story except `ContentWidths` at 360 px (M-03).
- Slash menu (320 px), mention menu, context menu (256 px), language picker (288 px, its list scrolls inside a 384 px popup), snippet menu, table bar, link bubble, and style picker all stay inside a 390 px viewport, with the 8 px `popupCollisionPadding` respected (`a-popups.mjs`). The slash menu near the bottom caps its height and scrolls (`presets--slash-open--390-dark.png`).
- The floating toolbar on a selection at the inline end of a line stays inside the viewport at 360, 390, and 768 px (276 px wide: `float-edge--360-dark.png`, `float-edge--390-light.png`, `float-edge--768-light.png`). Collision with the native iOS selection callout was not checked (no device).
- The image dialog fits at 390 px, with full-width fields and the footer buttons on one row (`nodes--image-dialog-open--390-light.png`).
- Zen: the exit button shows under `(hover: none)` (`zenExit` `opacity` branch) and sits 12 px from the corner at 28 px (`editor--zen-open--390-dark.png`). The column is centered at 820 px with `wide`.
- Code blocks wrap long lines instead of overflowing (`nodes--code-block--390-light.png`). Viewer `pre` and tables scroll inside their own boxes, and the viewer table region is named (sweep scrollers). The viewer at 390 px renders every block (`viewer--every-block--390-dark.png`).
- Source view and its notice at 390 px (`editor--source--390-dark.png`), the Output tab and its frame (`menus-and-output--output--390-light.png`), and the compact preset with its send button at 390 and 768 px (`presets--compact--390-light.png`).
- The full preset inline at 768 px wraps in two rows with whole groups (`presets--full--768-dark.png`). The separator indent at a line break is issue-00012, not re-reported.
- Axe: 104 stories, no violations. Lint and typecheck are green.
- The breakpoint choice (`medium`, 660 px, not the webapp's 767 px `compact`) matches the rest of `uilibs`, so tablet portrait gets the wrapping layout by design.

## Coverage and limitations

- Chromium touch emulation only (`hasTouch`, `isMobile`). No WebKit, no Firefox, no real iOS or Android, which leaves M-07, M-10, and M-11 as hypotheses. Emulation does not reproduce the iOS keyboard, the focus zoom, or long-press callouts.
- The sweep ran light theme across all widths. Dark was checked on the captures (slash, context, link bubble, snippet menu, views, zen, full page at 768, viewer, ContentWidths at 360). Theme does not change any geometry here.
- RTL, forced colors, reduced motion, and the `id` locale were not swept.
- The full page story sets `defaultFullPage` with `narrow`. `full` in full page was assessed from the styles (M-15).
- No test was added to the repository (brief: report only). The proofs are the scratch scripts in `/tmp/portext-mobile/`.

## Resolution

Fixed by `plan-00020-portext-mobile-layout.md` on `fix/portext-mobile-layout`. 13 findings are fixed and 2 are deferred to `issue-00014-portext-touch-device-checks.md`:

| Finding | Commit | What landed |
| --- | --- | --- |
| M-14 | `d631740b` | `tablet` viewport and `expectInsideFrame`; later `expectToolbarReachable` (`7cb38500`). |
| M-15 | `90d40dda` | `contentWidth` defaults to `full` in inline, full page, and zen (owner decision); no line cap. |
| M-02, M-03, M-04 | `0af8efc2` | The frame is an inline-size container; the toolbar wrap and the plain text label are `@container` rules; the tab list scrolls. |
| M-01, M-05 | `4a0fc653` | Longhand side paddings reserve room for the end buttons; one scrolling row on a phone. |
| M-06, M-08, M-09 | `21a74761` | The table wrapper scrolls (and is a tab stop, for axe); the gutter and handle go away without hover; the sticky end group is distinguished (reworked in `7cb38500` and `21af6e1b` into a fade, because a hairline sliced a covered glyph). |
| M-07, M-12 | `014f17a4` | 16 px text and fields and 36 px controls on a coarse pointer; a 24 px press square for the task box. |
| M-13 | `80dc3d5c` | `Axis` stacks its label above the cells under `medium`. |
| M-10 | none | Nothing used `vh`, so there is no `dvh` change; the keyboard behaviour waits for a device (issue-00014). |
| M-11 | none | Waits for a device (issue-00014). |

Evidence: the full `just test-ui` run passes (272 files, 2625 tests, light, dark, unit), and a sweep of every Rich Editor story at 360, 390, 768, and 1024 px (428 runs) finds no document overflow and no part drawn outside its frame. The three open questions were answered by the owner as decisions D6 (16 px), D5 (the table scrolls in place), and D7 (36 px).

## Open questions

Answered (see Resolution): the owner chose the recommended option of each.

1. **M-07 editable text size on touch.** A wrong pick means either iOS zoom on every focus, or a type scale that drifts between touch and desktop.
   1. 16 px editable text and fields under `(pointer: coarse)`, editor and base `Input` alike: no zoom, and the desktop scale is unchanged [recommended: fixes the zoom library-wide with one condition].
   2. Make `size='large'` the default on touch in Portext only: no token change, but `Input` still zooms.
   3. Other: reply with the design you want.
2. **M-06 table scrolling.** A wrong pick means either the whole document pans sideways on phones, or a possible axe `scrollable-region-focusable` result.
   1. The table wrapper scrolls on its own (`overflowX: auto`), and the gate confirms axe: only the table moves [recommended: matches the viewer and what `prosemirror-tables` intends].
   2. Keep the surface scrolling, and add an end-of-row fade cue only.
   3. Other.
3. **M-12 touch target size.** A wrong pick means either mis-taps or a taller toolbar on phones.
   1. A `(pointer: coarse)` step up to 36 px for toolbar buttons and Send, glyphs unchanged [recommended: fits the 44 pt goal for Send with padding, and keeps the row height reasonable].
   2. Keep 28 px (it passes WCAG's 24 px).
   3. Other.

## Proposed fix order (for approval)

1. M-01 (longhand padding in full page) with a tablet viewport story (M-14a).
2. M-02, M-03, and M-04: a container query on the frame, a tab list that shrinks, and the label hidden by a container query; plus `expectInsideFrame` (M-14b) in `ContentWidthsPhone`, `Wrapping`, and `Views`.
3. M-05: the full page bar wraps only from `medium`.
4. M-08 and M-09: the touch gutter and the sticky edge.
5. M-13: `Axis` stacks under `medium`; update `portext.mdx` captions if needed.
6. M-06, M-07, and M-12 after the owner answers Q1 to Q3. M-10 and M-11 after a device check. M-15 by owner decision.

Docs to update with the fixes: `portext.mdx` ("Content width", full page and toolbar notes), `.agents/docs/frontend.md` (Portext full page bar, the overflow gate's tablet viewport and frame check).

## Change log

- 2026-12-03T19:34:45+07:00: created, status awaiting-approval (15 findings; sweep, captures, and probes in `/tmp/portext-mobile/`).
- 2026-12-03T20:45:16+07:00: status awaiting-approval -> completed. Plan-00020 phases 1 to 7 fixed M-01 to M-09 and M-12 to M-15 (M-07 in CSS, its device check moved to issue-00014); M-10 and M-11 are deferred to `issue-00014-portext-touch-device-checks.md`. `tests_added` counts 6 unit tests (`_helpers.test.tsx`, `breakpoints.test.ts`) and 3 new stories (`NarrowBox`, `FullPageBarWidths`, `TouchScreen`).

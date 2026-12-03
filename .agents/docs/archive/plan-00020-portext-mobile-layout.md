---
status: done
created: 2026-12-03T19:37:40+07:00
updated: 2026-12-03T21:13:39+07:00
phases:
    - id: 1
      title: Frame containment gate and a tablet viewport
      status: done
      note: "Commit d631740b. `tablet` viewport (768 x 1024) in the preview; `expectInsideFrame` in `stories/_helpers.ts` with 5 unit tests (pass on a contained part, fail on both inline edges, skip a scrolling row and a hidden part). Dry run, not committed: `ContentWidthsPhone` at `tablet` fails with `1 part(s) leave the editor frame: <button \"Switch to plain text editing\"> 233..418 outside the frame 81..360`."
    - id: 2
      title: Full width by default, everywhere
      status: done
      note: "Commit 90d40dda. Failing first: `FullPage` and `Zen` asserting the unset prop gives `max-width: none` failed with `Expected: none, Received: 704px`. After the default flip all 104 Portext stories pass in light and dark (208 runs). Unit tests cannot read this (the unit project compiles StyleX without CSS), so the proof is in the stories."
    - id: 3
      title: Layout follows the editor, not the window
      status: done
      note: "Commit 0af8efc2. Failing first: `Narrow Box` (new, 288 px box in a 1200 px window) failed with `<button \"Switch to plain text editing\"> 233..418 outside the frame 81..369`; `Wrapping` with a 600 px box failed with `Expected: nowrap, Received: wrap`. After the container switch: all Portext stories plus `breakpoints.test.ts` pass (948 tests, light, dark, unit). `Wrapping` boxes are now 600, 680, 760, 860 px (the full toolbar needs about 925 px for one row). Captures in /tmp/portext-mobile/after/ at 360, 390, 768, 1024, light and dark: icon-only button, one scrolling row, tabs scroll."
    - id: 4
      title: Full page bar on tablets and phones
      status: done
      note: "Commit 4a0fc653. Failing first: `FullPageBarWidths` (new; boxes of 660, 768, 820, 1024 px stand for the window) failed with `660: under the end buttons: expected [ 'Justify' ] to deeply equal []`; `FullPageOpen` at 390 px failed with `Expected: nowrap, Received: wrap`. After the fix all 106 Portext stories pass in light and dark (212 runs). `FullPageBarWidths` gives each editor its own `fullPageRegion` label, because four regions with one name fail axe `landmark-unique`. Captures in /tmp/portext-mobile/after/."
    - id: 5
      title: Tables, gutter, sticky edge, and the dynamic viewport
      status: done
      note: "Commit 21a74761. Failing first: `Tables` failed with `Expected: auto, Received: visible` (the wrapper); `No Hover` (new, reads the shipped `(hover: none)` rules) with `Expected: 1, Received: 0`; `Narrow Box` with `Expected: 1px, Received: 0px` (end group edge). Then axe asked for a focusable scroller (D13). After: 943 tests pass (stories light and dark, unit). Live under touch emulation at 390 px: gutter 12 px and handle `display: none` (mouse: 32 px, `flex`); table wrapper 332/400, surface 356/356. No `vh` existed (D12)."
    - id: 6
      title: Touch text size and touch targets
      status: done
      note: "Commit 014f17a4. Failing first: `TouchScreen` (new) and `Input` `Sizes` failed with `font-size under (pointer: coarse): expected [] to include '16px'`. After: 959 tests pass (stories light and dark, unit). Live under touch emulation at 390 px: editable 16px/24px, Bold and Redo and Send 36x36, tab 36 high, style picker 36 high, task box 16 px in a 24 px square, image dialog inputs 16px; desktop unchanged (14px/20px, 28 px, tab 32 px). Only Base UI's hidden 1 px select input stays 14px. Captures in /tmp/portext-mobile/after/."
    - id: 7
      title: Story axes that fit a phone
      status: done
      note: "Commit 80dc3d5c. Failing first: `ContentWidthsPhone` asserting its frame within 16 px of the window failed with `expected 279.15625 to be greater than or equal to 374`. After: the frame fills the 390 px window and the three editors still agree. `just test-ui` over the whole library: 272 files, 2625 tests, all pass (light, dark, unit). Captures in /tmp/portext-mobile/after/. Review polish after this phase (D18 to D20), commit `7cb38500` `fix(uilibs): polish the portext scrolling toolbar on phones` (then D21, `fix(uilibs): keep the portext frame edge solid under the toolbar fade`): `NarrowBox` failed with `the last button ends at 363 when scrolled to the end, past 356`; the end group now fades in instead of drawing a hairline, and a row with no end group masks its last button. 214 Portext story runs pass in light and dark."
    - id: 8
      title: Docs sync, ledger close, handover
      status: done
      note: "This commit. `portext.mdx`, `frontend.md`, and `architecture.md` finished; `CHANGELOG.md` `[Unreleased]`; `issue-00014-portext-touch-device-checks.md` (3 considering); `audit-00005` completed (13 fixed, 2 deferred) and archived; `handover-00023` written and `handover-00022` archived; index rows updated."
    - id: 9
      title: Final validation and ship
      status: done
      note: "Main had not moved. Gates: `just test-ui` 272 files and 2625 tests after `21af6e1b`, `just typecheck`, `pnpm lint`, `just format-check`, `check-ui-docs`, `storybook:build`, `check:docs:render` 85 of 85. PR #36 merged as f3e225cb after CI passed (Checks, unit, storybook light and dark, WebKit light and dark; the Firefox matrix job does not run on pull requests, so Firefox ran locally on the portext, contracts, and input stories). Released as v0.9.0 through `release/v0.9.0`; this plan archives in that release commit."
---

# Make Portext compose well on phones and tablets

## Objective

The owner asked (2026-12-03) for a full Portext audit focused on mobile responsiveness and for better composition at phone and tablet widths, with the "Content Widths Phone" story as the example bug, and for `contentWidth` to default to `full` and apply in every mode, zen included. `audit-00005-ui-portext-mobile.md` holds 15 findings (M-01 to M-15). After this plan every measured finding is fixed with a story that fails today, the story gate can see an element that leaves its frame and a tablet width, and the work ships as a minor release (the default width changes).

## Current state (verified in the tree, 2026-12-03)

The audit carries the `file:line` evidence; the roots in short:

- M-01: `toolbarHasEnd: { paddingInlineEnd: 0 }` (`react/portext-editor.stylex.ts:199`) beats `fullPageBar.paddingInline` (`:185`), so the absolute zen and exit group covers the row's last button from 660 to about 1100 px.
- M-02, M-03, M-04: the plain text label and the toolbar wrap read the window (`useMediaQuery('max-medium')`, `react/portext-editor.component.tsx:1041-1064`; `breakpoints.medium` in `portext-editor.stylex.ts:44-55`), not the editor; the header tab list cannot shrink (`:112-127`); a wrapped group wider than the frame overflows (`:56-57`).
- M-05: the full page bar wraps to four rows on a phone (`:180-187`). M-06: a wide table scrolls the whole surface (`react/prose.stylex.ts:238-243`). M-07: editable text and dialog fields are 14 px (`prose.stylex.ts:41-44`). M-08: the drag handle gutter keeps 32 px on touch (`portext-editor.component.tsx:379`). M-09: the sticky toolbar end has no edge (`portext-editor.stylex.ts:197-207`). M-10: full page sizes on the layout viewport. M-12: touch targets are 28 px. M-13: `src/contracts/story-axes.tsx:15,24` keeps its label column on a phone.
- M-14: the 390 px gate (`.storybook/preview.tsx:137-171`) measures only the document width at 390 px; ten Portext stories run at the 1200 px `desktop` viewport only.
- `contentWidth` defaults to `narrow` (`portext-editor.component.tsx`, `PortextContentWidth`), and full page reads the same prop.

## Decisions

- **D1 (2026-12-03, owner): `contentWidth` defaults to `full` and applies the same in inline, full page, and zen.** Options stay `narrow`, `wide`, `full`. A host that wants a reading column in full page or zen sets `narrow`. This settles M-15 (no line cap in full page by default). Rejected: a separate default for full page and zen (proposed, the owner chose one rule).
- **D2 (2026-12-03): layout switches follow the editor's width through container queries.** The frame gets `containerType: 'inline-size'`; the plain text label and the toolbar's wrap or scroll mode become `@container` rules at the same 660 px step (StyleX 0.19 supports `@container`, `stylex-authoring.md:190`). The label always renders, hidden by the container rule, with the button's `aria-label` kept; `useMediaQuery` leaves this path. Rejected: a `ResizeObserver` with state (a re-render per resize and the layout loop issue-00012 records), keeping the window query (the owner's bug).
- **D3 (2026-12-03): the header tab list shrinks and scrolls** (`minWidth: 0`, `overflowX: 'auto'`, thin scrollbar) like the snippet tab list; the plain text button does not shrink. Rejected: wrapping tabs to a second line (a taller header for one tab).
- **D4 (2026-12-03): the full page bar states its inline paddings as longhands** so no other style can drop the end reserve, and on a phone it keeps the inline toolbar's single scrolling row instead of wrapping. Rejected: dropping `toolbarHasEnd` in full page only (the longhand fix also guards future merges).
- **D5 (2026-12-03): a wide table scrolls inside its own wrapper** (`overflowX: 'auto'`), as the viewer does and `prosemirror-tables` intends; axe's `scrollable-region-focusable` is checked in the gate, and the wrapper gets `tabIndex` only if axe asks for it. Rejected: the surface scrolling with a fade cue (the whole document pans).
- **D6 (2026-12-03): under `(pointer: coarse)`, Portext's editable text and the base `Input` used by its dialogs are 16 px**, so iOS does not zoom on focus; the desktop scale is unchanged. Base `Input` changes library-wide on touch, which is the point: every input zooms today. Through existing `type` roles, no token edit. Rejected: `size='large'` on touch in Portext only (base `Input` would still zoom elsewhere).
- **D7 (2026-12-03): under `(pointer: coarse)`, toolbar buttons, tabs, the floating toolbar's buttons, and Send step up to 36 px; the task checkbox gets a 24 px hit area without a bigger glyph.** Rejected: 44 px everywhere (a toolbar row taller than the text it formats), keeping 28 px (passes 24 px, mis-taps on phones).
- **D8 (2026-12-03): on `(hover: none)` the drag handle gutter collapses**, since the handle cannot be dragged there; moving blocks stays on the keyboard and the context menu. The sticky toolbar end gets a start edge (a `borderControl` hairline or the frame background with a shadow token) so a half-covered button reads as covered. Full page sizes with `100dvh` where it used `100vh`.
- **D9 (2026-12-03): M-11 (no touch path to move a block on iOS) and the device-only parts of M-07 and M-10 go to a new issue** with a device check as trigger; Chromium emulation cannot prove them.
- **D10 (2026-12-03): the gate gains a 768 px `tablet` viewport and an `expectInsideFrame(frame)` play helper** that fails when an element inside the frame, not inside a scroller, crosses the frame's edge. The stories the audit names (`ContentWidthsPhone`, `ContentWidths`, `Wrapping`, `Views`, `FullPageOpen`, `FullPageToolbarOneRow`, `ZenOpen`, `Tables`) assert it at 390, 768, and 1024 where they apply. A story that cannot pass at a width says so in a comment with the reason.
- **D11 (2026-12-03): `Axis` stacks its label above the cell below `medium`** and drops its 360 px cap, so a phone story is phone wide. No token edit; `Since` lines on new public items read `Since v0.9.0.`
- **D12 (2026-12-03, executor): nothing in Portext used `100vh`, so the `dvh` part of D8 changes nothing.** Full page is `position: fixed` with `inset: 0`, which already follows the visible viewport; M-10 (the iOS keyboard) stays with the device issue of D9. Only the gutter, the sticky edge, and the table scroller of D5 and D8 were done.
- **D13 (2026-12-03, executor): the table wrapper gets `tabIndex = 0` in `ProseTableView`.** Axe's `scrollable-region-focusable` failed on every story with a table once the wrapper scrolled (a cell's editable text is not focusable content), which D5 named as the case for it. Tab from the text reaches the wrapper and Shift+Tab returns to the textbox (checked live).
- **D14 (2026-12-03, executor): the gutter is a style per size (`portextGutters`)**, because a `(hover: none)` branch cannot fall back to the size's own padding without restating it (small and medium 12 px, large 16 px).
- **D15 (2026-12-03, executor): the 36 px step also covers the link bubble and the table bar, the zen exit button, and the action bar's toggle and slash button; `proseSizes` is shared, so `PortextViewer` is 16 px on touch too.** M-12 names the bubbles and the table bar; D7 names the toolbar, tabs, floating toolbar, and Send. The viewer follows because one `proseSizes` is what keeps a preview looking like its text.
- **D16 (2026-12-03, executor): the task box keeps its 16 px native input and the editor wraps it in a 24 px square** (`taskHit`) that forwards a press to the input. A native checkbox ignores padding, so no style can widen its hit area, and an `::after` on an input is not drawn in every engine. The viewer's box is display only and stays bare.
- **D17 (2026-12-03, executor): the 360 px cap of a one-column `Axis` stays from `medium` up and goes below it**, instead of being dropped everywhere. Below `medium` the label stacks and the cells take the whole width, which is what a phone story needs; on a wide canvas the cap still keeps a one-column axis (an input, a button) from stretching across the page. The full uilibs run (2625 tests) shows no story depended on the cap on a phone.
- **D18 (2026-12-03, coordinator review): the scrolling toolbar fades at its end instead of being cut.** A row with no end group (`minimal` and `compact`) masks its last 16 px and keeps 16 px of end padding, so the last button is whole and clear when scrolled to the end and the next one fades out at the edge. `expectToolbarReachable` asserts it, since `expectInsideFrame` leaves a scrolling row's buttons to the row.
- **D19 (2026-12-03, coordinator review): the sticky end group is an opaque fill with a 16 px fade and gap, and has no hairline.** The edge drew through a half-covered glyph; the gradient from the row into `backgroundPage` (tokens only, mirrored for RTL) lets the covered button disappear under the group. It replaces the start edge of phase 5. Wrapped from 660 px both the fade and the mask are `none`.
- **D20 (2026-12-03, coordinator review): no story had a side label column at 390 px.** The `TouchScreen` capture the review used was taken in phase 6, before `Axis` stacked its label (phase 7). A sweep of every Rich Editor story at 390 px (touch emulation) finds every frame 358 px wide (the padded canvas), except `NarrowBox`, whose 288 px box is the point of it, and no label column beside an editor.
- **D21 (2026-12-03, coordinator review): the toolbar mask has a solid layer over the bottom border.** A mask covers the border box, so D18's fade also faded the row's bottom divider over its last 16 px. The mask is now two layers (`toolbarFade`): the gradient over the box minus the 1 px border strip, and a solid strip over the border, so only the buttons fade. `NarrowBox` asserts two `linear-gradient` layers and a `100% 1px` strip; it failed with `expected [ 'linear-gradient' ] to have a length of 2 but got 1`. Captured at 390 px, light and dark: the divider and the frame's right border are solid to the corner.

## Execution rules

- **Branch: `fix/portext-mobile-layout`.** One commit per phase with the message below; the owner approved running every phase and shipping (2026-12-03).
- **Phase work goes to the `executor` agent;** the main thread reviews captures at 360, 390, 768, 1024 in light and dark after phases 3, 4, and 6.
- **No new dependency, no token edit.** Comments state reasons, never decision IDs or plan phases.
- **Each fix starts with an assertion that fails today**, and every story passes axe in light and dark and the 390 px gate.
- **E2E n/a:** no webapp route renders Portext.

## Phases

1. **Frame containment gate and a tablet viewport (D10).** Add the `tablet` viewport and `expectInsideFrame` with its own unit test. Each later phase wires the helper into the stories it fixes, first showing the assertion fail (recorded in that phase's note). Validation: the helper's unit test passes and fails on a fixture that crosses its frame; a dry run of the helper in `ContentWidthsPhone` at 768 reports the plain text button (recorded here, not committed as a failing story). Commit: `test(uilibs): check that portext parts stay inside the editor frame`.
2. **Full width by default, everywhere (D1).** Default `contentWidth` to `full` in inline, full page, and zen; update the stories that relied on `narrow`, `portext.mdx`, and the prop's doc comment. Validation: portext stories light and dark; a test that an unset prop gives no column cap in full page and zen. Commit: `feat(uilibs): default the portext content width to full`.
3. **Layout follows the editor, not the window (D2, D3).** M-02, M-03, M-04. Validation: `expectInsideFrame` passes in `ContentWidthsPhone`, `ContentWidths`, `Wrapping`, `Views` at 390, 768, 1024; the 390 px gate; captures. Commit: `fix(uilibs): lay out the portext header and toolbar by the editor width`.
4. **Full page bar on tablets and phones (D4).** M-01, M-05. Validation: no toolbar button intersects the zen or exit button at 660, 768, 820, 1024; the phone bar is one row; captures. Commit: `fix(uilibs): keep the portext full page bar clear of its end buttons`.
5. **Tables, gutter, sticky edge, and the dynamic viewport (D5, D8).** M-06, M-08, M-09, M-10 (the `dvh` part). Validation: `Tables` asserts the surface does not scroll sideways and the table wrapper does; axe clean; gutter width 0 under `hasTouch`; captures. Commit: `fix(uilibs): scroll wide portext tables in place and fit touch screens`.
6. **Touch text size and touch targets (D6, D7).** M-07, M-12. Validation: under touch emulation the editable text and dialog inputs compute 16 px and the named controls 36 px (checkbox hit area 24 px); desktop unchanged; base `Input` stories pass; captures. Commit: `fix(uilibs): size portext text and controls for touch`.
7. **Story axes that fit a phone (D11).** M-13. Validation: `ContentWidthsPhone` frame is within 16 px of the viewport width at 390; other `Axis` users still pass. Commit: `fix(uilibs): stack story axes on phones`.
8. **Docs sync, ledger close, handover.** `portext.mdx`, `frontend.md` (container switch, gate helper, tablet viewport), `architecture.md` (D1, D2), `CHANGELOG.md` `[Unreleased]` (Changed: default width; Fixed: the layout bugs), the new issue per D9, audit-00005 completed and archived, handover-00023, index. Validation: `just format-check`, `just check-ui-docs`, issue counts. Commit: `docs: record the portext mobile layout work`.
9. **Final validation and ship.** `just typecheck`, `pnpm lint`, `just test-ui` (Chromium), `storybook:build`, `check:docs:render`; ship: PR, CI (Firefox and WebKit), merge, release v0.9.0, tag on the merged main, delete stale branches; archive this plan in the release commit.

## Test matrix

| Area | Check |
| --- | --- |
| Containment | `expectInsideFrame` at 390, 768, 1024 in the named stories |
| Full page bar | no overlap with zen and exit at 660 to 1024; one row on a phone |
| Tables | surface does not scroll sideways; wrapper scrolls; axe clean |
| Touch | 16 px editable and inputs, 36 px controls, 0 px gutter under touch emulation; desktop unchanged |
| Default width | unset `contentWidth` is full in inline, full page, zen |
| Cross browser | CI Chromium, Firefox, WebKit |
| E2E | n/a (no route renders Portext) |

## Explicitly out of scope

- A touch gesture to move blocks and device-only checks (D9, filed as an issue).
- issue-00012's separator indent (its own trigger).
- Token changes.

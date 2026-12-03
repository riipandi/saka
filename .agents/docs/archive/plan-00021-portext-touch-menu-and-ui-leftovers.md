---
status: done
created: 2026-12-03T23:10:01+07:00
updated: 2026-12-04T01:12:42+07:00
phases:
    - id: 1
      title: A tap opens the context menu on touch, and long press is the platform's
      status: done
      note: "Commit 4b8d8491. Locked `mergeProps` confirmed: `ContextMenuTrigger` passes `[base handlers, elementProps]` to `mergePropsN`, and `mergeEventHandlers` runs the element's own handler first and skips Base UI's when it calls `preventBaseUIHandler()` (`merge-props/mergeProps.js`, `ContextMenuTrigger.js:174-181`). Failing first: `Touch More Actions` (new story, full and compact presets) failed with `Unable to find an element with the role \"button\" and name \"More actions\"`; `Context Menu Open` with `display under (hover: none): expected [] to include 'none'`; `context-menu-touch.test.tsx` (new unit test; a story may not sleep, so the 700 ms hold lives here) failed with `expected <div role=\"menu\"> to be null` after a held `touchstart`. After: all three pass; `vitest run src/portext` 946 tests in 38 files pass (stories light and dark, unit); `just typecheck`, `pnpm lint`, `oxfmt --check` clean. The compact preset draws the button in its action bar only (its formatting toolbar would have shown a second one). Live in WebKit with the iPhone 15 profile, light and dark: both buttons 36 x 36 and shown, the menu opens at the caret with no key hints (captures in /tmp/portext-touch/). Base `ContextMenu` `Submenu` on touch, probe `/tmp/lp/probe.cjs`: iPhone 15 WebKit and Pixel 7 Chromium both open on a 700 ms hold and a tap runs the item, so the base component needs no change; the Portext probes no longer open on the hold (the native `contextmenu` is what opens it on Android, which emulation does not send)."

    - id: 2
      title: Toolbar separators that take no room at a line break
      status: done
      note: "Commit a89f0a3a. Failing first: `Wrapping` with boxes of 670 and 800 px added (a 10 px sweep from 660 to 940 px showed the separator and its group landing together at the start of a line at 665-675 and 800-805 px, indented 13 px; the old 600/680/760/860 boxes broke only after separators, so they never showed it) failed with `670: expected 13 to be less than or equal to 1`. After: the separator is the first child of the group it precedes, `position: absolute` in the gap (`insetInlineStart` half of the room plus half the hairline), the group is `position: relative`, the toolbar's `columnGap` is the old room (`unit.x4` + `stroke.ring1`, the gap, the margins, and the hairline: 17 px), and `useSeparatorEdges` hides the separator of a group that does not share a line with the group before it. Sweep after: every wrapped width starts flush (0 px) up to 870 px; from 875 px the end group wraps alone to the end of line 2, which is its design. `vitest run src/portext`: 946 tests in 38 files pass in Chromium (light, dark, unit), 216 stories in Firefox (light, dark), and 216 in WebKit run with `--no-file-parallelism`; WebKit with parallel files failed 2 to 5 stories per run, a different set each time (Image Upload, Image Upload Rejected, Language Picker Enter, Output Focus), none touching the toolbar and each passing alone, so it is load flake in that engine. `just typecheck`, `pnpm lint`, `oxfmt --check` clean. Captures in /tmp/portext-separators/ at 390 (one scrolling row, `scrollWidth` 390), 768 and 1024 in light and dark; the end group fade is unchanged."

    - id: 3
      title: Portext browser tests inside the default timeout
      status: done
      note: "Commit feda48d1. The default is 15 s, not 5 s: the unit project is a browser project and Vitest sets `testTimeout` to 15e3 when `browser.enabled` (`vitest/dist/chunks/index.6pLw0FLK.js:9315`), so the five 30 s overrides now fall back to 15 s. First run without them (`just test-ui`, 273 files, 2628 tests): no timeout; the slowest unit tests were `portext-nodes` output view 12.8 s, table size grid arrows 9.6 s, copy button 9.2 s, mentions slow answer 8.0 s, `zen-shortcut` code block 5.9 s; each runs in under 0.7 s alone, so the time is load (every slow test waits on Playwright `userEvent` round trips while 10 browser pages share the machine). Trimmed in `portext-nodes.test.tsx`: the copy button and the Output and Write tab clicks use the element's own `click()` (`press`) instead of a real pointer round trip, and the table grid test sends `{ArrowLeft}{Enter}` as one keyboard call (the final 4 x 3 table still proves the Left step). After: three `just test-ui` runs in a row, each 273 files and 2628 tests, no timeout; the slowest unit test per run 13.4 s, 7.4 s, 9.9 s, always a keyboard-driven `portext-nodes` test (keyGenerator, grid, mentions), a different one each run, so a test still spikes past 5 s under full load though none comes near 15 s for long; going under 5 s there would mean replacing real key presses with dispatched events, which changes what those tests prove, so that is left to the owner."

    - id: 4
      title: Position stories at phone width
      status: done
      note: "Commit 80cf2712. Failing first: with the `desktop` global dropped and the old stage, Popover `Placement` and PreviewCard `Sides` failed with `the popup is not on the right of its trigger: expected false to be true` (the flip of mui/base-ui#6167); Tooltip `Sides` and Sheet `Sides` already held all four sides at 390 px. After: `PlacementStage` is a column (`paddingBlock` 160 px, `rowGap` 80 px; 80 px of padding was not enough for the Popover's `top`, which flipped), the `right` cell at the start edge and the `left` cell at the end edge with `:dir(rtl)` swapping them (the sides are physical, so a logical `alignSelf` alone would put RTL triggers on the wrong edge), `top` and `bottom` centred. The three `desktop` globals are gone. Tooltip `Sides`, Popover `Placement`, PreviewCard `Sides`, and Sheet `Sides` plus `src/contracts` pass at 390 px in Chromium, WebKit, and Firefox, light and dark (110 tests per engine, the overflow gate included), and the two `contracts` unit tests pass. RTL has no story; a temporary `dir=rtl` line at the top of each of the three plays (reverted) passed in Chromium. A scratch probe measured `scrollWidth` 390 in all three engines, light, dark, LTR, and RTL (its popup finder was too loose to judge sides, so the sides rest on the story assertions)."

    - id: 5
      title: Kanban Keyboard story in WebKit
      status: done
      note: "No code change, no commit. `Extra Components/Kanban > Keyboard` ran 66 times in WebKit (33 in light and 33 in dark), and none failed: 30 loops of `vitest run --project storybook --project storybook-dark -t Keyboard` on an idle machine (the story takes about 450 ms), and 3 runs of the whole `src/extra` and `src/base` story set under load (1096 tests each, `Keyboard` 523 to 1345 ms). With the clean WebKit history since PR #15 (the only failure was the single one on that PR, `kanban.stories.tsx:1503`, the `ArrowRight` step), issue-00011 item 2 resolves as not reproducible; it reopens on a second WebKit failure of the `Keyboard` step, with the live region text and the lifted state logged at the `ArrowRight` step. The result is recorded in issue-00011 (phase 8)."

    - id: 6
      title: Full page follows the visual viewport
      status: done
      note: "Commit 1a3aab88. Failing first: `use-visual-viewport.test.tsx` (new, three tests; the hook began as an empty stub) failed with `expected [ '', '' ] to deeply equal [ '400px', '120px' ]` for the stubbed `visualViewport` (height 400, `offsetTop` 120, then a `resize` and a `scroll`) and for the active-then-inactive case; the no-`visualViewport` case passes trivially. After: `useVisualViewport(ref, active, rebind)` sets `--portext-viewport-height` and `--portext-viewport-top` on the frame (imperatively, so a scroll event costs no render), removes both and the listeners when full page or zen ends, and sets nothing without `visualViewport`; `fullPageFrame` is `height: var(--portext-viewport-height, 100%)` and `insetBlockStart: var(--portext-viewport-top, 0)` with `insetBlockEnd: auto`. `vitest run src/portext`: 949 tests in 39 files pass in Chromium (light, dark, unit), 216 stories in WebKit and in Firefox (light, dark, run with `--no-file-parallelism`), and the hook's 3 tests in all three engines. Live, `FullPageOpen` in WebKit with the iPhone 15 profile and in desktop Chromium, light and dark: the frame is top 0 and as tall as the window (659 and 800 px) and both properties are set to the same numbers, so desktop is unchanged. What the keyboard does to it needs a device (phase 7)."

    - id: 7
      title: Device check
      status: partially-done
      note: "Owner device run outstanding; affected issue-00014 items stay considering (the iOS focus zoom and full page under the keyboard; the long press line and the More actions line are confirmations of code already verified in emulation). The owner confirmed the cause on an iPhone 16 with iOS 27 before phase 1 (the native callout over the menu); the remaining lines live on as the triggers of issue-00014."
    - id: 8
      title: Docs sync, ledger close, handover
      status: done
      note: "Commit `docs: close the touch menu and ui leftovers`. Synced `portext.mdx`, `frontend.md`, `packages/uilibs/AGENTS.md`, `architecture.md` (three records: the touch menu and visual viewport, toolbar separators, popup position stories; the D17 line of an older record now points to the last), and `CHANGELOG.md` `[Unreleased]`. Ledger: issue-00011 and issue-00012 resolved and archived; issue-00014 stays live (items 1 and the iOS callout resolved, 2 and 3 considering on the phase 7 lines); handover-00024 written, handover-00023 archived. This plan stays live until phase 9 archives it."
    - id: 9
      title: Final validation and ship
      status: done
      note: "Gates after the reorganization (owner-added in this branch: tests in `_tests_`, no `.component` suffix, Data Components and Documentation groups, the nightly React Compiler job removed): `just test-ui` 274 files and 2631 tests, `just typecheck`, `pnpm lint`, `just format-check`, `just check-ui-docs`, `storybook:build`, `check:docs:render` 85 of 85. PR #48 merged as b570a05c after CI passed (Static checks, Stories in Chromium, Firefox, and WebKit by light and dark, Unit tests, Markdown). Released as v0.10.0 through `release/v0.10.0`; this plan archives in that release commit."
---

# Close the open UI issues: the touch context menu, toolbar separators, test timeouts, position stories, the Kanban flake, and full page on iOS

## Objective

The owner asked (2026-12-03) to fix the Portext context menu, which opens on a real touch device but none of its items can be chosen, to check the components that share its parts, to give issue-00012 a recommended solution, to research the Base UI position limit behind issue-00011, and to bring every open UI issue to a close: issue-00011 (2 considering), issue-00012 (2 considering), and issue-00014 (3 considering). issue-00001 (workspace hygiene, Rust) is out of scope. After this plan each item is resolved with a test that failed before, or, where only a device can tell, closed by the device run of phase 7.

## Current state (verified in the tree, 2026-12-03)

- **Context menu on touch.** `PortextContextMenu` (`packages/uilibs/src/portext/react/menus/context-menu.tsx:507-539`) wraps base `ContextMenu` (`src/base/context-menu/context-menu.component.tsx`), whose items are the dropdown's (`:97-104`). Base UI 1.9.0's `ContextMenuTrigger` opens on its own 500 ms `touchstart` timer and also on `contextmenu` (`node_modules/@base-ui/react/context-menu/trigger/ContextMenuTrigger.js:21,73-160`); `handleContextMenu` arms a document `mouseup` listener that closes the menu when the release lands outside the positioner after 500 ms (`:88-110`). The writing area is the trigger with `userSelect: 'text'` (`react/portext-menus.stylex.ts:131`), and Base UI only sets `WebkitTouchCallout: 'none'` on it (`ContextMenuTrigger.js:183`), which does not stop the iOS text selection callout. The keyboard opens the same menu at the caret (`react/portext-editor.component.tsx:583-650`, Shift+F10 and the ContextMenu key through `textAnchor`). There is no tap target that opens it; on a touch screen the drag handle is not drawn (`portext-menus.stylex.ts:171`).
- **Reproduction.** Emulation does not reproduce the owner's report (tester run, 2026-12-03, probe in `/tmp/lp/probe.cjs`): in Playwright WebKit with the iPhone 15 profile and in Chromium with the Pixel 7 profile and CDP touch, a long press opens both the Portext menu (`rich-editor-menus-and-output--context-menu-open`) and the base one (`base-components-contextmenu--submenu`), and a tap runs Duplicate, the Format submenu, and Bold. `elementFromPoint` at the item is the item, and no handler calls `preventDefault`. So the fault lives in what emulation does not model: the iOS long press on editable text (native selection and callout), a scrolling popup under the finger, or the Android `contextmenu` arriving after Base UI's timer already opened the menu. The owner's device (iPhone 16, iOS 27, 2026-12-03) shows the native Copy and Paste callout at the same time as the menu, which confirms the first cause on iOS.
- **Toolbar separators (issue-00012, item 1).** The toolbar is one scrolling row under `containers.medium` and wraps by whole group from there (`react/portext-editor.stylex.ts:54-62`; each `ToolbarGroup` is one flex item, `:64`). `useSeparatorEdges` (`react/toolbar/portext-toolbar.tsx:171-197`) finds separators at a line break and draws them `opacity: 0` (`portext-editor.stylex.ts:68`), so they keep their room and a wrapped line starts indented. `portext.mdx` no longer lists this under Caveats.
- **Test timeouts (issue-00012, item 2).** Five files set `vi.setConfig({ testTimeout: 30_000 })`: `react/portext-nodes.test.tsx:18`, `full-page.test.tsx:12`, `code-block-keys.test.tsx:14`, `zen-mode.test.tsx:11`, `zen-shortcut.test.tsx:13`. No run has timed out.
- **Position stories (issue-00011).** Tooltip `Sides`, Popover `Placement`, and PreviewCard `Sides` set the `desktop` viewport (`src/base/tooltip/tooltip.stories.tsx:128`, `popover/popover.stories.tsx:126`, `preview-card/preview-card.stories.tsx:153`). They render in `PlacementStage` (`src/contracts/story-axes.tsx:125-169`), a centred wrapping row. Research (2026-12-03, against `@base-ui/react` 1.9.0): `collisionBoundary` defaults to `'clipping-ancestors'` and `collisionAvoidance` to `{ fallbackAxisSide: 'end' }` (`internals/useAnchorPositioning.d.ts:150,177-200`, `internals/constants.js:32-34`); at 390 px the Popover (288 px) flips `left` and `right` to `bottom`, the PreviewCard (256 px) flips `right`, the Tooltip holds all four with about 17 px to spare. `side: 'none'` keeps the side but the popup leaves the page (measured trigger 117–182 px, popup would end at 474 px); `side: 'shift'` slides it over the trigger; a `collisionBoundary` only changes what flip measures. Upstream: mui/base-ui#6167 (flip on a 390 px viewport), #3656 (a request for a side lock); no guidance on small-width stories. Injecting a column stage with each trigger on the edge opposite its popup kept all four sides of the Popover and the PreviewCard at 390 px with `scrollWidth` 390.
- **Kanban flake (issue-00011).** One failure in WebKit on PR #15 at `src/extra/kanban/kanban.stories.tsx:1503` (the column `ArrowRight` step, live region still `Picked up To Do.`); every WebKit run since has passed, including the three-engine matrix.
- **Full page and the iOS keyboard (issue-00014, item 3).** `fullPageFrame` is `position: fixed` with `insetBlock: 0` and `insetInline: 0` (`react/portext-editor.stylex.ts:186-192`); nothing reads `visualViewport` in `src/portext`.
- **iOS focus zoom (issue-00014, item 2).** Fields compute 16 px under `(pointer: coarse)` (plan-00020 phase 6); whether iOS Safari still zooms needs a device.
- **Devices here.** No iPhone simulator device exists (`xcrun simctl list devices available` lists the iOS 27.2 runtime with no device), and no touch injection tool (`idb`, `cua-driver`) is installed.

## Decisions

- **D1 (2026-12-03): a tap opens the menu on touch.** A "More actions" button (`MoreHorizontal`, `labels.moreActions`) opens the same context menu at the caret that Shift+F10 opens, through one `openContextAtCaret()` both paths call. It is drawn at the end of the main toolbar and in the compact action bar only under `(hover: none)`, by CSS, so desktop does not change and the server render matches. It works whatever the device's long press does, and it is the touch path to Move up, Move down, Duplicate, and Delete that issue-00014 item 1 asked for. Rejected: adding the block moves to the slash menu (the slash menu inserts; moving a block from it is a second home for the same command); a floating block button beside the caret (another floating layer under the iOS callout).
- **D2 (2026-12-03): in the writing area, long press belongs to the platform.** The Portext trigger's `onTouchStart` calls `event.preventBaseUIHandler()` (Base UI's merge hook, verify against the locked `mergeProps` first), so Base UI's 500 ms timer never runs there. On iOS a long press keeps the native text selection and its callout (Copy, Paste, Look Up), which is what a person expects in text and which the menu was fighting; on Android the browser's own `contextmenu` still opens the menu, once, instead of the timer and the event both opening it. The base `ContextMenu` keeps Base UI's timer (its trigger is `userSelect: 'none'`, no text callout to fight); phase 1 checks it on touch with the same probe and fixes it only if it fails there. Rejected: suppressing the native selection while the menu is open (breaks text selection, the main job of the area); keeping both paths and hoping the trace explains the clash.
- **D3 (2026-12-03): key hints hide where there are no keys.** In the Portext context menu, `menuShortcut` is `display: none` under `(hover: none)`. Base `DropdownMenuShortcut` stays as it is (an iPad with a keyboard and no trackpad is `hover: none` and uses the hints in other menus). Rejected: a global rule in the base component.
- **D4 (2026-12-03): separators leave the flow (issue-00012 item 1).** Each separator moves inside the group after it, which becomes `position: relative`; the separator is `position: absolute` at the middle of the gap before the group (`insetInlineStart: calc(-1 * gap / 2)`), and the toolbar's `columnGap` grows to the room the separator and its margins took (built as `unit.x4` plus `stroke.ring1`, 17 px). A group that starts a line hides its separator (`opacity: 0`, `aria-hidden`); that toggles paint only, so the measure cannot move a group and loop, and a wrapped line starts flush. The scrolling row under `containers.medium` looks the same. Rejected: `display: none` at an edge (the layout loop plan-00016 D34 hit); a zero-width separator (the flex gap after it still indents the line by one gap); group borders (drawn at a line start too).
- **D5 (2026-12-03, corrected 2026-12-04): the default timeout, by trimming the tests (issue-00012 item 2).** All five `vi.setConfig({ testTimeout: 30_000 })` go. The default they fall back to is 15 s, not 5 s: the `unit` project is a browser project and Vitest sets `testTimeout` to 15e3 when `browser.enabled`; the coordinator accepted 15 s as the limit in phase 3. Each test that runs long under `just test-ui` load drops clicks that are not what it tests (a keyboard shortcut or a command instead of a toolbar click when the test is about the command, one render per `describe` where the tests only read), and a file that is still slow splits. Done is three `just test-ui` runs in a row without a timeout (met: 273 files, 2628 tests, slowest test 13.4 s, 7.4 s, 9.9 s). A test that cannot get under 15 s without losing what it proves stops and asks. Rejected: one shared 30 s timeout in the Vitest config (moves the symptom, hides the next slow test).
- **D6 (2026-12-03): the stage gives each popup its room (issue-00011 item 1).** `PlacementStage` becomes a column with a larger row gap; a cell for `right` sits at the start edge, `left` at the end edge, `top` and `bottom` at the centre (`alignSelf`; logical, so RTL mirrors). The `desktop` global leaves the three stories, which then run under the 390 px overflow gate and still fail on a flip through `expectPlacedOn` (`story-axes.tsx:177-189`). No Base UI prop changes. Sheet `Sides`, the other `PlacementStage` user, is re-run. Rejected: `collisionAvoidance` `side: 'none'` (the popup leaves the page), `side: 'shift'` (lands on the trigger), a `collisionBoundary` (no room to gain inside 390 px), narrower popups (shrinks what the story shows), a separate phone story (leaves the three skipped).
- **D7 (2026-12-03): the Kanban flake is reproduced or closed with numbers (issue-00011 item 2).** The `Keyboard` story runs 30 times per theme in WebKit (`--repeat-each` or a loop). A failure gets the fix at its cause in the story (the column drag readiness before `ArrowRight`) and the 30 runs again. No failure in 60 runs plus the clean CI history since PR #15 resolves the item as not reproducible, with the trigger to reopen it.
- **D8 (2026-12-03): full page sizes to the visual viewport (issue-00014 item 3).** While full page or zen is on and `window.visualViewport` exists, the frame reads its `height` and `offsetTop` on `resize` and `scroll` into two custom properties on the frame (`--portext-viewport-height`, `--portext-viewport-top`), and `fullPageFrame` uses them with `100%` and `0` as fallbacks. On desktop the visual viewport equals the layout viewport, so nothing changes; on iOS and on Android Chrome (which resizes the visual viewport by default) the toolbar and the footer stay above the keyboard. It is built before the device run because the iOS behaviour is the platform's documented one and the fallback is the current layout. Rejected: `dvh` (ignores the keyboard), documenting `interactive-widget=resizes-content` alone (Chromium on Android only).
- **D9 (2026-12-03): the device run closes what emulation cannot.** Phase 7 is the owner's run on an iPhone or iPad in Safari and, if at hand, an Android phone in Chrome, with the checklist in that phase. An item it confirms resolves; one it disproves gets its fix in a follow-up commit on this branch before phase 8. iOS focus zoom (issue-00014 item 2) has no code change: the device run is its only evidence. If the owner cannot run it, those items stay `considering` with the narrowed trigger and the plan still ships.
- **D10 (2026-12-03): release.** The button is a user-visible addition, so the release is a minor bump through the `ship` skill.

## Execution rules

- Branch `fix/portext-touch-menu-and-leftovers`, created from `main` at `b35bf4d9`. One commit per phase with the message given; the go-ahead for a phase covers its commit.
- UI work follows `AGENTS.md` ("UI work starts at the component catalog", "Storybook"): read `components.mdx` and each component's page first; tokens only.
- A failing test lands first in each phase and fails for the stated reason; the note records the failure text.
- Never run `pnpm --filter uilibs test` while Storybook runs. Stories are checked in light and dark; layout phases also in WebKit and Firefox for the touched stories.
- No new dependency. Comments carry no plan or decision IDs.
- Stop and ask when: `preventBaseUIHandler` is not in the locked `mergeProps` path of `ContextMenu.Trigger`; a test cannot meet 5 s without losing what it proves; Sheet `Sides` breaks under the new stage in a way the stage cannot fix.

## Phases

### Phase 1: A tap opens the context menu on touch, and long press is the platform's

1. Read the locked `mergeProps` and confirm `preventBaseUIHandler` reaches `ContextMenu.Trigger`'s `onTouchStart`.
2. Failing first, in `react/stories/portext-editor.stories.tsx`:
   - `TouchMoreActions` (touch emulated through the `(hover: none)` reader the `No Hover` story uses): the "More actions" button is drawn under `(hover: none)` and not under `(hover: hover)`; a click on it opens the menu at the caret with Move down enabled, and choosing Move down moves the block and closes the menu.
   - The held `touchstart` assertion (700 ms on the writing area does not open the menu, and a `contextmenu` event still does) lives in `context-menu-touch.test.tsx`, a unit test, not in `ContextMenuOpen`: a story may not sleep (`story-sleeps.test.ts`).
   - The menu's key hints compute `display: none` under `(hover: none)`.
3. `openContextAtCaret()` in `portext-editor.component.tsx`, called by the key path and the button; the button in the toolbar end group (`portext-toolbar.tsx`) and the compact action bar; `labels.moreActions` in the labels; `onTouchStart` with `preventBaseUIHandler` on the trigger; the `menuShortcut` rule (D3).
4. Re-run the tester's probe (`/tmp/lp/probe.cjs`, or a copy) on the base `ContextMenu` story in WebKit and Chromium touch profiles; record the result.

Validation: the new story assertions fail before and pass after; all Portext stories pass in light and dark; `just typecheck`, `pnpm lint`.
Commit: `fix(uilibs): open the portext context menu with a tap on touch screens`

### Phase 2: Toolbar separators that take no room at a line break

1. Failing first, in the `Wrapping` story: in each wrapped box, the first group of every line starts within 1 px of the toolbar's content start, and no separator at a line start is visible.
2. D4 in `portext-toolbar.tsx` and `portext-editor.stylex.ts`: the separator inside the following group, absolute in the gap, the group `position: relative`, the larger `columnGap`, edges measured per group start.
3. Check the scrolling row at 390 px and the wrapped rows at 768 and 1024 px in light and dark (captures under `/tmp/portext-separators/`, not committed), and the end group fade from plan-00020.

Validation: `Wrapping`, `NarrowBox`, `FullPageBarWidths`, and the rest of the Portext stories pass in light, dark, WebKit, and Firefox; no `useSeparatorEdges` re-render loop (React warns on a layout loop; the story console stays clean).
Commit: `fix(uilibs): start a wrapped portext toolbar line without an indent`

### Phase 3: Portext browser tests inside the default timeout

1. Remove the five `vi.setConfig({ testTimeout: 30_000 })` lines; run `just test-ui` and record which tests time out and their durations.
2. Trim those tests (D5) and split a file that is still slow.

Validation: three `just test-ui` runs in a row, no timeout; each touched file alone under 5 s per test; the duration of the slowest test before and after in the note.
Commit: `test(uilibs): keep the portext browser tests inside the default timeout`

### Phase 4: Position stories at phone width

1. Failing first: drop the `desktop` global from Tooltip `Sides`, Popover `Placement`, and PreviewCard `Sides`; record the flip failures (`expectPlacedOn`).
2. D6 in `PlacementStage` (`src/contracts/story-axes.tsx`) and its comment.
3. Re-run the three stories plus Sheet `Sides` in light, dark, WebKit, and Firefox, and at 390 px in RTL if the stage has an RTL story.

Validation: the four stories pass at 390 px in every engine, `scrollWidth` 390; `contracts` unit tests pass.
Commit: `test(uilibs): run the popup position stories at phone width`

### Phase 5: Kanban Keyboard story in WebKit

1. Run `Extra Components/Kanban › Keyboard` 30 times per theme in WebKit (D7).
2. A failure: find the cause (log the live region and the lifted state at the `ArrowRight` step), fix it in the story, run 60 again. No failure: no code change.

Validation: 60 runs and their result in the note.
Commit (only if code changed): `test(uilibs): wait for the kanban column drag before moving it`; otherwise the result rides in phase 8.

### Phase 6: Full page follows the visual viewport

1. Failing first: a unit test of the viewport hook with a stubbed `visualViewport` (height 400, `offsetTop` 120, then a `resize`) expects the two custom properties on the frame, and none when full page is off or `visualViewport` is missing.
2. D8 in `portext-editor.component.tsx` (or a small hook beside it) and `fullPageFrame`.

Validation: the unit test; `FullPage`, `FullPageOpen`, `Zen`, and `FullPageBarWidths` pass in light, dark, WebKit, and Firefox (desktop unchanged).
Commit: `fix(uilibs): keep portext full page above the on-screen keyboard`

### Phase 7: Device check

The owner runs the Storybook build of this branch (`just storybook`, opened from the phone on the same network, or a deployed build) on an iPhone or iPad in Safari, and on an Android phone in Chrome if at hand:

1. Long press a word in the editor: iOS shows its own selection callout and no Portext menu; Android opens the Portext menu, and an item runs.
2. Tap "More actions": the menu opens at the caret; Move up, Move down, Duplicate, and a Format item run; no key hints show.
3. Long press the base ContextMenu story's area and tap an item.
4. Tap into the editor, the link field, the image dialog, and the language search: the page does not zoom.
5. Full page with the keyboard up: the toolbar stays on screen and the end of the text can be scrolled above the keyboard.

A failed line gets its fix and a test on this branch, then the line again. If the owner cannot run it, the affected items stay `considering` with this checklist as their trigger.

Validation: the owner's answers per line, recorded in the note.
Commit: none, or the fix commit of a failed line.

### Phase 8: Docs sync, ledger close, handover

- `portext.mdx`: the "More actions" button and long press per platform; full page under the keyboard; the wrapped toolbar. `context-menu.mdx` if phase 1 changed the base component. `frontend.md`: the overflow gate and "Position stories" (no `desktop` exception), `packages/uilibs/AGENTS.md:15`. `architecture.md`: D2, D4, D6, D8 as decision records. `CHANGELOG.md` `[Unreleased]`: Added (the button), Fixed (the menu on touch, the toolbar indent, full page under the keyboard).
- Ledger: issue-00011, issue-00012, issue-00014 items flipped with evidence; files with all items terminal archive; index rows; handover written, the previous one archived; the plan stays live and archives in phase 9's release commit.

Validation: `just format-check`, `just check-ui-docs`, `storybook:build` then `check:docs:render`; `grep -c '^- status'` matches each issue's `count`.
Commit: `docs: close the touch menu and ui leftovers`

### Phase 9: Final validation and ship

`just test-ui`, `just typecheck`, `pnpm lint`, `just format-check`, `just check-ui-docs`; then the `ship` skill: PR, CI (Rust skipped, UI Library, Markdown), merge, and the minor release (D10).

Validation: CI green; the release page shows the tag and notes.
Commit: the ship skill's.

## Test matrix

| Change | Story or test | Engines and themes | Device |
| --- | --- | --- | --- |
| More actions button, long press handoff, key hints | `TouchMoreActions`, `ContextMenuOpen` (key hints), `context-menu-touch.test.tsx` (the held touch) | Chromium, WebKit, Firefox; light, dark | phase 7 lines 1–3 |
| Base ContextMenu on touch | tester probe on `Submenu` | WebKit and Chromium touch profiles | phase 7 line 3 |
| Separators | `Wrapping`, `NarrowBox`, `FullPageBarWidths` | all three; light, dark | n/a |
| Test timeouts | `just test-ui` × 3 | Chromium (unit project) | n/a |
| Position stories | Tooltip `Sides`, Popover `Placement`, PreviewCard `Sides`, Sheet `Sides` at 390 px | all three; light, dark | n/a |
| Kanban Keyboard | 60 repeated runs | WebKit; light, dark | n/a |
| Visual viewport | hook unit test; `FullPage`, `FullPageOpen`, `Zen` | all three; light, dark | phase 7 line 5 |
| Focus zoom | none (no code) | n/a | phase 7 line 4 |
| E2E | n/a: no route or webapp change | | |

## Out of scope

- issue-00001 (workspace hygiene, Rust).
- Zen mode on touch has no toolbar, so it has no "More actions" button; Shift+F10 and the Android long press still open the menu there.
- The floating toolbar's position against the iOS selection callout.
- A side lock in Base UI (mui/base-ui#3656) or a `collisionBoundary` prop on the wrappers.
- Installing `idb` or `cua-driver` for automated iOS touch (a new tool needs the owner's approval).

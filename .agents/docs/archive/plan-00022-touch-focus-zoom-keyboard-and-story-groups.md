---
status: done
created: 2026-12-04T01:40:00+07:00
updated: 2026-12-04T02:55:05+07:00
phases:
    - id: 1
      title: A story gate for the iOS focus zoom, and every field at 16 px on touch
      status: done
      note: "Commit 84caf9e4. Failing first: `focus-zoom.test.ts` (new, seven cases) failed to load with `Failed to fetch dynamically imported module .../focus-zoom.test.ts` (the helper did not exist); with the helper and the gate in the preview, `just test-ui` failed 134 tests (24 files, 67 stories in each of light and dark; 2503 passed) with `The story renders N text field(s) under 16 px on a touch screen, which zooms iOS Safari on focus: <input combobox 'Search languages...'> is 14px, ...`. Fields flagged and the fix for each: OTPField slots (all 10 stories, up to 16 slots) got `inputSizes` after `controlSizes` on the slot; NumberField's input (inherits the group) got it on the group; Autocomplete input and Combobox input got it after `controlSizes`; the Combobox chips field (`comboboxChipsSizes` small and medium, the chips input inherits) and Textarea (`textareaSizes` small and medium, also Input Group Textarea and the Textarea stories) got the coarse `fontSize` and `lineHeight` in the size style; Command's search input (`command.stylex` `input`, also the Dialog and the rtl and control-sizes foundations stories) got the coarse rule; the Portext language picker search is a Command input whose own `fontSize` overrode the coarse rule `searchHeaderSizes` sets on its wrapper, so the rule never reached the input: fixed by the Command input rule; InputPhone digits (inherit the container) got `inputSizes` on the container, the country search input a coarse rule in `inputPhoneStyles`. `inputSizes` moved from `base/input/input.stylex.ts` to `styles/control.stylex.ts` beside `controlSizes`. The helper resolves a field that inherits its size (`font-size: inherit`) through its parent's coarse rule (an own size equal to the parent's is read as inherited: a false pass, never a false failure; unit test). After: `just test-ui` 275 files, 2638 tests passed in 251 s (the baseline for the performance panel task); touched component stories in WebKit and Firefox 10 files, 98 tests each; real touch emulation (Playwright Chromium, hasTouch and isMobile, 390 px, light and dark) on Textarea, Input, OTPField, NumberField, InputPhone, Combobox (single and multiple), Autocomplete, and Command stories: every field computes 16 px, and the OTP slots keep their layout; desktop sizes unchanged (the `Input` `Sizes` story and the default `fontSize.body2` rules). `just typecheck`, `pnpm lint`, `just format-check`, `just check-ui-docs` clean."
    - id: 2
      title: The caret stays above the on-screen keyboard in full page
      status: done
      note: "Commit 8a4f2df8. Failing first: the hook test `tells the callback the new and the previous height when the height changes` (a stubbed `visualViewport` shrinking from 800 to 400) failed with `expected \"vi.fn()\" to be called 1 times, but got 0 times`; the Portext test `scrolls the selection into view when the keyboard shrinks the viewport` failed with `AssertionError: expected +0 to be 1 // Object.is equality` (a spy on `EditorView.prototype.dispatch`, installed before the editor is built because the view binds `dispatch` to itself, counts transactions with `scrolledIntoView`; a first attempt that read the scroll position was dropped because the unit page has no complete StyleX sheet, so the frame computed `position: static`). After: `useVisualViewport` takes an optional fourth argument `onResize(height, previous)`, run after the two properties are written when the height changed (the first read and a scroll alone do not call it); `PortextEditorBody` passes a callback that dispatches `tr.scrollIntoView()` when the height shrank and `view.hasFocus()`. The grow and blurred cases pass (no scroll transaction). `src/portext/react`: 23 files, 337 tests passed; `just test-ui` 275 files, 2642 tests passed in 241.6 s (`FullPage`, `FullPageOpen`, `Zen`, `FullPageKeyboard` in light and dark). `just typecheck`, `pnpm lint`, `just format-check` clean."
    - id: 3
      title: Flat Data Components and Rich Text Editor story groups
      status: done
      note: "Commit 028616a1. Titles per D4 in the eight data grid story files (`Data Components/DataGrid <name>`; the docs page keeps `Data Components/Data Grid`, so its id and every link to it are unchanged) and the five Portext story files (`Rich Text Editor/...`). `.storybook/main.ts` lists the Data Components order (`Data Grid`, `DataGrid Playground`, `DataGrid Basics`, `Columns`, `Editing`, `Footers`, `Infinite`, `Rows`, `States`, `Table`) and `Rich Text Editor`; `.storybook/manager.ts` `collapsedRoots` has `rich-text-editor`; ids `rich-editor-viewer--docs` and `rich-editor-editor--docs` followed in `portext.mdx`, `portext-viewer.mdx`, and `components.mdx` (whose heading and link text now say Rich Text Editor); `portext.mdx` names `Rich Text Editor/Nodes/Embed`. Verified: `storybook:build` clean; the built `index.json` lists Data Components in the D4 order, the roots are Documentation, Base Components, Extra Components, Data Components, Visualizations, Rich Text Editor, Foundations (each but Documentation in `collapsedRoots`); all 215 `?path=` links in tracked md, mdx, and ts files resolve against the index (a script over `git ls-files`, archive excluded; it caught one stale `rich-editor-viewer--docs` in `components.mdx`, fixed); `check:docs:render` 869 index entries import, 85 of 85 docs entries render; `just check-ui-docs` clean; `just test-ui` 275 files, 2642 tests passed in 244.8 s; typecheck, lint, format-check clean. The story file `portext-*` order inside the group is the file order it had. Docs still to change in phase 5: `frontend.md` (the `Rich Editor` group, D26, line 88), `CHANGELOG.md` `[Unreleased]`, `architecture.md`."
    - id: 4
      title: Device run on the owner's iPhone
      status: done
      note: "No commit; every line passed on the owner's iPhone 16 (iOS 27, Safari), Storybook served at the Mac's LAN address, 2026-12-04. Line 1 (long press a word in Rich Text Editor > Editor): only the native callout (Cut, Copy, Paste, AutoFill), no Portext menu. Line 2 (More actions): the menu opens, no key hints, Move down disabled at the last block; Move up moved the block and closed the menu. Line 3 (focus zoom): no zoom in the editor, the link field, the image dialog, the language search, Input, Textarea, Combobox, NumberField, or the data grid cell editor. Line 4 (full page, keyboard up): inside the Storybook manager (the story in an iframe) the whole manager page panned and the full page toolbar left the screen while the caret stayed visible; opened as a top-level document (`/iframe.html?id=rich-text-editor-editor--full-page-open&viewMode=story`) the tabs and toolbar stayed at the top, and the caret line and the stats footer stayed above the keyboard. Pass in a top-level document. The iframe case is the platform's: `useVisualViewport` reads the iframe's own `visualViewport`, which the keyboard does not shrink, and iOS pans the top page; recorded as a Portext caveat (`portext.mdx`, Caveats; `frontend.md`), not a code gap."
    - id: 5
      title: Docs sync, ledger close, handover
      status: done
      note: "Commit `docs: close the touch device checks and the story group rename` (hash in `git log`). `frontend.md`: the focus zoom gate beside the overflow gate (helper, `assertNoFocusZoom`, opt-out, `inputSizes` in `control.stylex.ts`, the inherited-size and own-`fontSize` traps, Playwright `hasTouch` and `isMobile`), the `Rich Text Editor` group (D26's `Rich Editor` entry replaced, with the iframe caveat) and the flat `Data Components` group, the sidebar list on line 14; `portext.mdx` Caveats (the caret scrolled above the keyboard, the iframe); the touch size line on the pages of textarea, number-field, otp-field, autocomplete, combobox, command, and input-phone (input had it); `architecture.md` one record for D1, D2, D4 and the device run with the rejected alternatives; `CONTRIBUTING.md` how to check on a phone; `CHANGELOG.md` `[Unreleased]` Changed (16 px on touch, story groups) and Fixed (the caret above the keyboard). `issue-00014` archived (all four items terminal), `handover-00025` written and `handover-00024` archived, index rows updated. Also recorded: the owner-approved extra commit bd1c9aff `chore(uilibs): add the storybook performance panel` (`@github-ui/storybook-addon-performance-panel`, catalog entry, `main.ts` and preview addons, `frontend.md` and `CHANGELOG.md` Added). Not archived: the plan stays in progress until the release commit."
    - id: 6
      title: Final validation and ship
      status: done
      note: "Gates: `just test-ui` 275 files and 2642 tests after the last code commit, `just typecheck`, `pnpm lint`, `just format-check`, `just check-ui-docs` after the docs commit. PR #50 CI: `Stories (Firefox, light)` failed once on a slow runner (Carousel `Reduced Motion`, Portext `Image Upload Rejected`, neither touched by the PR); both passed three times locally in Firefox and on the job rerun, filed as issue-00016. Merged as d47e5bb0. Released as v0.11.0 through `release/v0.11.0`; this plan archives in that release commit."
---

# Close issue-00014 on touch, and flatten the Data Components and Rich Text Editor story groups

## Objective

The owner asked (2026-12-04) for a plan that closes the two `considering` items of `issue-00014-portext-touch-device-checks.md` (the iOS focus zoom, full page under the iOS keyboard) and confirms the resolved long press item on a device, and, in the same work, to drop the Data Grid subfolder in the Data Components story group (the stories become `DataGrid <name>`, the docs page `Data Grid`, beside `Table`) and to rename the Rich Editor group to Rich Text Editor. After this plan no text field in `uilibs` can compute under 16 px on a touch screen without a story failing, the caret stays visible above the keyboard in full page, the device run has answered every line, and the story groups read as the owner asked.

## Current state (verified in the tree, 2026-12-04)

- **Focus zoom.** iOS Safari zooms the page when a focused field's text is under 16 px. Plan-00020 phase 6 set 16 px under `(pointer: coarse)` on the Portext text, the code content, the language search, and base `Input` `small` and `medium` (`src/base/input/input.stylex.ts:29-38`, `fontSize.body2` → `fontSize.body1`). Only seven `*.stylex.ts` files have a `(pointer: coarse)` rule (`base/input`, `extra/sortable`, `extra/kanban`, and four in `portext/react`). The other text-entry parts (`extra/textarea`, `base/number-field`, `base/otp-field`, `base/autocomplete` and `base/combobox` inputs, `extra/command` search, `extra/input-group`, `input-password`, `input-phone`, the data grid's cell editor, CodeMirror outside `content`) were not checked. Two stories read the rules (`TouchScreen`, `Input` `Sizes`) through `expectMediaValue` (`src/contracts/media-values.ts`), which resolves what a media rule sets without turning the query on; `mediaRules` (`src/contracts/motion.ts`) lists the rules of a query that match an element. Base UI's hidden 1 px select input stays 14 px (plan-00020 phase 6 note).
- **Story gates.** `.storybook/preview.tsx` runs a global gate after each story under test: the 390 px overflow gate (`:109-161`, opt-out `parameters: { overflow: 'allowed' }`) in `afterEach` (`:251`).
- **Full page and the keyboard.** `useVisualViewport` (`src/portext/react/use-visual-viewport.ts`) sets `--portext-viewport-height` and `--portext-viewport-top` on the full page frame from `visualViewport` `resize` and `scroll`; `fullPageFrame` reads them. Nothing scrolls the selection back into view when the visual viewport shrinks, so a caret near the end of a long document can sit under the keyboard even though the frame now fits.
- **Story groups.** The data grid stories are `Data Components/Data Grid/<Basics | Columns | Editing | Footers | Infinite | Playground | Rows | States>` (`src/data-grid/stories/data-grid-*.stories.tsx`), the docs page `Data Components/Data Grid` (`src/data-grid/data-grid.mdx:4`), Table `Data Components/Table` (`src/extra/table/table.stories.tsx`). The Portext stories are `Rich Editor/<Editor | Menus and output | Nodes | Presets | Viewer>` (`src/portext/react/stories/portext-*.stories.tsx`). `.storybook/main.ts` orders the groups (`'Rich Editor'` at `:94`, Data Components with a nested `['Data Grid', ['Docs', 'Playground', '*'], 'Table']`), and `.storybook/manager.ts` lists `data-components` and `rich-editor` in `collapsedRoots` (`:31-33`). Ids with `rich-editor-` appear in `portext.mdx`, `portext-viewer.mdx`, and `.storybook/stories/components.mdx`; data grid ids in the data grid pages and `components.mdx`.
- **Device access.** `just storybook` runs `storybook dev -p 6006`, which listens on `127.0.0.1` only and prints "run with --host <ip> to expose to local network" (corrected at the device run: the plan first said it prints a network address). An iPhone on the same network opens `http://<mac-ip>:6006` after `pnpm --filter uilibs storybook --host <mac-ip>`; the how-to is in `CONTRIBUTING.md`.

## Decisions

- **D1 (2026-12-04, owner): the zoom gate covers every field in `uilibs`.** A global check in the preview's `afterEach`, beside the overflow gate: for every visible text-entry element a story renders (`input` of a text-like type, `textarea`, `[contenteditable="true"]`, `.cm-content`), the font size a `(pointer: coarse)` rule sets (through `mediaRules`), or the computed size when no rule applies, must be at least 16 px. Hidden parts are skipped (`type="hidden"`, `aria-hidden`, a box under 2 px, `inert`), which covers Base UI's hidden select input. Opt-out `parameters: { focusZoom: 'allowed' }` with a reason, like the overflow gate. Each field it flags gets the `inputSizes` pattern (`fontSize.body1` and `fontLineHeight.body1` under `(pointer: coarse)`), so desktop sizes do not change. Rejected: a gate over Portext fields only (base fields in a host would still zoom); no gate and a device run only (a later field regresses silently); `maximum-scale=1` in the viewport meta (blocks pinch zoom, an accessibility failure).
- **D2 (2026-12-04, owner): the caret follows the keyboard.** `useVisualViewport` takes an optional callback run after it writes the two properties; Portext passes one that, when the visual viewport height shrank and the editor has focus, dispatches `tr.scrollIntoView()` so ProseMirror scrolls the caret into the frame. The frame sizing stays as it is. Rejected: verifying only (the frame fits but the line being typed can still sit at the bottom edge); adjusting the sticky toolbar outside full page too (wider than the issue, and the page scroll already brings the caret up there).
- **D3 (2026-12-04, owner): the device run is the owner's iPhone over the network.** `pnpm --filter uilibs storybook --host <mac-ip>` on the Mac, the iPhone 16 (iOS 27) in Safari at `http://<mac-ip>:6006`, the checklist in phase 4. No new tool. Rejected: a manual iOS Simulator run (a simulated keyboard is weaker evidence); automated touch through `idb` or `cua-driver` (a new tool the owner did not approve).
- **D4 (2026-12-04, owner): flat story groups.** Data Components lists, in this order: `Data Grid` (the docs page), `DataGrid Playground`, `DataGrid Basics`, `DataGrid Columns`, `DataGrid Editing`, `DataGrid Footers`, `DataGrid Infinite`, `DataGrid Rows`, `DataGrid States`, `Table`. Titles become `Data Components/DataGrid <name>` and `Data Components/Data Grid` for the page; `Table` keeps its title. Rich Editor becomes Rich Text Editor (`Rich Text Editor/<Editor | Menus and output | Nodes | Presets | Viewer>`). Ids change (`data-components-data-grid-basics--…` → `data-components-datagrid-basics--…`, `rich-editor-…` → `rich-text-editor-…`), so every link, `storySorts`, and `collapsedRoots` follow. Files stay where they are.
- **D5 (2026-12-04): order and release.** Phases 1 to 3 land code; phase 4 waits for the owner's run, and a failed line gets its fix and test on this branch before phase 5. If the owner cannot run it, the affected items stay `considering` and the plan ships. The release is a minor bump through `ship` (D1 changes field sizes on touch, a Changed entry).

## Execution rules

- Branch `fix/touch-focus-zoom-and-story-groups` from `main` at `43a50411`. One commit per phase with its message; the go-ahead for a phase covers its commit.
- UI work follows `AGENTS.md` ("UI work starts at the component catalog", "Storybook"); tokens only, no literal values; failing test first in each phase, with its text in the note.
- Never run `just test-ui` while Storybook runs. Stories in light and dark; phase 1 also in WebKit and Firefox.
- No new dependency. Comments carry no plan or decision IDs; a new exported item's doc comment ends with `Since v0.11.0.`
- Stop and ask when: the gate flags a field whose 16 px would break its layout (an OTP slot, a grid cell); a third-party part (CodeMirror, Base UI) cannot take the size without overriding its internals; a story id is referenced from outside the repo's docs (the server, e2e) in a way the rename would break.

## Phases

### Phase 1: A story gate for the iOS focus zoom, and every field at 16 px on touch

1. The check in `.storybook/preview.tsx` (`afterEach`), with its helper in `src/contracts/` (reusing `mediaRules`) and unit tests for the helper in `src/contracts/_tests_/` (a 14 px field fails, a 16 px coarse rule passes, a hidden input is skipped).
2. Run `just test-ui` and record every story and field it flags (failing first).
3. Give each flagged field the `inputSizes` coarse rule in its `*.stylex.ts`; re-run until clean.

Validation: the helper's unit tests; `just test-ui` clean in Chromium, the touched component stories in WebKit and Firefox; desktop font sizes unchanged (`Input` `Sizes` and the flagged components' size stories still read `fontSize.body2` by default).
Commit: `fix(uilibs): keep every text field at 16 px on touch screens`

### Phase 2: The caret stays above the on-screen keyboard in full page

1. Failing first: in the hook's unit test, a stubbed `visualViewport` that shrinks from 800 to 400 calls the callback once with the new height; in a Portext unit test, a focused full page editor with the caret at the end dispatches a transaction with `scrollIntoView` when the stub shrinks, and none when it grows or the editor is blurred.
2. D2 in `use-visual-viewport.ts` and `portext-editor.tsx`.

Validation: the unit tests; `FullPage`, `FullPageOpen`, `Zen` pass in light and dark.
Commit: `fix(uilibs): keep the portext caret above the on-screen keyboard`

### Phase 3: Flat Data Components and Rich Text Editor story groups

1. Titles per D4 in the eight data grid story files, `data-grid.mdx`, and the five Portext story files.
2. `.storybook/main.ts` `storySorts` (the flat Data Components list, `Rich Text Editor`), `.storybook/manager.ts` `collapsedRoots` (`rich-text-editor`), and every id link (`rg "data-components-data-grid-|rich-editor-"` over the repo, `archive/` excluded).

Validation: `storybook:build`, the built `index.json` lists the D4 order and the roots match `collapsedRoots`; `check:docs:render`; `just check-ui-docs`; every `?path=` link resolves.
Commit: `refactor(uilibs): flatten the data grid stories and rename the rich text editor group`

### Phase 4: Device run on the owner's iPhone

`pnpm --filter uilibs storybook --host <mac-ip>` on the Mac; on the iPhone 16 (iOS 27) in Safari at `http://<mac-ip>:6006`, in light and dark:

1. Rich Text Editor › Editor: long press a word. Only the native callout shows, no Portext menu.
2. Tap More actions: the menu opens at the caret, Move down and a Format item run, no key hints.
3. Tap into the editor, the link field, the image dialog's fields, and the language search; then a base Input, Textarea, Combobox, NumberField, and the data grid cell editor. The page does not zoom.
4. Full page, keyboard up, type at the end of a long document: the toolbar stays on screen and the caret stays above the keyboard.

A failed line gets its fix and a test on this branch, then the line again.

Validation: the owner's answer per line, in the note.
Commit: none, or the fix commit of a failed line.

### Phase 5: Docs sync, ledger close, handover

- `portext.mdx` (the caret and the keyboard), the page of each component phase 1 changed (the touch size), `frontend.md` (the focus zoom gate beside the overflow gate, its opt-out; the story group names), `packages/uilibs/AGENTS.md` if it names a group, `architecture.md` (D1, D2, D4 records), `CHANGELOG.md` `[Unreleased]` (Changed: text fields 16 px on touch; Fixed: the caret above the keyboard; Changed: story groups).
- issue-00014: the zoom and keyboard items resolve on phase 4 (or stay `considering` with the narrowed trigger), the long press item records its device confirmation; archive when all are terminal. Index rows, handover, previous handover archived.

Validation: `just format-check`, `rumdl check` on changed files, `just check-ui-docs`, `check:docs:render`; `grep -c '^- status'` matches `count`.
Commit: `docs: close the touch device checks and the story group rename`

### Phase 6: Final validation and ship

`just test-ui`, `just typecheck`, `pnpm lint`, `just format-check`, `just check-ui-docs`; the `ship` skill: PR, CI, merge, minor release; this plan archives in the release commit.

Validation: CI green; the release page shows the tag and the notes.
Commit: the ship skill's.

## Test matrix

| Change | Test | Engines and themes | Device |
| --- | --- | --- | --- |
| Focus zoom gate | helper unit tests; the global gate over every story | Chromium (all), WebKit and Firefox (touched components); light, dark | phase 4 line 3 |
| Caret above the keyboard | hook and Portext unit tests; `FullPage`, `FullPageOpen`, `Zen` | Chromium; light, dark | phase 4 line 4 |
| Long press and More actions | existing `TouchMoreActions`, `context-menu-touch.test.tsx` | unchanged | phase 4 lines 1–2 |
| Story groups | `storybook:build`, `index.json`, `check:docs:render`, link check | n/a | n/a |
| E2E | n/a: no route or webapp change | | |

## Out of scope

- The sticky toolbar outside full page under the keyboard.
- Automated iOS touch (`idb`, `cua-driver`) and an iOS Simulator run.
- Moving story files on disk; other story groups.

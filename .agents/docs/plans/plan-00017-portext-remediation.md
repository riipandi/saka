---
status: in-progress
created: 2026-12-03T06:11:42+07:00
updated: 2026-12-03T08:40:00+07:00
phases:
    - id: 1
      title: Restore the portext gates (viewer types, Storybook CLI)
      status: committed
      note: cc8e0c9d
    - id: 2
      title: Core correctness (keys, markdown, lists, empty checks)
      status: committed
      note: 6287f37c
    - id: 3
      title: Code block keyboard and focus
      status: committed
      note: e7bb33a9
    - id: 4
      title: Editor and viewer API, announcements, labels
      status: committed
      note: a0f55dcd
    - id: 5
      title: Styling consistency, system modes, seamless code frames
      status: committed
      note: 641a1b32; captures in light and dark at 390 and 1440 px (code frames, snippet, viewer code block, Output view, headings, style picker) checked by the executor, not by painter
    - id: 6
      title: Context menu rework
      status: committed
      note: 90573e68; Insert runs `item.command` of `slashItemsFor` directly, because `runSlashItem` returns false unless a slash menu is open; it lists the blocks that are not a Turn into (code block, divider, image, embed, table, callout, snippet) and an image or embed opens its dialog. Table is one root submenu (rows, columns, header row, reset widths, delete) in place of the Row and Column pair, so the root stays short in a cell. Paste as plain text is bound to Mod+Shift+V through a remembered keydown in `pasteProps` (the paste event cannot tell it from Mod+V) and tested in `react/portext-api.test.tsx`; `onPasteDenied` became `onNotice(message)` so a failed Copy as Markdown reports too; the link bubble steps aside while the menu is open. Captures (paragraph, link, selection with Format open, Insert, table; light and dark; 390 and 1440 px) in /tmp/portext-phase6-8/ checked by the executor
    - id: 7
      title: Floating format toolbar
      status: committed
      note: 5a655cae; `useFloatingToolbar` decides when it shows (non-empty `TextSelection`, so a code editor, a node selection, and a cell selection hide it; editor or bar focused; not dragging, not blocked by a menu, dialog, or the link form, not dismissed). The Popover (`role=presentation`, `initialFocus={false}`) takes Escape before a bubbling handler would see it, so the bar listens on capture; the first Escape in the text puts the bar away for that selection and the second belongs to the page (full page mode will rely on it); `finalFocus` returns focus only when it was inside the bar. The link form opens on the selected text (link bubble) when the bar is on, and the bubble leaves a link under a selection to the bar. The style menu is a DropdownMenu radio group (the top toolbar's Select needs a wider row). Alt+F10 and Escape also work on the top toolbar. Captures (selection, style menu, focused bar; light and dark; 390 and 1440 px) in /tmp/portext-phase6-8/ checked by the executor
    - id: 8
      title: Full page writing mode
      status: committed
      note: 7dc3ceda, then c040fc80 "fix(uilibs): wrap and center the portext full page toolbar": the first capture review found the 390 px toolbar scrolled and clipped the exit button, and the toolbar left-aligned under a centered column; the toolbar now wraps at every width inside padding that centers its contents on the text column (bar and border stay full width), and `FullPageOpen` asserts at 390 px that nothing in it is clipped and the exit button is inside the viewport. At 1440 px the 656 px of the column wraps the toolbar to two rows. Props `fullPage`, `defaultFullPage`, `onFullPageChange` and feature `fullPage` (`full` on). In place: the frame is `position: fixed` at `zIndex.modal` with `fullPageColumn` (44rem, body1) on the editable; only the surface scrolls (panel, write area, and surface stack as flex columns, the Write panel only while it shows). The button (Maximize2 and Minimize2) is the toolbar's last group, at the inline end of the last row; a read only editor gets a bar with the button alone. Scroll lock is a counted `overflow: hidden` on `document.body` that restores the value it found, on unmount too. Escape: frame `onKeyDown` leaves unless defaultPrevented, a menu, dialog, link form, or the floating toolbar answers. The drag handle is hidden in this mode (it sits at the page edge, far from the column); the keyboard move stays. `fullPage` is ignored while the editor is disabled, so it cannot trap focus. The same-view proof is the same `.ProseMirror` node and `pmViewDesc` object plus the DOM selection and undo across the switch (`react/full-page.test.tsx`), since the view is not reachable from outside. Captures (open, floating toolbar, context menu, Insert submenu; light and dark; 390, 768, 1440 px) in /tmp/portext-phase6-8/ checked by the executor
    - id: 9
      title: Large-document performance
      status: committed
      note: the commit titled "perf(uilibs): make portext conversion and stats linear" (hash in git log). Benchmark (Node, esbuild bundle of the sources, script in /tmp/portext-bench outside the repo; best of 3, one run per number for the cold count): `ptToDoc` at 9,000 blocks 2,806 ms before and 38 ms after (D13 target 300); stats per change at 3,000 blocks 28.0 ms median before and 0.12 ms after (target 5), cold count 3,000 blocks 45 ms including conversion; `applyMarkdownEdit` at 2,000 blocks one conversion costs 105 to 214 ms by run (the code is unchanged), now paid once per pause, so a burst of 20 keystrokes runs 1 conversion instead of 20. The pre-check is `isDuplicateFree` per level (one Set pass); a level with a duplicate keeps the repair's own scan. `useSourceSession` converts 150 ms after the last keystroke (`sourceSyncDelay`), at once when the source closes (before the rich document takes the value) and on unmount, and drops the pending text when a new outside `value` reopens the source. Three tests in `react/portext-views.test.tsx` (burst, switch inside the pause, unmount inside the pause); the two source tests that read `onChange` at once now wait for the pause
    - id: 10
      title: Comment rules, exports, and dead code
      status: pending
      note: —
    - id: 11
      title: Docs sync, ledger close, handover
      status: pending
      note: —
    - id: 12
      title: Final validation and ship
      status: pending
      note: —
---

# Fix the Portext audit findings and add a Bear-style writing mode — defects, API gaps, styling drift, large-document cost, seamless code frames, context menu, floating toolbar, full page

## Objective

`audit-00004-ui-portext.md` found 32 issues in `PortextEditor`, `PortextViewer`, and `uilibs/portext` core: a read-only editor that a code block can change, broken keyboard and focus paths in the CodeMirror node view, two round-trip edges in the core, a type break after the dependency upgrade, styling drift, and quadratic cost on large documents. After this plan every finding is fixed, deferred with a trigger, or closed as won't fix, and each fix carries a test or a recorded visual check. The owner then added four improvements (2026-12-03): code frames (code block, Output view) that sit flush and balanced in the editor, a full page writing mode with the toolbar on top, a floating format toolbar on a text selection (Bear notes as the reference), and a better context menu. The plan stays inside `packages/uilibs/src/portext` (plus the Storybook project name in `packages/uilibs/vite.config.ts`); the 26 type errors elsewhere in `uilibs` and the webapp consumer are out.

## Current state (verified in the tree, 2026-12-03)

- **Gates** — `just typecheck` fails with 14 implicit-any errors in `react/portext-viewer.component.tsx:181-189,573-585` (audit F-07); `npx storybook tools test run …` does not start because `packages/uilibs/vite.config.ts:23-24` creates two projects with one name (F-30). Portext unit tests pass (661) and its stories pass through Vitest (114).
- **Code block node view** — `react/node-views/code-keys.ts` runs ProseMirror transactions without a read-only check (`:55-67`, `:90-93`), focuses the PM root after the dispatch that focused the next block (`:49-50`), tests the logical line while `react/node-views/codemirror.ts:179` wraps lines (`:27-35`), and binds `Mod-Enter` to exit (`:102`) where the docs promise submit in compact (`react/portext.mdx:278`). `react/node-views/use-node-views.ts:25` stops every event, and nothing syncs the PM selection on focus (F-01, F-04, F-05, F-06, F-14).
- **Core** — `core/convert.ts:746-751` never deduplicates an unknown block's key (F-02); `core/markdown.ts:182` exports `**bold **` (F-03); `core/commands/lists.ts:44-50` returns true at the deepest level (F-15); `core/toolbar-state.ts:105-113` ignores inline mentions (F-16); `core/convert.ts:763` misses a keyed empty document (F-27).
- **React** — `react/portext-viewer.component.tsx:602-609` rebuilds its component map from `labels`, which the editor spreads anew each render (`react/portext-editor.component.tsx:216`) (F-09); no `ref`, and the viewer root takes only `style` (F-13); menus have no announcement (F-08).
- **Performance** — `ptToDoc` 2,718 ms at 9,000 blocks (`core/convert.ts:147-158`, F-10); stats 100 ms per change at 3,000 blocks (`core/plugins/stats.ts:74`, F-11); `applyMarkdownEdit` 170 ms per source keystroke at 2,000 blocks.
- **Code frames** — `react/node-views/node-views.stylex.ts:31-79`: the strip is right-aligned (`justifyContent: 'flex-end'`, `minHeight: unit.x9`, `paddingInline: unit.x2`) while the code is inset `unit.x3` with no top padding, so the controls and the code do not share an edge and the box is heavier on top. The Output view (`react/output-view.tsx:43-55`) draws that frame inside the padded preview surface (`react/portext-editor.component.tsx:681-685`), a box in a box with a strip that holds only a copy button at the far right.
- **Context menu** — `react/menus/context-menu.tsx:131-398`: up to seven format checkbox items (no icons) sit in the root next to icon items, so the column does not align and the menu runs long; there is no insert path, no copy as markdown, no paste as plain text; `const compact = preset !== 'minimal'` (`:150`) names the opposite of what it tests.
- **No floating format toolbar** — `features.bubbleMenu` mounts only `PortextLinkBubble` (`react/portext-editor.component.tsx:653-663`), which shows for a link under the caret; a text selection gets no formatting popup.
- **No full page mode** — no prop, feature, or style puts the editor over the page; `zIndex` (`styles/tokens.stylex.ts:184-194`) and `textAnchor` (`react/menus/caret-anchor.ts:8`) exist to build on.
- **Rules** — 67 comments under `src/portext` cite decision IDs or plan phases and no doc comment carries `Since v` (F-23); Portext shipped in 0.3.0 (`CHANGELOG.md:51`).
- **Ledger** — `issue-00013-uilibs-typecheck-after-upgrade.md` (filed with this plan) holds the 26 type errors outside portext. `issue-00012-portext-editor-leftovers.md` stays open beside this plan (its trigger "a new test added" to `react/portext-nodes.test.tsx` is avoided by D15). `index.md:85` lists `handover-00019` as `partial` against its `done` frontmatter (F-32).

## Decisions

The owner asked for recommendations without a confirmation round (2026-12-03); each pick below is the agent's recommendation, recorded so the owner can overturn it before a phase runs.

- **D1 (2026-12-03): gates come first.** Every later phase validates with `typecheck` and the Storybook CLI, so phase 1 makes both run for portext. Cost: phase 1 touches `vite.config.ts`, outside `src/portext`. Rejected: validate later phases with the Vitest fallback — it is not the command `AGENTS.md` names, and the typecheck would stay red.
- **D2 (2026-12-03): a snippet draws on a fixed light canvas.** The iframe gets `fixedColors.white` as background and `buildSnippetSrcdoc` writes `color-scheme: light`, so author HTML without colors stays readable in both themes. Cost: a snippet is a light box on a dark page. Rejected: follow the theme — the frame has an opaque origin, cannot read tokens, and author CSS would have to handle both schemes. Rejected: keep it transparent — black text on a dark viewer (F-28).
- **D3 (2026-12-03): `PortextEditor` takes a React 19 `ref` to a `{ focus(): void }` handle; `PortextViewer` spreads `React.ComponentProps<'div'>` without `className` and `style` on its root.** Compact chat can refocus after a send, and a host can name, anchor, and measure the viewer. Cost: two public props to document. Rejected: expose the `EditorView` in the handle — it puts ProseMirror into the public API. Rejected for now: `name` with a hidden input — the value is structured Portable Text, there is no consumer, and Formisch already reads `onChange`; reopen when a native form consumes the editor.
- **D4 (2026-12-03): the slash and mention menus announce through a polite live region,** with the result count when the menu opens or filters and the active option when it changes; the textbox keeps `role=textbox`. Cost: one visually hidden node and three label functions. Rejected: `role=combobox` with `aria-expanded` — `aria-expanded` is not allowed on a textbox, and a multiline `contenteditable` combobox has poor screen reader support. Rejected: no change (F-08 stays).
- **D5 (2026-12-03): in `compact` with `onSubmit`, Mod+Enter inside a code block sends; elsewhere it exits the block.** The docs already promise it, and a chat user expects Mod+Enter to send from anywhere. `codeKeymap` gets the submit command from the node env. Cost: compact users exit a code block with ArrowDown or the mouse. Rejected: change the docs only — the promise is the better behavior for chat.
- **D6 (2026-12-03): Tab at the deepest list level is not handled,** so focus leaves the editor as everywhere else. Rejected: insert a tab character — Portable Text lists have no tab, and it still traps keyboard users.
- **D7 (2026-12-03): the viewer's component map is module-level and reads `labels` and `renderMention` from a context the viewer provides.** A host passing inline `labels` or `renderMention` no longer remounts the tree. Cost: one context. Rejected: memoize `labels` in the editor only — every host with inline props still pays.
- **D8 (2026-12-03): edge whitespace of a marked span moves outside the mark at markdown export,** not in the stored value. Rejected: trim on mark toggle — it changes what the user selected and the stored value.
- **D9 (2026-12-03): a cleared document emits `[]`.** Hosts test emptiness with `value.length === 0`. Rejected: keep the keyed empty block.
- **D10 (2026-12-03): headings compose the `type.*` roles; style previews copy weight, color, and style from `prose`.** A theme retune reaches headings, and a preview shows what the block will look like. Cost: a visible heading check in light and dark. Rejected: leave them — drift waits for the next theme change.
- **D11 (2026-12-03): every decision ID or plan phase in a portext comment is replaced by the reason it stands for; every item `index.ts` exports ends its doc comment with `Since v0.3.0.`** Rejected: keep the IDs because `architecture.md` defines them — `AGENTS.md` forbids them in comments.
- **D12 (2026-12-03): `index.ts` drops `slashPlugin`; file-local helpers lose `export` unless a test imports them; the rest of the surface stays.** `portext.mdx` documents the core helpers, and the project has no consumer that would justify a larger cut now. Rejected: shrink `index.ts` to the two components and their types — it removes documented helpers without a reason from a consumer.
- **D13 (2026-12-03): performance targets, measured with a Node script in a temp directory:** `ptToDoc` at most 300 ms at 9,000 blocks; stats at most 5 ms per change at 3,000 blocks; the source view syncs to the document 150 ms after the last keystroke and flushes on a view switch and on unmount. Rejected: move conversion to a worker — the editor needs the document synchronously.
- **D14 (2026-12-03): the 26 type errors outside portext live in `issue-00013-uilibs-typecheck-after-upgrade.md`, not in this plan.** Rejected: fix them here — they are stories and data-grid files, a different review.
- **D15 (2026-12-03): new browser tests go in a new file, `react/code-block-keys.test.tsx`,** so `react/portext-nodes.test.tsx` does not grow past its 30 s timeout (`issue-00012`). Rejected: add them to the existing file.
- **D16 (2026-12-03): F-29 (table region names) and F-31 (security residuals) are deferred to the webapp consumer plan,** where real content and the host CSP exist. Rejected: fix now — no page shows several tables or sets a CSP yet.

- **D17 (2026-12-03): code frames are balanced and flush.** The strip shares the code's inset (`unit.x3` minus the button's own padding), puts the language (picker or label) at the start and copy at the end, and drops to `unit.x8`; the code gets `unit.x1` above it so the strip and the first line breathe evenly. The Output view fills its panel edge to edge (no padded surface around a rounded frame) and its strip names what it shows ("Portable Text") at the start. Code block, snippet code tab, viewer code block, and Output view keep one frame. Rejected: controls floating over the code on hover (GitHub style) — they cover the first line, and a touch screen has no hover. Rejected: drop the strip in the Output view — the copy button needs a home that does not sit on the JSON.
- **D18 (2026-12-03): the context menu is reshaped, not replaced.** Root order: clipboard (Cut, Copy, Paste, Paste as plain text, Copy as Markdown), Link, Format (submenu: the decorators with their icons and shortcuts, then Clear formatting), Turn into, Insert (submenu: the slash items of the preset, run with `runSlashItem`, so the menu and the slash menu insert the same blocks), Table, block actions. Every item in the root has an icon; a shortcut shows only where a key is bound; `compact` is renamed to what it tests. Inside a code editor and node chrome the browser menu stays. Rejected: an inline icon row of format buttons inside the menu — Base UI menus are vertical lists and a row breaks arrow-key navigation. Rejected: keep format in the root — seven checkbox items make the menu taller than a phone screen.
- **D19 (2026-12-03): a floating format toolbar shows above a non-empty text selection** when the new feature `floatingToolbar` is on (`full`: on; `minimal`, `compact`: off). It holds Bold, Italic, Underline, Strikethrough, Code, Link, and a text style menu, uses the base `Toolbar` and the same commands as the top toolbar, anchors with `textAnchor`, and hides while the pointer is still selecting, while a menu or dialog is open, and in a code editor. It takes no focus when it appears; `Alt+F10` moves focus into it (into the top toolbar when nothing is selected) and `Escape` returns focus to the text. Its Link button opens the link form; the link bubble keeps an empty selection inside a link. Rejected: replace the top toolbar with it — inserts and lists need a fixed home. Rejected: steal focus on show — typing over a selection would go to the toolbar.
- **D20 (2026-12-03): full page mode restyles the editor in place; it does not use the Fullscreen API or a dialog.** New props `fullPage`, `defaultFullPage`, `onFullPageChange` (the pattern of `view` and `formattingVisible`); new feature `fullPage` (`full`: on). On, the editor root is `position: fixed`, `inset: 0`, `zIndex.modal`, page background; the toolbar is a sticky top bar with an exit button at its end; the writing column is centered at `calc(${container.xxlarge} * 1.375)` (44rem, about 70 characters at `body1`) with `type.body1` prose and generous block padding, Bear-like; page scroll is locked and restored. Exit: the toolbar button, or `Escape` when no menu, dialog, or floating toolbar is open. The region is labelled (`labels.fullPageRegion`) and focus stays in the editor across the switch. Rejected: Fullscreen API — popovers portal to `body`, outside the fullscreen element, so every menu would be invisible, and it needs a user gesture each time. Rejected: move the editor into a `Dialog` — a new parent remounts the ProseMirror view and loses selection and history. Cost: a host with its own `zIndex.modal` layer can sit above it; documented.
- **D21 (2026-12-03): no new tokens.** The column width is a `calc` on `container.xxlarge`; layers use `zIndex.modal` and `zIndex.popover`. Rejected: a `measure` token — a token is the owner's call, and one use does not justify it.
- **D22 (2026-12-03): new public items end their doc comment with `Since v0.6.0.`** (the next minor after 0.5.0, since these are features). Fixed items keep `Since v0.3.0.`

## Shape and enforcement points

| What | Where | The record |
| --- | --- | --- |
| The new props (`ref`, viewer `div` props, `fullPage`), the features `floatingToolbar` and `fullPage`, the context menu layout, `Alt+F10`, and the announcements | `react/portext.mdx`, `react/portext-viewer.mdx` | Props tables, Accessibility, and the keyboard table (F-22) |
| The snippet canvas rule (D2), in-place full page (D20) | `react/portext.mdx` Caveats; `architecture.md` portext record | Why the frame is light; why not the Fullscreen API |
| User-visible changes | `CHANGELOG.md` `[Unreleased]` | Fixed and Changed lines |
| Portext rules (live region, Mod+Enter in compact) | `.agents/docs/frontend.md`, "UI library", portext part | What the next agent must keep |
| The audit | `audit-00004-ui-portext.md` → `archive/` | Each finding's status and evidence |
| The handover drift (F-32) | `index.md` row, one note in `archive/handover-00019` once a new handover lands | The index agrees with the files |

## Execution rules

- **Branch: `portext-remediation`** (the owner named it). Atomic commit per phase with the message below; the owner's "continue with phase N" authorizes that phase's commit and nothing else.
- **The owner approved running every phase in order and shipping at the end (2026-12-03).** Each phase still commits on its own with its message; the last phase runs the `ship` skill.
- **A phase goes to the `executor` agent; `painter` reviews phases 5, 7, and 8 visually** (light and dark, 390 and 1440 px in Storybook).
- **No new dependency.** No token change: a token a fix needs is reported to the owner, not edited.
- **Every behavior fix lands with a failing-first test:** a Vitest unit test beside the core file, a browser test in `react/code-block-keys.test.tsx` (D15), or a story `play`.
- **Per-phase validation runs before each phase's commit.** E2E is n/a: no webapp route renders Portext.

## Phases

1. **Restore the portext gates** — type the viewer's `marks` and `types` maps with `@portabletext/react`'s exported component prop types (F-07); give the dark Storybook project its own name in `packages/uilibs/vite.config.ts` (F-30). The 26 other errors stay in `issue-00013-uilibs-typecheck-after-upgrade.md` (D14). Validation: `pnpm --filter uilibs typecheck 2>&1 | grep -c 'src/portext'` prints 0; `cd packages/uilibs && npx storybook tools test run src/portext/react/stories/*.stories.tsx` starts and passes. _Commit: `fix(uilibs): type the portext viewer maps and name the dark story project`._
2. **Core correctness** — claim a unique key for an unknown block (F-02); move edge whitespace outside marks at markdown export (F-03, D8); return false from `indentList` at the deepest level (F-15, D6); count inline mentions as content (F-16); emit `[]` for a keyed empty document (F-27, D9). Validation: one failing-first test per fix in `core/convert.test.ts`, `core/markdown.test.ts`, `core/lists.test.ts`, `core/commands.test.ts`; `pnpm --filter uilibs exec vitest run --project unit src/portext` green. _Commit: `fix(uilibs): keep portext keys unique and markdown marks intact`._
3. **Code block keyboard and focus** — check read-only in `whenEmpty` and `exitBlock` (F-01); focus before dispatch in `leave` (F-04); visual-line edge test with `moveVertically` (F-05); select the node on CodeMirror focus without moving focus (F-06); compact Mod+Enter sends from a code block (F-14, D5); correct the `useCodeMirror` doc comment (F-26). Validation: `react/code-block-keys.test.tsx` covers read-only Backspace, code-to-code ArrowDown, a wrapped line, click focus with toolbar state, and compact Mod+Enter, each failing before the fix; the Keyboard stories pass through the Storybook CLI. Undo: this phase changes key routing; revert its commit alone if a browser engine regresses. _Commit: `fix(uilibs): fix portext code block keys and focus`._
4. **Editor and viewer API, announcements, labels** — the editor `ref` handle and the viewer `div` props (F-13, D3); a polite live region for slash and mention menus (F-08, D4) and for keyboard block moves, dropping the dead drag-handle `title` (F-25); the module-level viewer map with a context (F-09, D7); the alt placeholder and the paste key names through `labels`, and a label merge that skips `undefined` (F-24). Validation: story `play`s assert the handle focuses the editor, the viewer root carries `aria-label`, the live region text after opening and filtering the slash menu and after `Alt+Shift+ArrowDown`, and that an embed iframe keeps its node across an editor re-render; `just check-ui-docs` clean. _Commit: `feat(uilibs): add portext focus handle, viewer props, and menu announcements`._
5. **Styling consistency, system modes, seamless code frames** — the code frame and Output view layout of D17; no inline-code style under `pre` (F-12); forced-colors branches for drop cursor, resize handle, selected cell, active grid cell (F-17); the frame ring alone on the viewer code block (F-18); headings on `type.*` roles and previews copied from `prose` (F-19, F-20, D10); the reduced-motion branch on the drag handle (F-21); the light snippet canvas (F-28, D2); one `collisionPadding` constant; merge the duplicate style entries and delete the dead ones from the audit's cleanup table. Validation: the story gate (axe light and dark, 390 px) through the CLI; a `play` reading the shipped rules with `src/contracts/motion.ts` `mediaRules` for the reduced-motion and forced-colors branches; `painter` checks the headings, previews, snippet, and code block in light and dark at 390 and 1440 px and records it in the phase note, including the code block, snippet code tab, viewer code block, and Output view side by side. _Commit: `fix(uilibs): align portext styles and balance the code frames`._
6. **Context menu rework** — the order and submenus of D18: Paste as plain text, Copy as Markdown (`toMarkdown` of the selection's slice), Format submenu with icons, Insert submenu from `slashItemsFor`, icons on every root item, the rename. Validation: story `play`s for each group in a paragraph, a link, a table, and an empty line (Insert inserts a table and a divider; Copy as Markdown writes `**Langdon**` for a bold selection through a clipboard mock; Format toggles Bold); the existing `ContextMenuOpen` and `Keyboard` stories pass; Shift+F10 opens it at the caret. _Commit: `feat(uilibs): reshape the portext context menu`._
7. **Floating format toolbar** — the feature, component, and keys of D19, its labels, and its stories. Validation: `play`s show it after a selection and hide it on collapse, during a pointer drag, with a menu open, and inside a code block; `Alt+F10` focuses it, arrow keys move inside it, `Escape` returns to the text; Bold from it toggles the mark; axe light and dark; 390 px. _Commit: `feat(uilibs): add the portext floating format toolbar`._
8. **Full page writing mode** — the props, feature, layout, and keys of D20, labels, a `FullPage` story and a docs example. Validation: `play`s enter and leave by the button and by `Escape`, assert the selection and the history survive the switch (type, enter, undo), the scroll lock is set and restored, menus and the floating toolbar render above the page, controlled and uncontrolled `fullPage`; a browser test in `react/full-page.test.tsx` for the scroll lock and unmount cleanup; `painter` checks 390, 768, and 1440 px in light and dark. _Commit: `feat(uilibs): add the portext full page writing mode`._
9. **Large-document performance** — the per-level clean pre-check in `repairNode` (F-10); per-block stats cache (F-11); the 150 ms source sync with flush (D13). Validation: the benchmark numbers before and after in the phase note, meeting D13; `core/convert.test.ts` and `core/plugins.test.ts` green; a test that switching views within 150 ms keeps the last source edit. _Commit: `perf(uilibs): make portext conversion and stats linear`._
10. **Comment rules, exports, and dead code** — replace the 67 ID and phase references with reasons and add `Since v0.3.0.` to every `index.ts` export's doc comment, `Since v0.6.0.` to the items phases 4 to 8 add (F-23, D11, D22); drop `slashPlugin`, the file-local `export`s, `PortextNodeEnv.size`, and the unused label keys after checking dynamic lookups (D12). Validation: `grep -rnE "\(D[0-9]{1,2}\)|\bD[0-9]{2}\b|plan 000|phase [0-9]" packages/uilibs/src/portext --include='*.ts' --include='*.tsx' | grep -vc test` prints 0; typecheck and unit tests green. _Commit: `refactor(uilibs): state portext comment reasons and drop unused exports`._
11. **Docs sync, ledger close, handover** — `portext.mdx` (props, keyboard table with F-22 and `Alt+F10`, Accessibility, Caveats, the full page and floating toolbar sections), `portext-viewer.mdx`, `CHANGELOG.md` `[Unreleased]`, `frontend.md` portext part, `architecture.md` for D2, D4, D19, and D20; audit statuses flipped with evidence and the audit archived; `issue-00012` rechecked; `index.md` rows (this plan, the audit, issue-00013, the handover row of F-32); a new handover, which archives `handover-00019`. Validation: `just check-ui-docs` clean; `pnpm --filter uilibs check:docs:render` after `storybook:build`; every index row matches its file's frontmatter. _Commit: `docs: record the portext remediation and close audit-00004`._
12. **Final validation and ship** — the matrix below over the tree as it stands, then the `ship` skill: rebase on `main`, the full gate, push, pull request, CI, merge, and the release its changes warrant (a minor: new features). Validation: every row green or recorded with its reason; CI green on the pull request. _Commit: none if green; the release commit is the `ship` skill's._

## Test matrix

| What | How | Green |
| --- | --- | --- |
| Types | `pnpm --filter uilibs typecheck` | 0 errors under `src/portext` (the rest tracked in issue-00013) |
| Lint | `pnpm lint` | pass, or the paraglide plugin resolution recorded as the owner's `pnpm install` |
| Core unit | `pnpm --filter uilibs exec vitest run --project unit src/portext` | all pass, with the phase 2 and 6 tests |
| Browser tests | `react/code-block-keys.test.tsx`, `react/portext-*.test.tsx` in Chromium | all pass |
| Stories | `npx storybook tools test run src/portext/react/stories/*.stories.tsx` | all pass, axe light and dark, 390 px |
| Engines | `just test-ui` in Firefox and WebKit | no new failure or skip |
| Docs | `just check-ui-docs`; `pnpm --filter uilibs check:docs:render` | clean |
| Visual | Storybook in light and dark, 390, 768, and 1440 px (`painter`) | headings, previews, snippet, code frames, Output view, context menu, floating toolbar, full page recorded |
| Performance | the D13 Node script | within D13 targets |
| E2E | — | n/a: no webapp route renders Portext |

## Explicitly out of scope

- **The 26 type errors outside portext** — issue-00013 (D14).
- **The webapp consumer, lazy loading, and the entry budget** — the next portext plan; it also takes F-29 and F-31 (D16).
- **A `name` prop with a hidden input** — reopens when a native form consumes the editor (D3).
- **The wrapped-toolbar indent and the 30 s test timeout** — `issue-00012`, unchanged.
- **The root lint failure** (`@inlang/paraglide-js/eslint` not resolvable from the root) — the owner's `pnpm install`, not a code change.
- **A real screen reader and forced-colors OS pass** — `roadmap-00001`.

---
title: "Audit: Portext rich text editor and viewer"
status: completed
created_at: 2026-12-03T06:11:42+07:00
updated_at: 2026-12-03T08:00:23+07:00
completed_at: 2026-12-03T08:00:23+07:00
scope:
    type: feature
    feature: "Portext (PortextEditor, PortextViewer, core)"
    paths: [packages/uilibs/src/portext/core, packages/uilibs/src/portext/react]
    exclusions: [webapp consumer (none exists), Firefox and WebKit runs, IME, real screen reader, forced-colors OS mode]
stack:
    languages: [TypeScript]
    frameworks: [React 19, ProseMirror, CodeMirror 6, Portable Text (@portabletext/*), StyleX, Base UI, Storybook 11, Vitest]
    datastores: []
repo:
    branch: "portext-remediation"
    commit: "c6bad2e4"
    working_tree_clean: true
environment:
    executed: [lint, typecheck, unit-tests, story-tests-vitest, check-ui-docs, scratch-probes-chromium, scratch-benchmarks-node]
    not_run: [storybook-cli-test-run, firefox, webkit, screenshots-per-width, forced-colors-emulation, reduced-motion-emulation, entry-budget]
baseline:
    build: not_run
    tests: pass
    lint: fail
    dependency_scan: not_run
    secret_scan: not_run
    race_detector: not_available
findings:
    total: 32
    by_severity: { critical: 0, high: 0, medium: 13, low: 16, info: 3 }
    by_status:
        { open: 0, fixed: 30, deferred: 2, wont_fix: 0, false_positive: 0 }
    verified: 27
    unverified: 5
cleanup_candidates: 6
optimization_opportunities: 5
open_questions: 0
tests_added: 77
standards: [WCAG 2.2 AA, WAI-ARIA APG 1.2]
generated_by: ui-audit
---

# Audit: Portext rich text editor and viewer

## Executive summary

- Portext is in good shape on security and on design-system use: every link, image, embed, paste, inline-HTML, and snippet path fails closed; every color, size, and duration comes from a token; every menu, popover, dialog, and toolbar is a `uilibs` component; editor and viewer share one `prose` sheet, so the same node looks the same in both. The defects sit in the CodeMirror code-block node view (keyboard and focus), in two round-trip edges of the core, in one type break after a dependency upgrade, and in performance on large documents.
- 32 findings: 0 critical, 0 high, 13 medium, 16 low, 3 info. 27 verified (probe, gate, or exact read), 5 hypotheses. After plan-00017: 30 fixed, 2 deferred (F-29, F-31).
- Fix first: F-01 (a read-only editor can be edited through a code block), F-07 (`just typecheck` is red in the viewer), F-02 (duplicate `_key` after duplicating an unknown block).

The owner asked for recommendations instead of questions; each decision is recorded in `plan-00017-portext-remediation.md` ("Decisions").

## Scope and flow inventory

- Flows: type and format in each preset (minimal, compact, full); slash and mention menus; code block and snippet editing (CodeMirror inside ProseMirror); source (markdown) view and back; preview and viewer rendering; paste (HTML, markdown, own slice, files); controlled `value` round trip; compact submit.
- Trust boundaries: pasted HTML and markdown, link `href`, image `src`, embed URL, inline HTML, snippet HTML/CSS/JS (sandboxed iframe), the snippet height `postMessage`.
- Related ledger: `issue-00012-portext-editor-leftovers.md` (toolbar wrap indent, 30 s test timeout) stays as filed; nothing here duplicates it. `handover-00019-portext-editor.md` says the docs commit "does not exist yet", but `cc975381` landed it, and `index.md:85` still lists that handover as `partial` while its frontmatter says `done` (F-32).
- No consumer: `packages/webapp`, `apps/*`, `packages/e2e`, and `packages/emails` import nothing from `uilibs/portext` (grep), so the entry budget is untouched and the editor is unproven in a real page.

## Baseline

| Gate | Command | Result |
| --- | --- | --- |
| Lint | `pnpm lint` | fail before linting: root `.oxlintrc.json:5` loads `@inlang/paraglide-js/eslint`, which the root `node_modules` cannot resolve (installed under `packages/webapp` only). A temporary config without that plugin over `src/portext`: 123 files, 0 diagnostics. |
| Types | `just typecheck` | fail: 40 errors in `uilibs`, 14 of them in `react/portext-viewer.component.tsx` (F-07); the other 26 are in base, data-grid, extra, and theme stories (outside scope). Later packages were not reached. |
| Portext unit | `pnpm exec vitest run --project unit src/portext` | pass: 20 files, 661 tests, 8.2 s |
| Portext stories (CLI) | `npx storybook tools test run src/portext/react/stories/*.stories.tsx` | does not start: `vite.config.ts:23-24` creates two `storybookTest` projects with the same name (F-30) |
| Portext stories (Vitest) | `pnpm exec vitest run --project storybook --project storybook-dark src/portext/react/stories/` | pass: 114 tests, axe light and dark, 390 px overflow gate |
| Docs drift | `just check-ui-docs` | pass: 78 pages, 112 story files, 6 known exceptions |
| Bundle | Storybook build stat | `portext-editor.component` chunk 631 KB raw, 209 KB gzip; viewer 15.7 KB. `@codemirror/language-data` is imported statically (`core/languages.ts:2`), each grammar lazily. Not on any webapp entry. |

## Findings

| ID | Severity | Category | Location | Title | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | medium | defect | `react/node-views/code-keys.ts:90-93` | Read-only editor edited through code block keys | verified | fixed |
| F-02 | medium | defect | `core/convert.ts:746-751` | Duplicating an `unknown` block repeats its `_key` | verified | fixed |
| F-03 | medium | defect | `core/markdown.ts:182` | Marks with edge whitespace break the markdown round trip | verified | fixed |
| F-04 | medium | defect | `react/node-views/code-keys.ts:49-50` | Arrow between adjacent code blocks drops focus | verified | fixed |
| F-05 | medium | defect | `react/node-views/code-keys.ts:27-35` | One ArrowUp/Down escapes a wrapped line | verified | fixed |
| F-06 | medium | defect | `react/node-views/use-node-views.ts:25` | Focusing a code block leaves the PM selection stale | verified | fixed |
| F-07 | medium | build | `react/portext-viewer.component.tsx:181-189,573-585` | 14 implicit-any errors break `just typecheck` | verified | fixed |
| F-08 | medium | a11y | `react/portext-editor.component.tsx:265-266` | Slash and mention menus announce nothing | unverified | fixed |
| F-09 | medium | performance | `react/portext-viewer.component.tsx:602-609` | Viewer remounts every block when `labels` changes identity | verified | fixed |
| F-10 | medium | performance | `core/convert.ts:147-158` | `ptToDoc` is quadratic in block count | verified | fixed |
| F-11 | medium | performance | `core/plugins/stats.ts:74` | Stats recount the whole document on every change | verified | fixed |
| F-12 | medium | styling | `react/inline-html.tsx:90` | `code` inside `pre` gets the inline-code style | verified | fixed |
| F-13 | medium | api | `react/portext-editor.component.tsx:93-170` | No `ref` or focus handle; viewer takes no `aria-*`/`id` | verified | fixed |
| F-14 | low | defect | `react/node-views/code-keys.ts:102` | Compact Mod+Enter in a code block exits instead of sending | verified | fixed |
| F-15 | low | a11y | `core/commands/lists.ts:44-50` | Tab is trapped in a list item at the deepest level | verified | fixed |
| F-16 | low | defect | `core/toolbar-state.ts:105-113` | A mention-only message counts as empty | verified | fixed |
| F-17 | low | a11y | `react/prose.stylex.ts:292,295,357` | Background-only states without a forced-colors branch | unverified | fixed |
| F-18 | low | styling | `react/portext-viewer.component.tsx:296` | Viewer code block ring clipped under the frame ring | unverified | fixed |
| F-19 | low | styling | `react/prose.stylex.ts:85` | Headings hand-set type instead of `type.*` roles | verified | fixed |
| F-20 | low | styling | `react/portext-editor.stylex.ts:175` | Style picker previews drift from the prose | verified | fixed |
| F-21 | low | motion | `react/portext-menus.stylex.ts:126` | Drag handle transition has no reduced-motion branch | verified | fixed |
| F-22 | low | docs | `react/portext.mdx:277` | Keyboard table misses and misstates keys | verified | fixed |
| F-23 | low | rules | 67 comments under `src/portext` | Comments cite decision IDs and plan phases; no `Since v` | verified | fixed |
| F-24 | low | i18n | `react/dialogs/image-dialog.tsx`, `react/labels.ts:539` | Literal placeholder, hardcoded keys, `undefined` erases a default | verified | fixed |
| F-25 | low | a11y | `react/menus/drag-handle.tsx`, `core/commands/move-block.ts:44-58` | Keyboard block moves are not announced | verified | fixed |
| F-26 | low | defect | `react/node-views/codemirror.ts:129-131,180-181` | `placeholder` and `editorClass` fixed despite the doc comment | verified | fixed |
| F-27 | low | defect | `core/convert.ts:763` | A cleared document emits one empty keyed block, not `[]` | verified | fixed |
| F-28 | info | product | `react/node-views/node-views.stylex.ts` (`snippetStyles.iframe`) | Snippet text is black on a dark viewer | unverified | fixed |
| F-29 | info | a11y | `react/portext-viewer.component.tsx:504` | Every viewer table region is named "Table" | verified | deferred |
| F-30 | low | tooling | `packages/uilibs/vite.config.ts:23-24` | Duplicate Storybook project name breaks the CLI test run | verified | fixed |
| F-31 | info | security | `core/safe-url.ts:13-26`, `core/paste.ts` | Residual hardening notes | unverified | deferred |
| F-32 | low | docs | `.agents/docs/index.md:85`, `handover-00019` | Ledger drift on the portext handover | verified | fixed |

### F-01 Read-only editor edited through code block keys

- **Status**: fixed. Evidence: `packages/uilibs/src/portext/react/code-block-keys.test.tsx` ("code block keys in a read only editor").
- **Category**: defect
- **Location**: `react/node-views/code-keys.ts:90-93` (`whenEmpty`), `:55-67` (`exitBlock`), `:70-76` (`removeBlock`)
- **Problem**: the CodeMirror keymap runs ProseMirror transactions without checking read-only. `readOnly` keeps CodeMirror focusable (`code-block-view.tsx:37`), so the keys reach these handlers.
- **Scenario**: `readOnly` editor with an empty code block; focus it; Backspace removes the block and `onChange` fires. Mod+Enter inserts a paragraph.
- **Impact**: a read-only document changes; a host that saves on `onChange` persists it.
- **Evidence**: verified, Chromium probe (the block disappears, `onChange` called). `disabled` is safe because CodeMirror is not focusable then.
- **Fix**: return false from `whenEmpty` and `exitBlock` when `code.state.readOnly` (or the PM view is not editable).
- **Confidence**: high

### F-02 Duplicating an `unknown` block repeats its `_key`

- **Status**: fixed. Evidence: `core/convert.test.ts` ("portext convert: an unknown block").
- **Location**: `core/convert.ts:746-751`; reached by `core/commands/block-actions.ts:46` and own-slice paste
- **Problem**: the `default` branch adds the raw key to `takenKeys` but never deduplicates it; the key plugin skips the node because `hasKey` is false (`core/pm-schema.ts:382-385`, `core/plugins/keys.ts:39`).
- **Scenario**: a value with an unknown block `u1`; Duplicate it; `onChange` emits keys `["u1","u1",…]`.
- **Impact**: PT requires unique sibling keys; React lists, `@portabletext/react`, and any key-based diff or collaboration break.
- **Evidence**: verified, Node probe.
- **Fix**: `value._key = claim(ctx, takenKeys, value._key)` in that branch, as the other branches do.
- **Confidence**: high

### F-03 Marks with edge whitespace break the markdown round trip

- **Status**: fixed. Evidence: `core/markdown.test.ts` ("whitespace at the edge of a marked span").
- **Location**: `core/markdown.ts:182` (`toMarkdown`), re-parse in `applyMarkdownEdit`
- **Problem**: a span `"bold "` with `strong` exports as `**bold **plain`; CommonMark does not close emphasis before whitespace, so the import shows literal asterisks.
- **Scenario**: double-click a word on Windows (selects the trailing space), Bold, switch to the source view, edit the block.
- **Impact**: visible asterisks and lost formatting after a source edit or a markdown export.
- **Evidence**: verified, Node probe.
- **Fix**: before `portableTextToMarkdown`, move leading and trailing whitespace of marked spans into neighbouring unmarked text.
- **Confidence**: high

### F-04 Arrow between adjacent code blocks drops focus

- **Status**: fixed. Evidence: `packages/uilibs/src/portext/react/code-block-keys.test.tsx` ("code block arrows": code to code, both directions).
- **Location**: `react/node-views/code-keys.ts:49-50` (`leave`)
- **Problem**: `view.dispatch` selects the next code block, React flushes its node view, whose `selected` effect focuses its CodeMirror (`code-block-view.tsx:48-55`, `snippet-view.tsx:74-79`); then `view.focus()` takes focus back to the ProseMirror root.
- **Scenario**: two code blocks in a row; ArrowDown on the last line of the first.
- **Impact**: keyboard users land on a node selection with no caret; typing replaces the block.
- **Evidence**: verified, Chromium probe (neither editor focused, `ProseMirror-focused` set). `react/portext-nodes.test.tsx:108` covers paragraph to code only.
- **Fix**: call `view.focus()` before `view.dispatch` in `leave`.
- **Confidence**: high

### F-05 One ArrowUp/Down escapes a wrapped line

- **Status**: fixed. Evidence: `packages/uilibs/src/portext/react/code-block-keys.test.tsx` ("ArrowDown on a wrapped first line").
- **Location**: `react/node-views/code-keys.ts:27-35` (`atEdge`) with `react/node-views/codemirror.ts:179` (`EditorView.lineWrapping`)
- **Problem**: the edge test uses the logical line; with wrapping on, a long first line spans several visual rows. The official ProseMirror example has no wrapping, so its logical test holds there and not here.
- **Scenario**: a code block whose only line wraps over 3 rows; caret on row 2; ArrowDown leaves the block.
- **Evidence**: verified, Chromium probe (a 45-row line left on the first ArrowDown).
- **Fix**: for `line`, compare `code.moveVertically(range, dir > 0).head` with `range.head`; leave only when it does not move.
- **Confidence**: high (fix untested)

### F-06 Focusing a code block leaves the ProseMirror selection stale

- **Status**: fixed. Evidence: `packages/uilibs/src/portext/react/code-block-keys.test.tsx` ("focusing a code block", editable and read only).
- **Location**: `react/node-views/use-node-views.ts:25` (`stopEvent: () => true`), no focus handler in `code-block-view.tsx` or `snippet-view.tsx`
- **Problem**: a click or Tab into CodeMirror never reaches ProseMirror, so the PM selection stays where it was. The official example forwards CodeMirror focus to a PM selection.
- **Scenario**: caret in a Heading 1 with Bold; click into a code block; the toolbar still shows Bold pressed and "Heading 1"; a toolbar action applies to the heading.
- **Evidence**: verified, Chromium probe.
- **Fix**: on CodeMirror focus, dispatch `NodeSelection.create(doc, getPos())` when the selection is not already that node, without `view.focus()`.
- **Confidence**: high

### F-07 14 implicit-any errors break `just typecheck`

- **Status**: fixed. Evidence: `pnpm --filter uilibs typecheck` reports no error under `src/portext`; the `marks` and `types` entries name their props.
- **Location**: `react/portext-viewer.component.tsx:181-189` (`marks`), `:573-585` (`types`)
- **Problem**: after `d9ae113a` (frontend dependency upgrade, `@portabletext/react` 8.0.2) the `marks` and `types` literals get no contextual parameter types (TS7031, TS7006). The plan-00016 phase 11 run was green, so the upgrade broke it.
- **Impact**: `just typecheck` stops at `uilibs`; webapp, e2e, and emails are not checked at all.
- **Evidence**: verified, `just typecheck` and `tsc` give the same errors.
- **Fix**: annotate each component's props with the exported `PortableTextMarkComponentProps` / `PortableTextTypeComponentProps` types. The 26 errors outside portext are a separate item (out of scope, see "Coverage").
- **Confidence**: high

### F-08 Slash and mention menus announce nothing

- **Status**: fixed. Evidence: story `SlashAnnounced` (`react/stories/portext-presets.stories.tsx`) reads the polite region `data-portext="announce-menu"`: the count on open and on filter, the active option with its place after an arrow, empty after Escape. The mention menu uses the same hook (`react/menus/use-menu-announcement.ts`); no screen reader pass yet (`roadmap-00001`).
- **Location**: `react/portext-editor.component.tsx:265-266`
- **Problem**: the textbox gets `aria-activedescendant` and `aria-controls` only; the popup is a Popover (`role=dialog`). Screen readers do not reliably announce the list opening, the result count, or the active option on a multiline `contenteditable`.
- **Evidence**: unverified (code read; a real screen reader pass is roadmap-00001).
- **Fix**: a polite live region that says the result count when the menu opens or filters and the active option's name when it changes. `role=combobox` with `aria-expanded` is rejected (plan D4).
- **Confidence**: medium

### F-09 Viewer remounts every block when `labels` changes identity

- **Status**: fixed. Evidence: story `Rerender` (`react/stories/portext-viewer.stories.tsx`): inline `labels` and `renderMention` re-rendered with an embed keep the same `iframe` element; the component map is module-level and reads a context.
- **Location**: `react/portext-viewer.component.tsx:602-609`; caller `react/portext-editor.component.tsx:216`, `:674`
- **Problem**: the component map holds inline components created from `labels` and `renderMention`; a new identity makes new component types and React remounts the tree, iframes included. The editor builds `labels` with a fresh spread on every render and passes it to its Preview.
- **Scenario**: editor in Preview with an embed; any editor re-render reloads the embed iframe. A host writing `labels={{…}}` or `renderMention={(m) => …}` inline hits the same.
- **Evidence**: verified by read (identity chain); the reload is not measured.
- **Fix**: a module-level component map that reads `labels` and `renderMention` from a context the viewer provides.
- **Confidence**: high

### F-10 `ptToDoc` is quadratic in block count

- **Status**: fixed. Evidence: Node benchmark, 9,000 blocks: 2,806 ms before, 38 ms after (`repairNode` is told a level has no duplicate keys, so the repair's sibling scan is skipped; a level with a duplicate keeps the scan); `core/convert.test.ts` "a long document" (a 1 s bound and a duplicate and a missing key inside 3,000 blocks).
- **Location**: `core/convert.ts:147-158` (`repairNode` calls `getStructuralCorrection` with all siblings per node)
- **Evidence**: verified, Node benchmark: 29 ms at 1,000 blocks, 260 ms at 3,000, 2,718 ms at 9,000. Paid on mount, `replace`, paste, markdown `finish`, and through `sameContent` (`react/use-portext-view.ts:56-60,229-230`) on each render when a parent clones `value`.
- **Fix**: a per-level pre-check (key set, types) that skips the structural call for clean nodes.
- **Confidence**: high

### F-11 Stats recount the whole document on every change

- **Status**: fixed. Evidence: Node benchmark, 3,000 blocks: 28 ms per change before, 0.12 ms after (`WeakMap<Node, counts>` in `core/plugins/stats.ts`); `core/plugins.test.ts` "a long document".
- **Location**: `core/plugins/stats.ts:74`
- **Evidence**: verified, Node benchmark: 100 ms per change at 3,000 blocks (about 1.1 MB); one typed character through all plugins took 104 ms, dominated by stats.
- **Fix**: cache counts per text block in a `WeakMap<Node, Counts>` (PM nodes are persistent), sum per change.
- **Confidence**: high

### F-12 `code` inside `pre` gets the inline-code style

- **Status**: fixed. Evidence: story `InlineCode` (`react/stories/portext-viewer.stories.tsx`): `code` in a `pre` has no fill and the `pre`'s size; `code` in a paragraph keeps the inline style.
- **Location**: `react/inline-html.tsx:90-93`
- **Problem**: every `code` maps to `prose.inlineCode` (background, padding, `0.875em`), also inside `pre`, which is `prose.codeBlock`.
- **Scenario**: an inline snippet `<pre><code>…</code></pre>` shows a box inside a box with smaller text.
- **Evidence**: verified by read.
- **Fix**: pass the parent tag to `styleOf`; skip `inlineCode` under `pre`.
- **Confidence**: high

### F-13 No `ref` or focus handle; viewer takes no `aria-*`/`id`

- **Status**: fixed. Evidence: stories `FocusHandle` (editor `ref.focus()` focuses the textbox) and `Named` (viewer root carries `role`, `aria-label`, `id`).
- **Location**: `react/portext-editor.component.tsx:93-170`; `react/portext-viewer.component.tsx:57-69,611`
- **Problem**: a host cannot focus the editor (compact chat clears and refocuses after send) and cannot name, anchor, or measure the viewer.
- **Evidence**: verified by read.
- **Fix**: plan D3.
- **Confidence**: high

### F-14 Compact Mod+Enter in a code block exits instead of sending

- **Status**: fixed. Evidence: `packages/uilibs/src/portext/react/code-block-keys.test.tsx` ("Mod+Enter in a code block").
- **Location**: `react/node-views/code-keys.ts:102`; docs `react/portext.mdx:278` ("sends, in a list item and a code block too")
- **Problem**: the CodeMirror keymap (`Prec.high`) runs `exitBlock` and `stopEvent` keeps the key from ProseMirror's submit binding.
- **Evidence**: verified by read; no test covers it (`core/keymap.test.ts:47,56` cover list and paragraph).
- **Fix**: plan D5.
- **Confidence**: high

### F-15 Tab is trapped in a list item at the deepest level

- **Status**: fixed. Evidence: `core/lists.test.ts` ("Tab stops at level 8" asserts Tab returns false).
- **Location**: `core/commands/lists.ts:44-50`
- **Problem**: `indentList` returns true even when no item can go deeper, so Tab never moves focus out of a list; only Shift+Tab leaves.
- **Fix**: return false when every selected item is at `maxListLevel`.
- **Confidence**: high

### F-16 A mention-only message counts as empty

- **Status**: fixed. Evidence: `core/commands.test.ts` ("a mention alone is something to send").
- **Location**: `core/toolbar-state.ts:105-113`
- **Problem**: only block atoms count as content; an inline `mention` does not. Compact cannot send `@Robert Langdon`.
- **Evidence**: verified, Node probe.
- **Fix**: treat inline atoms (mention) as content.

### F-17 Background-only states without a forced-colors branch

- **Status**: fixed. Evidence: story `SystemModes` (`react/stories/portext-nodes.stories.tsx`) reads the shipped rules with `mediaRules(…, 'forced-colors')` for the drop cursor, resize handle, selected cell, and active size-grid cell; each has a `Highlight` rule. No OS forced-colors pass yet (`roadmap-00001`).
- **Location**: `react/prose.stylex.ts:292` (`selectedCell`), `:295` (`resizeHandle`), `:357` (`dropCursor`); `react/node-views/node-views.stylex.ts` (`gridStyles.cell` active)
- **Problem**: forced colors drop backgrounds, so the drop cursor, the resize handle, the selected cells, and the active size-grid cell vanish. Only `prose.link` has a branch.
- **Evidence**: unverified (no forced-colors emulation run).
- **Fix**: a `forced-colors: active` branch per style using `Highlight` (background or outline).

### F-18 Viewer code block ring clipped under the frame ring

- **Status**: fixed. Evidence: story `CodeFrames` focuses the viewer's `pre`: it has no outline and its frame has the solid ring.
- **Location**: `react/portext-viewer.component.tsx:296` (`pre` composes `focusRing.root`, offset 0); parent `codeStyles.frame` has `overflow: hidden` and its own `:focus-within` ring (`react/node-views/node-views.stylex.ts:38-44`)
- **Evidence**: unverified (not rendered).
- **Fix**: drop `focusRing.root` from the `pre`; the frame ring shows focus.

### F-19 Headings hand-set type instead of `type.*` roles

- **Status**: fixed. Evidence: story `Headings` (`react/stories/portext-viewer.stories.tsx`): a theme that retunes `fontFamilyVar.featured3` changes the heading 1 and leaves heading 2 and the paragraph; captures in light and dark at 390 and 1440 px.
- **Location**: `react/prose.stylex.ts:85` onward (`h1`…`h6`)
- **Problem**: font size, weight, and line height are set from raw tokens without `fontFamily.title`, letter spacing, or the weight variable; `stylex-authoring.md` asks a part that sets its own size to compose a `type.<role>`. No visible drift today (title and body share a font); a theme retune would skip headings.
- **Fix**: compose the matching `type.*` roles, then the margins; check light and dark.

### F-20 Style picker previews drift from the prose

- **Status**: fixed. Evidence: story `StylePickerOpen` (`react/stories/portext-presets.stories.tsx`): the previews of heading 4 and 5 are semibold, heading 5 is not faded, heading 6 is the paragraph's size and faded, the quote is not italic.
- **Location**: `react/portext-editor.stylex.ts:175` (`stylePreviews`)
- **Problem**: the blockquote preview is italic and faded (prose is neither); h5 is faded; h4 and h5 are medium weight (prose semibold); h6 uses `caption1` (prose `body2`). The comment says the previews are "drawn as it will look".
- **Fix**: copy weight, color, and style from `prose`; keep only the scale reduced.

### F-21 Drag handle transition has no reduced-motion branch

- **Status**: fixed. Evidence: story `Handle`: `mediaRules(handle, 'prefers-reduced-motion')` carries `transition-duration: 0s`; the size pairing is commented in `menus/drag-handle.tsx`.
- **Location**: `react/portext-menus.stylex.ts:126`; also `react/menus/drag-handle.tsx:50` repeats `unit.x6` as `handleSize = 24`
- **Fix**: add the `motion.reduce` branch; comment the size pairing.

### F-22 Keyboard table misses and misstates keys

- **Status**: fixed. Evidence: `react/portext.mdx` keyboard table (`Shift + Enter` in every preset; `Mod + Alt + 0` to `6`, `Mod + I`, `Mod + U`, `Mod + E`, `Mod + Shift + X`, `Mod + Shift + 7`, `8`, `9`, `Mod + Y`, `Alt + F10`, `Mod + Shift + V` added; `Mod + Enter` with the compact rule) checked against `core/keymap.ts:48-90` and `react/node-views/code-keys.ts:143-147`; `just check-ui-docs` clean.
- **Location**: `react/portext.mdx:270-280` against `core/keymap.ts:74-88`
- **Problem**: `Shift+Enter` is bound in every preset (soft break), the table says `compact` only; `Mod+Alt+0…6` (text styles), `Mod+Y`, `Mod+U`, `Mod+E`, `Mod+Shift+X`, `Mod+Shift+7/8/9` are missing, and the style picker has no tooltip that lists them.
- **Fix**: add the rows; fix the `Shift+Enter` scope; update the `Mod+Enter` row with D5.

### F-23 Comments cite decision IDs and plan phases; no `Since v`

- **Status**: fixed. Evidence: `grep -rnE "\(D[0-9]{1,2}\)|\bD[0-9]{2}\b|plan 000|phase [0-9]" packages/uilibs/src/portext --include='*.ts' --include='*.tsx' | grep -vc test` prints 0 (the tests, stories, and fixtures lost their IDs and phase headings too); every item `index.ts` exports ends its doc comment with `Since v0.3.0.` (205 declarations, checked with the TypeScript program's export list), and the items added since end with `Since v0.6.0.`.
- **Location**: 67 hits of `grep -rnE "\(D[0-9]{1,2}\)|\bD[0-9]{2}\b|plan 000|phase [0-9]"` under `packages/uilibs/src/portext` (for example `core/schema.ts:53`, `core/sanitize.ts:4`, `react/use-portext-view.ts:43,119`, `react/node-views/code-block-view.tsx:15`, `core/pm-schema.ts:228`); `grep -c "Since v"` is 0 in both components
- **Problem**: `AGENTS.md` ("Comments") forbids decision IDs and plan references and asks public items to end with `Since v<x.y.z>.`; Portext shipped in 0.3.0 (`CHANGELOG.md:51`).
- **Fix**: replace each ID with the reason it stands for (`architecture.md` holds them); add `Since v0.3.0.` to the doc comments of the exported components, hooks, and helpers in `index.ts`.

### F-24 Literal placeholder, hardcoded keys, `undefined` erases a default

- **Status**: fixed. Evidence: `react/portext-api.test.tsx` (label merge skips `undefined`; `pasteDenied` names the platform's key; the alt placeholder comes from `labels.imageAltPlaceholder`).
- **Location**: `react/dialogs/image-dialog.tsx` (alt placeholder `'Robert Langdon in the Louvre'`), `react/labels.ts:539` (`pasteDenied` says "Ctrl+V or ⌘V"), `react/portext-editor.component.tsx:216` and `react/portext-viewer.component.tsx:603` (`{ ...defaults, ...overrides }`)
- **Fix**: route the alt placeholder through `labels`; build `pasteDenied` from the platform's key name; skip `undefined` values when merging labels. URL placeholders stay (URLs, not words).

### F-25 Keyboard block moves are not announced

- **Status**: fixed. Evidence: story `BlockKeyboard` asserts the polite region `data-portext="announce-move"` says `Moved down, 3 of 3` and `Moved up, 1 of 3`; story `Handle` asserts the grip has no `title`.
- **Location**: `core/commands/move-block.ts:44-58` (dispatch only); `react/menus/drag-handle.tsx` (`title` on an `aria-hidden` element)
- **Fix**: a polite status ("Moved up", "Moved down") after `Alt+Shift+Arrow`; drop the dead `title`.

### F-26 `placeholder` and `editorClass` fixed despite the doc comment

- **Status**: fixed. Evidence: the doc comment of `useCodeMirror` lists `extensions`, `placeholder`, and `editorClass` as fixed (no test; a comment).
- **Location**: `react/node-views/codemirror.ts:129-131` says every option but `extensions` can change; `:180-181` bake both in at creation.
- **Fix**: say so in the doc comment (no caller changes them).

### F-27 A cleared document emits one empty keyed block, not `[]`

- **Status**: fixed. Evidence: `core/convert.test.ts` ("portext convert: a cleared document"); `core/commands.test.ts` and `core/table.test.ts` now expect `[]`.
- **Location**: `core/convert.ts:763` compares with an unkeyed empty textblock, so a stamped key makes `eq` false.
- **Impact**: hosts that test `value.length === 0` for "empty" get it wrong after the user clears the text.
- **Fix**: compare type, attrs except `key`, and `childCount === 0`.

### F-28 Snippet text is black on a dark viewer

- **Status**: fixed. Evidence: `core/sanitize.test.ts` (the `srcdoc` pins `color-scheme: light` before the author CSS) and story `Snippet` (the frame is white with `color-scheme: light`, in light and dark); capture of the viewer in dark at 390 px.
- **Location**: `snippetStyles.iframe` (`colorScheme: 'normal'`, transparent background) and `core/sanitize.ts:270-277` (no colors in `srcdoc`)
- **Fix**: plan D2 (pin the snippet canvas to a light surface).

### F-29 Every viewer table region is named "Table"

- **Status**: deferred to the webapp consumer plan (plan-00017 D16): no page shows several tables yet. Trigger: a page that renders more than one viewer table, or the screen reader pass of `roadmap-00001`.
- **Location**: `react/portext-viewer.component.tsx:504` (`labels.tableRegion` is one string)
- **Fix**: none now; noted for the screen reader pass (several tables on one page are indistinguishable).

### F-30 Duplicate Storybook project name breaks the CLI test run

- **Status**: fixed. Evidence: `npx storybook tools test run src/portext/react/stories/*.stories.tsx` starts and passes (57 stories); `vite.config.ts` names the dark project `storybook-dark`. The CLI runs the light project only.
- **Location**: `packages/uilibs/vite.config.ts:23-24`
- **Problem**: two `storybookTest({ configDir, tags })` calls give both projects the name `storybook:<configDir>`; `storybook tools test run` refuses to start ("Project name … is not unique"). `AGENTS.md` ("Storybook") names that command as the way to run stories.
- **Fix**: give the dark project its own name (the Vitest projects are already `storybook` and `storybook-dark`).

### F-31 Residual hardening notes

- **Status**: deferred to the webapp consumer plan (plan-00017 D16): no page sets a CSP or loads pasted content yet. Trigger: the first page that renders Portext content from a user.
- Pasted relative or protocol-relative image `src` is allowed (`core/paste.ts`, `core/safe-url.ts:13`): a tracking pixel or a same-origin GET.
- A host `script-src` without `'unsafe-inline'` is inherited by `srcdoc` and breaks snippets and their height report.
- `URL.parse` (`core/safe-url.ts:14,26`, `core/embed.ts:67`) needs a recent engine; check it against the browserslist.
- No action now; recorded for the webapp consumer plan.

### F-32 Ledger drift on the portext handover

- **Status**: fixed. Evidence: the `index.md` row of `handover-00019` was corrected when this report was written; plan-00017 phase 11 added `handover-00020-portext-remediation.md` and moved `handover-00019` to `archive/` with a note that its "does not exist yet" claim is superseded by `cc975381`.
- **Location**: `.agents/docs/index.md:85` lists `handover-00019-portext-editor.md` as `partial` with "the docs commit is not made"; the file says `status: done`, and `cc975381` is the docs commit. The handover body still says the commit "does not exist yet".
- **Fix**: correct the index row and add a one-line note to the handover.

## Optimization opportunities

| Problem | Before | Proposal | Benefit | Risk | Effort |
| --- | --- | --- | --- | --- | --- |
| F-10 `ptToDoc` quadratic | 2.7 s at 9,000 blocks | per-level clean pre-check | linear mount and replace | repair misses a case; covered by `convert.test.ts` | M |
| F-11 stats per change | 100 ms at 3,000 blocks | `WeakMap` per text block | per-keystroke cost near zero | stale count if a node is mutated (PM nodes are not) | S |
| `applyMarkdownEdit` per source keystroke | 62 ms at 1,000 blocks, 170 ms at 2,000 | debounce the source-to-doc sync | smooth typing in source view | a view switch must flush the pending edit | S |
| `setState` on every transaction (`react/use-portext-view.ts:178`) | not measured | measure first with React Profiler on a 1,000-block doc | fewer re-renders on selection moves | toolbar state must still follow the selection | — |
| `collisionPadding={8}` repeated 14 times | — | one exported constant in the portext styles | one place to tune | none | S |

## Cleanup candidates

| Item | Type | Evidence of non-use | Confidence | Proposal | Status |
| --- | --- | --- | --- | --- | --- |
| `codeStyles.hostFlush`, `tableMenuStyles.headerSwitch`, `noticeStyles` (`react/node-views/node-views.stylex.ts:70,274,258`) | dead | grep: no reference outside the definition | high | delete | done |
| Duplicate style entries: `imageStyles.picture` = `prose.image`; `noticeStyles.root` = `portextEditorStyles.notice`; `pickerStyles.popup` = `portextEditorStyles.linkPopup`; `tableMenuStyles.menu` = `snippetStyles.menuPopup`; three `{maxWidth: var(--available-width), width: fit-content}` popups | dup | read | high | keep one, reuse it | done |
| Label keys `format`, `snippetIsolatedHelp`, `snippetInlineHelp` (`react/labels.ts:237,239,284`) | dead | grep: never read (check `labels[name]` lookups in `context-menu.tsx` before deleting) | medium | delete with the defaults and docs rows | done: `format` is read by the context menu now; `dragHandle`, `snippetIsolatedHelp`, and `snippetInlineHelp` are gone |
| `slashPlugin` export (`core/plugins/slash.ts:15`, `index.ts:54`) | dead | grep: no reference in the repo | high | drop from `index.ts` | done |
| `export` on file-local helpers: `diffText`, `loadLanguage`, `pixelWidth`, `sliceFor`, `insertSlice`, `uploadAt`, `portextSchemaDefinition` | stale | used only in their own file | medium | drop the `export` keyword where no test imports it | done (`portextSchemaDefinition` stays: `index.ts` exports the schema module whole) |
| `PortextNodeEnv.size` (`react/node-views/env.tsx:13`) | dead | stored and compared, never read | high | delete | done |

## Decisions log

- 2026-12-03: the owner asked for no confirmation round this time; the agent's recommendations are recorded as decisions D1 to D14 in `plan-00017-portext-remediation.md`, each with rejected alternatives.

## Coverage and limitations

- Read: every file under `src/portext/react` and the CodeMirror, convert, markdown, paste, sanitize, safe-url, embed, keys, keymap, lists, stats, and toolbar-state files of `core`. Probes ran in Chromium (Vitest browser project) and Node; their files lived in a temp directory and are not committed.
- Not run: the Storybook CLI path (F-30), Firefox and WebKit, IME, screenshots at 390/768/1440 per theme and language, forced-colors and reduced-motion emulation, a real screen reader, and the entry budget (no consumer). Findings F-08, F-17, F-18, F-28, F-31 stay hypotheses until those runs.
- `pnpm lint` fails on the workspace (root cannot resolve the paraglide oxlint plugin); a portext-only oxlint run without that plugin was clean. The 26 type errors outside portext are outside this scope and block `just typecheck` too.

## Change log

- 2026-12-03T06:11:42+07:00: status draft -> in_review (report written; fix plan `plan-00017-portext-remediation.md` awaiting approval)
- 2026-12-03T06:11:42+07:00: the `index.md` row of F-32 corrected with this report; the handover body note waits for plan-00017 phase 8
- 2026-12-03T08:00:23+07:00: status in_review -> completed. Plan-00017 phases 1 to 10 fixed F-01 to F-21 and F-23 to F-28 and F-30; phase 11 fixed F-22 (keyboard table) and F-32 (ledger drift); F-29 and F-31 are deferred to the webapp consumer plan (D16). `tests_added` counts 48 unit and browser tests and 29 stories added from `cc8e0c9d` to the phase 11 commit; the report moved to `archive/`.

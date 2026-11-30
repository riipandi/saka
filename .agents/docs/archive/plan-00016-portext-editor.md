---
status: done
created: 2026-11-29T22:49:17+07:00
updated: 2026-11-30T09:48:51+07:00
branch: feat/portext-editor
phases:
    - { id: 1, title: "Portable Text contract (schema, types, keys) and the core split", status: committed, note: "1ad73c8" }
    - { id: 2, title: "ProseMirror schema and the PT ↔ PM converter", status: committed, note: "78d059d" }
    - { id: 3, title: "Markdown and paste (PT as the hub)", status: committed, note: "a60b9fc" }
    - { id: 4, title: "Editor behavior in core (commands, keymaps, input rules, plugins)", status: committed, note: "a04fe2d" }
    - { id: 5, title: "Tables", status: committed, note: "d3dbad5" }
    - { id: 6, title: "PortextEditor minimal preset (React + uilibs)", status: committed, note: "c47644c" }
    - { id: 7, title: "Source and preview views, PortextViewer", status: committed, note: "5d8e1bc" }
    - { id: 8, title: "Full preset part 1 (slash menu, link bubble menu, footer, drag handle) and the compact preset", status: committed, note: "89bd7cf" }
    - { id: 9, title: "Full preset part 2 (node views, CodeMirror, images, embeds, callouts, table UI)", status: committed, note: "9a 3a934d0; 9b 3f580a1" }
    - { id: 10, title: "Docs sync, ledger, handover", status: committed, note: "see the docs commit" }
    - { id: 11, title: "Final validation", status: committed, note: "green in Chromium, Firefox, WebKit; engine fixes c798d31" }
---

# Build PortextEditor and PortextViewer: a Portable Text editor on ProseMirror, assembled from uilibs

## Table of contents

- [Objective](#objective)
- [Current state](#current-state)
- [Decisions](#decisions)
- [Code shape](#code-shape)
  - [Folder structure](#folder-structure)
  - [Portable Text schema](#portable-text-schema)
  - [Mapping PT to ProseMirror](#mapping-pt-to-prosemirror)
  - [Public API](#public-api)
  - [Three presets](#three-presets)
  - [uilibs components used](#uilibs-components-used)
- [Execution rules](#execution-rules)
- [Phases](#phases)
- [Test matrix](#test-matrix)
- [Out of scope](#out-of-scope)
- [Where facts are recorded](#where-facts-are-recorded)

## Objective

riipandi asked for an intuitive rich text editor: feature parity with EmDash, configurable to be minimal like GitHub/GitLab or compact like the Slack message composer, handling markdown in both editor and viewer, and storing data as Portable Text (PT).

After this plan, `uilibs` has `PortextEditor` and `PortextViewer` in `packages/uilibs/src/portext/`, imported as `uilibs/portext`. The editor is ProseMirror directly (no Tiptap) with a schema that maps PT one to one, UI from `uilibs` components, markdown through `@portabletext/markdown`, and code blocks and the source view with CodeMirror 6.

This plan does not touch the webapp or the Rust backend; the proof is Storybook (stories, docs page, a11y gate) and unit tests.

## Current state

Verified in the tree on 2026-11-29 at commit `1060b25`; branch `feat/portext-editor` was created from it.

- No editor or markdown exists in `packages/` yet. A search for `markdown|editor|prosemirror|portable` in `packages/uilibs/src` and `packages/webapp/app` finds only the data grid cell editor (`src/data-grid/data-grid-cell-editor.tsx`). `remark-gfm` is only a Storybook devDependency (`packages/uilibs/package.json:66`, `.storybook/main.ts:4,22`). No prose styles exist either; `assets/reset.css:27` resets the margin of `h1…h6, p, blockquote, pre`.
- A new folder is importable automatically. `packages/uilibs/package.json:8-16` exports `"./*": ["./src/*", "./src/*/index.ts", …]`, so `src/portext/index.ts` becomes `uilibs/portext` without changing `package.json`. The top-level folder pattern already exists in `src/data-grid/` (docs `data-grid.mdx` with `<Meta of={Stories} name='Docs' />`, stories in `stories/`) and `src/charts/`.
- Storybook picks up all of `src/**`: `.storybook/main.ts:14` globs `../src/**/*.mdx` and `../src/**/*.stories.@(jsx|tsx)`. The root order is in `.storybook/preview.tsx:173-187` (`… 'Data Grid', 'Visualizations', 'Contracts'`); roots that start collapsed are in `.storybook/manager.ts:21-24`.
- Guards that apply to the new folder:
  - `scripts/check-docs.ts` runs over all of `src/` (:79-82, :345): the props table per `.mdx`, the Playground `include`, and exported `*.component.tsx` components that no page mentions (:407-421).
  - `src/styles/style-prop.test.ts:5`: bans `style?: StyleXStyles` and the `'className' | 'style'` omit.
  - `src/styles/logical-properties.test.ts:32`: every `*.stylex.ts` uses logical properties.
  - `src/contracts/story-sleeps.test.ts:22`: no `setTimeout(` in stories.
  - The 390 px overflow gate and the light/dark axe gate in `.storybook/preview.tsx:96-155,192-201`.
  - The `unit` project in `vite.config.ts:81` runs `src/**/*.test.{ts,tsx}` in a real browser.
- The components to be used already exist: `Toolbar`, `ToolbarGroup`, `ToolbarSeparator`, `ToolbarButton` (`base/toolbar/toolbar.component.tsx:26-50`), `Toggle` and `ToggleGroup`, `Tabs` (`base/tabs/tabs.component.tsx:44-123`), `Popover`, `Tooltip`, `Select`, `Command` (`extra/command/command.component.tsx:29-177`), `DropdownMenu`, `Dialog`, `Field`, `Input`, `Textarea`, `FileUpload`, `Card`, `Kbd`, `Button`, `ButtonGroup`, `Link`, `Text`.
- Typography tokens are available: `fontFamily.monospace` JetBrains Mono (`src/styles/tokens.stylex.ts:24`), `fontSize`, `fontLineHeight`, `unit`, `radius`, and the `type` recipes (`src/styles/type.stylex.ts:20`) from `headline1` to `caption2`.
- Catalog and install list: `.storybook/stories/components.mdx` gives each top-level folder its own prose section (`## Data Grid` :133, `## Charts` :137); `.storybook/stories/introduction.mdx:18-46` holds the per-component `pnpm add` lines.
- Ledger: `.agents/docs/plans/` is empty; the highest number is `archive/plan-00015-…`; the last handover is `handover/handover-00018-…`; `index.md:45-51` reads "No live plan."
- The webapp entry budget is 480 KB raw / 152 KB gzip (`packages/webapp/scripts/entry-size.mjs:14`). The webapp does not change in this plan, so the budget does not move.

## Decisions

riipandi made every decision on 2026-11-29 through choice dialogs in the planning thread and the "Rich Text Editor" Space. The Slack composer reference, added the same day, brought in the compact preset (D18–D20).

- **D1 (2026-11-29), engine.** ProseMirror directly, without Tiptap; React for now. Control over the schema matters more than speed to a full feature set, and the UI is assembled from `uilibs` components. Cost: the slash menu, bubble menu, drag handle, and table UI are written in-house.
  - Rejected: Tiptap, because its schema is scattered across extensions.
  - Rejected: Portable Text Editor, because its engine and behavior (a Slate fork) are not in our hands.
  - Rejected: Plate, because its model is not PT, its UI is Tailwind/Radix, its dependencies are heavy, and its engine is mid-migration.
  - Rejected: Lexical, because its non-React bindings lag behind.
- **D2 (2026-11-29), location.** The code lives in `packages/uilibs/src/portext/`, split into `core/` (pure TypeScript, no React and no StyleX) and `react/` (components). Core is ready for Solid and the server later; a unit test keeps `core/` from importing `react`, `react-dom`, `@stylexjs/*`, or `../react`. Rejected: a flat folder, because core would be tied to React.
- **D3 (2026-11-29), names.** `PortextEditor` and `PortextViewer`. Rejected: `RichEditor`, `MiniEditor`, `BlockEditor`.
- **D4 (2026-11-29), API.** One `PortextEditor` with `preset` (`'minimal' | 'compact' | 'full'`), `features`, and `view` (`'rich' | 'source' | 'preview'`), plus a separate `PortextViewer`. Rejected: one component per variant; rejected: composable parts only, without presets.
- **D5 (2026-11-29), flat lists.** Every list item is a text block with `listItem` and `level` attributes, exactly as in PT; there is no `bullet_list > list_item` node. The converter stays one block to one node. Cost: five list commands (toggle, indent, dedent, Enter, Backspace) and numbering are written in-house, with the behavior of `prosemirror-flat-list` as the reference.
  - Rejected: nested lists, because conversion would need grouping and ungrouping.
  - Rejected: `prosemirror-flat-list` as a dependency, because its indentation is still a list inside a list.
- **D6 (2026-11-29), content scope at EmDash parity.** Paragraph, H1–H6, quote, bullet/number/task lists, code block, divider, callout, image, embed, table; the decorators bold, italic, underline, strike, inline code, subscript, superscript; link; hard break; `textAlign` per block. Markdown has no equivalent for `textAlign`, `sub`, `sup`, and `embed`: on export, align and sub/sup are dropped and reported as a degradation, and an embed becomes a bare URL.
- **D7 (2026-11-29), markdown through PT.** `@portabletext/markdown` converts markdown ↔ PT; our converter converts PT ↔ ProseMirror. One path for the source view, markdown paste, preview, and export.
  - Rejected: `prosemirror-markdown`, because it becomes a second path that must be kept in sync.
  - Rejected: a hand-written parser.
- **D8 (2026-11-29), CodeMirror 6 in this plan.** For the code block (node view) and the source view (`@codemirror/lang-markdown`). Code block languages: JS/TS, JSON, HTML, CSS, Rust, SQL, Bash, Markdown, loaded lazily through `@codemirror/language-data`.
- **D9 (2026-11-29), node views.** React node views through `@prosemirror-adapter/react`, a small package that renders through `createPortal` and has a Solid version. Rejected: a hand-written portal renderer; rejected: plain DOM.
- **D10 (2026-11-29), image upload.** Through the callback `onUploadImage(file) => Promise<{ url, alt?, width?, height? }>`. Without the callback, images can only be inserted by URL. `uilibs` does not know the backend.
- **D11 (2026-11-29), embeds.** A provider allowlist: YouTube, Vimeo, X/Twitter, CodePen, and Figma render as a `sandbox`ed iframe; any other URL becomes a link card.
- **D12 (2026-11-29), full preset features.** Slash menu, markdown shortcuts, link bubble menu, character/word/reading-time footer, block drag handle.
- **D13 (2026-11-29), viewer.** `PortextViewer` uses `@portabletext/react` with a component map styled with StyleX owned by `portext`; code blocks are highlighted statically with Lezer (`@lezer/highlight` and the parsers from `@codemirror/language-data`), not full CodeMirror.
- **D14 (2026-11-29), dependencies.** Approved together with this plan; each phase installs only what it uses. The list is in [Execution rules](#execution-rules).
- **D15 (2026-11-29), no webapp consumer.** Proof through Storybook and unit tests.
- **D16 (2026-11-29), branch.** All work on `feat/portext-editor`, created from `main` `1060b25`.
- **D17 (2026-11-29), `_key`.** Generated with `randomKey(12)` (12 hex characters from `crypto.getRandomValues`), the same convention as `@portabletext/editor` and `@portabletext/markdown`. The function is copied into `core/keys.ts` (about 5 lines), because the package that exports it brings xstate.
- **D18 (2026-11-29), the compact preset from Slack.** A formatting toolbar on top (bold, italic, underline, strike, style picker, link, number and bullet lists, quote, inline code, code block, divider) that can be hidden with an Aa button; the writing area; an action bar below.
  - Rejected: putting the action bar into `minimal`, because that is two different patterns in one preset.
  - Rejected: a separate `PortextComposer` component, because it duplicates the API.
- **D19 (2026-11-29), Enter sends in compact.** Enter calls `onSubmit(value)`; Shift+Enter makes a new line; inside a list and a code block Enter stays a new line; Mod+Enter always sends. Rejected: Mod+Enter only; rejected: a `submitOn` prop.
- **D20 (2026-11-29), the action bar as a slot.** The editor provides only the Aa toggle, the slash button (opens the slash menu), and Send. Attachments, emoji, mentions, video, and audio are consumer buttons through the `actions` slot.
- **D21 (2026-11-30), references from awesome-prosemirror; no new dependency.** riipandi asked for a review of `artemnistuley/awesome-prosemirror` and delegated the remaining decisions to the agent. Nothing from the list is added as a dependency; these are read as references for in-house code:
  - Slash menu: `prosemirror-slash-menu` (emergence-engineering) and `prosemirror-suggest` (remirror) for trigger, query, and dismissal state; our `core/plugins/slash.ts` already covers that state.
  - Drag handle and menus: ProseKit (`prosekit/prosekit`, framework agnostic, same author as `prosemirror-adapter`), Outline's editor, and GitLab's `content_editor`.
  - Trailing node: the idea of `prosemirror-trailing-node` (an empty paragraph after a block object that ends the document) is written in-house in phase 9, so the caret can always reach the end.
  - Image upload placeholder: the official ProseMirror upload example and `prosemirror-image-plugin` (a decoration while the upload runs).
  - Code block: the official ProseMirror CodeMirror example (already in phase 9); `prosemirror-highlight` is not needed because the node view is CodeMirror.
  - Rejected: `react-prosemirror` (handlewithcare), because D9 chose `prosemirror-adapter`, which also has a Solid version; `prosemirror-dev-toolkit`, `prosemirror-virtual-cursor`, `prosemirror-link-preview`, collaboration bindings (out of scope).
- **D22 (2026-11-30), phases 8–11 run back to back.** riipandi approved running the remaining phases without a per-phase go-ahead, with the agent deciding open points and recording them here, then shipping to the default branch. Phase 8 also draws the `compact` and `full` toolbars from "Three presets" (phase 6 drew the minimal toolbar for every preset) and removes the trailing separator when the toolbar wraps at 390 px.
- **D23 (2026-11-30), a context menu and the CodeMirror example.** riipandi asked for a right-click context menu and pointed at <https://prosemirror.net/examples/codemirror/>.
  - The context menu lands in phase 9, not phase 8: phase 8 was already running, and the table row and column actions and the block actions of node views belong to phase 9. It is the existing `uilibs` `ContextMenu` around the writing area. Its contents follow the selection: cut, copy, paste; format (bold, italic, underline, strike, code, clear) for a text selection; link (add, edit, open, remove); turn into (style and list); in a table cell, insert or delete a row or column and toggle the header; block actions (duplicate, move up or down, delete). Items follow the features of the preset and `canRun`; the native menu stays in read-only and in the source view. Shift+F10 and the ContextMenu key open it from the keyboard at the caret.
  - The context menu's item and font size follow D24.
  - The CodeMirror code block follows the official example: `forwardUpdate`, `setSelection`, `maybeEscape` on the arrow keys between ProseMirror and CodeMirror, undo and redo forwarded to the ProseMirror history, `stopEvent`, `ignoreMutation`, and `destroy`.
- **D24 (2026-11-30), a searchable slash menu sized to the editor.** riipandi asked for search in the slash menu, as in a command dialog, and for balanced, proportional sizes in the slash and context menus.
  - Search (phase 8): the text typed after `/` is the query, which filters the items by title, description, and aliases (case- and accent-insensitive, prefix matches first). The query shows in the menu header ("Type to search" while empty, from `labels`), so the menu reads as a command dialog while focus stays in the writing area. ArrowUp and ArrowDown move the highlight, Enter or Tab runs it, Escape dismisses. With no match the menu shows an empty state, and closes after a space following no match.
  - Size (phases 8 and 9): the slash menu and the context menu take their font size, item height, icon size, and padding from the editor's `size` prop (`small`, `medium`, `large`), through the same `uilibs` control-size tokens the menus already use. The body text of an item sits one step under the editor text and its description one step under that, so the menu reads in proportion to the text it edits, not larger.
- **D25 (2026-11-30), optional mentions.** riipandi asked for @mentions as an optional feature. They land in phase 9, after phase 8's slash menu, whose search and menu they reuse.
  - Storage: a PT inline object `mention` with `id` (string, required), `label` (string, required, the text shown), and `kind` (optional string, such as `person`, for the consumer). An inline object, not an annotation, because a mention is one atomic token: it is never half-edited or partly bold, and it keeps its `id` when its label is later renamed. In ProseMirror it is an inline atom node `mention` carrying the same fields and `key`; the converter maps it both ways, and a mention without `id` or `label` makes its block an `unknown` node (the phase 2 rule for a malformed child).
  - Feature: `features.mentions`, off in every preset by default, including `compact`; the consumer turns it on and supplies `onMentionSearch(query) => Promise<PortextMentionItem[]>` (`{ id, label, kind?, description? }`). Without the callback the feature stays off. The trigger is `@` at the start of a block or after whitespace; the query is the text after it.
  - Typeahead: core's slash state is generalized into one suggestion plugin with one entry per trigger (`/` for blocks, `@` for mentions), so dismissal, query, and range work the same way. The React menu is the phase 8 slash menu with an async source: the latest request wins, a loading and an empty state show, and Escape dismisses. Enter or Tab inserts the mention and a space after it.
  - Markdown: export writes `@label` as plain text and reports a `mention-to-text` degradation (markdown has no id). Import never creates a mention, because `@name` text carries no id. Paste from the editor keeps mentions through the DOM (`data-mention-id`, `data-mention-label`, `data-mention-kind`); pasted HTML from elsewhere does not create them.
  - Viewer: a token-styled chip with the label, `@` before it; an optional `renderMention` lets the consumer link it to a profile. No link is made by default, because `uilibs` knows no routes.
- **D26 (2026-11-30), the Storybook group is "Rich Editor".** riipandi renamed the Storybook root from `Portext` to `Rich Editor`: every editor and viewer story and docs page is titled `Rich Editor/…`, `storySort.order` names `Rich Editor` after `Data Grid`, `collapsedRoots` holds `rich-editor`, and the catalog section in `components.mdx` is `## Rich Editor`. The component names (`PortextEditor`, `PortextViewer`), the import path `uilibs/portext`, and the folder `src/portext/` stay. Done in phase 8, which already edits those stories.
- **D27 (2026-11-30), tooltips, menu layout, and responsive polish.** riipandi asked for calmer tooltips, tidier menus, and better tablet and mobile layouts. Done in phase 8 for what exists by then, and held as a standard for phase 9's new UI.
  - Tooltips: the toolbar tooltips open after 700 ms by default (they flashed while the pointer crossed the toolbar), close at once, and once one is open its neighbors open without a delay, as Base UI's tooltip provider groups them. New props `tooltips` (`boolean`, default `true`; `false` keeps the `aria-label` names and drops the popups) and `tooltipDelay` (milliseconds, default 700). On touch input tooltips never open.
  - Style picker: the popup sizes to its longest item and never wraps ("Heading 1" stays on one line), with a minimum width of the trigger; each item previews its style at a reduced scale.
  - Slash menu items: one row height per editor `size`; icon in a fixed square column, title over a one-line description (truncated with an ellipsis), the markdown shortcut right-aligned and vertically centered as a muted monospace hint; the highlight is the row background inside the menu's padding, not a bar outside it; group labels use the caption style.
  - Breakpoints: at mobile width (≤ 640 px) the toolbar scrolls horizontally in one row with no wrapping and no separator at a row's end, tabs and the plain-text button share one row (the button shrinks to its icon with a tooltip and `aria-label`), menus and popovers cap their width at the viewport minus a margin, and the slash menu caps its height. At tablet width (641–1024 px) the toolbar wraps by group, never splitting a group. Checked by screenshots at 390, 768, and 1024 px in light and dark.
- **D28 (2026-11-30), resizable table columns.** riipandi asked for resizable tables, which reverses phase 5's choice to leave `columnResizing` out. Done in phase 9 with the table UI.
  - Storage: the PT `table` gains an optional `columnWidths: Array<number | null>`, one entry per column, each a whole number of CSS pixels (the unit `prosemirror-tables` resizes in) or `null` for a column that takes its share of the rest. The field is absent when no column has a width, so phase 5 tables are unchanged and keep sharing the width equally. A table whose `columnWidths` has the wrong length or a value that is not a positive integer or `null` is malformed and stays `unknown`.
  - Editor: `columnResizing({ cellMinWidth })` from `prosemirror-tables`, only with `features.tables`; the converter maps `columnWidths[i]` to the `colwidth` of every cell in column `i` and back from the first row, so phase 5's "`colwidth` is never set" rule ends. The resize handle and the `resize-cursor` state are styled with tokens through the same class hand-off as the other ProseMirror hooks (`prose-dom.ts`). Adding or deleting a column keeps the widths aligned with the columns. The keyboard path is the context menu's "Reset column widths" item; dragging is pointer only, as in the library.
  - Markdown: export drops the widths and reports `table-width-dropped`, as with alignment.
  - Viewer: a `<colgroup>` with the stored widths and `table-layout: fixed`; a table wider than its container scrolls inside its own box instead of overflowing the page.
- **D29 (2026-11-30), a code block language picker and copy button.** riipandi asked for a language picker on the code block, after a reference screenshot (`.amp/in/artifacts/feedback/9ce1dc15-image.png`, not in the repo). Done in phase 9 with the CodeMirror node view; it replaces D8's language `Select` and its list of eight.
  - Placement: a small segmented control in the top-right corner of the code block, a language button ("Bash" and a chevron) beside a copy button, both from `uilibs` (`ButtonGroup`, `Button`, `Tooltip`). It stays visible at mobile width and does not cover the first line of code (the block reserves its height).
  - Picker: the language button opens a `Popover` titled by `labels.language` holding a `Command`: a search field (`labels.searchLanguage`, "Search languages…") and an alphabetical list with a check on the current language and "Plain text" first. Search matches the name and aliases (`js` finds JavaScript). Escape closes it and returns focus to the code.
  - Languages: every entry of `@codemirror/language-data` (about a hundred), each loaded lazily when chosen or found in a document, so the picker is useful without growing the initial bundle. D8's eight languages stay the ones the stories and tests cover.
  - Storage: `code.language` keeps a canonical lowercase identifier, the language's name in `@codemirror/language-data` lowercased with spaces as `-` (`javascript`, `bash`, `c++`). On read, a fence name or alias (`js`, `sh`, `rs`) resolves through `LanguageDescription.matchLanguageName`; a name that matches nothing is kept as written and shown as written, with plain highlighting. Markdown export writes the identifier as the fence info string.
  - Copy: copies the code through the Clipboard API, swaps the icon to a check and announces `labels.copied` in a polite live region for a moment; on failure it announces `labels.copyFailed`. In read-only and disabled editors the copy button stays and the language button shows the label without opening.
  - Viewer: the same corner shows the language label (static, not a button) and the copy button; code is highlighted with the language's Lezer parser loaded lazily, plain until it arrives.
- **D30 (2026-11-30), insert table through a size grid.** riipandi asked for EmDash's insert-table control (reference `.amp/in/artifacts/feedback/bfde22fb-image.png`). Done in phase 9 with the table UI.
  - The toolbar table button opens a `Popover` with a 10 × 10 grid of cells and a title that reads the size ("Table 4 × 3" from `labels.tableSize(rows, columns)`); hovering or moving with the arrow keys highlights the top-left rectangle, a click or Enter inserts it, and a `Switch` ("Header row", on by default) below the grid sets the header. The grid is one `role='grid'` with roving focus, each cell named by its size, so it works from the keyboard and a screen reader. At mobile width the grid shrinks to 6 × 6 cells.
  - The slash menu's and the context menu's table items still insert 3 × 3 with a header, the phase 5 default.
- **D31 (2026-11-30), an HTML/CSS/JS snippet block.** riipandi asked for EmDash's HTML block (references `.amp/in/artifacts/feedback/c254d1d8-image.png`, `cfe506ff-image.png`, `1e9435d8-image.png`, `b805d54b-image.png`, `759cf14c-image.png`). Done in phase 9.
  - Storage: a PT block object `snippet` with `html`, `css`, `js` (strings, empty when unused) and `mode` (`'isolated' | 'inline'`, default `'isolated'`). A `snippet` with a field of the wrong type or another `mode` stays `unknown`.
  - Feature: `features.snippets`, available only in the `full` preset and off by default there too; the consumer turns it on. Inserted from a toolbar button ("<>", tooltip "Insert HTML") and the slash menu's Advanced group.
  - Editing: a node view with segmented `Tabs` HTML / CSS / JS / Preview and a "⋮" `DropdownMenu`. Each code tab is a CodeMirror editor (`lang-html`, `lang-css`, `lang-javascript` from `@codemirror/language-data`, loaded lazily) with a placeholder from `labels`. The menu has a "On this page" group with the two render modes as a radio choice ("Isolated frame": runs HTML, CSS, and JavaScript in a sandbox; "Inline": HTML only, sanitized, with the page's styles), a separator, and a destructive "Delete block". In `inline` mode the CSS and JS tabs are hidden (their text is kept, not deleted) and the preview shows a note from `labels`: inline blocks use the page's styles, and scripts, style tags, style attributes, and iframes other than YouTube and Vimeo are removed. Tab labels never clip: the tab list scrolls horizontally at mobile width instead of truncating.
  - Isolated preview (editor and viewer): an `<iframe sandbox='allow-scripts'>` with `srcdoc`, never `allow-same-origin`, so the snippet has an opaque origin and cannot reach the host page, its cookies, or storage. The `srcdoc` is `html` with `css` in a `<style>` and `js` in a `<script>`, under a CSP `<meta>` that forbids network access (`default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src https: data:; font-src https: data:`). Its height follows its content through a `postMessage` from a small script in the `srcdoc`, accepted only from that iframe's `contentWindow`, as a number clamped to a maximum (`labels`-free, 2000 px); the empty state reads "Nothing to preview yet." The preview renders after a short pause in typing, not on every keystroke.
  - Inline preview (editor and viewer): `html` only, sanitized by `core/sanitize.ts`, then rendered in the page with the prose styles. The sanitizer parses with `DOMParser` into an inert document and keeps an allowlist of text-level and block tags (no `script`, `style`, `link`, `meta`, `base`, `form`, `object`, `embed`, `svg`, `math`, `template`); it drops every `on*` attribute, `style`, `class`, `id`, and `srcset`, keeps `href` and `src` only through `safe-url.ts`, adds `rel='noopener noreferrer'` to links with a target, and keeps an `iframe` only when its `src` is a YouTube or Vimeo player URL (`core/embed.ts`), rebuilt with the embed sandbox and referrer policy of phase 9. Without `DOMParser` (server rendering) the inline block renders nothing. A `DOMPurify` dependency was considered and not added (the no-new-dependency rule); the allowlist is narrow on purpose, and phase 9 runs the `security-review` skill over it with XSS fixtures (mutation XSS, `javascript:` in mixed case and entities, SVG and MathML namespaces, nested `noscript`).
  - Markdown: a snippet exports through the markdown package's `json:object` carrier fence, so the source view and `applyMarkdownEdit` round-trip it without loss. If phase 9 finds that the carrier does not parse back into the object, the export falls back to an `html` fence (plus `css` and `js` fences when not empty) and reports a `snippet-to-code` degradation.
- **D32 (2026-11-30), an Output view of the Portable Text.** riipandi asked for a tab that shows the generated Portable Text and can be turned on or off. Done in phase 9, which installs `@codemirror/language-data` and with it the JSON language.
  - Name and place: the tab is "Output" (`labels.output`), the last tab after Write, Preview, and Source; `view` gains `'output'`. In the minimal preset, which has no Source tab, it is a third tab after Preview.
  - Feature: `features.outputView`, off by default in every preset, because the stored JSON is for developers and integrators, not for the people who write; the consumer turns it on (the Storybook `Full` story and a dedicated `Output` story do). A `view='output'` with the feature off falls back to rich, as the other views do.
  - Content: a read-only CodeMirror view of `JSON.stringify(value, null, 2)` with JSON highlighting, line numbers, and folding, the same value `onChange` emits (keys included); it reads the current document when the tab opens and follows edits made in other views. It is named by `labels.output`, focusable, and selectable, but not editable. A copy button in its top-right corner works as the code block's (D29), with the same live-region announcement.
- **D33 (2026-11-30), a configurable key generator.** riipandi asked for the PT `_key` generator to be a prop. Done in phase 9, which already touches most of core; it amends D17, whose `randomKey(12)` stays the default.
  - API: `PortextEditor` takes `keyGenerator?: () => string`, the name `@portabletext/markdown`, `@portabletext/html`, and `@portabletext/repair` already use for the same option. It is read through a ref, so a new function each render does not rebuild the plugins.
  - Core: one internal type `PortextKeyOptions = { keyGenerator?: () => string }` is accepted by `ptToDoc`, `docToPt`, `fromMarkdown`, `toMarkdown` (for the `embed` round trip), `applyMarkdownEdit`, `pasteToSlice`, `portextPlugins` (key stamping, input rules, commands that create nodes), the table commands, the insert commands, mentions, and snippets. No module calls `randomKey` directly any more except as the default in one helper, `core/keys.ts` `createKey(options)`; a unit test greps `core/` for other direct calls.
  - Rules: a generated key must be a non-empty string unique among its siblings, as PT requires. An empty or non-string result, or one already taken, is asked for again; after 100 tries the call throws an `Error` naming the generator, rather than writing a duplicate. Keys already in the value are never regenerated, only missing or duplicate ones, so changing the generator does not rewrite a stored document.
  - Docs: the prop goes into `portext.mdx` with an example (`crypto.randomUUID`); `PortextViewer` takes no generator, because it never creates keys.
- **D34 (2026-11-30), choices made while building phase 8.**
  - The slash menu has no media items (image, embed) until phase 9; the `media` category exists and is not drawn while it is empty.
  - The slash menu reads keys through the view's `handleKeyDown`; the writing area carries `aria-activedescendant` and `aria-controls` while it is open. Enter with no match falls through to the plain Enter.
  - Running a slash item deletes `/query` and applies the block command in one transaction after `closeHistory`: one undo brings back the typed `/h2` with the menu open.
  - The drag handle uses native ProseMirror drag and is `aria-hidden`; Alt+Shift+↑/↓ is its keyboard path and is bound only with `features.dragHandle`. The full preset reserves an inline-start gutter for it.
  - The Aa, subscript, and superscript glyphs are in-house SVG strokes: Keyline has none, and a text glyph failed axe `label-content-name-mismatch`.
  - With the compact toolbar hidden, Mod-K opens the link form in the bubble.
  - A separator that lands at a line break of a wrapping toolbar is hidden (`aria-hidden`, transparent) but keeps its room; giving the room back looped React's layout. A wrapped line can start slightly indented (documented caveat).
  - The toolbar breakpoint is 660 px (one scrolling row below it, wrapping by whole group above it), not D27's 640 px: 660 px is where the minimal toolbar stops fitting on one line. Below it the plain-text button shows only its icon and is found by its `aria-label`.
  - One `PortextTips` provider holds the editor's tooltip delay; the shared `TooltipProvider` default is unchanged.
  - The compact writing area grows from 40 px to 160 px (240 px at `large`), then scrolls. Slash rows are 36, 40, and 48 px high for `small`, `medium`, and `large`.
- **D35 (2026-11-30), phase 9 lands in two commits.** D23–D33 more than doubled phase 9, so it runs as 9a and 9b, each validated and committed on its own:
  - 9a, core (no React): `keyGenerator` through core (D33); the PT and ProseMirror schema for `mention` (D25), `snippet` (D31), and `table.columnWidths` (D28), with the converter, repair, markdown (degradations `mention-to-text`, `table-width-dropped`, the snippet carrier), and paste; `core/sanitize.ts` (D31) with XSS fixtures; the suggestion plugin generalized for `/` and `@` (D25); the trailing-node plugin (D21); `columnResizing`; the code language identifiers (D29); `features.mentions`, `snippets`, `outputView`. Commit `feat(uilibs): add portext core for mentions, snippets, column widths, and key generators`.
  - 9a decisions (2026-11-30):
    - Canonical code languages follow the `@codemirror/language-data` name, so Bash is stored as `shell` ("Bash" is an alias of "Shell" there); D29's example `bash` reads `shell`. The picker lists "Shell", and searching `bash` or `sh` finds it.
    - The snippet CSP adds `base-uri 'none'; form-action 'none'` to D31's string, because `default-src` does not cover them.
    - The `json:object` carrier round-trips a snippet through `toMarkdown`, `fromMarkdown`, and `applyMarkdownEdit`, so D31's `snippet-to-code` fallback is not built.
    - `toMarkdown` takes no `keyGenerator` (it creates no keys). Inside `@portabletext/markdown` a repeating generator is suffixed by the package (`same`, `same-2`); everywhere else `createKey`'s retry-then-throw rule applies.
    - Commands that create nodes are factories taking `PortextKeyOptions`. Link keys are stamped by `keyStampingPlugin`; touching equal links share one key.
    - The trailing node runs only on document-changing transactions that are not undo or redo; a loaded document is unchanged until the first edit.
    - Inline snippets keep `https` and relative `<img src>`, as markdown images do; backend GET routes must stay free of side effects.
    - `core/` imports `@codemirror/language` through `@codemirror/language-data` (for language names); importing it loads no parser and works in Node, so server-side use of core is not affected.
    - 9b must route every paste through `pasteToSlice` (ProseMirror's default HTML paste would accept `data-portext` markup from any page) and accept a snippet height message only when `event.source` is the frame's `contentWindow`, read through `readSnippetHeight`.
  - 9b decisions (2026-11-30):
    - Node views come from `@prosemirror-adapter/react` with an env store above the adapter provider; `code_block` and `snippet` claim every event, `callout` only events from its chrome.
    - Every paste goes through `pasteToSlice` in `handlePaste`; `clipboardParser` drops the `data-portext` rules as a second guard. The one exception is a copy made in this editor (`data-pm-slice` and the same plain text), which keeps its own slice so code blocks and snippets survive.
    - The slash Image and Embed items clear `/query` and open their dialogs (`opens` field). Mentions stay off without `onMentionSearch`.
    - CodeMirror wraps lines, and the writing area is a tab stop unless disabled, both for axe `scrollable-region-focusable`.
    - No docs page embeds a story with a live provider frame (editor `Embed`, viewer `Embeds`), so `check:docs:render` stays offline-safe; the stories remain in Storybook.
    - `portext-nodes.test.tsx` runs with a 30 s test timeout: under the full `just test-ui` load its clicks took 6–12 s; alone the file takes about 6 s.
    - The table size grid is 6 × 6 below the 660 px toolbar breakpoint; the viewer table is a named, focusable scroll region with a minimum width from its stored widths.
  - 9b, React: the node views (CodeMirror code block with the language picker and copy, image with `onUploadImage`, embed iframe, callout tone, snippet, table UI with the size grid and resizing), the context menu (D23), the mention menu, the Output view (D32), the `keyGenerator` prop, and the viewer additions. Commit: phase 9's own message.

## Code shape

### Folder structure

```text
packages/uilibs/src/portext/
├── index.ts                       public exports: PortextEditor, PortextViewer, types, schema
├── portext.mdx                    docs page (Meta of stories, name='Docs')
├── core/                          pure TypeScript: no react, no @stylexjs
│   ├── schema.ts                  PT definition (@portabletext/schema) + compileSchema
│   ├── types.ts                   PortextValue, PortextBlock, object types
│   ├── keys.ts                    randomKey(12)
│   ├── pm-schema.ts               ProseMirror schema derived from the PT schema
│   ├── convert.ts                 ptToDoc, docToPt
│   ├── markdown.ts                toMarkdown, fromMarkdown, applyMarkdownEdit
│   ├── paste.ts                   HTML/markdown/text → PT → Slice
│   ├── commands/                  marks, blocks, lists, align, table, insert, submit
│   ├── keymap.ts                  keymap per preset
│   ├── input-rules.ts             markdown shortcuts
│   ├── plugins/                   placeholder, slash, link-bubble, drag-handle, stats
│   ├── toolbar-state.ts           pure selectors: active mark, active block, canRun
│   ├── embed.ts                   provider allowlist, URL → { provider, src }
│   ├── presets.ts                 features per preset
│   └── *.test.ts                  core unit tests
└── react/
    ├── portext-editor.component.tsx
    ├── portext-editor.stylex.ts   editable content and chrome
    ├── portext-viewer.component.tsx
    ├── prose.stylex.ts            prose styles shared by editor and viewer
    ├── toolbar/                   formatting toolbar from uilibs
    ├── action-bar/                compact action bar (Aa, slot, slash, Send)
    ├── menus/                     slash menu, link bubble menu, drag handle
    ├── node-views/                code-block (CodeMirror), image, embed, callout, table
    ├── source-view.tsx            CodeMirror markdown
    ├── use-portext-view.ts        EditorView lifecycle
    └── stories/                   *.stories.tsx
```

### Portable Text schema

One definition in `core/schema.ts` is the source for the ProseMirror schema, the converter, markdown, the toolbar, and the viewer. Object and field names follow the `@portabletext/markdown` defaults, so markdown conversion needs no custom matcher except for `embed` and the extra image fields.

| Part | Contents |
|---|---|
| styles | `normal`, `h1`–`h6`, `blockquote` |
| lists | `bullet`, `number`, `task` (`checked: boolean` on the block) |
| decorators | `strong`, `em`, `underline`, `strike-through`, `code`, `sub`, `sup` |
| annotations | `link` (`href`, `title?`, `blank?`) |
| block field | `textAlign?`: `start`, `center`, `end`, `justify` |
| blockObjects | `code` (`language`, `code`), `image` (`src`, `alt`, `title?`, `width?`, `height?`), `horizontal-rule`, `callout` (`tone`, `content`), `table` (`headerRows`, `alignment`, `rows[].cells[].value`), `embed` (`url`, `provider`) |

An example stored value:

```json
[
  { "_type": "block", "_key": "a1b2c3d4e5f6", "style": "h2", "markDefs": [],
    "children": [{ "_type": "span", "_key": "f6e5d4c3b2a1", "text": "The Louvre Pyramid" }] },
  { "_type": "block", "_key": "0a1b2c3d4e5f", "style": "normal", "listItem": "bullet", "level": 1, "markDefs": [],
    "children": [{ "_type": "span", "_key": "5f4e3d2c1b0a", "text": "Robert Langdon", "marks": ["strong"] }] },
  { "_type": "callout", "_key": "9e8d7c6b5a4f", "tone": "warning",
    "content": [{ "_type": "block", "_key": "4f5a6b7c8d9e", "style": "normal", "markDefs": [],
      "children": [{ "_type": "span", "_key": "1c2d3e4f5a6b", "text": "Do not trust the Teacher." }] }] }
]
```

### Mapping PT to ProseMirror

| Portable Text | ProseMirror | Note |
|---|---|---|
| text block: `style`, `listItem`, `level`, `checked`, `textAlign` | `textblock` node with the same attributes, plus `key` | One PT block = one node. Heading and quote are a `style`, not separate nodes. |
| span: `text`, `marks` | text with ProseMirror marks | Decorators become marks of the same name. |
| `markDefs` and their keys in `marks` | `link` mark with `href`, `title`, `blank`, `key` attributes | On save, adjacent link marks with the same attributes merge into one `markDef`. |
| `\n` in span text | `hard_break` node | Shift+Enter. |
| `code` | `code_block` node (atom, CodeMirror node view) | Content is stored as a string, as in PT. |
| `image`, `horizontal-rule`, `embed` | atom nodes with the fields as attributes | React node view. |
| `callout` | `callout` node, content `textblock+` | Content is edited in place. |
| `table` | `table > table_row > table_cell(textblock+)` from `prosemirror-tables` | `headerRows` become header cells; `alignment` becomes a column attribute. |
| `_key` of block, span, markDef | `key` attribute on nodes and marks | Kept through edits; generated fresh on split or paste. |

A structurally broken value is repaired with `@portabletext/repair` before conversion. An unknown custom type becomes an atom `unknown` node, rendered as an "unsupported" box, and is returned unchanged on save.

### Public API

```tsx
import { PortextEditor, PortextViewer, type PortextValue } from 'uilibs/portext'

<PortextEditor
  value={value}                     // PortextValue (PortableTextBlock[]), controlled
  onChange={setValue}
  defaultValue={…}                  // uncontrolled alternative
  preset='full'                     // 'minimal' | 'compact' | 'full', default 'minimal'
  features={{ tables: false }}      // overrides the preset per feature
  view='rich'                       // 'rich' | 'source' | 'preview'
  defaultView='rich'
  onViewChange={setView}
  onUploadImage={uploadToStorage}   // (file) => Promise<{ url, alt?, width?, height? }>
  onSubmit={send}                   // compact: Enter, Mod+Enter, the Send button
  actions={<AttachButton />}        // compact: consumer buttons in the action bar
  formattingVisible={true}          // compact: formatting toolbar shown or hidden (Aa)
  defaultFormattingVisible={true}
  onFormattingVisibleChange={…}
  placeholder='Message #order-of-the-phoenix'
  readOnly={false}
  disabled={false}
  size='medium'                     // 'small' | 'medium' | 'large'
  labels={{ … }}                    // all built-in text, English by default
  aria-label='Article body'         // or aria-labelledby; one is required (type)
  style={…}
/>

<PortextViewer value={value} labels={{ … }} style={…} />
```

- `features`: `slashMenu`, `markdownShortcuts`, `bubbleMenu`, `stats`, `dragHandle`, `tables`, `images`, `embeds`, `callouts`, `codeBlocks`, `taskLists`, `textAlign`, `subSuperscript`, `sourceView`, `previewView`.
- `labels` follows the `uilibs` rule: one `Partial<PortextEditorLabels>` object; names that depend on an item are functions, for example `insertBlock(name)` and `readingTime(minutes)`.
- `size` uses the existing control scale; the toolbar uses the dense size (`DenseControlSize`).

### Three presets

| | minimal (GitHub/GitLab) | compact (Slack) | full (EmDash) |
|---|---|---|---|
| Formatting toolbar | Short: style, bold, italic, strike, code, link, list, task, quote, code block | On top, can be hidden (Aa): bold, italic, underline, strike, style, link, number and bullet lists, quote, inline code, code block, divider | Complete: plus align, sub/sup, table, image, embed, callout, undo/redo |
| Other views | Write/Preview tabs, a button to switch to source | — | Write/Preview/Source tabs |
| Below the editor | — | Action bar: Aa, `actions` slot, slash button, Send | Footer characters · words · reading time |
| Enter | New line/block | Sends (D19) | New line/block |
| Slash menu | — | Yes | Yes |
| Markdown shortcuts | Yes | Yes | Yes |
| Link bubble menu | — | Yes | Yes |
| Drag handle | — | — | Yes |
| Tables, images, embeds, callouts | — | — | Yes |
| Height | Resizable | Grows to a limit, then scrolls | Follows the content |

Reading time is counted at 200 words per minute; CJK text is counted per character with `Intl.Segmenter`. The Send button is disabled while the document is empty.

### uilibs components used

| Editor part | uilibs component |
|---|---|
| Formatting toolbar | `Toolbar`, `ToolbarGroup`, `ToolbarSeparator`, `ToolbarButton` with `render` to `Toggle` or `Button` |
| Style picker (Normal, H1–H6, Quote) | `Select` |
| Align, list | `ToggleGroup` |
| Insert menu (table, image, embed, callout) | `DropdownMenu` |
| Link editing (bubble) | `Popover`, `Field`, `Input`, `Button` |
| Slash menu | `Command`, `CommandList`, `CommandGroup`, `CommandItem`, `CommandShortcut` inside a `Popover` anchored to the caret coordinates |
| Write / Preview / Source | `Tabs`, `TabsList`, `TabsTrigger` |
| Button and shortcut tooltips | `Tooltip`, `Kbd` |
| Image and embed dialogs | `Dialog`, `Field`, `FileUpload` |
| Stats footer | `Text` variant `caption-1` |
| Embed link card | `Card`, `Link` |
| Compact action bar | `Toolbar`, `Toggle` (Aa, `aria-pressed`), slash `Button`, Send `Button` (name from `labels.send`), `ToolbarSeparator` |

## Execution rules

- One commit per phase, with the message written in the phase. riipandi's per-phase approval ("continue with phase N") authorizes that phase's commit only. After the last phase, the agent recommends the closing commit and stops.
- All work on the `feat/portext-editor` branch. No push unless asked.
- Dependencies (D14) are installed in `packages/uilibs` by the first phase that uses them:
  - Phase 1: `@portabletext/schema`, `@portabletext/types`.
  - Phase 2: `prosemirror-model`, `prosemirror-state`, `prosemirror-transform`, `@portabletext/repair`.
  - Phase 3: `@portabletext/markdown`, `@portabletext/html`.
  - Phase 4: `prosemirror-view`, `prosemirror-commands`, `prosemirror-keymap`, `prosemirror-history`, `prosemirror-inputrules`, `prosemirror-dropcursor`, `prosemirror-gapcursor`.
  - Phase 5: `prosemirror-tables`.
  - Phase 6: `@prosemirror-adapter/react`.
  - Phase 7: `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language`, `@codemirror/lang-markdown`, `@portabletext/react`, `@portabletext/toolkit`, `@lezer/highlight`.
  - Phase 9: `@codemirror/language-data`.
- A version used by more than one package becomes a `catalog:` entry (`rules.md`, "Dependencies"). Every addition updates the install list in `introduction.mdx` in the same phase.
- Gates before every commit: `pnpm --filter uilibs typecheck`, `pnpm lint`, `pnpm format:check`, and `just test-ui`. A phase that adds or changes a docs page also runs `just check-ui-docs` and `pnpm --filter uilibs check:docs:render` after `storybook:build`.
- The `uilibs` rules apply in full: StyleX with tokens, no `className`; `PartProps`; `labels` with English defaults; stories per axis (`Playground`, `Variants`, `Sizes`, `States`, `Keyboard`, and `Open` for every overlay); 390 px width; no `setTimeout` in stories; logical properties.
- Sample data from the Dan Brown and Harry Potter novels.
- E2E: n/a (D15), recorded in the final validation phase.

## Phases

### Phase 1: Portable Text contract and the core split

- Contents: `core/schema.ts` (through `defineSchema` and `compileSchema`, matching the [Portable Text schema](#portable-text-schema) table), `core/types.ts`, `core/keys.ts`, and an `index.ts` that exports the schema and types. The test `core/core-boundary.test.ts` reads every file in `core/` and fails on an import of `react`, `react-dom`, `@stylexjs/`, or `../react`.
- Validation: typecheck green; `core-boundary.test.ts` fails when given a temporary `react` import, then turns green once the import is removed; a schema test checks that every name in the table is present in the `compileSchema` result.
- Commit: `feat(uilibs): add the portext Portable Text schema and core boundary`

### Phase 2: ProseMirror schema and the converter

- Contents: `core/pm-schema.ts` derived from the PT schema; `core/convert.ts` with `ptToDoc(value, schema)` and `docToPt(doc)`, including merging links into `markDefs`, `hard_break` ↔ `\n`, preserved `key`s, and the `unknown` node. `core/fixtures.ts` covers every style, decorator, a three-level list, task, align, every block object, and a callout and a table that contain lists.
- Validation: `docToPt(ptToDoc(x))` is identical to `x` for every fixture; a block without `_key` and a span without `text` are repaired through `@portabletext/repair`; an unknown type comes back unchanged.
- Commit: `feat(uilibs): convert portext values between Portable Text and ProseMirror`

### Phase 3: Markdown and paste

- Contents: `core/markdown.ts` wraps `markdownToPortableText`, `portableTextToMarkdown`, and `applyMarkdownEdit` with the schema and `randomKey`, plus an `embed` matcher (a lone URL on its own line becomes an `embed` when its provider is on the allowlist; exported as a bare URL). `core/paste.ts`: HTML through `@portabletext/html`, markdown through `fromMarkdown`, plain text per line; all end as a `Slice` from the converter.
- Validation: a GFM markdown fixture (headings, nested lists, tasks, a table, a `> [!WARNING]` callout, a code fence, an image, a link) → PT → markdown is identical to the fixture; degradations are reported through `onDegradation` and checked per `type`; `applyMarkdownEdit` keeps the `_key` of unchanged blocks.
- Commit: `feat(uilibs): add portext markdown conversion and paste`

### Phase 4: Editor behavior in core

- Contents:
  - `commands/`: toggle mark, set style, align, sub/sup, set and unset link, the five flat-list commands (toggle, indent, dedent, Enter, Backspace), task check, object insertion, and `submit`.
  - `keymap.ts`: `baseKeymap`, history, Mod-B/I/U/E, Mod-Shift-X (strike), Mod-K (link), Tab and Shift-Tab (indent, dedent), Mod-Alt-1 to 6 (headings), Mod-Shift-7/8/9 (lists). Compact keymap: Enter tries the list, then the code block, then `submit`; Shift+Enter makes a `hard_break` or a split; Mod+Enter always `submit`s.
  - `input-rules.ts`: `#` to `######`, `-` or `*`, `1.`, `[ ]` or `[x]`, `>`, three backticks, `---`, `> [!NOTE]`; the marks `**x**`, `*x*`, `~~x~~`, and single backtick.
  - `plugins/`: placeholder, stats (`textBetween` and `Intl.Segmenter`), slash state (trigger range, query, dismissal through meta), dropcursor, gapcursor, per-level numbering of number lists through decorations.
  - `toolbar-state.ts`: `isMarkActive`, `activeStyle`, `activeList`, `canRun(command)` through a dry run.
- Validation: unit tests with a real `EditorView` (the `unit` project runs in a browser):
  - every input rule changes the document as expected and can be undone with Backspace;
  - Tab on a level 1 item makes it level 2; Enter on an empty level 2 item makes it level 1, then a paragraph;
  - stats for "Harry Potter and the Philosopher's Stone" are 6 words;
  - in the compact keymap, Enter in a paragraph calls `submit` once, Enter in a list item makes a new item without `submit`, Mod+Enter in a list item calls `submit`.
- Commit: `feat(uilibs): add portext commands, keymaps, input rules, and plugins`

### Phase 5: Tables

- Contents: `prosemirror-tables` (`tableNodes`, `tableEditing`, `columnResizing`) enters the schema and the converter; commands to add and delete rows or columns, and toggle the header; merge and split are disabled because the PT `table` has no rowspan or colspan.
- Validation: round-trip of a 3×3 table with a header and alignment; Tab moves between cells; a pasted GFM table becomes a table.
- Undo: this is the riskiest phase for the schema. If the round-trip is not stable, revert the phase 5 commit only (`git revert <phase 5 hash>`), force the `tables` feature to `false`, and tables stay stored intact as `unknown` nodes.
- Commit: `feat(uilibs): add portext tables`

### Phase 6: PortextEditor minimal preset

- Contents: `react/use-portext-view.ts` (creates the `EditorView` once, `updateState` when the outside `value` differs from the document, `onChange` with `docToPt` per document-changing transaction); `ProsemirrorAdapterProvider`; `prose.stylex.ts` from tokens; the minimal toolbar; the `role='textbox'`, `aria-multiline`, and `aria-label` attributes through ProseMirror's `attributes` prop. Stories `Playground`, `Variants` (presets), `Sizes`, `States` (readOnly, disabled, placeholder, invalid through `Field`), `Keyboard` (Mod-B, Tab in a list, Mod-K opens the link popover, Escape closes it), `Controlled`. Docs page `portext.mdx`; Storybook root `Portext` in `storySort.order` after `Data Grid` and in `collapsedRoots`; a `## Portext` section in `components.mdx`.
- Validation: `just test-ui` green in light and dark at 390 px; `just check-ui-docs` green; `check:docs:render` green.
- Commit: `feat(uilibs): add PortextEditor with the minimal preset`

### Phase 7: Source and preview views, PortextViewer

- Contents: `react/source-view.tsx` (CodeMirror with `lang-markdown`; rich to source uses `toMarkdown`, back uses `applyMarkdownEdit` so the `_key` of untouched blocks survives); Write/Preview `Tabs` and a "Switch to plain text editing" button; `PortextViewer` with `@portabletext/react`, components from `prose.stylex.ts`, links through `uriLooksSafe`, code blocks highlighted statically with Lezer. Viewer stories (`Playground`, `States` for empty and unknown types) and a `Views` story for the editor.
- Validation: text typed in source and brought back to rich yields the same PT as `fromMarkdown` over that text; the `_key` of untouched paragraphs stays; a `javascript:` link in the viewer renders without `<a>`; the a11y gate is green.
- Commit: `feat(uilibs): add portext source and preview views and PortextViewer`

### Phase 8: Full preset part 1 and the compact preset

- Contents:
  - Slash menu: `Command` in a `Popover` anchored to `coordsAtPos`; items with a title, description, icon, aliases, and a markdown shortcut label; categories Basic blocks, Media, Advanced; Escape closes and marks the dismissal.
  - Link bubble menu while the cursor is inside a link.
  - Footer characters · words · reading time.
  - Block drag handle: a grip in the gutter, native ProseMirror drag, Alt+Shift+↑/↓ as the keyboard path.
  - Compact preset: the formatting toolbar hidden through Aa (focus stays in the writing area), the action bar with the `actions` slot, a slash button that inserts `/` and opens the slash menu, the Send button, Enter sends.
  - Stories: `Open` for the slash menu and the bubble menu; `Keyboard` for the slash menu (type `/h2`, Enter) and block moving; `Compact` with a message from *Angels & Demons*; compact `Keyboard` (Enter sends, Shift+Enter new line).
- Validation: `/` at the start of a line opens the menu; `/h2` then Enter turns the block into H2 and removes the `/h2` text; `/` inside a code block does not open the menu; Alt+Shift+↓ moves the block; in compact, Enter with content calls `onSubmit` with the PT value, Enter while empty does not call it, Aa hides the toolbar and `aria-pressed` changes; the a11y and 390 px overflow gates are green.
- Commit: `feat(uilibs): add the portext full preset menus and the compact preset`

### Phase 9: Full preset part 2

- Contents, node views through `@prosemirror-adapter/react`:
  - CodeMirror code block following the official ProseMirror example (`forwardUpdate`, `setSelection`, `maybeEscape` for arrows, `exitCode` on Ctrl-Enter, undo and redo forwarded to ProseMirror, `stopEvent`, `ignoreMutation`, `destroy`), with a language `Select`; the eight languages load lazily.
  - Image: insert by URL, upload through `onUploadImage` (button, drop, file paste), alt text required in the dialog, a placeholder while uploading, a failure message.
  - Embed: `core/embed.ts` maps a provider URL to an iframe `src` with `sandbox='allow-scripts allow-same-origin allow-popups'`, `referrerpolicy='strict-origin-when-cross-origin'`, `loading='lazy'`, and a `title` from `labels`; any other URL becomes a link `Card`.
  - Callout with a tone `Select`: `note`, `tip`, `important`, `warning`, `caution`.
  - Table UI: row and column menus in a `DropdownMenu`, header toggle.
  - Stories per node view and a `Full` story with content from *The Da Vinci Code* and *Harry Potter*.
- Validation: ArrowDown from a paragraph enters CodeMirror, and ArrowDown on the last line exits to the next block; Mod-Z inside a code block undoes through the ProseMirror history; a rejected `onUploadImage` shows a message and inserts no node; a YouTube URL becomes an iframe with `sandbox`, any other URL becomes a card; the a11y and overflow gates are green.
- Commit: `feat(uilibs): add portext node views for code, images, embeds, callouts, and tables`

### Phase 10: Docs sync, ledger, handover

- Contents:
  - Human `docs/`: n/a, because `docs/` holds only the CLI and deployment; the human documentation for components is `portext.mdx` and the Storybook catalog.
  - Agent docs: `frontend.md` section "UI library" (`portext`, the `core` and `react` split and its guard, the flat-list rule, how to add a block type, the three presets), `architecture.md` (D1, D2, D5, D7, D9, D18 with their rejected alternatives), `shape.md` (the `src/portext` folder), `introduction.mdx` (the `# Portext` install list), `components.mdx`, `index.md` (the plan row).
  - This plan, copied to `.agents/docs/plans/plan-00016-portext-editor.md` in English on approval, is set to `done` and moved to `archive/`; handover `handover-00019-portext-editor.md`.
- Validation: every claim in the docs is checked against the landed code; `rumdl check .` clean; `index.md` matches the tree.
- Commit: `docs: record the portext editor in the agent docs and close plan-00016`

### Phase 11: Final validation

- Contents: the matrix below, run over the tree.
- Commit: none if green.

## Test matrix

| What | How | Green when |
|---|---|---|
| Typecheck | `pnpm --filter uilibs typecheck` | 0 errors |
| Lint and format | `pnpm lint`, `pnpm format:check`, `rumdl check .` | 0 findings |
| Core boundary | `core/core-boundary.test.ts` (`unit` project) | No React or StyleX import in `core/` |
| PT round-trip | `core/convert.test.ts` | Every fixture identical after PT → PM → PT |
| Markdown | `core/markdown.test.ts` | GFM fixture identical after MD → PT → MD; degradations match their `type` |
| Behavior | `core/*.test.ts` with `EditorView` | Input rules, lists, per-preset keymaps, stats, slash state match the phase 4 cases |
| Stories and a11y | `just test-ui` (light, dark, unit) | Every story green at 390 px, axe clean |
| Docs | `just check-ui-docs`; `storybook:build` then `check:docs:render` | Green |
| Other engines | `STORYBOOK_TEST_BROWSER=firefox` and `webkit` | Green; IME and selection are checked here |
| Rust | `just verify` | Green; no Rust change |
| Webapp budget | — | n/a: the webapp does not import `uilibs/portext` |
| E2E | — | n/a: no webapp consumer (D15) |

## Out of scope

- A webapp consumer and backend storage. Opened by the next plan when a page needs rich content; then `PortextEditor` is imported lazily so the entry budget does not move.
- A PT renderer in Rust, for email or SSR. Opened when the server needs to produce HTML from PT.
- SolidJS bindings. `core/` is already prepared; opened when a Solid app exists.
- Real-time collaboration (Yjs). `_key` is already stable; opened when there is a multi-author need.
- Media library, mentions, emoji picker, attachments, video and audio recording, comments, AI. In `compact`, the buttons for all of these are mounted by the consumer in the `actions` slot (D20); the suggestion state in core can be reused for mention and emoji pickers.
- Document outline and focus mode.

## Where facts are recorded

| What | Where | When |
|---|---|---|
| `portext` rules: core and react, flat lists, adding a block type, presets | `.agents/docs/frontend.md`, "UI library" | Phase 10 |
| Architecture rationale (D1, D2, D5, D7, D9, D18) | `.agents/docs/architecture.md` | Phase 10 |
| This plan in English | `.agents/docs/plans/plan-00016-portext-editor.md`, then `archive/` | Copied on approval, closed in phase 10 |
| Supporting research | The "Rich Text Editor research" artifact in the planning thread | Not in the repo |

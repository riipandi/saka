# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.17.0] - 2027-01-02

`vixum`, which renders the app's HTML document, is now a published package instead of a crate inside the template.

### Changed

- **Breaking (tooling)**: `vixum`, which renders the SPA document, and its Vite plugin moved to their own repository, [riipandi/vixum](https://github.com/riipandi/vixum). Saka installs the crate `vixum` from crates.io and the plugin `vite-plugin-vixum` from npm; import the plugin from `vite-plugin-vixum` instead of `plugins/vixum`.

## [0.16.0] - 2026-12-25

The component library moves to Base UI 1.10: a new password field, a listbox, and a select that filters its options. Every dependency and the Rust toolchain are up to date.

### Added

- Components: `PasswordField` (`uilibs/base/password-field`), a password input on Base UI's Password Field. Submitting the form hides the value, resetting it restores the first visibility, and a press on the toggle keeps the caret in the input.
- Components: `Select` can filter its options. Wrap it in `SelectFilterProvider` and give `SelectContent` a `SelectInput` through `input`; `empty` is what the list shows when nothing matches.
- Components: `Listbox` (`uilibs/base/listbox`), a list of options that stays in view, for one or several values, with groups, ranges, and a horizontal form.

### Changed

- Components: a popup opened from the keyboard (Select, Combobox, Autocomplete, the menus, Popover) appears at once instead of fading in, and so does a tooltip that follows another.
- Portext: exported Markdown writes italic text with `*` instead of `_` (except where it touches bold), and code keeps its bold, italic, underline, and strikethrough marks where GitHub reads them back.
- Tooling: every frontend and Rust dependency is at its latest release, with Base UI 1.10, Storybook 11.1, pnpm 12.30.1, and Rust 1.101.
- Docker: the image build installs the exact Rust version in `RUST_VERSION`, now `1.101.0`, instead of waiting for a matching Docker Hub image. A copied `fly.toml` needs the same value.

### Removed

- **Breaking (components)**: `InputPassword` is gone. Use `PasswordField`: `visible`, `defaultVisible`, and `onVisibleChange` are now `revealed`, `defaultRevealed`, and `onRevealedChange`, and `showIcon`, `hideIcon`, `toggleVariant`, and `toggleSize` have no replacement.

## [0.15.0] - 2026-12-12

The server now sends security headers and enforces a Content-Security-Policy on the app page, and the Portext Insert dialogs keep their focus.

### Added

- Security: every response from the server carries `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy`; `Strict-Transport-Security` is added when `serve --base-url` is an `https://` URL.
- Security: the app page is served with an enforced Content-Security-Policy that allows its own scripts, styles, fonts, and connections, HTTPS images, and the video and design hosts the editor embeds, and nothing else. An end-to-end check fails on any violation in Chromium, Firefox, and Safari.

### Fixed

- Portext: choosing an Insert item that opens a dialog (image, embed) from the toolbar or the context menu keeps the focus in that dialog; the closing menu no longer pulls it back to the editor.

## [0.14.0] - 2026-12-11

A tidier repository root: the product and design notes live in `docs/`, and pnpm and Vite no longer warn about deprecated settings.

### Changed

- Docs: the product and design notes moved from the root to `docs/product.md` and `docs/design.md`, and `docs/index.md` lists every page.
- Tooling: the peer rules for jsx-email and Vite moved from `peerDependencyRules`, which pnpm 13 drops, to `overrides` with `:peer` (jsx-email now shares the one `@types/react-dom` 19.3.0), and the webapp Vite config imports its helper with the `.ts` extension, as Vite's native config loader requires.

## [0.13.0] - 2026-12-11

Every frontend and Rust dependency at its latest release, with pnpm 12.29.0 and `connectrpc` 0.10.

### Changed

- Dependencies: every frontend dependency is at its latest release, including Vite 8.4.2, `tsrs` 7.1.0-rc.3, oxlint 1.97, oxfmt 0.82, `@keyline-icons/react` 3.4, and pnpm 12.29.0 (also in `deploy/Dockerfile` and `deploy/fly.toml.example`); no major release was pending.
- Rust dependencies are at their latest releases, among them `connectrpc` 0.10 (no code change needed), `clap`, `serde_json`, `hyper-util`, and the locked `hyper`, `h2`, and `http`.

## [0.12.0] - 2026-12-09

The `uilibs` readiness work: the defects a readiness audit found are fixed, the theme is applied before the first paint, the first visit downloads less, and every state keeps a cue in forced colors; the Slider gains a `size`.

### Added

- Slider: `size` takes `small`, `medium` (default, the look it had), or `large`, which set the track thickness and the thumb together (2 and 10 px, 4 and 12 px, 6 and 16 px). The pointer target stays 24 px at every size.
- Theme: the server shell applies the stored theme before the first paint (a 2 KB `theme-boot.js` the webapp build writes and the server inlines in the document head), so a user with dark stored no longer sees a light frame. `uilibs/theme/theme-boot` exports `bootTheme` for another host.
- Data grid: `DataGridCellSelection` takes `escapeFormulas`, and `escapeDataGridFormulas` is exported. A copied or cut field that starts with `=`, `+`, `-`, or `@` gets a leading apostrophe, so a spreadsheet it is pasted into reads text instead of running a formula; a plain number such as `-12.5` is left alone. It is off by default, because the apostrophe also shows when the text is pasted back into the grid.
- Data grid: a row marked new, edited, or deleted, and a cell marked edited or invalid, say so in text for a screen reader (`labels.rowNew`, `rowDirty`, `rowDeleted`, `cellDirty`, `cellInvalid`), and an invalid cell of a `grid` carries `aria-invalid`. The pager groups, the selection bar's Clear button, and the filtered count are in `labels` too.
- FileUpload: `onReject(files)` and a polite status line report the files turned away by `accept` or `multiple`, on a drop and on a pick.
- More strings are in `labels` with English defaults: the Toast region name, the Command and InputPhone search names, the InputPhone country list name, and the Portext link and image placeholders (`https://example.com`).
- Docs: a "Compile and import" section in the Storybook introduction (the StyleX plugin and its CSS layers, `globals.css`, `:dir()`, where the providers mount), an `## Accessibility` section on 17 more component pages, a Hooks section in the catalog, `Open` and `Keyboard` stories for InputPhone, a `Keyboard` story for charts, and RTL stories for the Portext editor and viewer. The docs checker now fails a page that names keys or names in Caveats with no Accessibility section, a section with keys and no `Keyboard` story, and an overlay with no `Open` story.
- CI: `.github/workflows/ci-webapp.yml` builds the webapp and runs the entry size check, and `.github/dependabot.yml` opens a weekly pull request for the npm, Cargo, and GitHub Actions updates.

### Changed

- Dependencies: every dependency of `packages/webapp` and `packages/uilibs` moved to its latest release, including Storybook 11.0.3, `@tanstack/react-hotkeys` 0.35, Paraglide 3.5, and Valibot 1.6. The two shortcuts that used `Shift` with a symbol (`help.shortcuts`, `settings.open`) are bound to the same physical keys through `[Slash]` and `[Comma]`, so the keys a user presses do not change.
- Fonts: the page loads the friendly cut of Allo (385 KB, was the 947 KB full face), so a first visit downloads about 560 KB less, and the Arabic face is served from the app (`@fontsource-variable/noto-sans-arabic`) instead of jsDelivr, so no request leaves for a CDN and a strict `font-src 'self'` policy holds. The roundness axis of Allo is fixed. The entry size check counts the preloaded fonts, and its CSS limits rose to 74.4 KB raw and 20.4 KB gzip.
- **Breaking (uilibs)**: the change callback of InputPhone, FileUpload, Carousel, and the Portext language picker is `onValueChange(value, details?)` instead of `onChange`, like the Base UI wrappers. FileUpload now calls `onValueChange(files, { name, event })` where `onChange` got `{ name, value, event }`, and its `FileUploadChangeArgs` type is `FileUploadChangeDetails`. Calendar keeps `onSelect`.
- `InputPassword` defaults `autoComplete` to `current-password`, so a sign-in form offers the saved password; a sign-up or reset form sets `new-password`.
- Colors: in light mode warning text is an ochre, so an Alert, Badge, Toast, or Button in warning no longer reads as the terracotta primary, and the warning edge is darker (3:1 against the page and its faded fill, was 2:1). In dark mode the modal scrim is darker, so the page behind a dialog recedes.
- An outline Button, an outline Toggle, and the data grid column-visibility checkbox draw a 3:1 edge, and the Progress, Meter, and Slider tracks get a hairline, so each shows where it ends. A highlighted Badge holds its hover fill instead of fading, which kept its text above 4.5:1.
- The browser `theme-color` and the web manifest use the dark page color (`#0d0d0d`) instead of a blue slate. `pnpm --filter uilibs rebrand` warns when the new hue lands within 15 degrees of the critical, warning, or positive hue.
- The body takes the theme's page color and text color (a bare page, the overscroll area, and a page with no layout of its own follow the theme), and `globals.css` sizes the page by `100dvh`, which a phone's collapsing toolbar no longer overflows.
- A Calendar range draws a primary edge above and below each middle day, because the faded fill alone was 1.07:1 against the page; a PreviewCard rounds like the Popover and the menus (8 px, was 10 px).
- InputPhone: each country flag is its own small chunk, loaded when it is shown, so a page with the field downloads the flag it displays instead of all 250 (the field's chunk went from 446 KB to 257 KB, 106 KB to 61 KB gzip), and the country list loads a row's flag when the row scrolls into view.
- Portext: the editor converts only the blocks an edit touched, so typing in a 5,000-block document costs about 0.3 ms per keystroke instead of 2 ms or more. A block the edit did not touch is the same object in the next value `onChange` reports, so treat that value as read-only.
- ThemeSwitcher keeps one accessible name and says the theme in use in a polite status, instead of renaming itself with its state. A read-only Checkbox, Radio, Switch, or Input shows the default cursor.
- The pnpm release-age setting is back to pnpm's default (one day) instead of `0`, so an install does not take a package published within the day.
- Docs: the Toast page states the 5 second auto-dismiss, `useMediaQuery` states its React 19.3 floor, Calendar lists its fixed English names, Kanban asks for column ids that do not look like integers, Command asks for one `selected` mode, and Link, Breadcrumb, FileUpload, and the Portext page say that the address an app passes to `href` goes through `isSafeLinkHref`, that the server validates an uploaded file's content, and that the value `onChange` reports must not be mutated. The install list names `@fontsource-variable/reddit-mono`, `@fontsource-variable/noto-sans-arabic`, and `country-flag-icons`.

### Fixed

- Calendar: picking a month or a year in the dropdown caption moves to that month or year instead of January or 1900.
- Theme: a stored theme that is not a known theme (a hand edit, an old key) is ignored instead of throwing, and `ThemeProvider` no longer throws in a development build with no router around it.
- Forced colors: the highlighted option of a menu, select, combobox, autocomplete, or command, the checked Radio dot, a pressed Toggle, a picked Calendar day and range, the data grid's active cell and page button, the FileUpload drop target, the Portext slash menu row, and the edge of every popup keep a system-color cue; a `solid` or `faded` Button draws the system button border instead of showing only its text, and a disabled Slider keeps its range.
- Sortable and Kanban: an item id that holds a quote, a backslash, or a bracket no longer breaks a drag, and reordering stops sliding items and animating the drop when the reader asks for reduced motion.
- The data grid selection overlay sits on its cell in every mode, the pager no longer reads "51-7 of 7" after a filter, a dragged column keeps its transform beside a pinned column, a corner mark follows its cell instead of its row, and a deleted row's text keeps 4.5:1 contrast.
- InputPhone: `addInternationalOption` shows the International entry and reports `undefined`; the country list has a name. An InputPhone country name that holds `$&` or markup is shown as the flag title text, not read as a replacement pattern.
- FileUpload: a file picked in the dialog stays in the native input for a form submit, picking the same file again fires a change, and an `inputAttributes.onChange` runs.
- Carousel reads the page direction when a key is pressed, so a change to right to left is followed.
- Names and announcements: the default `FieldError` is a polite live region, a ScrollArea can be named and is a region while it overflows, the Kanban columns are named groups, the pager's two ellipsis buttons name their target page, a Badge dismiss button reads `Dismiss <text>`, and an unnamed icon-only Button or ResizableHandle fails to type-check. The webapp notifications list is a region named after its heading.
- Portext: the caller's `style` on the editor wins over the full page frame; a code block stays left to right on a right to left page; a remote image asks the browser to send no referrer in the viewer, the editor, and an inline snippet; an isolated snippet frame is lazy; copying twice in a row says "Copied" again for a screen reader.
- The navigation items own the gap before them, so a pointer between two links still hits one.

### Removed

- **Breaking (uilibs)**: `ThemeScript` and its `theme-script.tsx` (the shell applies the theme now), and the runtime `@tanstack/react-router` dependency of `uilibs`.
- Two dead `reset.css` rules (placeholder and search-field styles inside `:where()`, which never matched), and the `hitSize`, `minTarget`, and `measureControl` exports.

## [0.11.0] - 2026-12-04

Every text field is 16 px on touch screens so iOS no longer zooms on focus, the Portext caret stays above the on-screen keyboard in full page, and Storybook gets flatter Data Components and Rich Text Editor groups and a Performance panel.

### Added

- Storybook: a Performance panel (`@github-ui/storybook-addon-performance-panel`) shows frame timing, input latency, long tasks, layout shift, and React render times for the story on screen; toggle the addon panel with `A`.

### Changed

- Every text field (Input, Textarea, NumberField, OTPField, Autocomplete, Combobox, Command, InputPhone) uses 16 px text on a touch screen, so iOS Safari no longer zooms the page when one takes the focus. Desktop sizes do not change, and a Storybook check fails a story that renders a smaller field on touch.
- Storybook: the data grid stories sit flat in Data Components (`DataGrid Basics`, `DataGrid Columns`, and so on, beside `Data Grid` and `Table`), and the Rich Editor group is now Rich Text Editor. Story links with the old ids need the new ones.

### Fixed

- Portext: in full page the caret stays above the on-screen keyboard when the keyboard opens, so the line being typed is not covered. An editor inside an iframe follows the iframe's own viewport, so the host page decides how it pans.

## [0.10.0] - 2026-12-04

Portext gets a tap path to its context menu on touch screens and stops fighting the iOS long press, full page stays above the on-screen keyboard, and `uilibs` drops the `.component` file suffix and regroups its Storybook pages.

### Added

- Portext: a More actions button opens the context menu at the caret on a touch screen. It is the last group of the toolbar (full and minimal presets) and sits in the action bar of `compact`, so Move up, Move down, Duplicate, and Delete are one tap away. It is drawn only where there is no hover and is named by `labels.moreActions`.

### Changed

- `uilibs`: component files drop the `.component` suffix (`button.component.tsx` is now `button.tsx`), and unit tests live in a `_tests_` folder next to the code they cover. An import through a component folder's `index.ts` is unchanged; a deep import of a `*.component` file now names the new file.
- Storybook: the guide pages (Introduction, Components, Design System, and the rest) sit in a Documentation group that starts open, while every other group starts closed; the data grid and Table stories move to a Data Components group.
- Portext: the key hints in the context menu are hidden on a screen with no hover, where there is usually no keyboard.

### Fixed

- Portext: a long press in the text on iOS no longer shows the context menu over the native Copy and Paste callout, and the menu opens once on Android. The long press in the writing area belongs to the platform; the More actions button is the way in on touch.
- Portext: a wrapped toolbar line starts flush with the edge instead of a little indented.
- Portext: full page and zen stay above the on-screen keyboard where the browser reports a visual viewport (Safari on iOS, Chrome on Android), so the toolbar and the end of the text are not covered.

## [0.9.0] - 2026-12-03

Makes the Portext editor work on phones and tablets: its layout follows the width of the editor instead of the window, full page fits a small screen, and text and controls are sized for a finger.

### Changed

- Portext: `contentWidth` now defaults to `full` in the editor, in full page, and in zen. The text fills the editor unless you set `narrow` (44rem) or `wide` (64rem), which now apply the same way in all three.
- Portext: on a touch screen (a coarse pointer) the text and the fields are 16 px, so iOS no longer zooms the page when you tap in, and the toolbar buttons, view tabs, floating toolbar, link bubble, table bar, and Send are 36 px tall instead of 28 px. The task box has a 24 px square to press. The base `Input` also uses 16 px text for its `small` and `medium` sizes on a coarse pointer; the desktop sizes are unchanged.
- Portext: on a screen with no hover the block drag handle is not drawn and the gutter it stood in goes back to the text.

### Fixed

- Portext: the header and the toolbar follow the width of the editor, not the window. An editor in a card or a sidebar of a wide window no longer shows a text label and a three-row toolbar that stick out of its frame; it gets the one-row phone layout.
- Portext: the view tabs scroll sideways when they do not fit, so the last tab (Output) is no longer cut off or pushed past the frame.
- Portext: in full page on a tablet or a small laptop the toolbar buttons no longer sit under the zen and exit buttons, and on a phone the bar is one scrolling row instead of four wrapped rows.
- Portext: a table wider than the text scrolls inside its own box, so the paragraphs around it stay put. The box is a tab stop, so the keyboard can scroll it.
- Portext: a toolbar that scrolls sideways fades the next button out at the edge instead of cutting it in half, and the last button is whole when you scroll to the end. The full and zen buttons sit on a fill that fades in.

## [0.8.0] - 2026-12-03

Adds a configurable key for Portext zen mode and lets `Escape` leave zen and full page from inside a code block.

### Added

- Portext: a key for zen mode. `zenShortcut` takes a key in ProseMirror's notation, `Mod-Shift-Enter` by default (Command or Control, Shift, Enter): no browser binds it in the page, and it works from the text and from inside a code block. `false` turns it off, and the Zen mode button's tooltip shows the key.

### Fixed

- Portext: `Escape` leaves zen mode and full page from inside a code block or a snippet tab, as it does from the text. A code editor's own use of the key, collapsing a selection, still comes first.

## [0.7.0] - 2026-12-03

Adds writing options to Portext: a content width, code line numbers, and a zen mode, and calms the focus ring of the Output view.

### Added

- Portext: a width for the writing area. `contentWidth` is `narrow` (the default, about 70 characters a line), `wide`, or `full`. It sets the column of the Write and Preview views and of full page, centered; Source and Output stay full width.
- Portext: line numbers in code blocks. The `codeLineNumbers` feature (off by default in every preset) shows them in the editor's code blocks and snippet code, and `PortextViewer` takes a `codeLineNumbers` prop. The numbers are not part of the copied code.
- Portext: a zen mode (`features.zenMode`, on in `full`, with the props `zen`, `defaultZen`, and `onZenChange`). A toolbar button beside full page covers the page with the text alone: no tabs, toolbar, or footer. The floating toolbar, the menus, and every key keep working. A button at the top end or `Escape` leaves, back to where it was entered from.

### Changed

- Portext: the Output view no longer draws a thick ring around the whole panel when you click into the JSON. A thin neutral ring appears inside the panel only when the focus comes from the keyboard.

## [0.6.1] - 2026-12-03

Polishes the Portext menus: an evenly padded floating toolbar, a caret in the slash and mention search, one search header across menus, a language picker that opens on the current language, and proportional tooltip key caps.

### Fixed

- Portext: the floating format toolbar is evenly padded, and its text style button and the toolbar's Insert button are boxes with their glyph and chevron inside, as tall as the buttons beside them, where a square cut the two glyphs against its edges.
- Portext: the search header of the slash and mention menus shows a caret after the query (it blinks, and stays solid under reduced motion), and the hint only while nothing is typed. The slash menu, the mention menu, and the language picker share one header: the same height, type, glyph, inset, and divider.
- Portext: the language picker opens with the block's current language highlighted and in view (Plain text when it has none), so `Enter` keeps it and the arrows start from it; it opened with nothing highlighted, and the first arrow jumped to the top of the list. `Command` takes `selected` for a list that stands for a choice.
- Portext: the key caps in a toolbar tooltip are smaller than the name and sit on its line with an even gap.

## [0.6.0] - 2026-12-03

Adds a floating format toolbar and a full page writing mode to Portext, reshapes its context menu, and fixes the keyboard, focus, markdown, and performance problems an audit found.

### Added

- Portext: a floating format toolbar over a text selection (`features.floatingToolbar`, on in `full`). It takes no focus when it appears; `Alt + F10` moves the focus into it and `Escape` gives it back to the text.
- Portext: a full page writing mode (`features.fullPage`, with the props `fullPage`, `defaultFullPage`, and `onFullPageChange`). The editor covers the page where it stands, with the toolbar centered on top and a text column about 70 characters wide. The selection and the undo history stay, because nothing remounts.
- Portext's context menu gains Insert, a Format submenu, Copy as Markdown, and Paste as plain text (also `Mod + Shift + V`), and every row has an icon.
- `PortextEditor` takes a `ref` with `focus()`, so a host can put the cursor back after a send. `PortextViewer` takes the attributes of a `div` (`id`, `ref`, `aria-*`, `data-*`).
- Screen readers hear the slash and mention menus (how many options, and the highlighted one) and keyboard block moves (`Alt + Shift + ArrowUp` and `ArrowDown`).

### Changed

- Portext's code block, the viewer's code block, and the Output view share one frame: the language (or "Portable Text") at the start, the copy button at the end, and the code on the same edge. The Output view fills its panel.
- `uilibs/portext` no longer exports `slashPlugin`, and the label keys `dragHandle`, `snippetIsolatedHelp`, and `snippetInlineHelp` are gone. New labels name the new menus, the full page region, and the announcements.
- A snippet that runs in isolation is drawn on a light canvas in both themes, so HTML that sets no colors stays readable on a dark page.
- Headings follow the theme's type roles, and the style picker shows each style as it will look.

### Fixed

- A read-only editor can no longer be changed through the keys of an empty code block.
- Code in the viewer uses the same monospace font as the editor, so both line up.
- Moving between code blocks with the arrow keys keeps the focus, one press on a wrapped line no longer leaves the block, and clicking into a code block makes the toolbar follow it.
- In a compact editor, `Mod + Enter` sends from inside a code block, as the docs said.
- Duplicating a block of an unknown type no longer repeats its key; bold text with a space at its edge exports clean markdown; `Tab` at the deepest list level moves the focus out of the editor; a message that holds only a mention can be sent; a cleared editor reports `[]`.
- `PortextViewer` no longer reloads embeds when `labels` or `renderMention` is written inline.
- Long documents are fast: converting 9,000 blocks takes 38 ms (was 2.8 s), the footer counts a 3,000-block document in 0.12 ms per change (was 28 ms), and the source view converts after a short pause instead of on every key.
- Code inside a preformatted block no longer gets the inline code box; the drop cursor, the column resize handle, selected cells, and the table size grid stay visible in forced colors; the drag handle no longer fades under reduced motion.
- A label set to `undefined` keeps its default, and the paste hint names the key of the platform.

## [0.5.0] - 2026-12-03

Sets code in Reddit Mono, reorganizes the Storybook sidebar, centers the stories of compact components, and adds `just storybook-start`.

### Added

- `just storybook-start` serves the built Storybook (`apps/server/storybook`) on :6006.

### Changed

- Code is set in Reddit Mono, self-hosted from `@fontsource-variable/reddit-mono` (was JetBrains Mono from jsDelivr); the server document preloads the Allo and Reddit Mono faces, and `vixum` gains `Shell::preload_fonts`.
- The Storybook sidebar leads with Introduction, Components, Design Principle (was Principles), Design System, Styling, Theming, and Browser Support; Visualizations lists its chart stories flat (`BarChart Orientations`) with the Charts page first; Data Grid is now Table Data Grid with its Docs page and Playground first; Foundations lists its flat pages before the ones with subgroups.
- The stories of compact controls, overlays, and fixed-width components are centered on a canvas 20 to 48rem wide; stories that fill the width stay full width.
- Storybook's onboarding checklist and the unread dot on its settings button are hidden.

## [0.4.0] - 2026-12-03

Moves Storybook to version 11 with CSF 4 stories, Storybook's agent skills, and a headless CLI, adds Principles and Browser Support pages, reorders the Storybook sidebar, and updates every frontend dependency.

### Added

- Principles and Browser Support pages in Storybook.
- Storybook's official agent skills (`component-docs`, `write-stories`, `test-stories`, `ui-review`) in `.agents/skills/`, and `just storybook-tools` for the headless CLI (component docs and story tests without a dev server).

### Changed

- Every story is written in CSF 4 (`preview.meta()` and `meta.story()`), with type-checked addon parameters.
- Storybook 11 (was 10), with the story order in `main.ts`; `@storybook/addon-mcp` is removed in favor of the headless CLI.
- Every frontend dependency is at its latest release, including `@keyline-icons/react` 3, `@tanstack/react-hotkeys` 0.29, and pnpm 12.25.1.
- The Storybook sidebar starts with every group collapsed, in the order Base Components, Extra Components, Data Grid, Visualizations, Rich Editor, Foundations; the cross-component checks moved from Contracts to Foundations.

### Fixed

- The Accordion chevron no longer widens the page in WebKit, and the story console check ignores the browser's harmless ResizeObserver loop notice.

## [0.3.0] - 2026-12-02

Adds Portext, a Portable Text editor and viewer, a round of new components and Reshaped-style props, keyboard and screen reader support across the data grid, and the Allo font with a Design System page in Storybook. Several `uilibs` props are renamed.

### Added

- Portext, a rich text editor and viewer that stores Portable Text, with markdown conversion and paste, three presets (minimal, compact, full), source and preview views, tables, code blocks, images, embeds, callouts, snippets, and mentions.
- New components: Carousel, Stack, Container, Hidden, Image, Link, StepDots, BadgeAnchor, and ThemeScope (a dark, light, or inverted part of the page), plus the `useResponsiveValue` hook.
- Many Reshaped-style props: Button colors, `rounded`, `fullWidth`, icons, `raised`, `media`, and `inherit`; Badge sizes, icons, and dismiss; a `variant` on every text-entry control; sizes on Checkbox, Radio, and Switch; Alert `icon`, `inline`, and `bleed`; Tabs pills and `itemWidth`; Dialog sizes and a blurred overlay; Toaster positions, status tints, and a loading spinner.
- Data grid: keyboard column resizing, keyboard activation of clickable rows with Page Up and Page Down, and spoken drag and loading announcements.
- A categorical chart palette (`chart1` to `chart8`), chart descriptions for assistive technology, and a Charts docs page.
- A light theme for subtrees, `scrim` and `track` tokens, `radius.xxlarge`, and a `rebrand` script that moves the primary palette to a new hue.
- Motion: an animated theme switcher icon, a sliding tab indicator, animated checkbox, radio, and press feedback, and fades for avatars, images, and the command bar, all with reduced-motion branches.
- Storybook: controls on every component's Playground, a Design System page whose token tables are read from the token source, and Storybook served by the server on `/storybook` outside production.
- `DESIGN.md`, a summary of the look for designers and design tools.

### Changed

- **Breaking (`uilibs`)**: `tone` is now `color`; Button and Badge variants are `solid`, `faded`, `outline`, and `ghost`; Tabs and Toggle variants take the Reshaped names; size names are spelled out (`xsmall` to `xlarge`); `ProgressIndicator` is `StepDots`; the data grid moved to `uilibs/data-grid`.
- The sans font is Allo (`allo-font`), self-hosted, instead of Mona Sans from a CDN, and the Storybook manager and docs use the same fonts as the components.
- Breakpoints are mobile-first `min-width` tokens, layouts use logical properties so right-to-left text mirrors them, and stacking layers and loop durations are named tokens.
- Disabled controls use the disabled color tokens instead of opacity, and disabled wins over invalid.
- The admin sidebar toggles with Mod+/ instead of Mod+B, and the admin announcement bar stays pinned while the page scrolls.
- The production StyleX stylesheet is minified.
- The workspace license is `MIT OR Apache-2.0`, matching the license files.

### Fixed

- Chart series and control borders reach 3:1 on neutral surfaces, and the keyboard-highlighted option or menu item is visible.
- Focus rings on tabs, drag handles, file upload, calendar days, and a focused data grid; 24px targets for steppers, small tabs, and badge dismiss.
- Accessible names and announcements: field errors linked to their input, data grid tables, rows, columns, and page buttons named, loader text announced, and alerts announced on opt-in.
- Tall dialogs, alert dialogs, and sheets scroll in short windows; the Calendar sizes to its content; a controlled or auto-resizing Textarea keeps its size.
- Right-to-left: `:dir()` survives the CSS build, so the calendar, data grid dividers, resize handles, and chevrons mirror with `dir`.
- Data grid fixes for pinned columns, draggable rows and columns, resizing, ids, and focus while loading; Combobox anchoring and tab stops; range sliders render on the server; FileUpload runs drop handlers once.
- Arabic text uses an Arabic face; Storybook and the SPA's unhashed public files are served with `no-cache`.
- Portext passes in Firefox and WebKit.

## [0.2.0] - 2026-11-22

### Added

- Admin command bar (Cmd/Ctrl+K) with rebindable keyboard shortcuts, a shortcuts cheat sheet, and go-to sequences (`G` then `O`/`U`/`N`/`S`).
- Notifications popover with quick actions in the customer header and the admin sidebar and top bar, backed by one shared store.
- Admin sidebar: remembers its collapsed state, folds to the icon rail on settings pages, and keeps keyboard focus on a single toggle.
- English and Indonesian interface (Paraglide). Switching language re-renders in place, so typed input, open menus, and focus survive. Dates, relative times, and numbers follow the language (`Intl`).
- Skip-to-content link, visible labels on every form field, and a named, focusable region around scrollable tables.
- Kanban and Sortable announce drag moves to screen readers by item name, in the language given through `labels`.
- Button and menu items take `tone='critical'`; Pagination, Breadcrumb, InputPassword, Spinner, Command, Combobox chips, and close buttons take a single `labels` object.
- E2E sweep: every route at 390px and 1440px, light and dark, must have no axe violation and no horizontal overflow.
- Announcement bar, and the React Compiler build for the web app.

### Changed

- **Breaking (`uilibs`)**: `variant='destructive'` is now `tone='critical'`; the string props `text`, `label`, `title`, `showAriaLabel`, `hideAriaLabel`, and `removeLabel` are replaced by `labels`.
- Settings pages are grouped (Authentication, Federation, Security, System); two-factor lives at `/two-factor`; device codes accept letters and digits.
- Schemas are grouped by domain, and sample data lives in `app/fixtures`. Loan dates, notification times, and counts are ISO values and numbers.
- Shared layout constants, `PageTitle`, and a shared focus-ring style replace copied styles.

### Fixed

- Disabled Checkbox, Switch, and Radio looked enabled.
- The one-time code overflowed 390px screens on `/two-factor` and `/device`.
- Wide tables could not be scrolled with the keyboard.
- Account and search buttons now contain their visible text in their accessible name; the 404 page has an `h1`; the settings picker sits in a landmark.
- Forced-colors and reduced-motion support for Slider, Switch, Progress, Meter, Tabs, Resizable, Spinner, and Skeleton; the slider thumb now shows keyboard focus; the global rule that hid focus outlines on touch devices is gone.
- Placeholder copy no longer shows in the interface.

[Unreleased]: https://github.com/riipandi/saka/compare/v0.17.0...HEAD
[0.17.0]: https://github.com/riipandi/saka/compare/v0.16.0...v0.17.0
[0.16.0]: https://github.com/riipandi/saka/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/riipandi/saka/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/riipandi/saka/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/riipandi/saka/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/riipandi/saka/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/riipandi/saka/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/riipandi/saka/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/riipandi/saka/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/riipandi/saka/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/riipandi/saka/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/riipandi/saka/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/riipandi/saka/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/riipandi/saka/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/riipandi/saka/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/riipandi/saka/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/riipandi/saka/compare/v0.1.0...v0.2.0

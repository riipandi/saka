---
status: done
created: 2026-12-03T15:05:00+07:00
updated: 2026-12-03T17:11:30+07:00
phases:
    - id: 1
      title: Content width option
      status: committed
      note: "commit 44034f53. `contentWidth` (`PortextContentWidth`) caps the editable and a column inside the Preview at 44rem, 64rem, or none, centered; the cap includes the padding so Write and Preview text line up. Full page keeps 704 px by default, since its column now reads the same prop. The drag handle reads the column's inline start (`handleAt(top, inline)`), so it stays on the text, not the frame edge (not in the plan; a centered column would have left it far away). `compact` takes the column too (no special case). Stories `ContentWidths` (1200 px desktop) and `ContentWidthsPhone`; captures in /tmp/portext-writing/p1-*."
    - id: 2
      title: Code block line numbers option
      status: committed
      note: "commit 5d1718d0. Feature `codeLineNumbers` (off in every preset) reaches the node views through the env store; `useCodeMirror` takes `lineNumbers` and reconfigures a gutter compartment. The editor's Preview view passes the feature to `PortextViewer`. The feature is kept out of the plugin key in `use-portext-view.ts`: a new plugin set redraws every node view, which dropped the code editor's selection on a toggle (the story proves the selection survives). The viewer gutter is an `aria-hidden`, unselectable span in a flex `<pre>` that scrolls with the code (not sticky: a sticky gutter would need the padding reworked, and this is read only code). Editor and Output gutters share `codeTheme`: numbers end one `unit.x4` before the code and start on the frame inset. Stories `CodeLineNumbers` (nodes: editor, snippet, viewer, toggle; viewer: gutter geometry) and the viewer Playground control; captures /tmp/portext-writing/p2-*."
    - id: 3
      title: Calmer Output view focus indicator
      status: committed
      note: "commit 79b98920. The Output frame sets `data-input` (`keyboard` by default, `pointer` after a pointerdown, `keyboard` after a key or when the focus leaves the frame) and `outputStyles.frame` draws the ring only for `keyboard`. The default is keyboard because the Tab that moves focus in is a keydown on the element it leaves. The ring is `stroke.ring2` inset in `colors.borderControl` (token first choice kept). Contrast on `backgroundNeutral`, from the resolved oklch lightness (an achromatic color has Y = L^3): light 0.58 on 0.94 = 3.59:1, dark 0.64 on 0.32 = 3.77:1; both clear 3:1. A key while the focus is on the copy button also shows the ring (focus-within), as it did before. Story `OutputFocus`; captures /tmp/portext-writing/p3-*."

    - id: 4
      title: Zen mode
      status: committed
      note: "commit a3450b70. `zen`, `defaultZen`, `onZenChange`, feature `zenMode` (`full` on), labels `zenEnter`, `zenExit`, `zenRegion`, a Zen mode toolbar button beside full page (icon `Focus`), exit button `X`. Zen is a flag on top of full page: `fullPage` in the component is now the layout (`fullPageOn || zen`) and zen writes neither the full page nor the view state, so leaving returns where it came from. Zen forces the Write view while it lasts. The Escape handler exits zen first. Decisions taken beyond the plan are D7 to D9. Tests: stories `Zen`, `ZenOpen`, `ZenKeyboard`, `ZenControlled`, `ZenReadOnly` and `react/zen-mode.test.tsx` (lock, cleanup, shared count, same view, return state). The story test cannot Tab to the exit button, because user-event's Tab also stops on the links inside the text; it reads the tab order from the page and focuses the button. Cross-browser `just test-ui` after this phase: Chromium and Firefox 2595 of 2595; WebKit passes in the portext files when they run alone, but the full run times out (30 s) in about twenty unrelated stories and, in the portext folder, two different stories fail on each parallel run (`Language Picker Enter`, `Output Focus` with a 3 px overflow once, `Image Upload`): load flakes, each green on a re-run. Captures /tmp/portext-writing/p4-*."

    - id: 5
      title: Docs sync, ledger close, handover
      status: done
      note: "commit a00d1446. `portext.mdx` and `portext-viewer.mdx` were synced in phases 1 to 4 with their code; this phase added `CHANGELOG.md` `[Unreleased]`, the `frontend.md` writing options trap, two `architecture.md` records (Output focus modality, zen over full page; the full page record now says the column follows `contentWidth`), `handover-00021`, and moved `handover-00020` to the archive. The plan archives in phase 6 after the ship."
    - id: 6
      title: Final validation and ship
      status: done
      note: "Branch needed no rebase (main had not moved). Gates before the push: lint, format, `tsc -p .` in uilibs (which is not the package's `typecheck` script: that one reported 26 errors outside portext, fixed in v0.8.0), `check-ui-docs`, `storybook:build`, `check:docs:render` (85 of 85 docs). PR #32 merged as 811d164f after CI passed, WebKit light and dark included, so the local WebKit failures were load flakes. Released as v0.7.0 through `release/v0.7.0`; this plan archives in that release commit."
---

# Add Portext writing options — content width, code line numbers, a calmer Output focus, and zen mode

## Objective

The owner asked (2026-12-03) for four improvements to `PortextEditor`: a way to set the width of the writing area (narrow by default, wide, full), a zen mode, an Output view whose focus indicator does not draw a heavy ring around the whole panel, and a way to show or hide line numbers in code blocks. After this plan each lands with a public prop or feature, stories, docs, and tests, and ships as a minor release. The plan stays inside `packages/uilibs/src/portext`; the viewer gains only what keeps it consistent with the editor (code line numbers).

## Current state (verified in the tree, 2026-12-03)

- **Width** — the Write surface fills the editor box; only full page mode has a column, `fullPageMeasure = calc(${container.xxlarge} * 1.375)` (44rem) in `react/portext-editor.stylex.ts:18,169-172`. No prop sets it.
- **Line numbers** — the Output view has `lineNumbers()` and `foldGutter()` (`react/output-view.tsx:18`); the code block (`react/node-views/code-block-view.tsx`) and the viewer's code (`react/portext-viewer.component.tsx:299`, a `<pre>` of `highlightCode` tokens) show none and have no option.
- **Output focus** — `codeStyles.frame` draws `:focus-within` as a `stroke.ring2` ring in `colors.foregroundPrimary` (`react/node-views/node-views.stylex.ts:38-42`); the Output frame sits flush with an inset offset (`:262`), so a click in the read-only JSON draws a thick primary border around the whole panel (owner's screenshot).
- **No zen mode** — full page mode (`fullPage` props, feature `fullPage`) restyles in place with the toolbar, tabs, and stats still shown.

## Decisions

The owner asked for the recommended pick without a confirmation round (2026-12-03); each is recorded here.

- **D1 (2026-12-03): `contentWidth?: 'narrow' | 'wide' | 'full'` on `PortextEditor`, default `'narrow'`.** `narrow` is the 44rem measure full page already uses (about 70 characters at `body1`), `wide` is `calc(${container.xxlarge} * 2)` (64rem), `full` has no cap. The column is centered and applies to the Write and Preview surfaces and to the full page and zen column; Source and Output stay full width, because code and JSON read better wide. Cost: an editor in a wide card now centers a 44rem column by default. Rejected: default `full` — the owner named `narrow` as the default. Rejected: a free CSS length — a token-based set of three keeps the look consistent and avoids literal values. Rejected: the prop on `PortextViewer` too — the host places the viewer and owns its width.
- **D2 (2026-12-03): line numbers are the feature `codeLineNumbers` (default off in every preset) on the editor and the prop `codeLineNumbers?: boolean` (default false) on the viewer.** The editor's code block reconfigures `lineNumbers()` through a compartment, the snippet code tabs follow it, and the viewer draws an `aria-hidden` gutter so copy and screen readers get only the code. The Output view keeps its numbers. Rejected: a per-block attribute stored in Portable Text — display is the host's choice, and it would add a schema field every reader must understand. Rejected: a toggle in each block's strip — state no one stores, and the strip stays two controls.
- **D3 (2026-12-03): the Output view draws no ring around its panel; a keyboard focus shows a `stroke.ring2` inset ring in a neutral token whose contrast on `backgroundNeutral` measures at least 3:1 in both themes (`colors.borderControl` first; phase 3 measures it and records the numbers).** Pointer focus (a click to select JSON) draws nothing, because the read-only text gets a caret and selection of its own. The modality comes from the last input event (`pointerdown` versus `keydown`) recorded on the frame, since `:focus-visible` matches every focus of a `contenteditable`. The code block and snippet keep their ring, because they are editable and sit inside prose where the ring marks the active block. Rejected: drop the indicator entirely — WCAG 2.4.7 needs a visible keyboard focus. Rejected: keep the primary ring and thin it — the owner's complaint is the ring on the whole panel, not its width.
- **D4 (2026-12-03): zen mode is full page with every chrome hidden.** New props `zen`, `defaultZen`, `onZenChange` and feature `zenMode` (`full`: on; `minimal`, `compact`: off). In zen the tabs, the top toolbar, the stats footer, and the drag handle are hidden; the floating format toolbar, the slash and mention menus, the context menu, and every key keep working; the column follows `contentWidth`. A small exit button sits at the top inline end, shown on pointer movement near the top and on keyboard focus (Tab from the text reaches it), faded otherwise; `Escape` exits when no popup answers it first. Leaving zen returns to the state before it (inline or full page). Entered from a toolbar button beside full page; no new shortcut (the obvious chords are taken by redo and browser keys). The page scroll lock and the in-place restyle are full page's, so the view, selection, and history survive. Rejected: dim every block but the current one (focus mode) — faded text fails contrast for anyone reading back, and it can come later as its own option. Rejected: a separate overlay — it would remount the view, as full page's D20 in `architecture.md` already records.
- **D5 (2026-12-03): new public items end their doc comment with `Since v0.7.0.`** These are features, so the release is the next minor.
- **D6 (2026-12-03): no new tokens.** Widths are `calc` on `container.xxlarge`; the zen exit button fades with `duration` tokens and has a reduced-motion branch.
- **D7 (2026-12-03): the zen exit button is drawn whenever there is no hover (`@media (hover: none)`) and whenever it has the focus (`:focus`, not `:focus-visible`).** The plan showed it only on pointer movement near the top and on keyboard focus; a touch screen has neither a hover nor a keyboard, so it could not leave. `:focus` rather than `:focus-visible` because a synthetic or pointer focus would otherwise leave a focused button invisible. Rejected: a tap-to-reveal timer, which is more state for the same result.
- **D8 (2026-12-03): zen shows the Write view whatever view the editor is in, and leaving restores that view.** Controlled `zen` can be set while Preview, Source, or Output is in front, and zen hides the tabs, so any other view would be a dead end. The view state is untouched; only the derived view changes. Rejected: calling `onViewChange` on enter, which would make a host store a view the user never chose.
- **D9 (2026-12-03): the zen button sits in the toolbar's end group with full page, so `fullPageBar` reserves `unit.x16` on each side (was `unit.x12`) for the two buttons.** No token changes.

## Shape and enforcement points

| What | Where | The record |
| --- | --- | --- |
| `contentWidth`, `codeLineNumbers` (editor feature, viewer prop), `zen` props and feature `zenMode`, the Output focus rule | `react/portext.mdx`, `react/portext-viewer.mdx` | Props, Features table, Accessibility (zen exit, Output focus), Caveats |
| User-visible changes | `CHANGELOG.md` `[Unreleased]` | Added and Changed |
| Rules for the next agent | `.agents/docs/frontend.md`, portext part | the width set, the zen chrome rule |
| D3, D4 reasoning | `architecture.md` portext records | why keyboard-only Output focus; zen on top of full page |

## Execution rules

- **Branch: `feat/portext-writing-options`.** One commit per phase with the message below; the owner approved running every phase in order and shipping at the end (2026-12-03).
- **Phase work goes to the `executor` agent;** the main thread reviews captures after phases 1, 3, and 4.
- **No new dependency, no token edit.** Comments state reasons, never decision IDs or plan phases.
- **Every behavior has a failing-first test** (story `play` or a browser test); every story passes axe in light and dark and the 390 px gate.
- **E2E n/a:** no webapp route renders Portext.

## Phases

1. **Content width option** — the prop, the three widths, the centered column on Write, Preview, full page; full page's own measure becomes `narrow`. Stories `ContentWidths` (an `Axis` of the three at desktop) and Playground control. Validation: `play` measures the column at each width at 1440 px (44rem, 64rem, the box) and that Source and Output stay full width; at 390 px every width fits without overflow; `just check-ui-docs` clean. _Commit: `feat(uilibs): add the portext content width option`._
2. **Code block line numbers option** — feature `codeLineNumbers`, the compartment in the code block and snippet code tabs, the viewer prop and gutter, gutter styles aligned with the frame inset. Validation: stories `CodeLineNumbers` (editor and viewer) assert numbers show when on and are absent when off, the viewer gutter is `aria-hidden` and the copy button copies only code; toggling the feature at runtime keeps the code block's text and selection. _Commit: `feat(uilibs): add the portext code line numbers option`._
3. **Calmer Output view focus indicator** — the modality record and the inset keyboard ring of D3; measure and record the ring's contrast in light and dark. Validation: `play` clicks into the Output text and asserts no outline on the frame; Tabs into it and asserts the inset ring; the contrast numbers in the phase note. _Commit: `fix(uilibs): show the portext output focus only for the keyboard`._
4. **Zen mode** — the props, feature, toolbar button, hidden chrome, exit button, `Escape`, return to the previous state. Validation: stories `Zen`, `ZenKeyboard`, `ZenControlled` assert tabs, toolbar, stats, drag handle hidden; floating toolbar and slash menu work; Tab reaches the exit button; `Escape` exits to the prior state (inline and full page); selection and undo survive; reduced-motion rule for the exit fade; a browser test in `react/zen-mode.test.tsx` for the scroll lock and unmount cleanup; captures at 390, 768, 1440 in light and dark. _Commit: `feat(uilibs): add the portext zen mode`._
5. **Docs sync, ledger close, handover** — `portext.mdx`, `portext-viewer.mdx`, `CHANGELOG.md`, `frontend.md`, `architecture.md`; plan to `done` after ship and archived; `index.md`; `handover-00021-portext-writing-options.md`, which archives `handover-00020`. Validation: `just check-ui-docs`; `storybook:build` then `check:docs:render`; `just format-check`. _Commit: `docs: record the portext writing options`._
6. **Final validation and ship** — the matrix below, then the `ship` skill: rebase, gates, push, PR, CI, merge, release `0.7.0`, and delete stale branches. _Commit: the release commit of `ship`._

## Test matrix

| What | How | Green |
| --- | --- | --- |
| Types | `pnpm --filter uilibs typecheck` | 0 errors under `src/portext` (`issue-00013` holds the rest) |
| Lint, format | `pnpm lint`, `just format-check` | clean |
| Unit and browser | `pnpm --filter uilibs exec vitest run --project unit src/portext` | all pass |
| Stories | `just test-ui` in Chromium, Firefox, WebKit | no new failure or skip |
| Docs | `just check-ui-docs`, `check:docs:render` | clean |
| Visual | captures at 390, 768, 1440 px, light and dark | width, line numbers, Output focus, zen recorded |
| E2E | — | n/a: no webapp route renders Portext |

## Explicitly out of scope

- **Focus mode that dims other blocks** — D4; a separate option if asked.
- **A per-block line number attribute** — D2.
- **The 26 type errors outside portext** — `issue-00013`.

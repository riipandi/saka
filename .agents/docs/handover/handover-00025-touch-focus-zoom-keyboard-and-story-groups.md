---
status: done
created: 2026-12-04T02:33:00+07:00
plan: plan-00022-touch-focus-zoom-keyboard-and-story-groups
---

# Handover: focus zoom gate, keyboard caret, flat story groups built and device checked, ship pending

## What this session did

Plan 00022 ran phases 1 to 5 on the local branch `fix/touch-focus-zoom-and-story-groups`, not pushed. Phase 1 added a story gate for the iOS focus zoom (`focusZoomOffenders` in `src/contracts/focus-zoom.ts`, `assertNoFocusZoom` in `.storybook/preview.tsx`, opt-out `parameters: { focusZoom: 'allowed' }`); it flagged 134 stories, and every field that takes typed text now holds 16 px under `(pointer: coarse)` (`inputSizes` moved to `src/styles/control.stylex.ts`). Phase 2 made the caret follow the keyboard in full page (`useVisualViewport` takes `onResize`, Portext dispatches `tr.scrollIntoView()` when the height shrank and the editor has focus). Phase 3 flattened Data Components (`Data Grid`, `DataGrid <name>`, `Table`) and renamed Rich Editor to Rich Text Editor, ids and links following. The owner approved one extra commit, the Storybook performance panel. Phase 4 was the owner's iPhone 16 (iOS 27, Safari) run: every line passed, with one platform caveat. The decisions (D1 to D5) are in the plan, the record in `architecture.md` ("Every text field holds 16 px on touch, the caret follows the keyboard, and the story groups are flat").

The ledger moved: `issue-00014` is resolved (all four items) and archived, `handover-00024` went to `archive/`, `CHANGELOG.md` `[Unreleased]` lists Added (performance panel), Changed (16 px on touch, story groups), and Fixed (the caret above the keyboard). The plan stays `in-progress`; it archives in the release commit.

## Commits (this slice)

- `84caf9e4` fix(uilibs): keep every text field at 16 px on touch screens.
- `8a4f2df8` fix(uilibs): keep the portext caret above the on-screen keyboard.
- `028616a1` refactor(uilibs): flatten the data grid stories and rename the rich text editor group.
- `bd1c9aff` chore(uilibs): add the storybook performance panel (owner-approved dependency).
- The commit titled `docs: close the touch device checks and the story group rename` (this handover's own; hash in `git log`). Phase 4 changed no code.

## What stayed open / the trap

- Phase 6 (final validation and the minor release, v0.11.0, through the `ship` skill) is pending; it archives plan 00022. The new doc comments already say `Since v0.11.0`.
- An editor inside an iframe follows that iframe's `visualViewport`. In the Storybook manager every story is an iframe, so with the keyboard up iOS pans the whole manager page and the full page toolbar leaves the screen while the caret stays visible; opened as `/iframe.html?id=rich-text-editor-editor--full-page-open&viewMode=story` the toolbar stays put. That is not a bug in the hook: it is documented as a caveat (`portext.mdx`, `frontend.md`), and a future report of "toolbar scrolls away on iPhone" should first ask whether the editor sits in an iframe.
- `just storybook` listens on `127.0.0.1` only. An iPhone needs `pnpm --filter uilibs storybook --host <lan-ip>` (`CONTRIBUTING.md`); the plan first said the recipe prints a network address, which it does not.
- The gate reads the stylesheet's `(pointer: coarse)` rules, not a touch engine. A field that inherits its size takes it from its parent, so the rule goes on the parent; a part's own `fontSize` can hide a wrapper's coarse rule (Command's search input did). Real touch emulation (Playwright `hasTouch` and `isMobile`) is the way to read the true computed size.
- Story ids changed (`data-components-datagrid-…`, `rich-text-editor-…`); an external bookmark breaks, and the release notes say so.

## Next steps

- Phase 6 through `ship`: `just test-ui`, `just typecheck`, `pnpm lint`, `just format-check`, `just check-ui-docs`, PR, CI, merge, the minor release, and archiving plan 00022.

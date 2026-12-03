---
status: done
created: 2026-12-03T17:28:31+07:00
updated: 2026-12-03T18:07:07+07:00
phases:
    - id: 1
      title: Configurable zen mode shortcut
      status: done
      note: "`zenShortcut` is a native keydown listener on the frame (React never bubbles a portaled CodeMirror key to it, and ProseMirror prevents every Enter, so `defaultPrevented` is no guard); live-checked in Chromium with Meta on macOS and Control under a Win32 platform, text and code block, light and dark; unit 1049, stories 929 green. Commit 3b8b7cc0."
    - id: 2
      title: uilibs typecheck back to green
      status: done
      note: "Required props are passed from `args` in the 18 story renders, callbacks got their library types (`Subscribe` is a union, dnd-kit's `DndContext` does not contextually type), and the flag mock spreads `title` because the flags' props type dropped it; `pnpm --filter uilibs typecheck` and `just typecheck` exit 0. Commit a4a3e52f."
    - id: 3
      title: One reduced-motion stylesheet reader
      status: done
      note: "`mediaRules` already did what the walks did (every rule under a query that matches the element), so it was not extended; the toast, theme-switcher, and data-grid rows stories call it, and so does a fourth identical copy in `tabs.stories.tsx`, which the grep criterion caught; `just test-ui` 271 files, 2609 tests green."
    - id: 3b
      title: Escape from a code block and debug class names with spaces
      status: done
      note: "Escape from a code block, a snippet tab, and a selection inside one failed first (3 of 3 new tests red), then passed once `Escape` moved into the frame's native listener with `defaultPrevented` as the guard (unit 9 of 9, portext 932 green); the fill preview threw `InvalidCharacterError` only under `NODE_ENV=development` (StyleX dev class names hold several tokens), reproduced with that variable, then fixed by splitting the name into tokens (unit test red before, 95 of 95 green after)."
    - id: 4
      title: Ledger triage, docs sync, handover
      status: done
      note: "issue-00013 resolved and archived; issue-00011 walk and CI items resolved (the `Checks` job is green on PRs #30 to #32; #28 and #29 reported no `Checks` run), 3 resolved and 2 considering left; issue-00012 and issue-00001 untouched; the false \"0 errors\" claim corrected in the archived plan-00018 phase 6 note (handover-00021 never said it); CHANGELOG Added and Fixed (Escape from a code editor); handover-00022."

    - id: 5
      title: Final validation and ship
      status: done
      note: "Main had not moved, so no rebase. Gates before the push: `just test-ui` Chromium 271 files and 2613 tests, `just typecheck` 0, `pnpm lint`, `just format-check`, `storybook:build`, `check:docs:render` 85 of 85. PR #34 merged as f101c241 after CI passed (Checks, unit, storybook light and dark, WebKit light and dark). Released as v0.8.0 through `release/v0.8.0`; this plan archives in that release commit. The PR #32 body's typecheck claim was corrected with `gh pr edit`."
---

# Add a configurable zen mode shortcut and clear the open uilibs leftovers

## Objective

The owner asked (2026-12-03) for a keyboard shortcut for Portext zen mode that a host can configure, with a default that is safe in browsers, and for the fixes and improvements the open issues need. After this plan zen mode has a shortcut prop with a documented default, `pnpm --filter uilibs typecheck` is green (issue-00013), the reduced-motion stylesheet walk has one reader (issue-00011), every open issue item is either resolved with evidence or kept with a trigger, and the work ships as a minor release.

## Current state (verified in the tree, 2026-12-03)

- Zen mode (v0.7.0) has no key of its own. Keys live in `packages/uilibs/src/portext/core/keymap.ts:46-96` (`portextBindings`), a ProseMirror keymap on the text. `Escape` leaves zen through the editor frame's keydown handler (`react/portext-editor.component.tsx:1036-1045`). Toolbar tooltips show key caps through `react/toolbar/tips.tsx`.
- `pnpm --filter uilibs typecheck` exits 2 with 26 errors in 14 files: 18 are stories missing a required prop that `args` supply (meter, otp-field, progress, aspect-ratio, badge-anchor, file-upload, image, step-dots, theme-scope), 7 are implicit-`any` callback parameters (`data-grid-column.tsx:570`, `data-grid-table-body.tsx:641`, `data-grid-table-dnd.tsx:383,929,934,941`, `input-phone.component.tsx:267`), and 1 is a prop type mismatch (`data-grid/stories/_mocks.tsx:179`). The v0.7.0 PR and plan-00018's phase 6 note said "uilibs typecheck 0 errors"; that ran `tsc -p .` in the package, which is not the package's `typecheck` script, so the claim was wrong.
- `src/contracts/motion.ts:4` exports `mediaRules(element, query)`; `base/toast/toast.stories.tsx:325-340`, `theme/theme-switcher.stories.tsx:20-35`, and `data-grid/stories/data-grid-rows.stories.tsx:1172-1187` each keep their own walk over `document.styleSheets`.
- `uilibs.yml`'s `Checks` job (Chromium install, `check:docs:render`) has run green on GitHub on PRs #28 to #32 (issue-00011 "CI edits unproven" item).
- Tag `v0.6.0` points at the release branch commit `8bc99480`, not the merge commit `b90a481e` (identical trees). Its release is immutable (`gh release view v0.6.0 --json isImmutable` is `true`), so GitHub refuses to delete or move the tag (`GH013: Cannot delete this tag`, retried 2026-12-03).

## Decisions

- **D1 (2026-12-03): the zen shortcut is a prop, `zenShortcut?: string | false`, in ProseMirror key notation, default `'Mod-Shift-Enter'`.** `false` turns the key off. The key toggles zen (enter and leave); `Escape` still leaves. It works only where zen does (`features.zenMode`, not disabled), from anywhere inside the editor frame, including a code block's CodeMirror editor, so it is handled on the frame's keydown with `prosemirror-keymap`'s key matching (already a dependency), not in the text keymap alone. The zen toolbar button's tooltip shows the configured key caps; none when `false`. Why `Mod-Shift-Enter`: no browser binds it in page content on Chrome, Edge, Firefox, or Safari on macOS, Windows, or Linux; it uses neither `Ctrl+Alt` (AltGr on many European layouts types a character) nor `Option` letters (macOS types a character), nor a function key (F11 is browser full screen). Its kin `Mod-Enter` is the compact preset's send, and the compact preset has no zen. Rejected: `Mod-Shift-F` (Chrome on macOS: always show toolbar in full screen), `Mod-Shift-Z` (redo), `Mod-Alt-Z` (AltGr), `F11` (browser full screen), a generic `shortcuts` map for every command (no host asked; the prop can widen later). Cost: one prop and one label-free tooltip change.
- **D2 (2026-12-03): no full page shortcut.** Only zen was asked for; full page keeps its button and `Escape`.
- **D3 (2026-12-03): story type errors are fixed in the stories, not by loosening component types.** Each story whose `render` or JSX omits a required prop passes it from `args` or gives it a value; required props stay required. Implicit-`any` parameters get their real types from the library signatures. No `@ts-expect-error`, no `any`.
- **D4 (2026-12-03): the three stylesheet walks become `mediaRules` calls.** If a walk needs something `mediaRules` does not give (all rules under a query, not one element's), `mediaRules` gains that in `contracts/motion.ts` once and the three stories use it.
- **D5 (2026-12-03): issue items without a fix stay `considering` with their trigger.** The Kanban WebKit flake, the position stories' 390 px gate, the wrapped toolbar separator, and the 30 s test timeout have triggers that have not fired; forcing a fix without the trigger risks the layout loop or test churn their notes describe. The domain module location (issue-00001) is the owner's call and stays considering. The CI edits item resolves with the PR #28 to #32 runs as evidence.
- **D6 (2026-12-03): the `v0.6.0` tag stays where it is.** The release is immutable; moving the tag would mean deleting a published release, and the trees are identical, so a checkout of either commit gives the same code. Recorded in the handover; no action.
- **D7 (2026-12-03): new items get `Since v0.8.0.`** The shortcut is an addition, so the release is minor.
- **D8 (2026-12-03): `Escape` leaves zen, then full page, from a code block or a snippet tab as from the text, and CodeMirror's own use of the key wins.** The leave handler was the frame's React `onKeyDown`, which never sees a portaled CodeMirror key, so it joins the zen key's native listener on the frame. `defaultPrevented` is the guard (an `Escape` that collapses a code editor's selection, a menu, or the floating toolbar answers first); the zen key keeps its own check because ProseMirror prevents every Enter. Rejected: a second capture-phase listener (it would run before CodeMirror and take its `Escape`), and a CodeMirror keymap entry per editor (two more places that must agree on what leaving means).
- **D9 (2026-12-03): the fill preview splits a StyleX class name into tokens at the use site.** `stylex.props(...).className` holds several space-separated classes in development (`enableDevClassNames`) and an empty string for a style with no rules; `classList.add` and `remove` take one token each. Fixed in `data-grid-cell-ops.ts`, where the string meets the DOM, not in `data-grid.stylex.ts`, whose exports stay what `stylex.props` returns (the outline's `className = ...` assignment takes the string as is).

## Execution rules

- **Branch: `feat/portext-zen-shortcut-and-leftovers`.** One commit per phase with the message below; the owner approved running every phase and shipping (2026-12-03).
- **Phase work goes to the `executor` agent.** No new dependency, no token edit. Comments state reasons, never decision IDs or plan phases.
- **Every behavior has a failing-first test**; every story passes axe in light and dark and the 390 px gate.
- **E2E n/a:** no webapp route renders Portext, and phases 2 and 3 change types and test code only.

## Phases

1. **Configurable zen mode shortcut.** `zenShortcut` prop per D1 with a `Since v0.8.0.` doc comment; the toolbar tooltip key caps; stories (default key enters and leaves, from text and from a code block; a custom key; `false` does nothing) and a browser test; `portext.mdx` props and keyboard table. Validation: portext stories light and dark green, `pnpm --filter uilibs exec vitest run --project unit` green, `pnpm lint`. Commit: `feat(uilibs): add a configurable portext zen mode shortcut`.
2. **uilibs typecheck back to green.** Fix the 26 errors per D3. Validation: `pnpm --filter uilibs typecheck` exits 0; `just typecheck` exits 0; the touched story files pass `npx storybook tools test run <files>`. Commit: `fix(uilibs): clear the typecheck errors in stories and callbacks`.
3. **One reduced-motion stylesheet reader.** Per D4. Validation: the three story files pass in light and dark; `grep -rn "instanceof CSSMediaRule" packages/uilibs/src --include=*.stories.tsx` is empty. Commit: `refactor(uilibs): read reduced-motion rules through one helper`.
3b. **Two follow-ups.** Per D8 and D9, each with a test that fails first: `Escape` from a code block, a snippet tab, and a selection inside one; the fill preview with a multi-token class name. Validation: `pnpm --filter uilibs exec vitest run --project unit` on both files, `vitest run src/portext`, and the "Spreadsheet fill" story under `NODE_ENV=development`. Commit: `fix(uilibs): handle escape from a code block and debug class names with spaces`.
4. **Ledger triage, docs sync, handover.** issue-00013 resolved (archive), issue-00011 items per D5 (mediaRules and CI items resolved), issue-00012 and issue-00001 unchanged; correct the "0 errors" claim in the archived plan-00018 phase 6 note and handover-00021; `CHANGELOG.md` `[Unreleased]` Added (zen shortcut) and Fixed (typecheck if user visible: no, so none); `frontend.md` if a trap was found; handover-00022; index rows. Validation: `just format-check`, `just check-ui-docs`, `grep -c '^- status'` matches each `count`. Commit: `docs: record the zen shortcut and the leftovers triage`.
5. **Final validation and ship.** `just typecheck`, `pnpm lint`, `just test-ui` (Chromium; Firefox and WebKit through CI), `storybook:build` and `check:docs:render`; ship skill: PR, CI, merge, release v0.8.0, tag on the merged main, delete stale branches; archive this plan in the release commit.

## Test matrix

| Area | Check |
| --- | --- |
| Zen shortcut | Story play: default key enters and leaves zen from text and from a code block; custom key; `false`; tooltip key caps; axe light and dark; 390 px |
| Types | `pnpm --filter uilibs typecheck`, `just typecheck` exit 0 |
| Motion helper | toast, theme-switcher, data-grid rows stories light and dark |
| Cross browser | CI Chromium, Firefox, WebKit |
| E2E | n/a (no route renders Portext) |

## Explicitly out of scope

- A generic shortcut map for every editor command; a full page shortcut (D2).
- The considering items of issue-00011, issue-00012, and issue-00001 (D5).
- Moving the `v0.6.0` tag (D6).

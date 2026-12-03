---
status: partial
created: 2026-12-03T17:55:41+07:00
plan: plan-00019-zen-shortcut-and-leftovers
---

# Handover: zen shortcut and uilibs leftovers built, ship pending

## What this session did

Plan 00019 ran phases 1 to 4 on the local branch `feat/portext-zen-shortcut-and-leftovers`, not pushed. `PortextEditor` has a `zenShortcut` prop (default `Mod-Shift-Enter`, `false` turns it off) handled by a native keydown listener on the editor frame, so it also works inside a code block's CodeMirror. `pnpm --filter uilibs typecheck` and `just typecheck` exit 0 again (26 errors fixed in stories and callbacks, no component type loosened). The four copies of the reduced-motion stylesheet walk call `mediaRules`. Two follow-ups the owner asked for (phase 3b): `Escape` leaves zen and full page from a code block and a snippet tab (it was broken: the leave handler was a React `onKeyDown`, which never sees a portaled CodeMirror key), and the data grid fill preview no longer throws `InvalidCharacterError` when StyleX dev class names hold several tokens.

The ledger moved: `issue-00013` (resolved) and `handover-00021` (done) went to `archive/`. `issue-00011` has 3 resolved and 2 considering; `issue-00012` and `issue-00001` are unchanged by the owner's choice (the domain module location is still the owner's call). The "uilibs typecheck 0 errors" claim of the v0.7.0 work was wrong: it ran `tsc -p .`, not the package script; `archive/plan-00018-portext-writing-options.md` now says so.

## Commits (this slice)

- `3b8b7cc0` feat(uilibs): add a configurable portext zen mode shortcut.
- `a4a3e52f` fix(uilibs): clear the typecheck errors in stories and callbacks.
- `9ecfcc67` refactor(uilibs): read reduced-motion rules through one helper.
- `ec23ae7c` fix(uilibs): handle escape from a code block and debug class names with spaces.
- The commit titled `docs: record the zen shortcut and the leftovers triage` (this handover's own; hash in `git log`).

## What stayed open / the trap

- Phase 5 is pending: final validation (`just typecheck`, `pnpm lint`, `just test-ui`, `storybook:build`, `check:docs:render`), then the `ship` skill (PR, CI, merge, release v0.8.0, archive plan-00019 in the release commit, delete stale branches).
- Tag `v0.6.0` points at the release branch commit `8bc99480`, not the merge commit `b90a481e` (identical trees). The release is immutable, so GitHub refuses to delete or move the tag (`GH013`). The tag stays; nothing to do.
- The remaining `considering` items (Kanban WebKit flake, three position stories at 390 px, the wrapped toolbar separator, the 30 s test timeout, the domain module location) have triggers that have not fired.
- The fill preview error only shows in development: StyleX dev class names (`enableDevClassNames`) are several tokens; a build has one. `NODE_ENV=development pnpm --filter uilibs exec vitest run --project storybook <file>` shows such an error, and the default test run does not.

The trap: `defaultPrevented` is no guard for the zen key (ProseMirror prevents every Enter) but it is the guard for `Escape` (CodeMirror, the floating toolbar, and menus answer it first). A listener on the frame in the capture phase would run before CodeMirror and take its `Escape`.

## Next steps

- Phase 5, then the `ship` skill for v0.8.0.

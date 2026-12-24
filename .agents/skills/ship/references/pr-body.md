# PR title and body

Written from the actual diff and commits (`git log origin/<default>..HEAD`, `git diff origin/<default>...HEAD --stat`), never from the plan's intent alone. English, plain words (`clarity` skill). Keep what a reviewer needs to judge and merge the change; the diff shows the rest.

## Title

Imperative, under about 70 characters, conventional prefix when one change dominates: `fix(uilibs): keep the focus ring inside a clipped popup`. A stack of several features: `feat: admin command bar, notifications, and Indonesian`.

## Body

```markdown
## Summary

- <what changed and why, one to three bullets>

## Changes

- **<area>:** <the change that matters to a reviewer>
- **<area>:** <…>

## Testing

- `just verify`: <N> passed, <M> skipped (Rust). `just test-ui`, `just test-web`, `just check-ui-docs`: <result>, for the areas the PR touches.
- Live check: <what was checked, light and dark, at which widths>, or "none: <reason>".

## Heads-up

- <an action the merger must take: merge #18 first; run `just compose-up` before trying it>

## Notes

- <context: a recorded decision and where it is recorded; a known limit>

Closes #<n>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

Drop `## Heads-up` and `## Notes` when empty. The last line is the PR trailer from the session's attribution reminder.

## What goes where

- **Testing** says what ran and its result, and a pre-existing failure verified on the default branch: "the `uilibs` Firefox leg fails on `main` too, unrelated".
- **Heads-up** is actions: merge order for stacked branches, a new dependency the owner must know, an owner check that needs a real device or browser.
- **Notes** is context: a behavior decision (name its `architecture.md` record), a new rule, a limit left on purpose.

## Example

```markdown
## Summary

- The sans font is Allo, self-hosted from `allo-font`, and the Storybook docs gained a Design System page whose token tables are read from the token source.

## Changes

- **uilibs:** `fontface.css` imports Allo; headline tracking is relaxed for Allo's optical size.
- **Storybook:** the Design System page, docs prose at 15px, and the manager chrome in Allo.
- **Docs:** `CHANGELOG.md`, `frontend.md`, `docs/design.md`.

## Testing

- `just test-ui`: 2453 passed. `check:docs:render`: 83 docs entries render.
- Live check in Storybook, light and dark, at 390px and 1280px.
```

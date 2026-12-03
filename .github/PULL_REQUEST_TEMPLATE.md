<!--
Thanks for contributing. Keep the title in the commit style: `type(scope): what changed`,
for example `fix(uilibs): keep the focus ring inside a clipped popup`.
Delete any section that does not apply.
-->

## What and why

<!-- What this changes, and the problem it solves. One short paragraph is enough. -->

Closes #

## Type of change

- [ ] 🐛 Bug fix (behavior that was wrong is now right)
- [ ] ✨ Feature (new behavior)
- [ ] 💥 Breaking change (a prop, an API, a config key, or a default changes shape)
- [ ] ♻️ Refactor or performance (no change in behavior)
- [ ] 📚 Docs, tooling, or CI

## Area

- [ ] Server (Rust)
- [ ] Webapp
- [ ] Component library
- [ ] Rich text editor (Portext)
- [ ] Emails
- [ ] Generated project, tooling, or CI

## How it was tested

<!--
The commands you ran and what they reported, and what you checked by hand.
For a bug fix, the test that failed before the change and passes after it.
-->

- [ ] `just verify` (Rust: format, clippy, tests)
- [ ] `just typecheck` (anything under `packages/`)
- [ ] `just test-ui` and `just check-ui-docs` (component library)
- [ ] `just test-web` (webapp logic)
- [ ] Checked by hand:

## Screenshots

<!-- For a visible change: before and after, in light and dark mode, at a phone and a desktop width. -->

| Before | After |
| ------ | ----- |
|        |       |

## Breaking changes and migration

<!-- What a generated project or a consumer has to change. Write "None" if nothing. -->

## Checklist

- [ ] The branch is up to date with `main`, and the commits follow `type(scope): what changed`.
- [ ] Tests cover the new or fixed behavior.
- [ ] UI work reuses the Storybook components and design tokens (no literal colors or sizes), and stories cover the new states.
- [ ] Docs the change touches are updated (README, `docs/`, `DESIGN.md`, Storybook pages).
- [ ] `CHANGELOG.md` has an entry under `[Unreleased]` for a user-visible change.
- [ ] No secrets, credentials, or personal data in the diff.

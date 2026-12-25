---
status: done
created: 2026-12-25T06:54:39+07:00
updated: 2026-12-25T08:14:19+07:00
phases:
    - id: 1
      title: Rust dependencies to their latest release
      status: committed
      note: "ed9809dd; the toolchain bump the owner added mid-run is 0ccfc1f2"
    - id: 2
      title: JavaScript dependencies to their latest release
      status: committed
      note: "e8bf988f; pnpm 12.30 ignores `skills.dirs` in the project, so the block was removed"
    - id: 3
      title: PasswordField in base, InputPassword removed
      status: committed
      note: "1574fa61"
    - id: 4
      title: Filterable Select
      status: committed
      note: "dd960fac; DEVIATION: no `labels.clear`, Base UI hides the clear button from assistive technology; the listbox takes the search field's name"
    - id: 5
      title: Listbox
      status: committed
      note: "35f6f96a"
    - id: 6
      title: Instant popups and the changed keyboard behavior
      status: committed
      note: "6bc71ff3; every keys table held, only Context Menu gained `Tab`"
    - id: 7
      title: Docs sync, ledger close, handover
      status: done
      note: "the commit that archives this plan"
    - id: 8
      title: Final validation
      status: done
      note: "green; numbers in handover-00030"
---

# Adopt Base UI 1.10 and update every dependency — Password Field, filterable Select, Listbox, instant popups

## Objective

The owner asked (2026-12-25) to replace `extra/input-password` with Base UI's Password Field under `packages/uilibs/src/base/`, to implement the other features and fixes of the Base UI 1.10.0 release, and to update every JavaScript and Rust dependency. After this plan `uilibs` has `base/password-field` and `base/listbox`, `Select` can filter its list, popups obey `data-instant`, and both lockfiles hold the latest releases. It adds no new dependency and no new top-level directory.

## Current state (verified in the tree, 2026-12-25)

- **Base UI 1.10.0 is already installed.** `packages/uilibs/package.json:32` asks for `^1.10.0` (commit `b2c48d6b`) and the installed package is 1.10.0, so every bug fix of the release is already in effect. `8f9138f7` adapted the two menu radio groups to the new generic typing of `Menu.RadioGroup` (#6103).
- **The new parts ship as previews.** They are exported as `PasswordFieldPreview` and `ListboxPreview`; `Select.FilterProvider`, `Input`, `Clear`, and `Empty` sit in the stable `Select` namespace, documented as preview. Upstream says their API may change.
- **`InputPassword` is hand-written.** `extra/input-password/input-password.tsx` toggles `type` over `InputGroup`. Outside its folder it is used by `packages/webapp/app/components/form-fields.tsx:133` and `src/contracts/control-sizes.stories.tsx:87`, and named in `scripts/check-docs.ts:61`, `components.mdx:111`, `design-system.mdx:104`, `frontend.md` (25, 33, 134), and `architecture.md:1005`. No caller passes `showIcon`, `hideIcon`, `toggleVariant`, or `toggleSize` except its own stories.
- **What the Base UI part adds** (read in the installed source): submitting the owning form hides the value and a reset restores the initial visibility; `autocomplete` is `off` while the value is revealed; a pointer press on the toggle keeps focus and caret in the input; the toggle has `aria-controls`; Edge's own reveal button is hidden; auto-capitalize, auto-correct, and spell check are off.
- **The Content-Security-Policy allows it.** `PasswordField.Input` renders a `<style>` element for the Edge rule; `apps/server/src/transport/security.rs:43` has `style-src 'self' 'unsafe-inline'`.
- **`base` may not import `extra`** (`packages/uilibs/AGENTS.md`), so the new component cannot use `InputGroup`. `NumberFieldGroup` and `ComboboxChips` already draw such a box from `controlBase.within`.
- **`SelectContent` renders `Select.List` itself** (`base/select/select.tsx`), so a filter input, which must sit outside the list, has no place today. No list in `packages/` uses `FilterProvider`. Upstream turns `alignItemWithTrigger` off for a filterable select (`SelectPositioner.mjs:60`).
- **No style reads `data-instant`** (search: `git grep data-instant packages/uilibs/src` finds one docs row and one story). Base UI sets it on tooltips, popovers, and menus, and since 1.10 on Select, Combobox, and Autocomplete popups, to say "skip the animation"; the shared `popupFx.fade` (`styles/popup.stylex.ts`) animates anyway. `PopupShell` is its only consumer.
- **Three recorded upstream behaviors are unchanged in 1.10** (read in the source): the OTP first slot still ignores `aria-label`, the Toast close button is still `aria-hidden` until the stack expands or has focus, and `FocusGuard` still drops `aria-hidden` for `role="button"` on the WebKit VoiceOver path. Their workarounds and the `skip-webkit` tags stay.
- **Rust.** `cargo upgrade --dry-run --incompatible allow` raises three requirements, no major: `tokio` 1.54.1 to 1.55.0, `tracing` 0.1.44 to 0.1.45, `tracing-subscriber` 0.3.23 to 0.3.24 (the lockfile already holds all three). `cargo update --dry-run` moves 19 locked packages; `generic-array` 0.14.7 and `matchit` 0.8.4 stay, held by the crates that require them.
- **JavaScript.** `pnpm outdated -r` lists 29 packages. Four need a look:

| Package | Move | What it asks of this repository |
| --- | --- | --- |
| `@github-ui/storybook-addon-performance-panel` | 1.3.2 to 2.1.0 | The default entry no longer has the React profiler; it moved to `/react`. `.storybook/main.ts:30` and `preview.tsx:1` change their import. |
| `@tanstack/react-hotkeys` | 0.35.0 to 1.1.0 | A shortcut hint now waits 250 ms (`-commandbar.tsx:96` uses `useHotkeyHint`). `setSuspendCharacterKeys` and the stricter chord types touch nothing used here. |
| `@keyline-icons/react` | 3.9.1 to 4.0.1 | Upstream renamed and removed nothing; all 130 icon names used here exist in 4.0.1. |
| `storybook` and its addons | 11.0.7 to 11.1.0 | Five catalog pins move together; adds TypeScript 7.1 docgen support. |

The rest: `@codemirror/view` 6.44.4, `@portabletext/markdown` 2.10.2, `@portabletext/react` 8.0.3, `@tanstack/charts` 1.6.1, `@tanstack/react-router` 1.172.1 with its devtools, CLI, and plugin, `@tanstack/react-table` 9.3.7, `@vitejs/plugin-react` 6.4.0, `oxc-transform-react` 0.164.0, `oxfmt` 0.84.0, `oxlint` 1.99.0, `pnpm` 12.30.1, `prosemirror-commands` 1.7.3, `prosemirror-model` 1.26.0, `prosemirror-transform` 1.13.1, `prosemirror-view` 1.45.0, `react-resizable-panels` 4.28.0, `tsrs` 7.1.0 (leaves the release candidate), `vite` 8.4.5.

## Decisions

All taken on 2026-12-25; the owner's approval of this plan accepts them.

- **D1: dependencies move first, Rust and JavaScript in separate commits.** The components are then written and tested once, against the final versions, and a regression points at one ecosystem. Rejected: components first — every gate would run twice.
- **D2: "latest" is what `pnpm outdated -r` and `cargo upgrade` report on the day of the phase.** pnpm's one-day release age stays in force (`rules.md`, "Dependencies"): `@codemirror/view` 6.44.5 and `react-resizable-panels` 4.28.1 came out on 2026-12-24 and are taken only once aged. Rejected: overriding the age — it is the supply-chain guard.
- **D3: the component is `PasswordField` in `base/password-field`, and `InputPassword` is removed without an alias.** The name follows Base UI, like `NumberField` and `OTPField`. The webapp's own form wrapper is also named `PasswordField`, so `form-fields.tsx` imports the control as `PasswordInput`; the three auth routes do not change. Rejected: keeping the old name in `base` — every other wrapper there carries Base UI's name.
- **D4: one component, not five parts.** `<PasswordField>` renders Root, Group, Input, Toggle, and ToggleIndicator, because every use in the tree is the same assembly. Props: `size`, `variant`, `style` (on the group), `labels.toggle`, `revealed`, `defaultRevealed`, `onRevealedChange(revealed, details)`, `disabled`, `id`; the rest, `ref` included, goes to the input. `visible`, `defaultVisible`, and `onVisibleChange` take Base UI's names. `showIcon`, `hideIcon`, `toggleVariant`, and `toggleSize` are dropped: nothing uses them. Cost: a caller who needs another icon has to add the prop back. Rejected: exporting the parts — a second way to build the same thing, over a preview API.
- **D5: the filter input enters `SelectContent` through two slots, `input` and `empty`.** `<SelectFilterProvider><Select items><SelectTrigger/><SelectContent input={<SelectInput aria-label='Filter countries' />} empty='No countries found.'>…`. `SelectInput` draws the search field and its clear button. The five components that use `SelectContent` today do not change. Rejected: exporting `SelectList` and letting callers assemble the popup — every caller would then own the scroll arrows and the list styles.
- **D6: filterable Select and Combobox both stay.** Select with a filter is for picking one or more fixed values where the trigger shows the value; Combobox is for typing in the field itself, chips, and items loaded while typing. The catalog says so. `InputPhone` stays on Combobox: it works, and its lazy flags are tuned to it.
- **D7: `Listbox` lands as parts with no consumer yet.** The owner named it. Parts: `Listbox`, `ListboxLabel`, `ListboxList`, `ListboxItem` (draws its own check mark), `ListboxGroup`, `ListboxGroupLabel`. It reuses `highlightedItem` and `popupList`, and its page says it neither submits with a form nor works in a `Field`. Rejected: a `size` prop — Select and Combobox items have none.
- **D8: popups obey `data-instant` in one place, `popupFx.fade`,** with a zero transition duration. A popup opened or closed from the keyboard, and a tooltip that follows another, then appears at once, as Base UI intends. Cost: a visible motion change in every anchored popup. Rejected: only Select, Combobox, and Autocomplete — the same key press would animate a menu and not a select.
- **D9: preview APIs are used behind our wrappers only.** No file outside `src/base/` imports `PasswordFieldPreview` or `ListboxPreview`, so an upstream change touches one folder.

## Execution rules

- Work happens on `feat/base-ui-1-10`; nothing is pushed unasked.
- A phase runs only on the owner's go-ahead, which also authorizes its one commit with the message below. "Run the whole plan" covers every phase.
- Each phase that changes UI starts with `/component-docs` and `/write-stories`, reads `components.mdx`, and gets a live check in light and dark with `playwright-cli`.
- A component phase changes its docs page, catalog row, and `[Unreleased]` entry in the same commit. New items carry `Since v0.16.0.`
- An upgrade that breaks a gate is fixed in its phase. If the fix needs a product decision, that package goes back to its old version, an issue records it, and the owner is told.
- Undo: phases 1 and 2 are each one revert of manifests and lockfile; the component phases are independent commits, reverted newest first.

## Phases

1. **Rust dependencies** — `cargo upgrade --incompatible allow`, then `cargo update`; `Cargo.toml` and `Cargo.lock` only. Validation: `just check`, `just lint`, `just test`; a second `cargo upgrade --dry-run --incompatible allow` proposes nothing; the built binary serves `/` with its security headers. _Commit: `chore(deps): update the Rust dependencies`._
2. **JavaScript dependencies** — `pnpm update -r --latest`, with the exact Storybook, `tsrs`, and performance panel pins set in the catalog; `pnpm` moves in `package.json` (two places), `deploy/Dockerfile:18`, `deploy/fly.toml.example:17`, and `shape.md:40`; the performance panel imports move to `/react`; `storybook automigrate skills` refreshes the skills lock; new lint findings and formatter output are fixed here. The `typescript` alias to `@typescript/typescript6` and the `overrides` stay. Validation: `pnpm outdated -r` prints nothing except releases under a day old; `pnpm peers check` clean (6.4.0 of the React plugin accepts `oxc-transform-react` below 0.165, which ends the recorded exception); `pnpm audit --prod`; `just typecheck`, `just lint`, `just format-check`, `just test-ui`, `just test-web`; webapp and Storybook builds; `just size`; the performance panel shows its React section; the command bar hint appears while the modifier is held. _Commit: `chore(deps): update the JavaScript dependencies`._
3. **PasswordField** — `base/password-field/{password-field.tsx, .stylex.ts, .stories.tsx, .mdx, index.ts}`; `extra/input-password/` deleted; callers, `check-docs.ts` `known` entry (`revealed`), `design-system.mdx`, `components.mdx`, and `frontend.md` moved to the new name. The box comes from `controlBase.root`, `.within`, `controlVariantsWithin`, and `useButtonGroup`, so its heights and its place in a `ButtonGroup` stay. The old stories move over; new plays prove: submit hides, reset restores, `autocomplete` is `off` while revealed and returns, a pointer press keeps focus in the input, `aria-controls` names the input, and disabling the field disables the toggle. Validation: those stories in light and dark; `just test-ui`, `just check-ui-docs`, `just test-web`, `just typecheck`; `git grep -i "input-\?password"` finds only history (`CHANGELOG.md`, `.agents/docs/`); the auth E2E specs pass, with no CSP violation. `security-review` runs on the diff. _Commit: `feat(uilibs)!: replace InputPassword with the Base UI Password Field`._
4. **Filterable Select** — `SelectFilterProvider`, `SelectInput` (`labels.clear`), and the `input` and `empty` slots of `SelectContent`; with `input` set, the input stays in place and only the list scrolls. Stories: `Filterable`, `Filterable multiple`, `Filterable open`, `Filterable keyboard` (type, arrows, Enter, Escape, no match). Validation: those stories; the existing Select, Calendar, data grid pager, Portext, and settings navigation tests stay green; no field under 16 px on touch; `just check-ui-docs`. _Commit: `feat(uilibs): add filtering to Select`._
5. **Listbox** — `base/listbox/` with the five files of a component. Stories: `Playground`, `Multiple`, `Opt-in multiple`, `Groups`, `Disabled options`, `Horizontal`, `Keyboard` (arrows, Home, End, typeahead, Space, Shift with arrows). Validation: those stories with axe in light and dark, right-to-left and forced colors included; `just check-ui-docs`. _Commit: `feat(uilibs): add the Listbox component`._
6. **Instant popups and changed keys** — `popupFx.fade` gets the `data-instant` branch; a story asserts a zero duration after a keyboard open and the token duration after a pointer open, on Select and Dropdown Menu. The Context Menu page and its `Keyboard` story gain `Tab` closes the menu (#6072). The keys tables of Radio, Toolbar, Combobox, Autocomplete, and Dropdown Menu are checked against 1.10, and a wrong row is corrected. Validation: `just test-ui`, `just check-ui-docs`; the Portext tooltip story that reads `data-instant` stays green. _Commit: `feat(uilibs): skip popup animation when Base UI marks it instant`._
7. **Docs sync, ledger close, handover** — `architecture.md` gets one record for this plan (D1 to D9, and the end of the `oxc-transform-react` exception); `frontend.md` gets the preview rule (D9), the filter slots, and `data-instant`; `docs/` is checked for a touched subject; `CHANGELOG.md` is read as a whole; `index.md` rows move, `handover-00030` is written, `handover-00029` and this plan are archived. Validation: each claim checked against the landed code; `check:docs:render` on a built Storybook. _Commit: `docs: record the Base UI 1.10 adoption`._
8. **Final validation** — the matrix below on the finished tree. _Commit: none if green._

## Test matrix

| What | How | Green |
| --- | --- | --- |
| Rust | `just verify` | format, check, clippy, and tests pass |
| Stories, axe, units | `just test-ui` | all pass in light and dark |
| Other engines | the new and changed stories with `STORYBOOK_TEST_BROWSER=firefox` and `webkit` | pass; only the tagged Menubar stories are skipped |
| UI docs | `just check-ui-docs`; `pnpm --filter uilibs check:docs:render` | clean; every page renders |
| Webapp | `just typecheck`, `just test-web` | pass |
| Entry budget | webapp build, then `just size` | under 480 KB raw and 152 KB gzip |
| E2E | `just e2e-test` | sign-in, sign-up, reset, shortcuts, and CSP checks pass |
| Built binary | `just build`, then a probe of `/` and `/login` | the page and its headers are served |
| Migrations, API specs | n/a | no schema or endpoint changes |

## Explicitly out of scope

- **The Rust toolchain** was out of scope here until the owner asked for it on 2026-12-25; it moved to 1.101.0 in its own commit. `deploy/Dockerfile` stays on the `rust:1.100` image, because Docker Hub had no 1.101 image that day.
- **Filterable menus** (`Menu.FilterProvider`): they arrived in Base UI 1.9, not in this release, and nothing here needs one.
- **Moving an existing Select, Combobox, or `InputPhone` to the filterable Select or Listbox:** a separate decision per screen.
- **GitHub Actions and Docker base images:** the request names JavaScript and Rust.
- **`issue-00020`** (nightly story failures): its open items have their own triggers.

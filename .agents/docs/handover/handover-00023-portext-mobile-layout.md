---
status: partial
created: 2026-12-03T20:45:47+07:00
plan: plan-00020-portext-mobile-layout
---

# Handover: portext mobile layout built, ship pending

## What this session did

Plan 00020 ran phases 1 to 8 on the local branch `fix/portext-mobile-layout`, not pushed. An audit of Portext on phones and tablets (`audit-00005`, 15 findings) found the layout reading the window instead of the editor, a full page bar that covered its own buttons, and a story gate that could see neither. The editor frame is now an inline-size container whose `@container (min-width: 660px)` rules switch the toolbar and the plain text label; `contentWidth` defaults to `full` in inline, full page, and zen (owner decision, D1); the full page bar is one scrolling row on a phone and reserves room for its end buttons from 660 px; a wide table scrolls in its own wrapper; touch screens get 16 px text and fields (base `Input` included) and 36 px controls; `Axis` stacks its label under `medium`. The gate gained a 768 px `tablet` viewport, `expectInsideFrame`, `expectToolbarReachable`, and `expectMediaValue`. The decisions D1 to D21 are in the plan, the record is in `architecture.md` ("Portext content width defaults to the whole editor…").

The ledger moved: `audit-00005` is completed (13 fixed, M-10 and M-11 deferred) and archived; `issue-00014-portext-touch-device-checks.md` is new with 3 considering items (iOS block move, iOS focus zoom, iOS keyboard over full page); `handover-00022` went to `archive/`. `CHANGELOG.md` `[Unreleased]` lists the changes.

## Commits (this slice)

- `d631740b` test(uilibs): check that portext parts stay inside the editor frame.
- `90d40dda` feat(uilibs): default the portext content width to full.
- `0af8efc2` fix(uilibs): lay out the portext header and toolbar by the editor width.
- `4a0fc653` fix(uilibs): keep the portext full page bar clear of its end buttons.
- `21a74761` fix(uilibs): scroll wide portext tables in place and fit touch screens.
- `014f17a4` fix(uilibs): size portext text and controls for touch.
- `80dc3d5c` fix(uilibs): stack story axes on phones.
- `7cb38500` fix(uilibs): polish the portext scrolling toolbar on phones.
- `21af6e1b` fix(uilibs): keep the portext frame edge solid under the toolbar fade.
- The commit titled `docs: record the portext mobile layout work` (this handover's own; hash in `git log`).

## What stayed open / the trap

- Phase 9 (final validation and ship v0.9.0): `just typecheck`, `pnpm lint`, `just test-ui` (the last full run, 272 files and 2625 tests, passed before this docs commit), `storybook:build`, `check:docs:render` (not run yet: the new `NarrowBox`, `TouchScreen`, and `Touch screens` docs section are only proved by it), then the `ship` skill: PR, CI in Firefox and WebKit, merge, release v0.9.0, archive plan-00020 in the release commit.
- `issue-00014-portext-touch-device-checks.md`: three items wait for a real iPhone or iPad (trigger on each item).
- Firefox and WebKit have not run the new stories (container queries, `mask-image` with two layers, `:dir(rtl)` in gradients); CI does it on the pull request.

The traps: a CSS mask covers the border box, so a mask on the bordered toolbar faded its bottom divider too (the second, solid layer over the border strip fixes it); and a Storybook play cannot turn `(pointer: coarse)` or `(hover: none)` on, so a touch rule is proved by reading the shipped rule (`contracts/media-values.ts`) plus a Playwright run with `hasTouch` and `isMobile`. The unit project compiles StyleX without CSS, so it cannot read computed layout: put layout assertions in stories.

## Next steps

- Phase 9, then the `ship` skill for v0.9.0.

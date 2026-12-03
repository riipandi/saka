---
status: done
created: 2026-12-04T00:34:00+07:00
plan: plan-00021-portext-touch-menu-and-ui-leftovers
---

# Handover: touch menu and UI leftovers built, device run and ship pending

## What this session did

Plan 00021 ran phases 1 to 6 and 8 on the local branch `fix/portext-touch-menu-and-leftovers`, not pushed. The owner's iPhone 16 (iOS 27) showed the native Copy and Paste callout together with the Portext context menu, with no menu item choosable; emulation never reproduced it. The fix is to stop fighting the platform: the writing-area trigger calls `preventBaseUIHandler()` on `touchstart`, so Base UI's long-press timer is off there (iOS keeps its callout, Android's `contextmenu` opens the menu once), and a More actions button opens the same menu at the caret through `openContextAtCaret` on screens with no hover. The same plan removed the toolbar separator indent (the separator is out of the flow, in the toolbar's `columnGap`), dropped the five 30 s test timeouts, ran the popup position stories at 390 px (`PlacementStage` is a column), closed the Kanban flake as not reproducible, and made full page and zen follow `visualViewport` (`use-visual-viewport.ts`). The decisions (D1 to D10) are in the plan, the records in `architecture.md` (the touch menu and visual viewport, toolbar separators, popup position stories).

The ledger moved: `issue-00011` and `issue-00012` are resolved and archived; `issue-00014` is live with 4 items (block move and the iOS callout resolved, focus zoom and full page under the keyboard considering, both waiting on plan 00021 phase 7); `handover-00023` went to `archive/`. `CHANGELOG.md` `[Unreleased]` lists the changes.

## Commits (this slice)

- `4b8d8491` fix(uilibs): open the portext context menu with a tap on touch screens.
- `a89f0a3a` fix(uilibs): start a wrapped portext toolbar line without an indent.
- `feda48d1` test(uilibs): keep the portext browser tests inside the default timeout.
- `80cf2712` test(uilibs): run the popup position stories at phone width.
- `1a3aab88` fix(uilibs): keep portext full page above the on-screen keyboard.
- The commit titled `docs: close the touch menu and ui leftovers` (this handover's own; hash in `git log`). Phase 5 (Kanban) changed no code.

## What stayed open / the trap

- Phase 7, the device run, is the owner's: five lines on an iPhone or iPad in Safari (and an Android phone in Chrome if at hand), listed in the plan. `issue-00014` items 2 (focus zoom) and 3 (full page under the keyboard) stay `considering` until it answers; a failed line gets its fix and test on a follow-up branch.
- Phase 9 (final validation and the minor release, v0.10.0, through the `ship` skill) is pending; it archives plan 00021. The new doc comments already say `Since v0.10.0`.
- The `unit` project's default timeout is 15 s, not 5 s, and a keyboard-driven `portext-nodes` test still takes up to about 13 s under the full `just test-ui` load. Going under 5 s would mean dispatching events instead of pressing keys, which changes what those tests prove; the limit is accepted, and a new timeout means trim clicks, never raise it.
- Reopen issue-00011's Kanban item (archived) on a second WebKit failure of the `Keyboard` step, 66 clean runs notwithstanding.

The traps: Playwright emulation cannot send the iOS selection callout or Android's native `contextmenu`, so a touch fix cannot be proved by it and the device run is the only evidence for the callout; and Base UI flips a popup that does not fit between its trigger and the viewport edge, so a position story at 390 px needs a stage that gives each popup its room, not a collision option (`side: 'none'` leaves the page, `shift` lands on the trigger).

## Next steps

- The owner's device run (plan 00021 phase 7), then phase 9 through `ship`.

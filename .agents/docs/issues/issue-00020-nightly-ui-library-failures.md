---
status: open
created: 2026-12-25T01:03:08+07:00
updated: 2027-01-02T14:05:31+07:00
summary: "The nightly `CI - UI Library` run failed on 16 of the 21 nights from 2026-12-04 to 2026-12-24 and nothing recorded it: one wall-clock test (fixed), two flaky unit tests (one fixed), a Portext story that clicked too early (fixed), an AlertDialog story that measured mid-animation (fixed), and four one-off story failures."
count: 6
---

# Nightly UI library failures

Counts are nights with a failing `schedule` run, read from `gh run view <id> --log-failed`.

## The conversion cache test had a fixed time limit

- status: resolved (2026-12-25)
  area: packages/uilibs
  summary: `convert.test.ts` asserted under 1 ms per conversion; Firefox and WebKit runners measured 1.025 to 1.775 ms, on 11 nights.
  resolution: the test compares the cached conversion with an uncached one of the same documents in the same run (at least twice as fast; 5.5 to 13.8 times measured in Chromium, Firefox, and WebKit).
  trigger: None — closed.

## The viewport frame test races the StyleX dev stylesheet

- status: open
  area: packages/uilibs
  summary: `src/contracts/_tests_/viewport-frame.test.tsx` ("copies the dev stylesheet again when the page changes it") failed on 5 nights, in all three engines: the frame held the real stylesheet instead of the text the test wrote. Hypothesis, not reproduced: the StyleX runtime writes the real sheet back into `__stylex_virtual__` after the test changed it.
  plan: none yet
  trigger: the next nightly failure of this test, or the owner asks for it.

## The drop animation test dropped too late to animate

- status: resolved (2026-12-25)
  area: packages/uilibs
  summary: `src/extra/_tests_/reorder-motion.test.tsx` ("slides the other items and animates the drop by default", Sortable and Kanban) failed on 3 nights, and once on the npm update of 2026-12-22, with zero drop animations. The 400 ms wait was not the cause: dnd-kit skips the drop animation when the overlay already rests on its target, and after a keyboard move a slow runner drops that late. A 400 ms pause before the keyboard drop reproduces the failure every time.
  resolution: the test drags with the mouse and drops beside the target, so the overlay always has a way left to go; it passes with a 600 ms pause before the drop, and in all three engines.
  trigger: None — closed.

## The Copy as Markdown story clicked before the editor read the selection

- status: resolved (2026-12-28)
  area: packages/uilibs
  summary: Portext `Context Menu Copy Markdown` failed in Firefox on the night of 2026-12-11 (dark) and on a pull request of 2026-12-28 (light), with zero `writeText` calls. The play waited for the browser's selection, not the editor's: until ProseMirror handles `selectionchange` the menu item is disabled and ignores the click. Holding that event back for one second reproduces the failure.
  resolution: the play waits for the toolbar's Bold to be pressed (`selectionRead`), which follows the editor's state; it passes with the event held back, and in all three engines in both themes.
  trigger: None — closed.

## The AlertDialog Sizes story measured the dialog while it scaled in

- status: resolved (2027-01-02)
  area: packages/uilibs
  summary: AlertDialog `Sizes` failed in Firefox (dark) in three of four runs of the Reddit Mono 6 update. The play read `getBoundingClientRect` during the open animation (`scale(0.97)`), so both sizes measured 310.4 px instead of 320, and a `small` read one frame later (312.98) was wider than `medium`. The font is not the cause: the layout width is 320 px with 5.3.1 and with 6.0.1.
  resolution: the play reads `offsetWidth`, which ignores the transform.
  trigger: None — closed.

## Four stories failed once each

- status: considering (trigger: a second nightly failure of the same story)
  area: packages/uilibs
  summary: Avatar `Fade In` (WebKit, light), Portext `Context Menu Paste Plain` and `Image Upload` (Firefox, dark) each failed on one night; `Image Dialog Open` (Firefox, dark) failed on the push to `main` of 2026-12-12.
  trigger: a second nightly failure of the same story.

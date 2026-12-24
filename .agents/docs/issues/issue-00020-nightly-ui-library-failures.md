---
status: open
created: 2026-12-25T01:03:08+07:00
updated: 2026-12-25T01:03:08+07:00
summary: "The nightly `CI - UI Library` run failed on 16 of the 21 nights from 2026-12-04 to 2026-12-24 and nothing recorded it: one wall-clock test (fixed), two flaky unit tests, and four one-off story failures."
count: 4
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

## The drop animation test counts before the animation starts

- status: open
  area: packages/uilibs
  summary: `src/extra/_tests_/reorder-motion.test.tsx` ("slides the other items and animates the drop by default", Sortable and Kanban) failed on 3 nights with zero drop animations: `dragFirstItemDown` waits a fixed 400 ms before it counts. Waiting for the first `animate` call in the default case, and keeping the fixed wait for the reduced-motion case, would remove the guess.
  plan: none yet
  trigger: the next nightly failure of this test, or the owner asks for it.

## Four stories failed once each

- status: considering (trigger: a second nightly failure of the same story)
  area: packages/uilibs
  summary: Avatar `Fade In` (WebKit, light), Portext `Context Menu Paste Plain`, `Context Menu Copy Markdown`, and `Image Upload` (Firefox, dark) each failed on one night; `Image Dialog Open` (Firefox, dark) failed on the push to `main` of 2026-12-12.
  trigger: a second nightly failure of the same story.

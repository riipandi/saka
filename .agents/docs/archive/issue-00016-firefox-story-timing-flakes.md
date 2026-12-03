---
status: resolved
created: 2026-12-04T02:55:05+07:00
updated: 2026-12-04T03:40:00+07:00
summary: "Three tests that failed only under load: Carousel Reduced Motion and Portext Image Upload Rejected in the Firefox light CI job of PR #50, and the keyGenerator unit test in a local full run. Each raced a step it did not wait for; all three now wait for it. 3 items: 3 resolved."
count: 3
---

# Firefox story timing flakes

Both failed in run 47186360811 (`Stories (Firefox, light)`, PR #50), each after about 11 s, on a runner that was slow across the board (`Stories (WebKit, dark)` took 13m50s against about 4 minutes usually). PR #50 touched neither story. The same stories passed in `Stories (Firefox, dark)` of that run, in the rerun of the failed job, and three times in a row locally (`STORYBOOK_TEST_BROWSER=firefox pnpm exec vitest run --project storybook … -t "Reduced Motion|Image Upload Rejected"`).

## Carousel Reduced Motion read slide 2

- status: resolved (2026-12-04, branch `test/settle-flaky-firefox-stories`)
  area: frontend/uilibs
  summary: `src/extra/carousel/carousel.stories.tsx`, `Reduced Motion`, failed with `expected 'Slide 2 of 6' to be 'Slide 1 of 6'` after about 10.7 s: the carousel had advanced a slide while the play expected it to stay on the first.
  resolution: a race in the play, not the component. In the first pass (`reduce` false) Next starts a smooth scroll, and the play clicked Previous right away; Previous is disabled until the strip reaches slide 2 (`position.atStart` in `carousel.tsx`), so on a slow page the click landed on a disabled button and the scroll then settled on slide 2. The play now waits for `Slide 2 of 6` before it clicks Previous. The component computes Next and Previous from the scroll position, so two fast presses during one smooth scroll move one slide; that is how the strip behaves, not part of this flake, and is left as is.
  trigger: None, closed.

## Portext Image Upload Rejected left the dialog open

- status: resolved (2026-12-04, branch `test/settle-flaky-firefox-stories`)
  area: frontend/uilibs
  summary: `src/portext/react/stories/portext-nodes.stories.tsx`, `Image Upload Rejected`, failed with `expected <div data-open id="_r_189_" …> to be null` after about 11.3 s: the image dialog was still open when the play expected it closed. It also flaked in WebKit under parallel files during plan-00021 phase 2 (noted as load flake there).
  resolution: the failing wait was `untilGone` in `startUpload`, not the rejection: the DOM dump of run 47186360811 shows the dialog still open with `Chosen: owl.png` and the Alt text field empty, `aria-invalid`, and `Alt text is required.`. Insert had validated an empty alt and kept the dialog open. The typed text was lost to the dialog's own initial focus, which a slow runner applied after the play had started typing. `startUpload` (shared by every image upload story) now waits until the focus is inside the dialog before it uploads and types, and asserts the alt value before it presses Insert, so a later loss fails at the cause.
  trigger: None, closed.

## The keyGenerator unit test timed out on its Enter press

- status: resolved (2026-12-04, branch `test/settle-flaky-firefox-stories`)
  area: frontend/uilibs
  summary: In a local `just test-ui` while closing this issue, `src/portext/react/_tests_/portext-nodes.test.tsx` › `keyGenerator` hit the unit project's 15 s timeout; its screenshot shows the editor focused with `Lumos` and no second block, so `userEvent.keyboard('{Enter}')` itself never returned (a `vi.waitFor` miss would have failed after one second). It was the slowest test plan-00021 phase 3 measured (13.4 s under load).
  resolution: the test is about the keys the generator names, not the keyboard; it now dispatches a `keydown` `Enter` on the editor, which runs the same ProseMirror keymap without a round trip to the browser driver. Three runs of the test alone and a full `just test-ui` (275 files, 2642 tests) pass.
  trigger: None, closed.

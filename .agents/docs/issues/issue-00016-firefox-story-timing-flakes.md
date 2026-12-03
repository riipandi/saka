---
status: considering
created: 2026-12-04T02:55:05+07:00
updated: 2026-12-04T02:55:05+07:00
summary: "Two stories timed out once in the Firefox light CI job of PR #50 on a slow runner and passed on rerun and locally: Carousel Reduced Motion and Portext Image Upload Rejected. 2 items: 2 considering."
count: 2
---

# Firefox story timing flakes

Both failed in run 47186360811 (`Stories (Firefox, light)`, PR #50), each after about 11 s, on a runner that was slow across the board (`Stories (WebKit, dark)` took 13m50s against about 4 minutes usually). PR #50 touched neither story. The same stories passed in `Stories (Firefox, dark)` of that run, in the rerun of the failed job, and three times in a row locally (`STORYBOOK_TEST_BROWSER=firefox pnpm exec vitest run --project storybook … -t "Reduced Motion|Image Upload Rejected"`).

## Carousel Reduced Motion read slide 2

- status: considering (trigger: a second failure of this story in any engine)
  area: frontend/uilibs
  summary: `src/extra/carousel/carousel.stories.tsx`, `Reduced Motion`, failed with `expected 'Slide 2 of 6' to be 'Slide 1 of 6'` after about 10.7 s: the carousel had advanced a slide while the play expected it to stay on the first.
  plan: none yet
  trigger: the same assertion fails again; then check whether autoplay or a pending scroll snap advances the slide under reduced motion on a slow page, and assert the setting rather than a wall-clock state.

## Portext Image Upload Rejected left the dialog open

- status: considering (trigger: a second failure of this story in any engine)
  area: frontend/uilibs
  summary: `src/portext/react/stories/portext-nodes.stories.tsx`, `Image Upload Rejected`, failed with `expected <div data-open id="_r_189_" …> to be null` after about 11.3 s: the image dialog was still open when the play expected it closed. It also flaked in WebKit under parallel files during plan-00021 phase 2 (noted as load flake there).
  plan: none yet
  trigger: the same assertion fails again; then trace what closes the dialog after a rejected upload and whether the play waits on the close transition (Base UI keeps the popup mounted until its exit animation ends).

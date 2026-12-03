---
status: resolved
created: 2026-11-30T08:48:20+07:00
updated: 2026-12-04T00:31:00+07:00
summary: "Two leftovers of plan 00016: a wrapped toolbar kept an indent at a line break, and portext-nodes.test.tsx needed a 30 s test timeout. Both resolved by plan 00021. 2 items: 2 resolved."
count: 2
---

# Portext editor leftovers

## The separator at a wrapped toolbar line keeps an indent

- status: resolved (2026-12-04, plan-00021 phase 2, `a89f0a3a`)
  area: frontend/uilibs
  summary: A separator at a line break of a wrapping toolbar was hidden but kept its room, because giving the room back made React's layout loop (plan 00016 D34; the wrap measure in `react/toolbar/portext-toolbar.tsx`). So a wrapped line started slightly indented, which `portext.mdx` listed under Caveats.
  resolution: the separator is the first child of the group it precedes, `position: absolute` in the toolbar's `columnGap` (17 px: `unit.x4` plus `stroke.ring1`), and `useSeparatorEdges` hides the separator of a group that does not share a line with the group before it, which changes paint only and cannot loop. The `Wrapping` story gained boxes of 670 and 800 px, where the separator and its group landed together at a line start (the old 600, 680, 760, and 860 px boxes broke only after separators); it failed with `670: expected 13 to be less than or equal to 1` before the change and passes after. A 10 px sweep from 660 to 940 px starts every wrapped line flush (0 px) up to 870 px; from 875 px the end group wraps alone, which is its design. The Caveat is gone from `portext.mdx`; the decision is in `architecture.md` ("Toolbar separators take no room of their own").
  trigger: None, closed.

## portext-nodes.test.tsx needs a 30 s test timeout

- status: resolved (2026-12-04, plan-00021 phase 3, `feda48d1`)
  area: frontend/uilibs
  summary: `react/portext-nodes.test.tsx:18` set `testTimeout: 30_000`, because under the full `just test-ui` load its clicks took 6 to 12 s (plan 00016, 9b decisions). Alone the file took about 6 s. Four more Portext files set the same value (`full-page`, `code-block-keys`, `zen-mode`, `zen-shortcut`).
  resolution: all five overrides are removed, so the files run under the `unit` project's default of 15 s (a Vitest browser project runs with `testTimeout` 15 s, not 5 s: `vitest/dist/chunks/index.6pLw0FLK.js:9315`). `portext-nodes.test.tsx` trims clicks that were not what a test proved (the copy button and the Output and Write tab clicks use the element's own `click()`; the table size grid test sends `{ArrowLeft}{Enter}` as one keyboard call). Three `just test-ui` runs in a row (273 files, 2628 tests each) had no timeout; the slowest unit test per run was 13.4 s, 7.4 s, and 9.9 s, always a keyboard-driven `portext-nodes` test, a different one each run. Under 5 s would mean replacing real key presses with dispatched events, which changes what those tests prove, so the 15 s default is the accepted limit.
  trigger: None, closed. A new timeout in a Portext unit test means a test grew past 15 s: trim its clicks, do not raise the limit.

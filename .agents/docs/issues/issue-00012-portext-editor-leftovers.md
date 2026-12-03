---
status: considering
created: 2026-11-30T08:48:20+07:00
updated: 2026-12-03T08:00:47+07:00
summary: "Two leftovers of plan 00016: a wrapped toolbar keeps an indent at a line break, and portext-nodes.test.tsx needs a 30 s test timeout. 2 items: 2 considering."
count: 2
---

# Portext editor leftovers

## The separator at a wrapped toolbar line keeps an indent

- status: considering (trigger: a toolbar fix that gives back the room without a React layout loop)
  area: frontend/uilibs
  summary: A separator at a line break of a wrapping toolbar is hidden but keeps its room, because giving the room back made React's layout loop (plan 00016 D34; the wrap measure in `react/toolbar/portext-toolbar.tsx:169`). So a wrapped line starts slightly indented, which `portext.mdx` lists under Caveats.
  trigger: a way to drop the room that does not re-render in a loop (a CSS-only wrap, or a measure that does not set state); check at 390 and 768 px in light and dark.

## portext-nodes.test.tsx needs a 30 s test timeout

- status: considering (trigger: a CI or local run that times out in this file, or a new test added to it)
  area: frontend/uilibs
  summary: `react/portext-nodes.test.tsx:18` sets `testTimeout: 30_000`, because under the full `just test-ui` load its clicks took 6 to 12 s (plan 00016, 9b decisions). Alone the file takes about 6 s.
  trigger: the first time the file fails on a timeout; then split the file or cut the number of clicks per test instead of raising the limit again.

---
status: done
created: 2026-12-08T22:15:00+07:00
plan: plan-00024-slider-size
---

# Handover: Slider size shipped, plan 00024 closed

## What this session did

The owner approved `plan-00024-slider-size.md` on 2026-12-08 and asked for all four phases on `feat/slider-size`, stacked on `fix/uilibs-readiness-remediation` (open PR #53, waiting on CI), pushed after each commit, no pull request opened. `Slider` now takes `size: 'small' | 'medium' | 'large'` (default `medium`, the old look). It closes the last open item of `issue-00018`, which is archived with the plan.

| Size | Track | Thumb | Pointer target |
| --- | --- | --- | --- |
| `small` | 2 px | 10 px | 24 px |
| `medium` | 4 px | 12 px | 24 px |
| `large` | 6 px | 16 px | 24 px |

## Commits

- `23a367e8` feat(uilibs): give the slider a size (phase 1: the prop, `sliderThumbSizes` and `sliderTrackSizes`, the `Sizes` story, the Playground control and the API row that `check-ui-docs` demands with the prop; the plan flipped to `in-progress` with D1 and D3 reworded).
- `5c20035b` docs(uilibs): show the slider sizes (phase 2: the `Sizes` example and a caveat in `slider.mdx`, the catalog row).
- `docs: close the slider size plan` (phase 3: CHANGELOG, `architecture.md`, the ledger moves, this handover; see `git log`).

## Traps

- `unit` has no 10 px step. The coordinator chose to compose the `small` thumb from `unit.x1_5 + unit.x1` rather than add a token or make it 12 px (recorded in D1 with the rejected options).
- The 24 px pointer target is placed by `inset: calc((100% - max(24px, thumb)) / 2)`. An `inset: 0; margin: auto` box does not center once the target is wider than the thumb: auto margins never go negative, so the box sat left-aligned and made the page 8 px too wide. The `Sizes` play proves the centering with `elementFromPoint` 11 px off center on every side.
- A vertical slider is as wide as its track (2 px at `small`), so a story must give it room for the thumb and target (the `sizeVertical` wrapper is 24 px wide); without it the 390 px overflow gate fails.
- The thumb's forced-colors ring reads `:has(:focus-visible)`, so `expectForcedColors(thumb, ['outline'])` needs the hidden input focused first.
- D3 changed: `Progress` reads its size through a context because its track and indicator are exported parts; `Slider` renders every part itself, so it passes `size` directly.
- A Base UI vertical thumb is placed after first layout; a screenshot taken straight after `load` can miss it.

## Validation

See the plan's result (archived) and the report of the run: the slider story files in light and dark, `pnpm lint`, `pnpm format:check`, `just format-check`, `just typecheck`, `just check-ui-docs` (78 pages, 112 story files, clean), the full `pnpm --filter uilibs test`, `just test-web`, and `pnpm --filter webapp build && just size`; the totals: `pnpm --filter uilibs test` 281 files and 2770 tests (2768 before, the two new are `Sizes` in light and dark), `just test-web` 75 tests, the webapp build green, `just size` 470.4 of 480 KB (147.7 of 152 gzip), CSS 67.8 and 18.6, fonts 415.1 of 457 KB (unchanged); a live check of `Sizes` in Storybook in light, dark, and `forcedColors: 'active'` (Chromium, port 6107, all stopped afterwards).

## Open

- Nothing waits on this plan. `handover-00027` stays `partial` (the frozen-lockfile install check after 2026-12-08T20:01Z).
- `check:docs:render` was not run for the new `Sizes` docs embed (it needs a Storybook build; CI runs it).

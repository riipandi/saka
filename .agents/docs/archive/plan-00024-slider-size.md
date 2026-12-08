---
status: done
created: 2026-12-08T19:01:56+07:00
updated: 2026-12-08T22:10:00+07:00
phases:
    - id: 1
      title: Slider size contract and styles
      status: done
      note: "size prop, per-size track and thumb, centered 24 px target, Sizes story (box, target, forced colors); no context needed (parts render inside Slider)"
    - id: 2
      title: Stories, docs, and the size gate
      status: done
      note: "Sizes docs example, caveat, catalog row; the Playground control, API row, and forced-colors check landed with phase 1 because check-ui-docs and the Sizes play need them; live check light, dark, forced colors"
    - id: 3
      title: Docs sync, ledger close, handover
      status: done
      note: "CHANGELOG entry, architecture.md control-size record, issue-00018 resolved and archived, plan archived, handover-00028"
    - id: 4
      title: Final validation
      status: done
      note: "uilibs 281 files and 2770 tests, test-web 75, webapp build, size 470.4 of 480 KB; no commit"
---

# Give the Slider a size — one `size` prop scaling the track and thumb, like every other control

The owner approved the plan on 2026-12-08 ("kerjakan plan 24 dan issue 18").

## Objective

The readiness audit (`audit-00006`, F-34) and `issue-00018` found that `Slider` is the one control with no `size`, while the house rule says a control takes `size`. The owner deferred it out of `plan-00023` on 2026-12-08 and asked for its own plan. After this plan `Slider` takes `size?: 'small' | 'medium' | 'large'` (default `medium`, today's look), its stories and docs show it, and the size gate covers it; the pointer target stays at least 24 px at every size.

## Current state (verified in the tree, 2026-12-08)

- **No `size` prop.** `packages/uilibs/src/base/slider/slider.tsx:27-33`: `SliderProps` is `PartProps<BaseSlider.Root props>` plus `thumbLabels`; the root, control, track, indicator, and thumb take orientation styles only.
- **Fixed geometry.** `packages/uilibs/src/base/slider/slider.stylex.ts`: the horizontal track is `unit.x1` (4 px) tall (`:105-107`); the thumb is `unit.x3` (12 px) square (`:58`, `:72`) with a 24 px `::after` pointer target (`:73-74`, WCAG 2.5.8).
- **The pattern to copy.** `Progress` takes `size` through `progressSizes` (`packages/uilibs/src/base/progress/progress.stylex.ts:67-69`: `small` 2 px, `medium` 4 px) and passes it to its track through a context (`progress.tsx:25-41`).
- **Callers.** `rg '<Slider'` finds no webapp caller; inside uilibs only the slider's own stories and `src/contracts/rtl.stories.tsx:598,632`. A default of `medium` keeps every caller's look.
- **Forced colors.** Phase 11 of plan-00023 made the disabled range `GrayText` in forced colors; the size change must keep it.

## Decisions

- **D1 (2026-12-08): sizes are `small | medium | large`, default `medium`.** `medium` is today's geometry (track 4 px, thumb 12 px). `small` thins the track to 2 px and the thumb to 10 px; `large` thickens the track to 6 px and the thumb to 16 px, using the `unit` steps `x0_5`, `x1`, `x1_5` (tracks) and `x3`, `x4` (thumbs). `unit` has no 10 px step, so the `small` thumb composes two existing steps, `calc(${unit.x1_5} + ${unit.x1})` (coordinator decision, 2026-12-08). Rejected: `xsmall` (no dense context needs it), a free numeric size (breaks the shared control vocabulary), a new `unit.x2_5` token (a token change nobody asked for), and a 12 px `small` thumb (identical to `medium`, so only the track would differ).
- **D2 (2026-12-08): the pointer target never shrinks below 24 px.** The `::after` target is `max(24px, thumb)` at every size, so `small` keeps WCAG 2.5.8; `large` grows it to the thumb.
- **D3 (2026-12-08): size is a root prop; no per-part `size` props.** `Progress` reads it through a context because its track and indicator are exported parts; `Slider` renders every part itself, so it passes `size` to them directly and a context would add nothing.

## Execution rules

- A phase runs only on the owner's go-ahead, which authorizes that phase's one commit with the message named below.
- No new dependency, no token value change, no compatibility shim.
- The new prop's doc comment ends with `Since v<x.y.z>.`, the release that first ships it (v0.12.0 if this lands before that release).
- Validation per phase: `pnpm lint`, `just typecheck`, `just check-ui-docs`, the Slider story files in light and dark, plus each phase's own check; a visual change gets a live check in Storybook in light, dark, and forced colors.

## Phases

1. **Slider size contract and styles.**
   - What lands: `SliderSize` and `size` on `SliderProps` (default `medium`), `sliderSizes` for the track and thumb, the context, and the `::after` target rule from D2.
   - Validation: a story play measures the track thickness and thumb box at each size (`expectBoxSizes` from `src/contracts/control-sizes.tsx`) and the pointer target is at least 24 px at `small`; it fails before the change.
   - _Commit: `feat(uilibs): give the slider a size`._
2. **Stories, docs, and the size gate.**
   - What lands: a `Sizes` story and a `size` Playground control; `slider.mdx` documents `size`; the `components.mdx` catalog row mentions it; forced-colors check of each size (`expectForcedColors`).
   - Validation: `just check-ui-docs` clean; axe clean in light and dark.
   - _Commit: `docs(uilibs): show the slider sizes`._
3. **Docs sync, ledger close, handover.**
   - What lands: `CHANGELOG.md` `[Unreleased]` Added entry; `frontend.md` if a rule changes; `issue-00018` Slider item `resolved`; this plan `done` and archived with its index row; a handover.
   - _Commit: `docs: close the slider size plan`._
4. **Final validation.**
   - Validation: full `pnpm --filter uilibs test`, `just test-web`, `pnpm --filter webapp build && just size`.
   - _Commit: none if green._

## Test matrix

| Check | Command | Expected |
| --- | --- | --- |
| Sizes | `Sizes` story play | track and thumb match D1; target ≥ 24 px |
| Forced colors | `expectForcedColors` in the `Sizes` play | range and thumb visible at every size; disabled range `GrayText` |
| Docs | `just check-ui-docs` | clean |
| Unit and stories | `pnpm --filter uilibs test` | all pass, light and dark |
| Size budget | `just size` | within the JS and CSS budgets |
| E2E | n/a | no webapp caller |

## Explicitly out of scope

- A `size` for `Progress` beyond its existing `small | medium`, and any token change.
- Range-slider ergonomics (minimum distance between thumbs, step labels).

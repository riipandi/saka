---
status: open
created: 2026-12-08T16:44:34+07:00
updated: 2026-12-08T17:16:55+07:00
summary: "Five follow-ups from plan-00023 phase 5 and the issue-00017 fix: grid row tints have no text twin, the webapp notifications ScrollArea is unnamed, and the dynamic pinning style may strip a drag style's transform and zIndex; solid and faded Buttons lose their edge in forced colors; light neutral Alert and outline Badge edges are about 1.3:1."
count: 5
---

# Follow-ups of the uilibs readiness work

## Grid row status tints have no hidden text

- status: open
  area: frontend/uilibs data grid
  summary: a row marked `new`, `dirty`, or `deleted` shows its state only as a background tint; phase 5 gave a marked cell hidden text (`labels.cellDirty`, `labels.cellInvalid`, from `getCellStatus`) but not a marked row, so a screen reader user cannot tell an edited or deleted row from the rest (WCAG 1.4.1, D1 of plan-00023).
  plan: plan-00023 phase 12 (the owner asked for the follow-up on 2026-12-08).
  trigger: phase 12 runs.
  note: the smallest fix mirrors the cell one: `labels.rowNew`, `labels.rowDirty`, `labels.rowDeleted` rendered as visually hidden text in the row's first cell (or the row header cell), with a story play that reads the row's accessible text.

## The webapp notifications list is a silent tab stop

- status: open
  area: frontend/webapp
  summary: `packages/webapp/app/components/notifications.tsx:201` renders `<ScrollArea fade>` with no `aria-label` or `aria-labelledby`; since phase 5 a named, overflowing viewport is a `region`, and this one is reached by Tab but announces nothing.
  plan: plan-00023 phase 12.
  trigger: phase 12 runs.
  note: needs a Paraglide message (both `en` and `id`, keys sorted) passed as `aria-label`, or `aria-labelledby` pointing at the panel's existing heading if it has one (preferred: no new message).

## The dynamic pinning style may strip a drag style's transform and zIndex

- status: open
  area: frontend/uilibs data grid
  summary: `pinning` (`packages/uilibs/src/data-grid/data-grid-table.stylex.ts:107-114`) still sets `transform: pin.transform` and `zIndex: pin.zIndex`, both `null` for an unpinned cell, and it is listed after the drag style; in StyleX a later `null` removes the earlier value, the same cause that stripped `position` in issue-00017. A dragged unpinned column or row could lose its `transform` or its raised `zIndex`.
  plan: plan-00023 phase 12 (verify first; fix only if it reproduces).
  trigger: phase 12 runs.
  note: unverified hypothesis. Check in the column and row drag stories whether the dragged cell keeps its transform and layer; if it does not, move those properties out of the dynamic style the way `position` moved to the static `pinnedSticky`. The same pass adds a unit or story assertion that a pinned cell computes `position: sticky` (through `pinnedSticky`), since `21043bf5` removed the old `getPinningStyles` position assertions and nothing checks it now.

## Solid and faded Buttons lose their boundary in forced colors

- status: open
  area: frontend/uilibs button
  summary: under `forcedColors: 'active'` a solid or faded `Button` shows only its text: its fill is repainted to the page and it has no border, so the target's edge disappears (found by the phase 6 visual review, 2026-12-08, Chromium emulation; not caused by phase 6). Slider and Calendar were not checked in forced colors.
  plan: plan-00023 phase 11 (global CSS), or the forced-colors pass that touches `control.stylex.ts`.
  trigger: phase 11 runs.
  note: the phase 4 pattern applies: a transparent border or outline that forced colors turn into `ButtonBorder`/`CanvasText`, proved with `expectForcedColors` from `src/contracts/motion.ts`.

## Light neutral edges of Alert and outline Badge are about 1.3:1

- status: open
  area: frontend/uilibs tokens
  summary: the neutral `Alert` and the outline `Badge` edge in light measure about 1.3:1 against the page (phase 6 visual review, 2026-12-08). The phase 6 border test covers the role `border<Role>` tokens; whether its role list includes neutral was not confirmed. A Badge is not a control and its text carries it (WCAG 1.4.11 exempts it), so this is a look decision for the Alert more than a failure.
  plan: plan-00023 phase 11.
  trigger: phase 11 runs.
  note: confirm whether the contrast test's roles include neutral; if the Alert edge should carry its boundary, move it to `borderControl` or keep it and record the exemption in `design-system.mdx`.

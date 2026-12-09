---
status: resolved
created: 2026-12-08T16:44:34+07:00
updated: 2026-12-08T22:10:00+07:00
summary: "Follow-ups from plan-00023: the light Calendar has no surface (wontfix by the owner); resolved: the Slider takes `size` (plan-00024), and in phase 12: grid row tints have hidden text, the webapp notifications ScrollArea is named, and the dynamic pinning style no longer strips a dragged column's transform and zIndex; resolved in phase 11: solid and faded Button edges in forced colors and the light neutral Alert and Badge edges."
count: 7
---

# Follow-ups of the uilibs readiness work

## Grid row status tints have no hidden text

- status: resolved (2026-12-08)
  area: frontend/uilibs data grid
  summary: a row marked `new`, `dirty`, or `deleted` showed its state only as a background tint; phase 5 gave a marked cell hidden text (`labels.cellDirty`, `labels.cellInvalid`, from `getCellStatus`) but not a marked row, so a screen reader user could not tell an edited or deleted row from the rest (WCAG 1.4.1, D1 of plan-00023).
  resolution: plan-00023 phase 12. `labels.rowNew`, `labels.rowDirty`, and `labels.rowDeleted` (English `New`, `Edited`, `Deleted`) are visually hidden text in the first cell of the row (`data-grid-table-body.tsx`, beside the cell twin), said once per row. The `Row status` story (a plain table and a `grid`, rows new, dirty, deleted, and plain) failed first (the row's text was the data alone) and reads each row's text. It also found that a deleted row's text was 4.2:1 on the light page under its 0.6 opacity (axe, `color-contrast`), so the dimming is 0.7 now (4.5:1 or better in both themes). `data-grid.mdx` documents the labels in `getRowStatus` and the Accessibility bullets.
  trigger: None, closed.

## The webapp notifications list is a silent tab stop

- status: resolved (2026-12-08)
  area: frontend/webapp
  summary: `packages/webapp/app/components/notifications.tsx` rendered `<ScrollArea fade>` with no `aria-label` or `aria-labelledby`; since phase 5 a named, overflowing viewport is a `region`, and this one is reached by Tab but announced nothing.
  resolution: plan-00023 phase 12. The `PopoverTitle` takes an id (`React.useId`) and the `ScrollArea` is `aria-labelledby` that heading, so it needs no new message and follows the language. The e2e test `the list scrolls inside a region named after the panel heading` (customer and admin layouts; five notifications overflow the list) failed first (no region in the popup) and passes; the full Chromium project passes (187).
  trigger: None, closed.

## The dynamic pinning style may strip a drag style's transform and zIndex

- status: resolved (2026-12-08)
  area: frontend/uilibs data grid
  summary: `pinning` (`packages/uilibs/src/data-grid/data-grid-table.stylex.ts`) set `transform: pin.transform` and `zIndex: pin.zIndex`, both `null` for an unpinned cell, and it is listed after the drag style; in StyleX a later `null` removes the earlier value, the same cause that stripped `position` in issue-00017. A dragged unpinned column or row could lose its `transform` or its raised `zIndex`.
  resolution: plan-00023 phase 12. Reproduced for columns, disproved for rows. `Dragging beside a pinned column` (`columnsDraggable` and `columnsPinnable`, a keyboard drag of the unpinned `author` column) failed first: the dragged header's computed `transform` was `none`. `transform: translateZ(0)` and `zIndex` now sit in the static `pinnedSticky` (with `position: sticky`) and `pinning` carries only geometry, so the drag's values survive; the story passes (the pinned header and body cells compute `position: sticky`, the dragged header has a transform and a raised layer). A row drag never met the style: its drag style is on the `tr` and `pinning` only reaches cells; `Draggable rows, end pinned column` now holds that (the held row keeps its dashed outline and dimming, the pinned cell is sticky at the end edge). `getPinningStyles` keeps its return shape (public, unit-tested).
  trigger: None, closed.

## Solid and faded Buttons lose their boundary in forced colors

- status: resolved (2026-12-08)
  area: frontend/uilibs button
  summary: under `forcedColors: 'active'` a solid or faded `Button` showed only its text: its fill is repainted to the page and it had no border, so the target's edge disappeared (found by the phase 6 visual review, Chromium emulation). Slider and Calendar had not been checked in forced colors.
  resolution: plan-00023 phase 11. `forcedEdge` in `button.stylex.ts` (transparent, no style, zero width; `ButtonBorder`, solid, 1px under `forced-colors`) is spread into every solid and faded color, so the box is unchanged outside forced colors; the `Colors` story failed first (`no forced-colors rule sets border-color`) and reads every solid and faded color with `expectForcedColors` (which now counts `ButtonBorder` as a system color). Emulated Chromium shows each solid and faded button boxed. Slider and Calendar were checked in emulation: the Slider range, edge, and thumb draw, but the disabled range was repainted to the page and vanished (a `[data-disabled]` key beside the media query out-ranks it), fixed by nesting the disabled branch inside the media query (`GrayText`; the `States` play failed first); the Calendar's picked days and range draw `Highlight`, and its range-middle days gained a `borderPrimary` edge (3:1) because their faded fill is 1.07:1.
  trigger: None, closed.

## Light neutral edges of Alert and outline Badge are about 1.3:1

- status: resolved (2026-12-08)
  area: frontend/uilibs tokens
  summary: the neutral `Alert` and the outline `Badge` edge in light measure about 1.2:1 (`borderNeutralFaded` on the page; 1.32:1 is `borderNeutral`) against the page (phase 6 visual review). Whether the phase 6 border test covered the neutral role was not confirmed.
  resolution: plan-00023 phase 11. Confirmed: `contrast.test.ts` `roles` is Primary, Critical, Positive, and Warning, so neutral edges were never paired. Decision: keep the look and record the exemption. A Badge is a label and a neutral Alert is a notice, neither is a control or a state a user has to find, and the text inside is 4.5:1 (WCAG 1.4.11 asks for the parts that identify a control or a state), so the edge is a divider. The test now says why neutral is not in the role list and pins the Alert's text on its surface (`backgroundElevationBase`) at 4.5:1 in both themes; `design-system.mdx` ("Border") records the exemption, and that a control inside a neutral Alert keeps its own `borderControl` edge.
  trigger: None, closed.

## The Slider takes no size

- status: resolved (2026-12-08)
  area: frontend/uilibs slider
  summary: `Progress` and `Meter` take `size`, the Slider did not (`packages/uilibs/src/base/slider/slider.tsx` had none), so the track and the thumb were one height; `AGENTS.md` says a control takes `size` (audit-00006 F-34). The owner deferred it to its own plan on 2026-12-08.
  resolution: plan-00024. `Slider` takes `size: 'small' | 'medium' | 'large'` (default `medium`, the old look): track 2, 4, or 6 px and thumb 10, 12, or 16 px, and the pointer target is 24 px at every size (`::after` placed by insets, which an auto margin would not center once the target outgrows the thumb). The `Sizes` story failed first (every thumb was 12 px) and now measures the track and thumb box per size, the target (computed size and a point 11 px off center still hits the thumb), and the forced-colors rules per size, for both orientations. The small thumb composes `unit.x1_5` and `unit.x1` because `unit` has no 10 px step.
  trigger: None, closed.

## The light Calendar has no surface of its own

- status: wontfix (owner, 2026-12-08: keep the bare light Calendar unframed, as the painter recommended; inside a popover the popup is the surface)
  area: frontend/uilibs calendar
  summary: in dark the Calendar sits on `backgroundElevationBase` (lighter than the page), in light that token is the page color (`oklch(1 0 89.88)`), so a bare Calendar shows no panel (audit-00006 F-34; screenshots 2026-12-08). A surface in light would need a border or a shadow.
  plan: none; a look decision for the owner (`painter` can draw options).
  trigger: reopen when a page places a bare Calendar where it needs a visible boundary; the treatment is `ring.outline` from `utils.stylex.ts` on the Calendar root (no new token), never inside a Popover or Sheet.
  note: inside a Popover (the date pickers) the popup is the surface, so only the bare Calendar is affected.

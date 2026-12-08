---
status: open
created: 2026-12-08T16:44:34+07:00
updated: 2026-12-08T18:56:57+07:00
summary: "Follow-ups from plan-00023: grid row tints have no text twin, the webapp notifications ScrollArea is unnamed, the dynamic pinning style may strip a drag style's transform and zIndex (phase 12, open); the Slider takes no `size` and the light Calendar has no surface (owner decisions, open); solid and faded Button edges in forced colors and the light neutral Alert and Badge edges are resolved (phase 11)."
count: 7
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

- status: open
  area: frontend/uilibs slider
  summary: `Progress` and `Meter` take `size`, the Slider does not (`packages/uilibs/src/base/slider/slider.tsx` has none), so the track and the thumb are one height; `AGENTS.md` says a control takes `size` (audit-00006 F-34).
  plan: none; the owner decides.
  trigger: the owner asks for Slider sizes, or a form needs a denser Slider.
  note: adding `size` is a public API change (`slider.mdx`, the `Sizes` story, `controlSizes` composition) that plan-00023 does not name, so phase 11 left it.

## The light Calendar has no surface of its own

- status: open
  area: frontend/uilibs calendar
  summary: in dark the Calendar sits on `backgroundElevationBase` (lighter than the page), in light that token is the page color (`oklch(1 0 89.88)`), so a bare Calendar shows no panel (audit-00006 F-34; screenshots 2026-12-08). A surface in light would need a border or a shadow.
  plan: none; a look decision for the owner (`painter` can draw options).
  trigger: the owner wants the Calendar boxed in light, or a page shows it unframed and it reads as loose.
  note: inside a Popover (the date pickers) the popup is the surface, so only the bare Calendar is affected.

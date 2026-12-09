---
status: resolved
created: 2026-12-08T15:13:15+07:00
updated: 2026-12-08T16:00:00+07:00
summary: "Two gaps found while proving forced colors in plan-00023 phase 4, both resolved on 2026-12-08: the data grid cell-selection overlay was positioned against the scroll area, not its cell, and the Portext slash menu row had no cue for its highlight in forced colors."
count: 2
---

# Selection cues the forced-colors pass left open

## The range edge and the focus ring draw at the table's edges

- status: resolved (2026-12-08)
  area: frontend/uilibs data grid
  summary: an unpinned `td` of a cell-selection grid computes `position: static`, so its `::before` overlay (`dataGridCellSelectionStyles.beforeOverlay`, `data-grid.stylex.ts:165`) is absolutely positioned against the scroll area: in `data-components-datagrid-editing--spreadsheet-editing`, after a drag from one cell to another, the focused cell's `::before` computes `1060px x 305px` (the scroll area) and the primary edge shows only at the table's outer edges, not around the six selected cells. The cause is likely the dynamic `pinning` style (`data-grid-table.stylex.ts:109`, `position: pin.position`), listed after the selection styles and given `null` for an unpinned cell (`data-grid-table-utils.tsx:223`): in StyleX a `null` in a later style removes the earlier `position: relative` of `dataGridCellSelectionStyles.cell`, although the doc comment on `DataGridPinningStyle` says `null` "leaves the property to the cell's other styles". The same happens in normal and forced colors, so the perimeter and the anchor ring are missing in every mode; only the 4 % tint and the anchor's unfilled cell remain.
  plan: none yet (found in plan-00023 phase 4; the `forced-colors` branches of the edges are in place and take effect once the overlay is positioned).
  trigger: the owner decides; the smallest fix is `position: isPinned ? 'sticky' : 'relative'`, which makes every grid cell a positioned box, so it needs a pass over pinned and sticky layouts before it lands.
  resolved: the cause was confirmed: a `null` in the dynamic `pinning` style removed the earlier `position: relative`. `position` left `pinning` and `DataGridPinningStyle` (`data-grid-table.stylex.ts`) and a pinned cell takes the static `pinnedSticky` (listed before `pinning`) at the three call sites (`data-grid-table-head.tsx`, `data-grid-table-body.tsx`, `data-grid-table-virtual.tsx`), so an unpinned cell keeps `position: relative` and no cell beyond the pinned ones changes. The `Spreadsheet editing` story, with the SKU column pinned, drags a range across a pinned and a plain column and its play asserts every selected cell's `::before` box matches the cell and the pinned cell is `sticky`; it fails without the fix (overlay 572 px off) and passes in light and dark. Live in Chromium (light, dark, `forcedColors: active`): the overlay is cell-sized, the range perimeter is 2 px `Highlight` in forced colors and the anchor ring draws.
  note: verified 2026-12-08 in Chromium against a running Storybook, with the tree at the phase 4 working state (the overlay and `pinning` code is unchanged by phase 4). The story gate passes because no play looks at the overlay's geometry.

## The Portext slash menu row has no highlight cue in forced colors

- status: resolved (2026-12-08)
  area: frontend/uilibs portext
  summary: `slashItem` (`portext-menus.stylex.ts:84`) hides the `highlightedItem` bar with `'::before': { display: 'none' }` because the highlight is the row's own fill, and forced colors repaint that fill to the page, so the highlighted row of the slash menu is indistinguishable from the rest. A `forced-colors` condition inside that `::before` (or an outline on the row) does not type-check as a `style` prop: `StyleXStyles` rejects a conditional value under a pseudo-element, and a two-level condition on a longhand infers `unknown`.
  plan: none yet (the shared `highlightedItem` bar, the Select, Combobox, Autocomplete, the menus, and Command are fixed in plan-00023 phase 4).
  trigger: the owner decides; the smallest fix is a data attribute the row sets (such as `data-plain-highlight`) and a `highlightedItem` rule that keeps the bar in forced colors only for it, so the condition sits in `popup.stylex.ts` and not in a typed `style`.
  resolved: the slash row sets `data-plain-highlight` (`suggest-menu.tsx`) and `highlightedItem` (`popup.stylex.ts`) takes `display: none` for the bar of such a row except `@media (forced-colors: active)`, where it is `block`; the `display: none` of `slashItem` is gone. The `Slash open` story's play reads the bar hidden outside forced colors and the shipped forced-colors rule that shows it; it fails without the fix and passes in light and dark. Live in Chromium with `forcedColors: active` (light, dark): the highlighted row's bar is `Highlight` and the others stay transparent.
  note: found 2026-12-08 by reading the styles while proving phase 4 (the slash menu was not rendered under forced colors, so the missing cue is read from the rules, not seen); a first attempt (an inset `Highlight` outline) failed the typecheck and was dropped, not shipped.

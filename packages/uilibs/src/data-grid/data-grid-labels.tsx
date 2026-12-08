/**
 * Every built-in user-facing string in the data grid, overridable in one
 * place: `<DataGrid labels={{ ... }} />`. Functions stand in for anything
 * interpolated so pluralization and word order live in the label, never in
 * string concatenation at a call site.
 *
 * Precedence, most specific wins: a component-level prop (`rowCreateLabel`,
 * `loadingMessage`, the pagination label props) beats the matching entry of
 * `labels`, which beats the built-in default.
 */

import { defaultDragLabels } from '../extra/sortable/drag-announcements'
import type { DragLabels } from '../extra/sortable/drag-announcements'

/** `DragLabels` (`instructions`, `pickedUp`, `movedOver`, `dropped`, `cancelled`) is what a screen reader hears while a row or column is dragged with the keyboard; it names the row or column, as Kanban does. */
export interface DataGridLabels extends DragLabels {
  /* The column header menu. */
  sortAscending: string
  sortDescending: string
  pinColumnStart: string
  pinColumnEnd: string
  moveColumnStart: string
  moveColumnEnd: string
  columnsMenu: string
  unpinColumn: (title: string) => string
  toggleColumns: string
  /** The name of a column's resize separator, a function of the column title. */
  resizeColumn: (title: string) => string
  /** The spoken value of a resize separator, a function of the column width in px. */
  columnWidth: (width: number) => string
  /* Row and cell affordances. */
  rowCreate: string
  /* A row control names its row, so ten rows give ten different names. */
  pinRow: (name: string) => string
  unpinRow: (name: string) => string
  selectRow: (name: string) => string
  selectAll: string
  expandRow: (name: string) => string
  collapseRow: (name: string) => string
  dragToReorderRow: (name: string) => string
  dragToReorderColumn: (title: string) => string
  /** A row's name when `getRowLabel` is absent; `position` is 1-based in the data. */
  rowNumber: (position: number) => string
  reorderingUnavailable: string
  /* Grid states. */
  loading: string
  /** Announced when loading ends; `count` is the rows now on the page. */
  loaded: (count: number) => string
  empty: string
  allRowsLoaded: string
  /* Pagination. */
  rowsPerPage: string
  paginationInfo: (info: { from: number; to: number; count: number }) => string
  /** The name of the navigation landmark around the page buttons. */
  pagination: string
  previousPage: string
  nextPage: string
  goToPage: (page: number) => string
  paginationEllipsis: string
  /** The name of the ellipsis button before the page buttons, a function of the page it jumps to (1-based). Since v0.12.0. */
  previousPageGroup: (page: number) => string
  /** The name of the ellipsis button after the page buttons, a function of the page it jumps to (1-based). Since v0.12.0. */
  nextPageGroup: (page: number) => string
  /* The faceted column filter. */
  filterSelectedCount: (count: number) => string
  filterNoResults: string
  filterClear: string
  /* Selection bar, cell status, and row status. */
  /** The name of the selection bar's button that clears the selection. Since v0.12.0. */
  selectionClear: string
  /** Said, as hidden text in the cell, for a cell `getCellStatus` marks `dirty`. Since v0.12.0. */
  cellDirty: string
  /** Said, as hidden text in the cell, for a cell `getCellStatus` marks `invalid`. Since v0.12.0. */
  cellInvalid: string
  /** Said, as hidden text in the row's first cell, for a row `getRowStatus` marks `new`. Since v0.12.0. */
  rowNew: string
  /** Said, as hidden text in the row's first cell, for a row `getRowStatus` marks `dirty`. Since v0.12.0. */
  rowDirty: string
  /** Said, as hidden text in the row's first cell, for a row `getRowStatus` marks `deleted`. Since v0.12.0. */
  rowDeleted: string
}

const DEFAULT_DATA_GRID_LABELS: DataGridLabels = {
  ...defaultDragLabels,
  sortAscending: 'Asc',
  sortDescending: 'Desc',
  pinColumnStart: 'Pin to left',
  pinColumnEnd: 'Pin to right',
  moveColumnStart: 'Move to left',
  moveColumnEnd: 'Move to right',
  columnsMenu: 'Columns',
  unpinColumn: (title) => `Unpin ${title} column`,
  toggleColumns: 'Toggle Columns',
  resizeColumn: (title) => `Resize ${title} column`,
  columnWidth: (width) => `${width} px`,
  rowCreate: 'Add row',
  pinRow: (name) => `Pin ${name}`,
  unpinRow: (name) => `Unpin ${name}`,
  selectRow: (name) => `Select ${name}`,
  selectAll: 'Select all',
  expandRow: (name) => `Expand ${name}`,
  collapseRow: (name) => `Collapse ${name}`,
  dragToReorderRow: (name) => `Drag to reorder ${name}`,
  dragToReorderColumn: (title) => `Drag to reorder ${title} column`,
  rowNumber: (position) => `Row ${position}`,
  reorderingUnavailable: 'Reordering unavailable',
  loading: 'Loading...',
  loaded: (count) => (count === 1 ? '1 row loaded' : `${count} rows loaded`),
  empty: 'No data available',
  allRowsLoaded: 'All records loaded',
  rowsPerPage: 'Rows per page',
  paginationInfo: ({ from, to, count }) => `${from} - ${to} of ${count}`,
  pagination: 'Pagination',
  previousPage: 'Go to previous page',
  nextPage: 'Go to next page',
  goToPage: (page) => `Go to page ${page}`,
  paginationEllipsis: '...',
  previousPageGroup: (page) => `Previous pages, go to page ${page}`,
  nextPageGroup: (page) => `Next pages, go to page ${page}`,
  filterSelectedCount: (count) => `${count} selected`,
  filterNoResults: 'No results found.',
  filterClear: 'Clear filters',
  selectionClear: 'Clear',
  cellDirty: 'Edited',
  cellInvalid: 'Invalid',
  rowNew: 'New',
  rowDirty: 'Edited',
  rowDeleted: 'Deleted'
}
Object.freeze(DEFAULT_DATA_GRID_LABELS)

/**
 * A shallow merge, deliberately: a deep merge would leak a default back into a function-valued
 * label the consumer replaced. With no overrides the frozen default is returned as-is, so the
 * merge is free to run on every render without producing a new identity.
 */
export function mergeDataGridLabels(overrides?: Partial<DataGridLabels>): DataGridLabels {
  if (!overrides) return DEFAULT_DATA_GRID_LABELS
  return { ...DEFAULT_DATA_GRID_LABELS, ...overrides }
}

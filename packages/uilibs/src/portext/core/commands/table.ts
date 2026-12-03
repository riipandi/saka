import type { Node, NodeType } from 'prosemirror-model'
import { Selection, type Command } from 'prosemirror-state'
import {
  deleteColumn,
  deleteRow,
  deleteTable,
  goToNextCell,
  isInTable,
  selectedRect
} from 'prosemirror-tables'
import { createKey, type PortextKeyOptions } from '../keys'
import type { PortextTableAlign } from '../schema'
import { columnAlignments, columnWidths, headerRowCount } from '../table-shape'
import { placeBlock } from './insert'

// Table commands. They keep what the PT table can say true at every step, so the value the editor
// emits never has to be corrected on the way out:
// - every row has the same number of cells (a column is added to every row);
// - a column's `align` is on every cell of it, and a new row copies it;
// - header cells are the cells of the first rows and nothing else: a row inserted above or inside
//   the header rows is a header row, one inserted below them is a body row.
// - a column's width is the `colwidth` of its cells, and the converter reads it off the first
//   row: a column added gets cells with none (it takes its share), a column deleted takes its width
//   with it, and a row added carries the widths of the columns, so a row above the first one does
//   not lose them. The widths stay aligned with their columns.
// Merging and splitting cells are not here: the PT table has no merged cells.
//
// The commands that create cells and rows are factories that take the key options.
//
// Each command acts on the row, the column, or the rectangle of cells that holds the selection (a
// cell selection acts on every row or column it spans), and is false outside a table.

const emptyCell = (
  type: NodeType,
  options: PortextKeyOptions,
  align: PortextTableAlign | null = null,
  width: number | null = null
) =>
  type.create(
    { key: createKey(options), align, colwidth: width && [width] },
    type.schema.nodes.textblock!.create({ key: createKey(options) })
  )

/** Since v0.3.0. */
export interface PortextTableOptions extends PortextKeyOptions {
  /** Rows, the header row included; default 3. */
  rows?: number
  /** Columns; default 3. */
  columns?: number
  /** Whether the first row is a header row; default true. */
  headerRow?: boolean
}

/**
 * Inserts an empty table (3×3 with a header row by default) as `placeBlock` places a block, and
 * puts the cursor in its first cell. A cursor inside a table inserts it after that table.
 * Since v0.3.0.
 */
export const insertTable =
  (tableOptions: PortextTableOptions = {}): Command =>
  (state, dispatch) => {
    const { rows = 3, columns = 3, headerRow = true } = tableOptions
    if (!Number.isInteger(rows) || !Number.isInteger(columns) || rows < 1 || columns < 1) {
      return false
    }
    const {
      table,
      table_row: rowType,
      table_cell: cellType,
      table_header: headerType
    } = state.schema.nodes
    const key = createKey(tableOptions)
    const node = table!.create(
      { key },
      Array.from({ length: rows }, (_, index) =>
        rowType!.create(
          { key: createKey(tableOptions) },
          Array.from({ length: columns }, () =>
            emptyCell(headerRow && index === 0 ? headerType! : cellType!, tableOptions)
          )
        )
      )
    )
    const tr = placeBlock(state.tr, node, tableOptions)
    if (!tr) return false
    if (dispatch) {
      tr.doc.forEach((child, offset) => {
        if (child.attrs.key !== key) return
        const first = Selection.findFrom(tr.doc.resolve(offset + 1), 1, true)
        if (first) tr.setSelection(first)
      })
      dispatch(tr.scrollIntoView())
    }
    return true
  }

/** The offset of the child `index` of `parent` from the start of its content. */
function offsetOfChild(parent: Node, index: number) {
  let offset = 0
  for (let i = 0; i < index; i++) offset += parent.child(i).nodeSize
  return offset
}

const addRow =
  (side: 'before' | 'after') =>
  (options: PortextKeyOptions = {}): Command =>
  (state, dispatch) => {
    if (!isInTable(state)) return false
    if (dispatch) {
      const { top, bottom, tableStart, table } = selectedRect(state)
      const at = side === 'before' ? top : bottom
      const {
        table_row: rowType,
        table_cell: cellType,
        table_header: headerType
      } = state.schema.nodes
      const type = at < headerRowCount(table) ? headerType! : cellType!
      const widths = columnWidths(table)
      const row = rowType!.create(
        { key: createKey(options) },
        columnAlignments(table).map((align, column) =>
          emptyCell(type, options, align, widths[column])
        )
      )
      dispatch(state.tr.insert(tableStart + offsetOfChild(table, at), row).scrollIntoView())
    }
    return true
  }

/** A row above the first row the selection spans, or below the last one. Since v0.3.0. */
export const addTableRowBefore = addRow('before')
/** Since v0.3.0. */
export const addTableRowAfter = addRow('after')

const addColumn =
  (side: 'before' | 'after') =>
  (options: PortextKeyOptions = {}): Command =>
  (state, dispatch) => {
    if (!isInTable(state)) return false
    if (dispatch) {
      const { left, right, tableStart, table } = selectedRect(state)
      const at = side === 'before' ? left : right
      const headerRows = headerRowCount(table)
      const { table_cell: cellType, table_header: headerType } = state.schema.nodes
      const tr = state.tr
      table.forEach((row, rowOffset, rowIndex) => {
        const pos = tableStart + rowOffset + 1 + offsetOfChild(row, at)
        const type = rowIndex < headerRows ? headerType! : cellType!
        tr.insert(tr.mapping.map(pos), emptyCell(type, options))
      })
      dispatch(tr.scrollIntoView())
    }
    return true
  }

/**
 * A column left of the first column the selection spans, or right of the last one.
 * Since v0.3.0.
 */
export const addTableColumnBefore = addColumn('before')
/** Since v0.3.0. */
export const addTableColumnAfter = addColumn('after')

/**
 * Delete the rows, or the columns, the selection spans; false when that is every one of them (the
 * command for that is `deleteWholeTable`). The library only refuses once it dispatches, so a dry
 * run (`canRun`) would say yes to the last row: the check is made here first. Since v0.3.0.
 */
export const deleteTableRow: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { top, bottom, map } = selectedRect(state)
  if (top === 0 && bottom === map.height) return false
  return deleteRow(state, dispatch)
}

/** Since v0.3.0. */
export const deleteTableColumn: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { left, right, map } = selectedRect(state)
  if (left === 0 && right === map.width) return false
  return deleteColumn(state, dispatch)
}

/**
 * Tab and Shift-Tab: the next cell, or the previous one, with its text selected. False in the
 * last cell going forward and the first going back, so the key goes on and focus can leave.
 * Since v0.3.0.
 */
export const goToNextTableCell: Command = goToNextCell(1)
/** Since v0.3.0. */
export const goToPreviousTableCell: Command = goToNextCell(-1)

/** Deletes the table that holds the selection. Since v0.3.0. */
export const deleteWholeTable: Command = deleteTable

/**
 * Makes the first row a header row, or, when the table has header rows, makes all of them plain
 * rows. Since v0.3.0.
 */
export const toggleTableHeaderRow: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  if (dispatch) {
    const { tableStart, table } = selectedRect(state)
    const headerRows = headerRowCount(table)
    const { table_cell: cellType, table_header: headerType } = state.schema.nodes
    const type = headerRows > 0 ? cellType! : headerType!
    const tr = state.tr
    table.forEach((row, rowOffset, rowIndex) => {
      if (rowIndex >= Math.max(headerRows, 1)) return
      row.forEach((cell, cellOffset) => {
        tr.setNodeMarkup(tableStart + rowOffset + 1 + cellOffset, type, cell.attrs)
      })
    })
    dispatch(tr)
  }
  return true
}

/** Aligns the columns the selection spans; `null` removes the alignment. Since v0.3.0. */
export const setTableColumnAlign =
  (align: PortextTableAlign | null): Command =>
  (state, dispatch) => {
    if (!isInTable(state)) return false
    if (dispatch) {
      const { left, right, tableStart, table } = selectedRect(state)
      const tr = state.tr
      table.forEach((row, rowOffset) => {
        row.forEach((cell, cellOffset, column) => {
          if (column < left || column >= right || cell.attrs.align === align) return
          tr.setNodeMarkup(tableStart + rowOffset + 1 + cellOffset, undefined, {
            ...cell.attrs,
            align
          })
        })
      })
      if (tr.docChanged) dispatch(tr)
    }
    return true
  }

/**
 * Gives every column of the table that holds the selection its share again: the `colwidth` of
 * every cell goes. False outside a table and when no column has a width, so a menu item can read
 * `canRun`. This is the keyboard path of resizing, which is a pointer drag in the library.
 * Since v0.3.0.
 */
export const resetColumnWidths: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { tableStart, table } = selectedRect(state)
  const tr = state.tr
  table.forEach((row, rowOffset) => {
    row.forEach((cell, cellOffset) => {
      if (cell.attrs.colwidth == null) return
      tr.setNodeMarkup(tableStart + rowOffset + 1 + cellOffset, undefined, {
        ...cell.attrs,
        colwidth: null
      })
    })
  })
  if (!tr.docChanged) return false
  if (dispatch) dispatch(tr)
  return true
}

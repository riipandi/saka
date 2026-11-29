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
import { randomKey } from '../keys'
import type { PortextTableAlign } from '../schema'
import { columnAlignments, headerRowCount } from '../table-shape'
import { placeBlock } from './insert'

// Table commands. They keep what the PT table can say true at every step, so the value the editor
// emits never has to be corrected on the way out:
// - every row has the same number of cells (a column is added to every row);
// - a column's `align` is on every cell of it, and a new row copies it;
// - header cells are the cells of the first rows and nothing else: a row inserted above or inside
//   the header rows is a header row, one inserted below them is a body row.
// Merging and splitting cells are not here: the PT table has no merged cells.
//
// Each command acts on the row, the column, or the rectangle of cells that holds the selection (a
// cell selection acts on every row or column it spans), and is false outside a table.

const emptyCell = (type: NodeType, align: PortextTableAlign | null = null) =>
  type.create(
    { key: randomKey(), align },
    type.schema.nodes.textblock!.create({ key: randomKey() })
  )

export interface PortextTableOptions {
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
 */
export const insertTable =
  ({ rows = 3, columns = 3, headerRow = true }: PortextTableOptions = {}): Command =>
  (state, dispatch) => {
    if (!Number.isInteger(rows) || !Number.isInteger(columns) || rows < 1 || columns < 1) {
      return false
    }
    const {
      table,
      table_row: rowType,
      table_cell: cellType,
      table_header: headerType
    } = state.schema.nodes
    const key = randomKey()
    const node = table!.create(
      { key },
      Array.from({ length: rows }, (_, index) =>
        rowType!.create(
          { key: randomKey() },
          Array.from({ length: columns }, () =>
            emptyCell(headerRow && index === 0 ? headerType! : cellType!)
          )
        )
      )
    )
    const tr = placeBlock(state.tr, node)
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
  (side: 'before' | 'after'): Command =>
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
      const row = rowType!.create(
        { key: randomKey() },
        columnAlignments(table).map((align) => emptyCell(type, align))
      )
      dispatch(state.tr.insert(tableStart + offsetOfChild(table, at), row).scrollIntoView())
    }
    return true
  }

/** A row above the first row the selection spans, or below the last one. */
export const addTableRowBefore: Command = addRow('before')
export const addTableRowAfter: Command = addRow('after')

const addColumn =
  (side: 'before' | 'after'): Command =>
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
        tr.insert(tr.mapping.map(pos), emptyCell(type))
      })
      dispatch(tr.scrollIntoView())
    }
    return true
  }

/** A column left of the first column the selection spans, or right of the last one. */
export const addTableColumnBefore: Command = addColumn('before')
export const addTableColumnAfter: Command = addColumn('after')

/**
 * Delete the rows, or the columns, the selection spans; false when that is every one of them (the
 * command for that is `deleteWholeTable`). The library only refuses once it dispatches, so a dry
 * run (`canRun`) would say yes to the last row: the check is made here first.
 */
export const deleteTableRow: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { top, bottom, map } = selectedRect(state)
  if (top === 0 && bottom === map.height) return false
  return deleteRow(state, dispatch)
}

export const deleteTableColumn: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { left, right, map } = selectedRect(state)
  if (left === 0 && right === map.width) return false
  return deleteColumn(state, dispatch)
}

/**
 * Tab and Shift-Tab: the next cell, or the previous one, with its text selected. False in the
 * last cell going forward and the first going back, so the key goes on and focus can leave.
 */
export const goToNextTableCell: Command = goToNextCell(1)
export const goToPreviousTableCell: Command = goToNextCell(-1)

/** Deletes the table that holds the selection. */
export const deleteWholeTable: Command = deleteTable

/**
 * Makes the first row a header row, or, when the table has header rows, makes all of them plain
 * rows.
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

/** Aligns the columns the selection spans; `null` removes the alignment. */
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

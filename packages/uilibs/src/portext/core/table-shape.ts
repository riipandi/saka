import type { Node } from 'prosemirror-model'
import { portextTableAligns, type PortextTableAlign } from './schema'

// What a ProseMirror `table` node means in Portable Text terms. The PT table has a number of header
// rows, one alignment and one optional width per column, and no merged cells and no header
// columns; these functions read those facts off a table node, so the converter and the commands
// agree on them. The converter is what makes the value canonical: whatever the document holds (a header
// column from pasted HTML, a short row, a column whose cells disagree on alignment), the PT value
// it writes has the shape above.

const tableAligns = new Set<string>(portextTableAligns)

/** Since v0.3.0. */
export const isTableAlign = (value: unknown): value is PortextTableAlign =>
  typeof value === 'string' && tableAligns.has(value)

const isHeaderCell = (cell: Node) => cell.type.spec.tableRole === 'header_cell'

/**
 * The number of header rows: the rows at the top whose cells are all header cells. A header cell in
 * any other place (a header column, a header row below a body row) is not one: the PT table cannot
 * say so, and `docToPt` writes it as a plain cell. Since v0.3.0.
 */
export function headerRowCount(table: Node): number {
  let count = 0
  for (; count < table.childCount; count++) {
    const row = table.child(count)
    let allHeaders = row.childCount > 0
    row.forEach((cell) => {
      if (!isHeaderCell(cell)) allHeaders = false
    })
    if (!allHeaders) break
  }
  return count
}

/** The width of the widest row; rows are all this wide unless the table is broken. Since v0.3.0. */
export function tableWidth(table: Node): number {
  let width = 0
  table.forEach((row) => {
    width = Math.max(width, row.childCount)
  })
  return width
}

/**
 * The alignment of each column. A column's cells all carry it (`ptToDoc` and the commands keep
 * them equal), and the first row's cell is the one that is read, so a cell of another row that
 * disagrees (pasted HTML can) is not part of the value. Since v0.3.0.
 */
export function columnAlignments(table: Node): Array<PortextTableAlign | null> {
  const first = table.firstChild
  return Array.from({ length: tableWidth(table) }, (_, column) => {
    const align = first?.maybeChild(column)?.attrs.align
    return isTableAlign(align) ? align : null
  })
}

/** A width `columnResizing` wrote, as the whole CSS pixels PT stores; `null` for none or nonsense. */
function pixelWidth(width: unknown): number | null {
  if (typeof width !== 'number' || !Number.isFinite(width)) return null
  const rounded = Math.round(width)
  return rounded >= 1 ? rounded : null
}

/**
 * The width of each column in CSS pixels, `null` for a column that takes its share of the rest. A
 * column's cells all carry it, and the first row's cell is the one that is read, as for alignment.
 * `columnResizing` writes a fractional width when the page is zoomed; PT keeps whole pixels.
 * Since v0.3.0.
 */
export function columnWidths(table: Node): Array<number | null> {
  const first = table.firstChild
  return Array.from({ length: tableWidth(table) }, (_, column) => {
    const widths: unknown = first?.maybeChild(column)?.attrs.colwidth
    return Array.isArray(widths) ? pixelWidth(widths[0]) : null
  })
}

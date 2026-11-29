/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { redo, undo } from 'prosemirror-history'
import { DOMParser, DOMSerializer, type Node } from 'prosemirror-model'
import { EditorState, TextSelection, type Command } from 'prosemirror-state'
import { CellSelection, columnResizingPluginKey, tableEditingKey } from 'prosemirror-tables'
import type { EditorView } from 'prosemirror-view'
import { afterEach, describe, expect, it } from 'vitest'
import * as allCommands from './commands'
import {
  addTableColumnAfter,
  addTableColumnBefore,
  addTableRowAfter,
  addTableRowBefore,
  deleteTableColumn,
  deleteTableRow,
  deleteWholeTable,
  insertTable,
  resetColumnWidths,
  setTableColumnAlign,
  toggleTableHeaderRow
} from './commands'
import { docToPt, ptToDoc } from './convert'
import { portextFixtures } from './fixtures'
import { fromMarkdown, toMarkdown } from './markdown'
import { pasteToSlice } from './paste'
import { columnHandleWidth, columnMinWidth } from './plugins'
import { portextPmSchema } from './pm-schema'
import {
  createEditor,
  destroyEditors,
  paragraph,
  press,
  select,
  type,
  undoSteps,
  spansOf,
  valueOf
} from './test-editor'
import { canRun } from './toolbar-state'
import type { PortextTable, PortextValue } from './types'

afterEach(destroyEditors)

const hex12 = /^[0-9a-f]{12}$/

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────

// The tests feed malformed values on purpose and read fields of values whose shape they know.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const asValue = (value: unknown) => value as PortextValue
const convert = (value: unknown) => docToPt(ptToDoc(asValue(value)))

const firstTable = (doc: Node): { node: Node; pos: number } => {
  let found: { node: Node; pos: number } | undefined
  doc.descendants((node, pos) => {
    if (node.type.name === 'table') found ??= { node, pos }
    return !found
  })
  if (!found) throw new Error('no table in the document')
  return found
}

/** The text of every cell of the first table, row by row. */
const grid = (view: EditorView) => {
  const rows: string[][] = []
  firstTable(view.state.doc).node.forEach((row) => {
    const cells: string[] = []
    row.forEach((cell) => cells.push(cell.textBetween(0, cell.content.size, '|')))
    rows.push(cells)
  })
  return rows
}

/** Whether each cell of the first table is a header cell. */
const headerFlags = (view: EditorView) => {
  const rows: boolean[][] = []
  firstTable(view.state.doc).node.forEach((row) => {
    const flags: boolean[] = []
    row.forEach((cell) => flags.push(cell.type.name === 'table_header'))
    rows.push(flags)
  })
  return rows
}

/** The `align` attribute of each cell of the first table. */
const alignGrid = (view: EditorView) => {
  const rows: unknown[][] = []
  firstTable(view.state.doc).node.forEach((row) => {
    const aligns: unknown[] = []
    row.forEach((cell) => aligns.push(cell.attrs.align))
    rows.push(aligns)
  })
  return rows
}

/** The position inside the first text block of a cell of the first table, `end` for its end. */
function cellCursor(view: EditorView, row: number, column: number, end = false) {
  const start = cellPos(view, row, column) + 2
  return end ? start + view.state.doc.resolve(start).parent.content.size : start
}

const cursorInCell = (view: EditorView, row: number, column: number, end = false) =>
  select(view, cellCursor(view, row, column, end))

/** What the selection sits in: the text of its text block. */
const here = (view: EditorView) => view.state.selection.$from.parent.textContent

const isTable = (block: { _type: string }): block is PortextTable => block._type === 'table'
const tablesIn = (value: PortextValue) => value.filter(isTable)
const tablesOf = (view: EditorView) => tablesIn(valueOf(view))

/** The position before a cell of the first table (where a `CellSelection` points). */
function cellPos(view: EditorView, row: number, column: number) {
  const { node, pos } = firstTable(view.state.doc)
  let found = -1
  node.forEach((r, rowOffset, rowIndex) =>
    r.forEach((_cell, cellOffset, cellIndex) => {
      if (rowIndex === row && cellIndex === column) found = pos + 1 + rowOffset + 1 + cellOffset
    })
  )
  if (found < 0) throw new Error(`no cell ${row},${column}`)
  return found
}

const selectCells = (view: EditorView, from: [number, number], to: [number, number]) => {
  const { doc } = view.state
  const anchor = doc.resolve(cellPos(view, ...from))
  const head = doc.resolve(cellPos(view, ...to))
  view.dispatch(view.state.tr.setSelection(new CellSelection(anchor, head)))
}

const run = (view: EditorView, command: Command) => command(view.state, view.dispatch, view)

/**
 * The invariants of the PT table, read off the document and the value the editor would emit:
 * rows as wide as each other, `alignment` one entry per column and equal to the `align` of every
 * cell of its column, and header cells only in the rows at the top.
 */
function expectWellFormed(view: EditorView) {
  const flags = headerFlags(view)
  const width = flags[0]!.length
  for (const row of flags) expect(row).toHaveLength(width)
  for (const row of flags) expect(row.every(Boolean) || row.every((flag) => !flag)).toBe(true)
  const firstBody = flags.findIndex((row) => !row[0])
  const headerRows = firstBody === -1 ? flags.length : firstBody
  for (const row of flags.slice(headerRows)) expect(row.some(Boolean)).toBe(false)

  const [table] = tablesOf(view)
  expect(table!.headerRows).toBe(headerRows)
  expect(table!.rows).toHaveLength(flags.length)
  for (const row of table!.rows) expect(row.cells).toHaveLength(width)
  if (table!.alignment) expect(table!.alignment).toHaveLength(width)
  for (const aligns of alignGrid(view)) {
    expect(aligns).toEqual(Array.from({ length: width }, (_, i) => table!.alignment?.[i] ?? null))
  }
}

/** Every key of a table, with the path of the node that holds it. */
function tableKeys(table: PortextTable) {
  const keys = [table._key]
  for (const row of table.rows) {
    keys.push(row._key)
    for (const cell of row.cells) {
      keys.push(cell._key)
      for (const block of cell.value) {
        keys.push(block._key, ...block.children.map((span) => span._key))
      }
    }
  }
  return keys
}

// A well-formed table written by hand, in the canonical form (every key given).
const span = (text: string, key: string) => ({ _type: 'span', _key: key, text, marks: [] })
const textBlock = (text: string, key: string): Record<string, unknown> => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [],
  children: [span(text, `s${key}`)]
})
const cellOf = (text: string, key: string): Record<string, unknown> => ({
  _type: 'cell',
  _key: key,
  value: [textBlock(text, `b${key}`)]
})
const rowOf = (key: string, ...cells: Array<Record<string, unknown>>) => ({
  _type: 'row',
  _key: key,
  cells
})
const tableOf = (rows: unknown, fields: object = {}) => ({
  _type: 'table',
  _key: 'tttttttttttt',
  headerRows: 1,
  ...fields,
  rows
})
const goodRows = () => [
  rowOf('r1', cellOf('Wand', 'c11'), cellOf('Core', 'c12')),
  rowOf('r2', cellOf('Elder', 'c21'), cellOf('Thestral hair', 'c22'))
]

// A copy of the PT without any `_key`, for comparing values whose keys are fresh.
const strip = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value, (name, item) => (name === '_key' ? undefined : item)))

// A table built from nodes by hand, as a command, a paste, or a bug could leave it.
const th = 'table_header'
const td = 'table_cell'
const pmCell = (kind: typeof th | typeof td, text: string, align: string | null = null) =>
  portextPmSchema.nodes[kind]!.create(
    { align },
    portextPmSchema.nodes.textblock!.create({}, portextPmSchema.text(text))
  )
const pmRow = (...cells: Node[]) => portextPmSchema.nodes.table_row!.create({}, cells)
const pmTable = (rows: Node[]) =>
  portextPmSchema.topNodeType.create(null, [
    portextPmSchema.nodes.table!.create({ key: 'tttttttttttt' }, rows)
  ])
const headerRowsOf = (rows: Node[]) => tablesIn(docToPt(pmTable(rows)))[0]!.headerRows

// ── The converter ────────────────────────────────────────────────────────────────────────────

describe('portext table: the converter', () => {
  it('round-trips a 3×3 table with a header and an alignment identically', () => {
    // Written by hand, not read from the fixture: the plan's validation case.
    const x = [
      {
        _type: 'table',
        _key: 'tbl000000001',
        headerRows: 1,
        alignment: ['left', 'center', 'right'],
        rows: [
          rowOf(
            'rowaaaaaaaa1',
            cellOf('Name', 'cell00000001'),
            cellOf('Role', 'cell00000002'),
            cellOf('Novel', 'cell00000003')
          ),
          rowOf(
            'rowaaaaaaaa2',
            cellOf('Robert Langdon', 'cell00000004'),
            cellOf('Symbologist', 'cell00000005'),
            cellOf('Angels & Demons', 'cell00000006')
          ),
          rowOf(
            'rowaaaaaaaa3',
            cellOf('Sophie Neveu', 'cell00000007'),
            cellOf('Cryptologist', 'cell00000008'),
            cellOf('The Da Vinci Code', 'cell00000009')
          )
        ]
      }
    ]
    const before = structuredClone(x)
    expect(convert(x)).toStrictEqual(x)
    expect(x).toStrictEqual(before)
    // …and the same for the fixture, which also holds a list in a cell and other shapes.
    for (const name of ['tableGrid', 'tableWithList', 'tableVariants'] as const) {
      expect(convert(portextFixtures[name]), name).toStrictEqual(portextFixtures[name])
    }
  })

  it('maps rows, cells, and header rows to table, table_row, table_cell, and table_header', () => {
    const doc = ptToDoc(portextFixtures.tableGrid)
    const table = doc.child(0)
    expect(table.type.name).toBe('table')
    expect(table.attrs.key).toBe(portextFixtures.tableGrid[0]!._key)
    expect(table.childCount).toBe(3)
    const names = table.children.map((row) => row.children.map((cell) => cell.type.name))
    expect(names).toEqual([
      ['table_header', 'table_header', 'table_header'],
      ['table_cell', 'table_cell', 'table_cell'],
      ['table_cell', 'table_cell', 'table_cell']
    ])
    expect(table.children.map((row) => row.type.name)).toEqual([
      'table_row',
      'table_row',
      'table_row'
    ])
    expect(table.child(1).child(2).textContent).toBe('Angels & Demons')
    // alignment is a column attribute: every cell of a column carries it
    expect(table.children.map((row) => row.children.map((cell) => cell.attrs.align))).toEqual([
      ['left', 'center', 'right'],
      ['left', 'center', 'right'],
      ['left', 'center', 'right']
    ])
    // the keys of rows and cells are the PT `_key`s
    const [pt] = portextFixtures.tableGrid
    if (pt?._type !== 'table') throw new Error('fixture')
    expect(table.children.map((row) => row.attrs.key)).toEqual(pt.rows.map((row) => row._key))
    expect(table.child(2).children.map((cell) => cell.attrs.key)).toEqual(
      pt.rows[2]!.cells.map((cell) => cell._key)
    )
    expect(() => doc.check()).not.toThrow()
  })

  it('writes no header, no alignment, and two header rows as they came', () => {
    const [plain, twoHeaders] = portextFixtures.tableVariants
    const first = ptToDoc([plain!]).child(0)
    expect(
      first.children.every((row) => row.children.every((c) => c.type.name === 'table_cell'))
    ).toBe(true)
    const second = ptToDoc([twoHeaders!]).child(0)
    expect(second.children.map((row) => row.child(0).type.name)).toEqual([
      'table_header',
      'table_header',
      'table_cell'
    ])
    expect(convert([plain, twoHeaders])).toStrictEqual([plain, twoHeaders])
  })

  it('is canonical: headerRows is always written, alignment only when a column is aligned', () => {
    const input = tableOf(goodRows(), { headerRows: undefined, alignment: [null, null] })
    const [out] = tablesIn(convert([input]))
    expect(out!.headerRows).toBe(0)
    expect(out).not.toHaveProperty('alignment')
    const aligned = convert([tableOf(goodRows(), { alignment: [null, 'right'] })])
    expect(aligned[0]).toHaveProperty('alignment', [null, 'right'])
  })

  it('gives a header cell outside the first header rows no meaning: a header column is plain', () => {
    // a header column: the first cell of every row is a header cell
    expect(
      headerRowsOf([
        pmRow(pmCell(th, 'Slytherin'), pmCell(td, 'Serpent')),
        pmRow(pmCell(th, 'Gryffindor'), pmCell(td, 'Lion'))
      ])
    ).toBe(0)
    // a header row under a body row
    expect(
      headerRowsOf([
        pmRow(pmCell(td, 'a'), pmCell(td, 'b')),
        pmRow(pmCell(th, 'c'), pmCell(th, 'd'))
      ])
    ).toBe(0)
    // a row with only some header cells is not a header row
    expect(
      headerRowsOf([
        pmRow(pmCell(th, 'a'), pmCell(td, 'b')),
        pmRow(pmCell(td, 'c'), pmCell(td, 'd'))
      ])
    ).toBe(0)
    // the header rows at the top stay, and a header cell below them does not count
    expect(
      headerRowsOf([
        pmRow(pmCell(th, 'a'), pmCell(th, 'b')),
        pmRow(pmCell(td, 'c'), pmCell(td, 'd')),
        pmRow(pmCell(th, 'e'), pmCell(th, 'f'))
      ])
    ).toBe(1)
  })

  it('pads a short row with empty cells and reads the alignment off the first row', () => {
    const doc = pmTable([
      pmRow(pmCell(td, 'Harry', 'left'), pmCell(td, 'Ron'), pmCell(td, 'Hermione', 'right')),
      // short, and its cell disagrees with the first row
      pmRow(pmCell(td, 'Hedwig', 'right'))
    ])
    const [out] = tablesIn(docToPt(doc))
    expect(out!.alignment).toEqual(['left', null, 'right'])
    expect(
      out!.rows.map((r) => r.cells.map((c) => spansOf(c.value[0]!.children)[0]!.text))
    ).toEqual([
      ['Harry', 'Ron', 'Hermione'],
      ['Hedwig', '', '']
    ])
    expect(out!.rows[1]!.cells.every((c) => hex12.test(c._key))).toBe(true)
  })

  it('repairs the keys and the types of rows and cells, and the blocks in a cell', () => {
    const input = [
      {
        _type: 'table',
        // no key, and a row and a cell without `_type`
        headerRows: 1,
        rows: [
          {
            _key: 'r1',
            cells: [
              {
                _key: 'c1',
                value: [{ _type: 'block', children: [{ _type: 'span', text: 'Dobby' }] }]
              },
              { value: [textBlock('Kreacher', 'bk')] }
            ]
          },
          // a duplicate row key, and a duplicate cell key in one row
          { _type: 'row', _key: 'r1', cells: [cellOf('Winky', 'cx'), cellOf('Hokey', 'cx')] }
        ]
      }
    ]
    const [out] = tablesIn(convert(input))
    expect(out!._key).toMatch(hex12)
    expect(out!.rows.map((row) => row._type)).toEqual(['row', 'row'])
    expect(out!.rows[0]!.cells.map((c) => c._type)).toEqual(['cell', 'cell'])
    const rowKeys = out!.rows.map((row) => row._key)
    expect(rowKeys[0]).toBe('r1')
    expect(rowKeys[1]).toMatch(hex12)
    expect(out!.rows[0]!.cells[0]!._key).toBe('c1')
    expect(out!.rows[0]!.cells[1]!._key).toMatch(hex12)
    const winky = out!.rows[1]!.cells.map((c) => c._key)
    expect(winky[0]).toBe('cx')
    expect(winky[1]).toMatch(hex12)
    expect(winky[1]).not.toBe('cx')
    const dobby = out!.rows[0]!.cells[0]!.value[0]!
    expect(dobby._key).toMatch(hex12)
    expect(dobby.children[0]).toMatchObject({ text: 'Dobby', marks: [] })
    expect(dobby.children[0]!._key).toMatch(hex12)
    expect(new Set(tableKeys(out!).filter((k) => k.length === 12)).size).toBeGreaterThan(3)
  })
})

describe('portext table: a malformed table stays unknown, unchanged', () => {
  // Each case is a table that is not well formed in exactly one way (the list is in `convert.ts`).
  const cases: Record<string, unknown> = {
    'ragged rows': tableOf([
      rowOf('r1', cellOf('a', 'c1'), cellOf('b', 'c2')),
      rowOf('r2', cellOf('c', 'c3'))
    ]),
    'a row with no cells': tableOf([rowOf('r1')]),
    'no rows': tableOf([]),
    'rows that are not an array': tableOf('Elder'),
    'a row of the wrong type': tableOf([{ ...rowOf('r1', cellOf('a', 'c1')), _type: 'line' }]),
    'a cell of the wrong type': tableOf([rowOf('r1', { ...cellOf('a', 'c1'), _type: 'item' })]),
    'an empty cell value': tableOf([rowOf('r1', { _type: 'cell', _key: 'c1', value: [] })]),
    'an image in a cell': tableOf([
      rowOf('r1', {
        _type: 'cell',
        _key: 'c1',
        value: [{ _type: 'image', _key: 'i1', src: 'https://example.com/a.png' }]
      })
    ]),
    'a code block among the blocks of a cell': tableOf([
      rowOf('r1', {
        _type: 'cell',
        _key: 'c1',
        value: [textBlock('a', 'b1'), { _type: 'code', _key: 'k1', code: 'lumos' }]
      })
    ]),
    'headerRows above the number of rows': tableOf(goodRows(), { headerRows: 3 }),
    'a negative headerRows': tableOf(goodRows(), { headerRows: -1 }),
    'a fractional headerRows': tableOf(goodRows(), { headerRows: 1.5 }),
    'a headerRows that is a string': tableOf(goodRows(), { headerRows: '1' }),
    'an alignment that is short': tableOf(goodRows(), { alignment: ['left'] }),
    'an alignment that is long': tableOf(goodRows(), { alignment: ['left', null, 'right'] }),
    'an alignment entry that is not one': tableOf(goodRows(), { alignment: ['left', 'justify'] }),
    'an alignment that is not an array': tableOf(goodRows(), { alignment: 'left' })
  }

  it.each(Object.entries(cases))('%s', (_name, table) => {
    const input = [textBlock('Before', 'bbbbbbbbbbbb'), table]
    const before = structuredClone(input)
    const doc = ptToDoc(asValue(input))
    expect(doc.child(1).type.name).toBe('unknown')
    expect(() => doc.check()).not.toThrow()
    expect(convert(input)).toStrictEqual(before)
    expect(input, 'the input is not mutated').toStrictEqual(before)
  })

  it('keeps a missing row key missing: the node holds what the caller gave', () => {
    const ragged = tableOf([
      { _type: 'row', cells: [cellOf('a', 'c1'), cellOf('b', 'c2')] },
      { _type: 'row', _key: 'r2', cells: [cellOf('c', 'c3')] }
    ])
    expect(convert([ragged])).toStrictEqual([ragged])
  })

  it('does not take a well-formed neighbor down with it', () => {
    const [bad, good] = [cases['ragged rows'], tableOf(goodRows(), { _key: 'gggggggggggg' })]
    const doc = ptToDoc(asValue([bad, good]))
    expect(doc.children.map((node) => node.type.name)).toEqual(['unknown', 'table'])
    expect(convert([bad, good])).toStrictEqual([bad, good])
  })
})

describe('portext table: the DOM', () => {
  it('renders a plain table with header cells, alignments, and no key or width', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    const { dom } = view
    expect(dom.querySelectorAll('table > tbody > tr')).toHaveLength(3)
    expect(dom.querySelectorAll('th')).toHaveLength(3)
    expect(dom.querySelectorAll('td')).toHaveLength(6)
    expect(
      [...dom.querySelectorAll('tr:first-child > th')].map((header) =>
        header.getAttribute('data-align')
      )
    ).toEqual(['left', 'center', 'right'])
    expect(dom.querySelector('th')!.getAttribute('scope')).toBe('col')
    expect(dom.innerHTML).not.toMatch(/key|colspan|rowspan|colwidth/i)
    // `columnResizing`'s view adds a `colgroup`; with no width set its columns carry none.
    expect([...dom.querySelectorAll('col')].map((col) => col.getAttribute('style'))).toEqual([
      null,
      null,
      null
    ])
  })

  it('reads a copied table back from the DOM: cells, headers, and alignments', () => {
    const view = createEditor({ value: [paragraph('Before', {}, 'pppppppppppp')] })
    select(view, 1)
    view.pasteHTML(
      '<table><thead><tr><th>House</th><th data-align="right">Animal</th></tr></thead>' +
        '<tbody><tr><td>Ravenclaw</td><td>Eagle</td></tr></tbody></table>'
    )
    expect(grid(view)).toEqual([
      ['House', 'Animal'],
      ['Ravenclaw', 'Eagle']
    ])
    expect(headerFlags(view)).toEqual([
      [true, true],
      [false, false]
    ])
    expect(alignGrid(view)[0]).toEqual([null, 'right'])
  })
})

// ── Commands ─────────────────────────────────────────────────────────────────────────────────

describe('portext table: insertTable', () => {
  it('inserts a 3×3 table with a header row, with the cursor in the first cell', () => {
    const view = createEditor({ value: [paragraph('Before', {}, 'pppppppppppp')] })
    select(view, 1)
    expect(run(view, insertTable())).toBe(true)
    expect(grid(view)).toEqual([
      ['', '', ''],
      ['', '', ''],
      ['', '', '']
    ])
    expect(headerFlags(view)).toEqual([
      [true, true, true],
      [false, false, false],
      [false, false, false]
    ])
    expect(view.state.selection.$from.parent.type.name).toBe('textblock')
    expect(view.state.selection.$from.node(-1).type.name).toBe('table_header')
    expect(view.state.selection.$from.index(-3)).toBe(0)
    expectWellFormed(view)
    const value = valueOf(view)
    expect(value.map((block) => block._type)).toEqual(['block', 'table', 'block'])
    expect(value[0]).toMatchObject({ _key: 'pppppppppppp' })
    expect(value[1]).not.toHaveProperty('alignment')
  })

  it('takes the size and the header from its options', () => {
    const view = createEditor()
    expect(run(view, insertTable({ rows: 2, columns: 4, headerRow: false }))).toBe(true)
    expect(grid(view)).toEqual([
      ['', '', '', ''],
      ['', '', '', '']
    ])
    expect(headerFlags(view).flat().some(Boolean)).toBe(false)
    expect(tablesOf(view)[0]!.headerRows).toBe(0)
    // an empty document: the empty paragraph became the table, and one follows it
    expect(valueOf(view).map((block) => block._type)).toEqual(['table', 'block'])
  })

  it('refuses a size that is not a table', () => {
    const view = createEditor()
    for (const options of [{ rows: 0 }, { columns: 0 }, { rows: 1.5 }, { columns: -2 }]) {
      expect(canRun(view.state, insertTable(options)), JSON.stringify(options)).toBe(false)
    }
    expect(canRun(view.state, insertTable())).toBe(true)
  })

  it('goes after the table when the cursor is in one, never inside a cell', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    cursorInCell(view, 1, 1)
    expect(run(view, insertTable({ rows: 1, columns: 1 }))).toBe(true)
    expect(valueOf(view).map((block) => block._type)).toEqual(['table', 'table', 'block'])
    expect(tablesOf(view)[0]!.rows).toHaveLength(3)
  })

  it('is one undo step, and undoing it restores the document', () => {
    const before = [paragraph('Before', {}, 'pppppppppppp')]
    const view = createEditor({ value: before })
    select(view, 7)
    const original = valueOf(view)
    expect(undoSteps(view)).toBe(0)
    run(view, insertTable())
    expect(valueOf(view).map((block) => block._type)).toEqual(['block', 'table', 'block'])
    expect(undoSteps(view)).toBe(1)
    const withTable = valueOf(view)

    expect(undo(view.state, view.dispatch)).toBe(true)
    expect(valueOf(view)).toStrictEqual(original)
    expect(redo(view.state, view.dispatch)).toBe(true)
    expect(strip(valueOf(view))).toStrictEqual(strip(withTable))
    expect(valueOf(view).map((block) => block._type)).toEqual(['block', 'table', 'block'])
  })
})

const grid3 = () => createEditor({ value: portextFixtures.tableGrid })

describe('portext table: rows and columns', () => {
  it('adds a body row after a body row, with the alignment of the columns', () => {
    const view = grid3()
    cursorInCell(view, 1, 0)
    expect(run(view, addTableRowAfter())).toBe(true)
    expect(grid(view).map((row) => row[0])).toEqual(['Name', 'Robert Langdon', '', 'Sophie Neveu'])
    expect(headerFlags(view).map((row) => row[0])).toEqual([true, false, false, false])
    expect(alignGrid(view)[2]).toEqual(['left', 'center', 'right'])
    expectWellFormed(view)
  })

  it('adds a body row before the first body row, not a header row', () => {
    const view = grid3()
    cursorInCell(view, 1, 2)
    expect(run(view, addTableRowBefore())).toBe(true)
    expect(grid(view).map((row) => row[0])).toEqual(['Name', '', 'Robert Langdon', 'Sophie Neveu'])
    expect(headerFlags(view).map((row) => row[0])).toEqual([true, false, false, false])
    expect(tablesOf(view)[0]!.headerRows).toBe(1)
    expectWellFormed(view)
  })

  it('adds a header row above or below the header, keeping every header row on top', () => {
    const above = grid3()
    cursorInCell(above, 0, 0)
    run(above, addTableRowBefore())
    expect(headerFlags(above).map((row) => row[0])).toEqual([true, true, false, false])
    expect(grid(above).map((row) => row[0])).toEqual(['', 'Name', 'Robert Langdon', 'Sophie Neveu'])
    expectWellFormed(above)

    // below the last header row is the first body row
    const below = grid3()
    cursorInCell(below, 0, 1)
    run(below, addTableRowAfter())
    expect(headerFlags(below).map((row) => row[0])).toEqual([true, false, false, false])
    expect(grid(below).map((row) => row[0])).toEqual(['Name', '', 'Robert Langdon', 'Sophie Neveu'])
    expectWellFormed(below)

    // between two header rows is a header row
    const two = createEditor({ value: [portextFixtures.tableVariants[1]!] })
    cursorInCell(two, 0, 0)
    run(two, addTableRowAfter())
    expect(headerFlags(two).map((row) => row[0])).toEqual([true, true, true, false])
    expectWellFormed(two)
  })

  it('adds a column before or after, with no alignment, a header cell in a header row', () => {
    const view = grid3()
    cursorInCell(view, 1, 1)
    expect(run(view, addTableColumnBefore())).toBe(true)
    expect(grid(view)[0]).toEqual(['Name', '', 'Role', 'Novel'])
    expect(headerFlags(view).map((row) => row[1])).toEqual([true, false, false])
    // the columns keep their alignment; the new one has none
    expect(tablesOf(view)[0]!.alignment).toEqual(['left', null, 'center', 'right'])
    expectWellFormed(view)

    cursorInCell(view, 2, 3)
    expect(run(view, addTableColumnAfter())).toBe(true)
    expect(grid(view)[2]).toEqual(['Sophie Neveu', '', 'Cryptologist', 'The Da Vinci Code', ''])
    expect(tablesOf(view)[0]!.alignment).toEqual(['left', null, 'center', 'right', null])
    expectWellFormed(view)
  })

  it('deletes a row, a column, and the whole table', () => {
    const view = grid3()
    cursorInCell(view, 1, 1)
    expect(run(view, deleteTableColumn)).toBe(true)
    expect(grid(view)[1]).toEqual(['Robert Langdon', 'Angels & Demons'])
    // the alignment of the other columns is kept, the deleted one's is gone
    expect(tablesOf(view)[0]!.alignment).toEqual(['left', 'right'])
    expectWellFormed(view)

    cursorInCell(view, 1, 0)
    expect(run(view, deleteTableRow)).toBe(true)
    expect(grid(view)).toEqual([
      ['Name', 'Novel'],
      ['Sophie Neveu', 'The Da Vinci Code']
    ])
    expectWellFormed(view)

    // deleting the header row leaves a table without one
    cursorInCell(view, 0, 0)
    expect(run(view, deleteTableRow)).toBe(true)
    expect(tablesOf(view)[0]!.headerRows).toBe(0)
    expect(grid(view)).toEqual([['Sophie Neveu', 'The Da Vinci Code']])
    expectWellFormed(view)

    // the last row and the last column are not deleted one by one
    expect(canRun(view.state, deleteTableRow)).toBe(false)
    cursorInCell(view, 0, 0)
    run(view, deleteTableColumn)
    expect(canRun(view.state, deleteTableColumn)).toBe(false)

    expect(run(view, deleteWholeTable)).toBe(true)
    // the document needs a block: the empty paragraph the schema puts where the table was
    expect(strip(valueOf(view))).toEqual([block('')])
    expect(() => view.state.doc.check()).not.toThrow()
  })

  it('deletes a table among other blocks', () => {
    const view = createEditor({
      value: [paragraph('Before', {}, 'pppppppppppp'), ...portextFixtures.tableGrid]
    })
    cursorInCell(view, 2, 2)
    run(view, deleteWholeTable)
    expect(strip(valueOf(view))).toEqual([block('Before')])
    expect(valueOf(view)[0]).toHaveProperty('_key', 'pppppppppppp')
  })

  it('acts on every row or column a cell selection spans', () => {
    // the second and third rows, in the last column
    const rows = grid3()
    selectCells(rows, [1, 2], [2, 2])
    run(rows, deleteTableRow)
    expect(grid(rows)).toEqual([['Name', 'Role', 'Novel']])
    expectWellFormed(rows)

    // the first two columns
    const columns = grid3()
    selectCells(columns, [0, 0], [2, 1])
    run(columns, setTableColumnAlign('right'))
    expect(tablesOf(columns)[0]!.alignment).toEqual(['right', 'right', 'right'])
    expectWellFormed(columns)

    // a column goes left of the first column the selection spans
    selectCells(columns, [0, 1], [1, 2])
    run(columns, addTableColumnBefore())
    expect(grid(columns)[0]).toEqual(['Name', '', 'Role', 'Novel'])
    expectWellFormed(columns)
  })

  it('toggles the header row on and off', () => {
    const view = grid3()
    cursorInCell(view, 2, 1)
    run(view, toggleTableHeaderRow)
    expect(headerFlags(view).flat().some(Boolean)).toBe(false)
    expect(tablesOf(view)[0]!.headerRows).toBe(0)
    expectWellFormed(view)
    run(view, toggleTableHeaderRow)
    expect(headerFlags(view).map((row) => row[0])).toEqual([true, false, false])
    expect(tablesOf(view)[0]!.headerRows).toBe(1)
    expectWellFormed(view)

    // two header rows both go, and one comes back
    const two = createEditor({ value: [portextFixtures.tableVariants[1]!] })
    cursorInCell(two, 2, 0)
    run(two, toggleTableHeaderRow)
    expect(tablesOf(two)[0]!.headerRows).toBe(0)
    run(two, toggleTableHeaderRow)
    expect(tablesOf(two)[0]!.headerRows).toBe(1)
    expectWellFormed(two)
  })

  it('keeps the keys of the cells when it toggles the header', () => {
    const view = grid3()
    const before = tableKeys(tablesOf(view)[0]!)
    cursorInCell(view, 0, 0)
    run(view, toggleTableHeaderRow)
    expect(tableKeys(tablesOf(view)[0]!)).toEqual(before)
  })

  it('sets the alignment of a column on every one of its cells, and clears it', () => {
    const view = grid3()
    cursorInCell(view, 2, 1)
    run(view, setTableColumnAlign('right'))
    expect(tablesOf(view)[0]!.alignment).toEqual(['left', 'right', 'right'])
    expect(alignGrid(view).map((row) => row[1])).toEqual(['right', 'right', 'right'])
    expectWellFormed(view)
    run(view, setTableColumnAlign('left'))
    expect(tablesOf(view)[0]!.alignment).toEqual(['left', 'left', 'right'])

    cursorInCell(view, 0, 0)
    run(view, setTableColumnAlign(null))
    cursorInCell(view, 0, 1)
    run(view, setTableColumnAlign(null))
    cursorInCell(view, 0, 2)
    run(view, setTableColumnAlign(null))
    expect(tablesOf(view)[0]).not.toHaveProperty('alignment')
    expectWellFormed(view)
  })

  it('keeps the table well formed through a run of mixed commands', () => {
    const view = grid3()
    cursorInCell(view, 1, 1)
    for (const command of [
      addTableRowBefore(),
      addTableColumnAfter(),
      setTableColumnAlign('center'),
      addTableRowAfter(),
      toggleTableHeaderRow,
      addTableColumnBefore(),
      toggleTableHeaderRow,
      deleteTableRow,
      addTableRowBefore()
    ]) {
      cursorInCell(view, 1, 1)
      run(view, command)
      expectWellFormed(view)
      expect(() => view.state.doc.check()).not.toThrow()
    }
  })

  it('is false outside a table, and has no merge or split', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp')] })
    select(view, 2)
    for (const command of [
      addTableRowBefore(),
      addTableRowAfter(),
      addTableColumnBefore(),
      addTableColumnAfter(),
      deleteTableRow,
      deleteTableColumn,
      deleteWholeTable,
      toggleTableHeaderRow,
      setTableColumnAlign('left')
    ]) {
      expect(canRun(view.state, command)).toBe(false)
    }
    expect(Object.keys(allCommands).filter((name) => /merge|split/i.test(name))).toEqual([])
  })
})

// ── Keys ─────────────────────────────────────────────────────────────────────────────────────

describe('portext table: keys', () => {
  it('has unique keys for the table, rows, and cells after a row is added and text is typed', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    cursorInCell(view, 2, 2, true)
    run(view, addTableRowAfter())
    cursorInCell(view, 3, 0)
    type(view, 'Silas')
    run(view, addTableColumnAfter())
    cursorInCell(view, 3, 3)
    type(view, 'Opus Dei')
    const [table] = tablesOf(view)
    const keys = tableKeys(table!)
    expect(new Set(keys).size).toBe(keys.length)
    for (const key of [
      table!._key,
      ...table!.rows.flatMap((r) => [r._key, ...r.cells.map((c) => c._key)])
    ]) {
      expect(key).toMatch(hex12)
    }
    // the rows and cells that were there keep their keys
    const [fixture] = portextFixtures.tableGrid
    if (fixture?._type !== 'table') throw new Error('fixture')
    expect(table!.rows.slice(0, 3).map((r) => r._key)).toEqual(fixture.rows.map((r) => r._key))
    // the value is the same every time it is read: nothing is left without a key
    expect(valueOf(view)).toStrictEqual(valueOf(view))
    expect(grid(view)[3]).toEqual(['Silas', '', '', 'Opus Dei'])
  })

  it('stamps the table, rows, cells, blocks, and spans of a pasted table', () => {
    const view = createEditor({ value: [paragraph('Before', {}, 'pppppppppppp')] })
    select(view, 7)
    view.pasteHTML(
      '<table><tr><th>Wand</th><th>Core</th></tr><tr><td>Elder</td><td>Thestral hair</td></tr>' +
        '<tr><td>Holly</td><td>Phoenix feather</td></tr></table>'
    )
    const [table] = tablesOf(view)
    expect(table!.rows).toHaveLength(3)
    const keys = tableKeys(table!)
    expect(keys.every((key) => hex12.test(key))).toBe(true)
    expect(new Set(keys).size).toBe(keys.length)
    expect(valueOf(view)).toStrictEqual(valueOf(view))
    expectWellFormed(view)
  })

  it('stamps a row that repeats the key of its sibling, and the original keeps its key', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    const { node, pos } = firstTable(view.state.doc)
    const copy = node.child(1)
    const at = pos + 1 + node.child(0).nodeSize + copy.nodeSize
    view.dispatch(view.state.tr.insert(at, copy))
    const [table] = tablesOf(view)
    const [fixture] = portextFixtures.tableGrid
    if (fixture?._type !== 'table') throw new Error('fixture')
    expect(table!.rows).toHaveLength(4)
    expect(table!.rows[1]!._key).toBe(fixture.rows[1]!._key)
    expect(table!.rows[2]!._key).toMatch(hex12)
    expect(new Set(table!.rows.map((row) => row._key)).size).toBe(4)
    expect(valueOf(view)).toStrictEqual(valueOf(view))
  })
})

// ── Keyboard ─────────────────────────────────────────────────────────────────────────────────

describe('portext table: Tab and Shift-Tab', () => {
  it('Tab moves to the next cell, and on to the next row; Shift-Tab goes back', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    cursorInCell(view, 0, 0)
    expect(press(view, 'Tab')).toBe(true)
    expect(here(view)).toBe('Role')
    expect(press(view, 'Tab')).toBe(true)
    expect(here(view)).toBe('Novel')
    // past the end of a row
    expect(press(view, 'Tab')).toBe(true)
    expect(here(view)).toBe('Robert Langdon')
    expect(press(view, 'Tab', { shift: true })).toBe(true)
    expect(here(view)).toBe('Novel')
    expect(press(view, 'Tab', { shift: true })).toBe(true)
    expect(here(view)).toBe('Role')
  })

  it('is not handled in the last cell going forward, or the first going back', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    cursorInCell(view, 2, 2)
    const at = view.state.selection.from
    expect(press(view, 'Tab')).toBe(false)
    expect(view.state.selection.from).toBe(at)
    cursorInCell(view, 0, 0)
    expect(press(view, 'Tab', { shift: true })).toBe(false)
  })

  it('indents a list item in a cell first, and moves on from a paragraph', () => {
    const view = createEditor({ value: portextFixtures.tableWithList })
    cursorInCell(view, 1, 1)
    expect(here(view)).toBe('Salazar Slytherin')
    const levelOfFirst = () => {
      const [table] = tablesOf(view)
      return table!.rows[1]!.cells[1]!.value.map((block) => block.level)
    }
    expect(levelOfFirst()).toEqual([1, 2])
    // the first item is at level 1 and the second at level 2: Tab indents, and stays in the cell
    expect(press(view, 'Tab')).toBe(true)
    expect(levelOfFirst()).toEqual([2, 2])
    expect(here(view)).toBe('Salazar Slytherin')
    // Shift-Tab dedents it twice (level 2 → 1 → a paragraph), and only then moves back
    expect(press(view, 'Tab', { shift: true })).toBe(true)
    expect(levelOfFirst()).toEqual([1, 2])
    expect(press(view, 'Tab', { shift: true })).toBe(true)
    expect(levelOfFirst()).toEqual([undefined, 2])
    expect(here(view)).toBe('Salazar Slytherin')
    expect(press(view, 'Tab', { shift: true })).toBe(true)
    expect(here(view)).toBe('Slytherin')
    // a paragraph moves on
    expect(press(view, 'Tab')).toBe(true)
    expect(here(view)).toBe('Salazar Slytherin')
  })

  it('does not move between cells when the tables feature is off', () => {
    const view = createEditor({ value: portextFixtures.tableGrid, features: { tables: false } })
    cursorInCell(view, 0, 0)
    expect(press(view, 'Tab')).toBe(false)
    expect(here(view)).toBe('Name')
    expect(tableEditingKey.get(view.state)).toBeUndefined()
  })

  it('has the table plugins in the presets that have tables, and not in the others', () => {
    expect(tableEditingKey.get(createEditor({ preset: 'full' }).state)).toBeDefined()
    expect(tableEditingKey.get(createEditor({ preset: 'minimal' }).state)).toBeUndefined()
    expect(tableEditingKey.get(createEditor({ preset: 'compact' }).state)).toBeUndefined()
  })

  it('Tab then typing writes into the next cell', () => {
    const view = createEditor({ value: [] })
    run(view, insertTable({ rows: 2, columns: 2 }))
    type(view, 'Harry')
    press(view, 'Tab')
    type(view, 'Ron')
    press(view, 'Tab')
    type(view, 'Hermione')
    expect(grid(view)).toEqual([
      ['Harry', 'Ron'],
      ['Hermione', '']
    ])
    expectWellFormed(view)
  })
})

// ── Lists in a cell ──────────────────────────────────────────────────────────────────────────

const numberItem = (text: string, level = 1) => ({
  ...textBlock(text, `n${text}`),
  listItem: 'number',
  level
})

describe('portext table: a list in a cell', () => {
  it('Enter in an item adds an item in the same cell', () => {
    const view = createEditor({ value: portextFixtures.tableWithList })
    cursorInCell(view, 1, 1, true)
    expect(here(view)).toBe('Salazar Slytherin')
    expect(press(view, 'Enter')).toBe(true)
    const [table] = tablesOf(view)
    const cell = table!.rows[1]!.cells[1]!
    expect(cell.value.map((block) => [block.listItem, block.level])).toEqual([
      ['bullet', 1],
      ['bullet', 1],
      ['bullet', 2]
    ])
    expect(table!.rows[1]!.cells).toHaveLength(3)
    expect(table!.rows).toHaveLength(2)
    expectWellFormed(view)
  })

  it('numbers each cell on its own, from 1', () => {
    const value = [
      tableOf(
        [
          rowOf(
            'r1',
            {
              _type: 'cell',
              _key: 'c1',
              value: [numberItem('Gryffindor'), numberItem('Hufflepuff')]
            },
            { _type: 'cell', _key: 'c2', value: [numberItem('Ravenclaw'), numberItem('Slytherin')] }
          )
        ],
        { headerRows: 0 }
      )
    ]
    const view = createEditor({ value: asValue(value) })
    const numbers = [...view.dom.querySelectorAll('td [data-number]')].map((el) => [
      el.textContent,
      el.getAttribute('data-number')
    ])
    expect(numbers).toEqual([
      ['Gryffindor', '1'],
      ['Hufflepuff', '2'],
      ['Ravenclaw', '1'],
      ['Slytherin', '2']
    ])
  })
})

// ── Paste ────────────────────────────────────────────────────────────────────────────────────

const slicePt = (clipboard: Parameters<typeof pasteToSlice>[0]) => {
  const slice = pasteToSlice(clipboard)
  if (!slice) throw new Error('nothing to paste')
  return strip(docToPt(portextPmSchema.topNodeType.create(null, slice.content)))
}
const block = (text: string, extra: object = {}) => ({
  _type: 'block',
  style: 'normal',
  markDefs: [],
  ...extra,
  children: [{ _type: 'span', text, marks: [] }]
})
const cell = (...value: unknown[]) => ({ _type: 'cell', value })
const row = (...cells: unknown[]) => ({ _type: 'row', cells })

describe('portext table: paste', () => {
  it('a GFM table pasted as markdown becomes a table with its header and alignment', () => {
    const text = [
      '| House | Founder | Animal |',
      '| :--- | :---: | ---: |',
      '| Slytherin | Salazar | Serpent |',
      '| Ravenclaw | Rowena | Eagle |'
    ].join('\n')
    expect(slicePt({ text })).toEqual([
      {
        _type: 'table',
        headerRows: 1,
        alignment: ['left', 'center', 'right'],
        rows: [
          row(cell(block('House')), cell(block('Founder')), cell(block('Animal'))),
          row(cell(block('Slytherin')), cell(block('Salazar')), cell(block('Serpent'))),
          row(cell(block('Ravenclaw')), cell(block('Rowena')), cell(block('Eagle')))
        ]
      }
    ])
  })

  it('inserts into an editor as a real table, and the paste can be undone', () => {
    const view = createEditor({ value: [paragraph('Before', {}, 'pppppppppppp')] })
    select(view, 7)
    const slice = pasteToSlice({ text: '| a | b |\n| --- | ---: |\n| 1 | 2 |' })!
    view.dispatch(view.state.tr.replaceSelection(slice))
    expect(firstTable(view.state.doc).node.type.name).toBe('table')
    expect(grid(view)).toEqual([
      ['a', 'b'],
      ['1', '2']
    ])
    expect(tablesOf(view)[0]).toMatchObject({ headerRows: 1, alignment: [null, 'right'] })
    expectWellFormed(view)
    const keys = tableKeys(tablesOf(view)[0]!)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('an HTML table becomes a table: header from thead, alignment, a list in a cell, ragged rows padded', () => {
    const html =
      '<table><thead><tr><th align="right">House</th><th>Founder</th></tr></thead><tbody>' +
      '<tr><td>Slytherin</td><td><ul><li>Salazar</li><li>Parseltongue</li></ul></td></tr>' +
      '<tr><td colspan="2">Wide</td></tr></tbody></table>'
    const bullet = (text: string) => block(text, { listItem: 'bullet', level: 1 })
    expect(slicePt({ html })).toEqual([
      {
        _type: 'table',
        headerRows: 1,
        alignment: ['right', null],
        rows: [
          row(cell(block('House')), cell(block('Founder'))),
          row(cell(block('Slytherin')), cell(bullet('Salazar'), bullet('Parseltongue'))),
          // `colspan` is ignored: the wide cell is one cell, and the row is padded
          row(cell(block('Wide')), cell(block('')))
        ]
      }
    ])
  })

  it('reads a row of th as the header when there is no thead, and a table with no header', () => {
    expect(
      slicePt({
        html: '<table><tr><th>Name</th><th>Role</th></tr><tr><td>Langdon</td><td>Symbologist</td></tr></table>'
      })
    ).toMatchObject([{ _type: 'table', headerRows: 1 }])
    expect(
      slicePt({
        html: '<table><tr><td>Name</td><td>Role</td></tr><tr><td>Langdon</td><td>Symbologist</td></tr></table>'
      })
    ).toMatchObject([{ _type: 'table', headerRows: 0 }])
  })

  it('keeps a cell to text blocks: an image in a cell is dropped, the text stays', () => {
    const html =
      '<table><tr><td><img src="https://example.com/a.png" alt="x">Text</td><td>Other</td></tr></table>'
    expect(slicePt({ html })).toEqual([
      {
        _type: 'table',
        headerRows: 0,
        rows: [row(cell(block('Text')), cell(block('Other')))]
      }
    ])
  })

  it('pastes a table next to the text around it', () => {
    expect(
      slicePt({ html: '<p>Before</p><table><tr><td>a</td></tr></table><p>After</p>' })
    ).toMatchObject([{ _type: 'block' }, { _type: 'table' }, { _type: 'block' }])
  })
})

// ── Markdown ─────────────────────────────────────────────────────────────────────────────────

describe('portext table: markdown', () => {
  it('writes an edited table as GFM, and reads it back', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    // a new column after the second, a new row at the end, both filled in
    cursorInCell(view, 1, 1)
    run(view, addTableColumnAfter())
    cursorInCell(view, 0, 2)
    type(view, 'Born')
    cursorInCell(view, 1, 2)
    type(view, '1964')
    cursorInCell(view, 2, 2)
    type(view, '1990')
    cursorInCell(view, 2, 0)
    run(view, addTableRowAfter())
    cursorInCell(view, 3, 0)
    type(view, 'Leigh Teabing')
    press(view, 'Tab')
    type(view, 'Historian')
    // the last column aligned like the others
    cursorInCell(view, 0, 1)
    run(view, setTableColumnAlign('right'))

    expect(toMarkdown(valueOf(view))).toBe(
      [
        '| Name | Role | Born | Novel |',
        '| :--- | ---: | --- | ---: |',
        '| Robert Langdon | Symbologist | 1964 | Angels & Demons |',
        '| Sophie Neveu | Cryptologist | 1990 | The Da Vinci Code |',
        '| Leigh Teabing | Historian |  |  |'
      ].join('\n')
    )
    const [back] = tablesIn(fromMarkdown(toMarkdown(valueOf(view))))
    expect(back!.headerRows).toBe(1)
    expect(back!.alignment).toEqual(['left', 'right', null, 'right'])
    expect(
      back!.rows.map((r) => r.cells.map((c) => spansOf(c.value[0]!.children)[0]!.text))
    ).toEqual([
      ['Name', 'Role', 'Born', 'Novel'],
      ['Robert Langdon', 'Symbologist', '1964', 'Angels & Demons'],
      ['Sophie Neveu', 'Cryptologist', '1990', 'The Da Vinci Code'],
      ['Leigh Teabing', 'Historian', '', '']
    ])
  })

  it('writes a table with the header toggled off with an empty header row, and reads it as none', () => {
    const view = createEditor({ value: portextFixtures.tableGrid })
    cursorInCell(view, 0, 0)
    run(view, toggleTableHeaderRow)
    const markdown = toMarkdown(valueOf(view))
    expect(markdown.split('\n')[0]).toBe('|  |  |  |')
    expect(tablesIn(fromMarkdown(markdown))[0]!.headerRows).toBe(0)
  })
})

// ── Phase 9a: column widths (D28) ────────────────────────────────────────────────────────────

/** The `colwidth` of every cell, row by row: `[120]` for a width, `null` for none. */
const colwidthsOf = (view: EditorView) =>
  view.state.doc.firstChild!.children.map((tr) => tr.children.map((box) => box.attrs.colwidth))
const widthsOf = (view: EditorView) => tablesOf(view)[0]!.columnWidths
const widthsEditor = () => createEditor({ value: portextFixtures.tableWidths })

describe('portext table: column widths', () => {
  it('is wired only with tables: columnResizing has state with them and none without', () => {
    const view = widthsEditor()
    expect(columnResizingPluginKey.getState(view.state)).toMatchObject({
      activeHandle: -1,
      dragging: false
    })
    const off = createEditor({ value: portextFixtures.tableWidths, features: { tables: false } })
    expect(columnResizingPluginKey.getState(off.state)).toBeUndefined()
    const minimal = createEditor({ preset: 'minimal' })
    expect(columnResizingPluginKey.getState(minimal.state)).toBeUndefined()
  })

  it('draws the stored widths: a fixed column per width, the others take their share', () => {
    const view = widthsEditor()
    const cols = [...view.dom.querySelectorAll('col')]
    expect(cols).toHaveLength(3)
    expect(cols[0]!.style.width).toBe('120px')
    expect(cols[1]!.style.width).toBe('')
    expect(cols[2]!.style.width).toBe('240px')
    // Every row carries the widths, not only the first.
    expect(colwidthsOf(view)).toEqual([
      [[120], null, [240]],
      [[120], null, [240]],
      [[120], null, [240]]
    ])
    expect(columnMinWidth).toBe(48)
    expect(columnHandleWidth).toBe(6)
  })

  it('keeps the widths when a column is added: it takes none and the others keep theirs', () => {
    const after = widthsEditor()
    cursorInCell(after, 1, 0)
    run(after, addTableColumnAfter())
    expect(widthsOf(after)).toEqual([120, null, null, 240])
    expect(colwidthsOf(after)[2]).toEqual([[120], null, null, [240]])

    const before = widthsEditor()
    cursorInCell(before, 1, 0)
    run(before, addTableColumnBefore())
    expect(widthsOf(before)).toEqual([null, 120, null, 240])

    const end = widthsEditor()
    cursorInCell(end, 1, 2)
    run(end, addTableColumnAfter())
    expect(widthsOf(end)).toEqual([120, null, 240, null])
  })

  it('takes a width away with its column', () => {
    const middle = widthsEditor()
    cursorInCell(middle, 1, 1)
    run(middle, deleteTableColumn)
    expect(widthsOf(middle)).toEqual([120, 240])
    const first = widthsEditor()
    cursorInCell(first, 1, 0)
    run(first, deleteTableColumn)
    expect(widthsOf(first)).toEqual([null, 240])
    const last = widthsEditor()
    cursorInCell(last, 1, 2)
    run(last, deleteTableColumn)
    expect(widthsOf(last)).toEqual([120, null])
    // With the last width gone the field is absent.
    const only = widthsEditor()
    cursorInCell(only, 1, 0)
    run(only, deleteTableColumn)
    cursorInCell(only, 1, 1)
    run(only, deleteTableColumn)
    expect(tablesOf(only)[0]).not.toHaveProperty('columnWidths')
  })

  it('gives a row the widths of its columns, also a row above the first one', () => {
    const above = widthsEditor()
    cursorInCell(above, 0, 1)
    run(above, addTableRowBefore())
    expect(colwidthsOf(above)[0]).toEqual([[120], null, [240]])
    expect(widthsOf(above)).toEqual([120, null, 240])
    const below = widthsEditor()
    cursorInCell(below, 2, 1)
    run(below, addTableRowAfter())
    expect(colwidthsOf(below)[3]).toEqual([[120], null, [240]])
    expect(widthsOf(below)).toEqual([120, null, 240])
  })

  it('deleting the first row leaves the widths in the next one', () => {
    const view = widthsEditor()
    cursorInCell(view, 0, 0)
    run(view, deleteTableRow)
    expect(widthsOf(view)).toEqual([120, null, 240])
  })

  it('resetColumnWidths clears every width in one step, and one undo brings them back', () => {
    const view = widthsEditor()
    cursorInCell(view, 1, 1)
    expect(canRun(view.state, resetColumnWidths, view)).toBe(true)
    expect(run(view, resetColumnWidths)).toBe(true)
    expect(colwidthsOf(view).flat()).toEqual([null, null, null, null, null, null, null, null, null])
    expect(tablesOf(view)[0]).not.toHaveProperty('columnWidths')
    expect(view.dom.querySelectorAll('col')[0]!.style.width).toBe('')
    run(view, undo)
    expect(widthsOf(view)).toEqual([120, null, 240])
  })

  it('resetColumnWidths is false outside a table and when no column has a width', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp')] })
    select(view, 2)
    expect(run(view, resetColumnWidths)).toBe(false)
    const plain = grid3()
    cursorInCell(plain, 1, 1)
    expect(canRun(plain.state, resetColumnWidths, plain)).toBe(false)
    expect(run(plain, resetColumnWidths)).toBe(false)
  })

  it('resetColumnWidths from a cell selection resets the whole table, not only its columns', () => {
    const view = widthsEditor()
    selectCells(view, [1, 0], [1, 0])
    run(view, resetColumnWidths)
    expect(tablesOf(view)[0]).not.toHaveProperty('columnWidths')
  })

  it('writes what a drag leaves: whole pixels, on every cell of the column', () => {
    const view = widthsEditor()
    view.dispatch(
      view.state.tr.setNodeMarkup(cellPos(view, 0, 1), undefined, {
        ...view.state.doc.nodeAt(cellPos(view, 0, 1))!.attrs,
        colwidth: [150.4]
      })
    )
    // The library writes a column on every row; the value reads the first row only.
    for (const rowIndex of [1, 2]) {
      const pos = cellPos(view, rowIndex, 1)
      view.dispatch(
        view.state.tr.setNodeMarkup(pos, undefined, {
          ...view.state.doc.nodeAt(pos)!.attrs,
          colwidth: [150.4]
        })
      )
    }
    expect(widthsOf(view)).toEqual([120, 150, 240])
  })

  it('resizes with the mouse: a drag on a column border sets the width of that column', () => {
    const view = widthsEditor()
    const header = view.dom.querySelector('th')!
    const rect = header.getBoundingClientRect()
    const y = rect.top + rect.height / 2
    const mouse = (kind: string, x: number) =>
      new MouseEvent(kind, { clientX: x, clientY: y, bubbles: true, button: 0, buttons: 1 })
    // On the right border of the first column, within the grab area of the handle.
    header.dispatchEvent(mouse('mousemove', rect.right - 2))
    expect(columnResizingPluginKey.getState(view.state)!.activeHandle).toBeGreaterThan(-1)
    header.dispatchEvent(mouse('mousedown', rect.right - 2))
    expect(columnResizingPluginKey.getState(view.state)!.dragging).toBeTruthy()
    window.dispatchEvent(mouse('mouseup', rect.right - 2 + 60))
    expect(widthsOf(view)).toEqual([180, null, 240])
    expect(colwidthsOf(view).map((tr) => tr[0])).toEqual([[180], [180], [180]])
  })

  it('does not let a drag go under the minimum width', () => {
    const view = widthsEditor()
    const header = view.dom.querySelector('th')!
    const rect = header.getBoundingClientRect()
    const y = rect.top + rect.height / 2
    const mouse = (kind: string, x: number) =>
      new MouseEvent(kind, { clientX: x, clientY: y, bubbles: true, button: 0, buttons: 1 })
    header.dispatchEvent(mouse('mousemove', rect.right - 2))
    header.dispatchEvent(mouse('mousedown', rect.right - 2))
    window.dispatchEvent(mouse('mouseup', rect.right - 2 - 500))
    expect(widthsOf(view)![0]).toBe(columnMinWidth)
  })
})

describe('portext table: widths and the clipboard', () => {
  it('copying a table drops its widths from the DOM, and parsing one never reads a width', () => {
    const doc = ptToDoc(portextFixtures.tableWidths)
    const dom = DOMSerializer.fromSchema(portextPmSchema).serializeFragment(doc.content)
    const host = document.createElement('div')
    host.append(dom)
    expect(host.innerHTML).not.toMatch(/colwidth|width/i)
    // Cells that say a width, as a page or `prosemirror-tables` would write it.
    host.innerHTML =
      '<table><tr><th data-colwidth="120" colspan="1" style="width: 120px">A</th><th width="300">B</th></tr></table>'
    const parsed = DOMParser.fromSchema(portextPmSchema).parse(host)
    const cells = parsed.firstChild!.firstChild!.children
    expect(cells.map((box) => box.attrs.colwidth)).toEqual([null, null])
    expect(docToPt(parsed)[0]).not.toHaveProperty('columnWidths')
  })

  it('pasted HTML with column widths gives a table without them', () => {
    const slice = pasteToSlice({
      html: '<table><colgroup><col width="200"><col width="100"></colgroup><tr><th width="200" style="width:200px">House</th><th>Animal</th></tr><tr><td>Ravenclaw</td><td>Eagle</td></tr></table>'
    })!
    const [table] = docToPt(portextPmSchema.topNodeType.create(null, slice.content))
    expect(table).toMatchObject({ _type: 'table', headerRows: 1 })
    expect(table).not.toHaveProperty('columnWidths')
    expect(slice.content.firstChild!.firstChild!.firstChild!.attrs.colwidth).toBeNull()
  })
})

// No plugins: `tableEditing` would repair a width mismatch on its own and hide the command.
const bare = () => {
  const doc = ptToDoc(portextFixtures.tableWidths)
  // The table at 0, its first row at 1, its first cell at 2, the block in it at 3, its text at 4.
  return EditorState.create({ doc, selection: TextSelection.create(doc, 4) })
}
const widthsOfRow = (doc: Node, index: number) =>
  doc.firstChild!.child(index).children.map((box) => box.attrs.colwidth)

describe('portext table: widths carried by the commands themselves', () => {
  it('a row added above the first row has the widths of the columns', () => {
    const state = bare()
    let result: Node | null = null
    expect(
      addTableRowBefore()(state, (tr) => {
        result = tr.doc
      })
    ).toBe(true)
    expect(widthsOfRow(result!, 0)).toEqual([[120], null, [240]])
    expect(widthsOfRow(result!, 1)).toEqual([[120], null, [240]])
  })

  it('a row added below has them too, and a column added has none', () => {
    const state = bare()
    let below: Node | null = null
    addTableRowAfter()(state, (tr) => {
      below = tr.doc
    })
    expect(widthsOfRow(below!, 1)).toEqual([[120], null, [240]])
    let wider: Node | null = null
    addTableColumnAfter()(state, (tr) => {
      wider = tr.doc
    })
    expect(widthsOfRow(wider!, 0)).toEqual([[120], null, null, [240]])
  })
})

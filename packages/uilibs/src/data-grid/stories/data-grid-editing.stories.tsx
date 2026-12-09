import { Plus, Search } from '@keyline-icons/react'
import atoms from '@stylexjs/atoms'
import * as stylex from '@stylexjs/stylex'
import { useTable } from '@tanstack/react-table'
import type { ColumnDef, PaginationState, SortingState } from '@tanstack/react-table'
import { useMemo, useRef, useState } from 'react'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import {
  DataGrid,
  DataGridCellSelection,
  DataGridContainer,
  DataGridPagination,
  DataGridScrollArea,
  DataGridTable,
  dataGridCardEdge,
  dataGridFeatures,
  type DataGridCellsChangeDetails,
  type DataGridCellStatus,
  type DataGridFeatures,
  type DataGridRowStatus
} from '../'
import preview from '../../../.storybook/preview'
import { Button } from '../../base/button'
import { pressUntil } from '../../contracts/keyboard'
import { expectForcedColors } from '../../contracts/motion'
import { Badge } from '../../extra/badge'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../../extra/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '../../extra/input-group'
import { unit } from '../../styles/tokens.stylex'
import { demoData, type IBook } from './_mocks'
import { stackStyles as s } from './_mocks.stylex'

const meta = preview.meta({
  title: 'Data Components/DataGrid Editing',
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div {...stylex.props(atoms.padding['20px'], atoms.width['100%'])}>
        <Story />
      </div>
    )
  ]
})

/* ------------------------------------------------------------------ */
/* Shared styles */
/* ------------------------------------------------------------------ */

/** Where the text of an element starts, padding excluded. */
const textLeft = (element: Element) => {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().left
}

/**
 * A grid in a Card has one padding: its text starts where the card's own text starts, its rows and
 * separators run to the card's border, and the "Add row" label starts with the first column.
 */
const expectOnePadding = async (
  canvas: {
    findByRole: (role: 'table', o: { name: string }) => Promise<HTMLElement>
    getByTestId: (id: string) => HTMLElement
  },
  textStart: () => Promise<HTMLElement>
) => {
  const table = await canvas.findByRole('table', { name: 'Novels' })
  const edge = (await textStart()).getBoundingClientRect().left
  const card = canvas.getByTestId('card')
  const { left, right } = card.getBoundingClientRect()
  const border = parseFloat(getComputedStyle(card).borderLeftWidth)
  // The container, not the table: the table is wider than a narrow card and scrolls inside it.
  const gridBox = table.closest('[data-slot="data-grid"]')!.getBoundingClientRect()
  await expect(textLeft(table.querySelector('tbody td')!)).toBeCloseTo(edge, 0)
  await expect(textLeft(table.querySelector('thead th')!)).toBeCloseTo(edge, 0)
  await expect(gridBox.left).toBeCloseTo(left + border, 0)
  await expect(gridBox.right).toBeCloseTo(right - border, 0)
  const addRow = table.querySelector('[data-slot="data-grid-table-add-row"] button')
  if (addRow) await expect(textLeft(addRow)).toBeCloseTo(edge, 0)
}

const editingStyles = stylex.create({
  toolbar: {
    alignItems: 'center',
    display: 'flex',
    justifyContent: 'space-between'
  },
  searchGroup: { width: 192 },
  right: {
    display: 'block',
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'end',
    width: '100%'
  },
  frameHeader: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: unit.x3,
    justifyContent: 'space-between'
  },
  statusCell: { fontWeight: 500 }
})

/* ------------------------------------------------------------------ */
/* CRUD features */
/* ------------------------------------------------------------------ */

export const CrudFeatures = meta.story({
  name: 'CRUD features',
  render: () => {
    const [query, setQuery] = useState('')
    const [draft, setDraft] = useState<IBook | null>(null)
    const rowIdRef = useRef(demoData.length + 1)

    const columns = useMemo<ColumnDef<DataGridFeatures, IBook>[]>(
      () => [
        {
          accessorKey: 'title',
          header: 'Title',
          cell: ({ row }) => <span {...stylex.props(s.strong)}>{row.original.title}</span>,
          size: 180,
          meta: { autoSize: true }
        },
        {
          accessorKey: 'author',
          header: 'Author',
          size: 200
        },
        {
          accessorKey: 'genre',
          header: 'Genre',
          size: 160
        },
        {
          accessorKey: 'country',
          header: 'Country',
          size: 160
        },
        {
          accessorKey: 'status',
          header: 'Status',
          cell: ({ row }) =>
            row.original.status === 'inPrint' ? (
              <Badge variant='faded'>In print</Badge>
            ) : (
              <Badge color='critical'>Out of print</Badge>
            ),
          size: 120
        }
      ],
      []
    )
    const filtered = useMemo(
      () =>
        (draft ? [...demoData, draft] : demoData).filter((row) =>
          row.title.toLowerCase().includes(query.toLowerCase())
        ),
      [query, draft]
    )
    const [pagination, setPagination] = useState<PaginationState>({
      pageIndex: 0,
      pageSize: 5
    })
    const [sorting, setSorting] = useState<SortingState>([{ id: 'title', desc: true }])
    const table = useTable({
      features: dataGridFeatures,
      columns,
      data: filtered,
      pageCount: Math.ceil(filtered.length / pagination.pageSize),
      getRowId: (row: IBook) => row.id,
      state: { pagination, sorting },
      onPaginationChange: setPagination,
      onSortingChange: setSorting
    })

    return (
      <DataGrid
        table={table}
        recordCount={filtered.length}
        tableStyles={{ edgeCell: dataGridCardEdge }}
        onRowCreate={() => {
          const id = String(rowIdRef.current++)
          setDraft({
            ...demoData[0]!,
            id,
            title: 'New novel',
            author: 'Unknown'
          })
        }}
        rowCreateLabel='Add row'
      >
        <Card data-testid='card'>
          <CardHeader style={editingStyles.toolbar}>
            <InputGroup style={editingStyles.searchGroup}>
              <InputGroupAddon align='inline-start'>
                <Search style={{ height: 16, width: 16 }} />
              </InputGroupAddon>
              <InputGroupInput
                aria-label='Search novels'
                placeholder='Search novels...'
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </InputGroup>
            <Button
              size='small'
              variant='outline'
              onClick={() => {
                const id = String(rowIdRef.current++)
                setDraft({
                  ...demoData[0]!,
                  id,
                  title: 'New novel',
                  author: 'Unknown'
                })
              }}
            >
              <Plus style={{ height: 16, width: 16 }} />
              Create
            </Button>
          </CardHeader>
          <CardContent flush>
            <DataGridContainer>
              <DataGridScrollArea table={table}>
                <DataGridTable aria-label='Novels' table={table} />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
          <CardFooter>
            <DataGridPagination table={table} />
          </CardFooter>
        </Card>
      </DataGrid>
    )
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('textbox', { name: 'Search novels' })).toBeVisible()
    await expectOnePadding(
      canvas,
      async () => (await canvas.findByRole('textbox', { name: 'Search novels' })).parentElement!
    )
  }
})

/* ------------------------------------------------------------------ */
/* CRUD in frame container */
/* ------------------------------------------------------------------ */

export const CrudInFrameContainer = meta.story({
  name: 'CRUD in frame container',
  render: () => {
    const [rows, setRows] = useState(demoData)

    const columns = useMemo<ColumnDef<DataGridFeatures, IBook>[]>(
      () => [
        {
          accessorKey: 'title',
          header: 'Title',
          cell: ({ row }) => <span {...stylex.props(s.strong)}>{row.original.title}</span>,
          size: 180,
          meta: { autoSize: true }
        },
        {
          accessorKey: 'author',
          header: 'Author',
          size: 200
        },
        {
          accessorKey: 'genre',
          header: 'Genre',
          size: 160
        },
        {
          accessorKey: 'price',
          header: 'Price ($)',
          cell: (info) => <>${Number(info.getValue()).toFixed(2)}</>,
          size: 120
        }
      ],
      []
    )
    const [pagination, setPagination] = useState<PaginationState>({
      pageIndex: 0,
      pageSize: 5
    })
    const table = useTable({
      features: dataGridFeatures,
      columns,
      data: rows,
      pageCount: Math.ceil(rows.length / pagination.pageSize),
      getRowId: (row: IBook) => row.id,
      state: { pagination },
      onPaginationChange: setPagination
    })

    return (
      <DataGrid
        table={table}
        recordCount={rows.length}
        tableStyles={{ edgeCell: dataGridCardEdge }}
        onRowCreate={() => {
          setRows((old) => [...old, { ...old[0]!, id: String(Date.now()), title: 'New novel' }])
        }}
      >
        {/* The source renders this inside its Frame component; a muted card frame
            carries the same header/content/footer intent here. */}
        <Card data-testid='card'>
          <CardHeader style={editingStyles.frameHeader}>
            <CardTitle>Catalog</CardTitle>
            <Button size='small' variant='outline'>
              <Plus style={{ height: 16, width: 16 }} />
              New novel
            </Button>
          </CardHeader>
          <CardContent flush>
            <DataGridContainer>
              <DataGridScrollArea table={table}>
                <DataGridTable aria-label='Novels' table={table} />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
          <CardFooter>
            <DataGridPagination table={table} />
          </CardFooter>
        </Card>
      </DataGrid>
    )
  },
  play: async ({ canvas }) => {
    await expectOnePadding(canvas, () => canvas.findByRole('heading', { name: 'Catalog' }))
  }
})

/* ------------------------------------------------------------------ */
/* Spreadsheet editing */
/* ------------------------------------------------------------------ */

interface IProduct {
  id: string
  name: string
  category: string
  price: number
  stock: number
}

const productData: IProduct[] = demoData.slice(0, 8).map((row, index) => ({
  id: row.id,
  name: `${row.title} — ${row.publisher}`,
  category: row.genre,
  price: 49.99 + index * 15,
  stock: 12 + index * 7
}))

const rowMeta: Record<string, DataGridRowStatus | undefined> = {
  '3': 'new',
  '5': 'dirty'
}

export const SpreadsheetEditing = meta.story({
  name: 'Spreadsheet editing',
  render: () => {
    const [data, setData] = useState(productData)
    const [dirtyCells, setDirtyCells] = useState<Set<string>>(new Set())

    const columns = useMemo<ColumnDef<DataGridFeatures, IProduct>[]>(
      () => [
        {
          accessorKey: 'id',
          header: 'SKU',
          cell: (info) => <span {...stylex.props(s.muted)}>{String(info.getValue())}</span>,
          enableSorting: false,
          size: 90
        },
        {
          accessorKey: 'title',
          header: 'Product',
          size: 200,
          meta: {
            cellEdit: { control: 'text' },
            autoSize: true
          }
        },
        {
          accessorKey: 'category',
          header: 'Category',
          size: 180,
          meta: {
            cellEdit: { control: 'text' }
          }
        },
        {
          accessorKey: 'price',
          header: 'Price ($)',
          size: 140,
          cell: (info) => (
            <span {...stylex.props(editingStyles.right)}>{Number(info.getValue()).toFixed(2)}</span>
          ),
          meta: {
            cellEdit: {
              parse: (raw) => {
                const value = Number.parseFloat(raw)
                return Number.isNaN(value) ? undefined : value
              }
            }
          }
        },
        {
          accessorKey: 'stock',
          header: 'Stock',
          size: 140,
          cell: (info) => (
            <span {...stylex.props(editingStyles.right)}>{Number(info.getValue())}</span>
          ),
          meta: {
            cellEdit: {
              parse: (raw) => {
                const value = Number.parseInt(raw, 10)
                return Number.isNaN(value) ? undefined : value
              }
            }
          }
        }
      ],
      []
    )
    const table = useTable({
      features: dataGridFeatures,
      columns,
      data,
      getRowId: (row: IProduct) => row.id,
      initialState: { columnPinning: { start: ['id'], end: [] } },
      state: { pagination: { pageIndex: 0, pageSize: 8 } }
    })
    const getCellStatus = (_row: IProduct, columnId: string): DataGridCellStatus | undefined =>
      dirtyCells.has(`${_row.id}:${columnId}`) ? 'dirty' : undefined

    const handleCellsChange = (details: DataGridCellsChangeDetails<IProduct>) => {
      // Immutable write-back; the grid never writes data itself.
      setData((old) => {
        const next = old.map((row) => ({ ...row }))
        for (const change of details.changes) {
          const rowIndex = next.findIndex((candidate) => candidate.id === change.rowId)
          if (rowIndex === -1) continue
          const record = next[rowIndex]
          if (!record) continue
          Object.assign(record, { [change.columnId]: change.value })
        }
        return next
      })
      if (details.changes.length) {
        setDirtyCells((old) => {
          const next = new Set(old)
          for (const change of details.changes) {
            next.add(`${change.rowId}:${change.columnId}`)
          }
          return next
        })
      }
    }

    return (
      <DataGrid
        table={table}
        recordCount={data.length}
        onCellsChange={handleCellsChange}
        getRowStatus={(row) => rowMeta[row.id]}
        getCellStatus={getCellStatus}
        tableStyles={{ edgeCell: dataGridCardEdge }}
        tableLayout={{
          dense: true,
          cellSelection: true,
          cellFillHandle: true,
          // The Excel-style solid square inside the selection corner.
          cellFillHandleVariant: 'square',
          cellBorder: true,
          columnsResizable: true,
          columnsPinnable: true
        }}
      >
        <DataGridCellSelection table={table} />
        <Card>
          <CardContent>
            <span {...stylex.props(s.muted)}>
              Drag, Shift+arrows or Ctrl/Cmd+A to select · type to edit · paste from a spreadsheet
            </span>
          </CardContent>
          <CardContent flush>
            <DataGridContainer>
              <DataGridScrollArea table={table}>
                <DataGridTable aria-label='Novels' table={table} />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
          <CardFooter>
            <DataGridPagination table={table} />
          </CardFooter>
        </Card>
      </DataGrid>
    )
  },
  play: async ({ canvasElement }) => {
    const cellAt = (rowIndex: number, columnId: string) => {
      const row = canvasElement.querySelectorAll('tbody tr')[rowIndex]
      const cell = row?.querySelector(`td[data-col-id="${columnId}"]`)
      if (!(cell instanceof HTMLElement)) throw new Error(`No cell ${rowIndex} ${columnId}`)
      return cell
    }
    // The range starts in the pinned SKU column and ends in a plain one.
    const from = await waitFor(() => cellAt(0, 'id'))
    const to = cellAt(1, 'category')
    await expect(getComputedStyle(from).position).toBe('sticky')
    await expect(getComputedStyle(to).position).toBe('relative')
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: from, coords: centerOf(from) },
      { target: to, coords: centerOf(to) },
      { keys: '[/MouseLeft]', target: to, coords: centerOf(to) }
    ])
    await waitFor(() =>
      expect(canvasElement.querySelectorAll('td[data-cell-selected]').length).toBeGreaterThan(1)
    )
    // The overlay draws the range edge and the anchor ring over its own cell: it needs a positioned
    // cell to anchor to, or it stretches over the scroll area and rings the table instead.
    for (const cell of canvasElement.querySelectorAll('td[data-cell-selected]')) {
      const overlay = getComputedStyle(cell, '::before')
      const box = cell.getBoundingClientRect()
      await expect(Math.abs(Number.parseFloat(overlay.width) - box.width)).toBeLessThanOrEqual(2)
      await expect(Math.abs(Number.parseFloat(overlay.height) - box.height)).toBeLessThanOrEqual(2)
    }
  }
})

const centerOf = (element: Element) => {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

const statusColumns: ColumnDef<DataGridFeatures, IBook>[] = [
  { accessorKey: 'title', header: 'Title', size: 200 },
  { accessorKey: 'author', header: 'Author', size: 160 },
  { accessorKey: 'publisher', header: 'Publisher', size: 160 }
]

// The row is `dirty` as a whole, so a corner mark that followed the row would sit on every cell.
const statusOf = (row: IBook, columnId: string): DataGridCellStatus | undefined =>
  row.id === '1' && columnId === 'title'
    ? 'invalid'
    : row.id === '1' && columnId === 'author'
      ? 'dirty'
      : undefined

const statusCell = (root: HTMLElement, column: string) => {
  const cell = root.querySelector<HTMLElement>(`tbody tr:first-child td[data-col-id="${column}"]`)
  if (!cell) throw new Error(`No ${column} cell`)
  return cell
}

const cornerOf = (cell: HTMLElement) => getComputedStyle(cell, '::after')

function StatusGrid({ label, cellSelection }: { label: string; cellSelection: boolean }) {
  const table = useTable({
    features: dataGridFeatures,
    columns: statusColumns,
    data: demoData.slice(0, 3),
    getRowId: (row: IBook) => row.id
  })
  return (
    <DataGrid
      table={table}
      recordCount={3}
      getRowStatus={(row) => (row.id === '1' ? 'dirty' : undefined)}
      getCellStatus={statusOf}
      tableLayout={{ cellSelection }}
    >
      {cellSelection ? <DataGridCellSelection table={table} /> : null}
      <DataGridContainer>
        <DataGridScrollArea table={table}>
          <DataGridTable aria-label={label} table={table} />
        </DataGridScrollArea>
      </DataGridContainer>
    </DataGrid>
  )
}

/**
 * A corner mark is a color, so a cell that `getCellStatus` marks says it in hidden text too
 * (`labels.cellInvalid`, `labels.cellDirty`), and an invalid cell of a `grid` carries `aria-invalid`.
 * The mark follows the cell, not the row it sits in.
 */
export const CellStatus = meta.story({
  name: 'Cell status',
  render: () => (
    <div {...stylex.props(s.stack)}>
      <StatusGrid label='Plain table' cellSelection={false} />
      <StatusGrid label='Selectable grid' cellSelection />
    </div>
  ),
  play: async ({ canvas }) => {
    const table = await canvas.findByRole('table', { name: 'Plain table' })
    const grid = await canvas.findByRole('grid', { name: 'Selectable grid' })
    for (const root of [table, grid]) {
      const invalid = statusCell(root, 'title')
      const dirty = statusCell(root, 'author')
      const plain = statusCell(root, 'publisher')
      await expect(invalid).toHaveTextContent('Invalid')
      await expect(dirty).toHaveTextContent('Edited')
      await expect(plain).not.toHaveTextContent(/Invalid|Edited/)
      // Only the cells with a status get a corner, each in its own color, though the row is dirty.
      await expect(cornerOf(plain).content).not.toBe('""')
      await expect(cornerOf(invalid).content).toBe('""')
      await expect(cornerOf(dirty).content).toBe('""')
      await expect(cornerOf(invalid).borderTopColor).not.toBe(cornerOf(dirty).borderTopColor)
    }
    // `aria-invalid` is a `gridcell` attribute: the plain table's `cell` has no use for it.
    await expect(statusCell(grid, 'title')).toHaveAttribute('aria-invalid', 'true')
    await expect(statusCell(grid, 'author')).not.toHaveAttribute('aria-invalid')
    await expect(statusCell(table, 'title')).not.toHaveAttribute('aria-invalid')
  }
})

const rowStatuses: Record<string, DataGridRowStatus> = { '1': 'new', '2': 'dirty', '3': 'deleted' }

function RowStatusGrid({ label, cellSelection }: { label: string; cellSelection: boolean }) {
  const table = useTable({
    features: dataGridFeatures,
    columns: statusColumns,
    data: demoData.slice(0, 4),
    getRowId: (row: IBook) => row.id
  })
  return (
    <DataGrid
      table={table}
      recordCount={4}
      getRowStatus={(row) => rowStatuses[row.id]}
      tableLayout={{ cellSelection }}
    >
      {cellSelection ? <DataGridCellSelection table={table} /> : null}
      <DataGridContainer>
        <DataGridScrollArea table={table}>
          <DataGridTable aria-label={label} table={table} />
        </DataGridScrollArea>
      </DataGridContainer>
    </DataGrid>
  )
}

/**
 * A row tint is a color, so a row that `getRowStatus` marks says it in hidden text too
 * (`labels.rowNew`, `labels.rowDirty`, `labels.rowDeleted`), in its first cell; a row with no
 * status says nothing.
 */
export const RowStatus = meta.story({
  name: 'Row status',
  render: () => (
    <div {...stylex.props(s.stack)}>
      <RowStatusGrid label='Plain table' cellSelection={false} />
      <RowStatusGrid label='Selectable grid' cellSelection />
    </div>
  ),
  play: async ({ canvas }) => {
    const table = await canvas.findByRole('table', { name: 'Plain table' })
    const grid = await canvas.findByRole('grid', { name: 'Selectable grid' })
    for (const root of [table, grid]) {
      const rows = root.querySelectorAll<HTMLElement>('tbody tr')
      await expect(rows[0]).toHaveTextContent('New')
      await expect(rows[1]).toHaveTextContent('Edited')
      await expect(rows[2]).toHaveTextContent('Deleted')
      // Said once, by the first cell: the other cells of the row stay as the data wrote them.
      await expect(rows[1]?.querySelectorAll('td')[1]).not.toHaveTextContent('Edited')
      await expect(rows[3]).not.toHaveTextContent(/New|Edited|Deleted/)
    }
  }
})

/**
 * Dragging the square at the corner of a selection down fills the rows it reaches with the
 * selection's values (the batch itself is unit-tested in `data-grid-cell-ops.test.ts`).
 */
export const SpreadsheetFill = meta.story({
  name: 'Spreadsheet fill',
  render: () => {
    const [data, setData] = useState(productData.slice(0, 5))
    const columns = useMemo<ColumnDef<DataGridFeatures, IProduct>[]>(
      () => [
        { accessorKey: 'id', header: 'SKU', size: 80 },
        { accessorKey: 'name', header: 'Product', size: 260, meta: { cellEdit: {} } },
        { accessorKey: 'category', header: 'Category', size: 140, meta: { cellEdit: {} } }
      ],
      []
    )
    const table = useTable({
      features: dataGridFeatures,
      columns,
      data,
      getRowId: (row: IProduct) => row.id
    })
    const handleCellsChange = (details: DataGridCellsChangeDetails<IProduct>) =>
      setData((old) =>
        old.map((row) => {
          const changes = details.changes.filter((change) => change.rowId === row.id)
          return changes.length
            ? { ...row, ...Object.fromEntries(changes.map((c) => [c.columnId, c.value])) }
            : row
        })
      )
    return (
      <DataGrid
        table={table}
        recordCount={data.length}
        onCellsChange={handleCellsChange}
        tableLayout={{ cellSelection: true, cellFillHandle: true, cellFillHandleVariant: 'square' }}
      >
        <DataGridCellSelection table={table} />
        <DataGridContainer>
          <DataGridScrollArea table={table}>
            <DataGridTable aria-label='Novels' table={table} />
          </DataGridScrollArea>
        </DataGridContainer>
      </DataGrid>
    )
  },
  play: async ({ canvasElement }) => {
    const cellAt = (rowIndex: number, columnId: string) => {
      const row = canvasElement.querySelectorAll('tbody tr')[rowIndex]
      const cell = row?.querySelector(`td[data-col-id="${columnId}"]`)
      if (!(cell instanceof HTMLElement)) throw new Error(`No cell ${rowIndex} ${columnId}`)
      return cell
    }
    const source = productData[0]!.name
    await userEvent.click(cellAt(0, 'name'))
    const handle = await waitFor(() => {
      const found = canvasElement.querySelector('[data-slot="data-grid-cell-fill-handle"]')
      if (!(found instanceof HTMLElement)) throw new Error('No fill handle')
      return found
    })
    const target = cellAt(2, 'name')
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: handle, coords: centerOf(handle) },
      { target, coords: centerOf(target) },
      { keys: '[/MouseLeft]', target, coords: centerOf(target) }
    ])
    // The two rows below take the first row's product, the way a spreadsheet repeats one cell.
    await waitFor(() => expect(cellAt(2, 'name')).toHaveTextContent(source))
    await expect(cellAt(1, 'name')).toHaveTextContent(source)
    await expect(cellAt(3, 'name')).toHaveTextContent(productData[3]!.name)
    // The neighbouring column is outside the selection and is left alone.
    await expect(cellAt(1, 'category')).toHaveTextContent(productData[1]!.category)
    // The selection grew over source plus filled cells.
    await expect(canvasElement.querySelectorAll('td[data-cell-selected]')).toHaveLength(3)

    // Forced colors repaint the tint, so the range's outer edge and the anchor cell take a system color.
    const edge = canvasElement.querySelector('td[data-cell-edge-top]')
    const anchor = canvasElement.querySelector('td[data-cell-focused]')
    if (!edge || !anchor) throw new Error('No range edge or anchor cell')
    await expectForcedColors(edge, ['border-top-color'], '::before')
    await expectForcedColors(anchor, ['outline'])
  }
})

interface IClue {
  id: string
  clue: string
}

const clues: IClue[] = [
  { id: 'c1', clue: '=Hogwarts!A1' },
  { id: 'c2', clue: '-12.5' },
  { id: 'c3', clue: 'Robert Langdon' }
]

/**
 * With `escapeFormulas`, a copied field that a spreadsheet would run as a formula gets a leading
 * apostrophe; a plain number and ordinary text are copied as they are.
 */
export const CopyEscapesFormulas = meta.story({
  name: 'Copy escapes formulas',
  render: () => {
    const [copied, setCopied] = useState('')
    const columns = useMemo<ColumnDef<DataGridFeatures, IClue>[]>(
      () => [{ accessorKey: 'clue', header: 'Clue', size: 240 }],
      []
    )
    const table = useTable({
      features: dataGridFeatures,
      columns,
      data: clues,
      getRowId: (row: IClue) => row.id
    })
    return (
      <DataGrid
        table={table}
        recordCount={clues.length}
        onCellsCopy={({ text }) => setCopied(text)}
        tableLayout={{ cellSelection: true }}
      >
        <DataGridCellSelection table={table} escapeFormulas />
        <DataGridContainer>
          <DataGridScrollArea table={table}>
            <DataGridTable aria-label='Clues' table={table} />
          </DataGridScrollArea>
        </DataGridContainer>
        <output aria-label='Copied text'>{copied}</output>
      </DataGrid>
    )
  },
  play: async ({ canvasElement, canvas }) => {
    const cellAt = (rowIndex: number) => {
      const cell = canvasElement.querySelectorAll('tbody tr')[rowIndex]?.querySelector('td')
      if (!(cell instanceof HTMLElement)) throw new Error(`No cell ${rowIndex}`)
      return cell
    }
    const copy = async (rowIndex: number) => {
      await userEvent.click(cellAt(rowIndex))
      document.activeElement?.dispatchEvent(
        new ClipboardEvent('copy', {
          bubbles: true,
          cancelable: true,
          clipboardData: new DataTransfer()
        })
      )
    }
    const output = canvas.getByLabelText('Copied text')
    await copy(0)
    await waitFor(() => expect(output).toHaveTextContent("'=Hogwarts!A1"))
    await copy(1)
    await waitFor(() => expect(output).toHaveTextContent(/^-12\.5$/))
    await copy(2)
    await waitFor(() => expect(output).toHaveTextContent(/^Robert Langdon$/))
  }
})

/**
 * With cell selection on, the grid is the one Tab stop and rows are not: Enter on the focused cell
 * opens its row (when no editor takes the key), the keyboard twin of clicking the row.
 */
export const RowClickCellSelection = meta.story({
  name: 'Row click, cell selection',
  render: () => {
    const [opened, setOpened] = useState('nothing')
    const columns = useMemo<ColumnDef<DataGridFeatures, IProduct>[]>(
      () => [
        { accessorKey: 'id', header: 'SKU', size: 120 },
        { accessorKey: 'name', header: 'Product', size: 200 },
        { accessorKey: 'category', header: 'Category', size: 180 }
      ],
      []
    )
    const data = productData.slice(0, 5)
    const table = useTable({
      features: dataGridFeatures,
      columns,
      data,
      getRowId: (row: IProduct) => row.id
    })
    return (
      <DataGrid
        table={table}
        recordCount={data.length}
        tableLayout={{ cellSelection: true }}
        onRowClick={(row) => setOpened(row.name)}
      >
        <DataGridCellSelection table={table} />
        <span {...stylex.props(s.muted)}>Opened: {opened}</span>
        <DataGridContainer>
          <DataGridScrollArea table={table}>
            <DataGridTable aria-label='Products' table={table} />
          </DataGridScrollArea>
        </DataGridContainer>
      </DataGrid>
    )
  },
  play: async ({ canvas, canvasElement }) => {
    const grid = await canvas.findByRole('grid', { name: 'Products' })
    // The grid holds the Tab stop, so no row carries a tabindex of its own.
    await expect(canvasElement.querySelectorAll('tbody tr[tabindex]')).toHaveLength(0)
    const rows = Array.from(canvasElement.querySelectorAll<HTMLElement>('tbody tr'))
    const second = rows[1]?.children[1]
    if (!(second instanceof HTMLElement)) throw new Error('No cell')
    await userEvent.click(second)
    await waitFor(() => expect(grid).toHaveFocus())
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByText(/^Opened: /)).toHaveTextContent(`Opened: ${productData[1]!.name}`)
    // The press did not also move the focus down: Enter opened the row and stayed on the cell.
    await expect(canvasElement.querySelector('td[data-cell-focused]')).toBe(second)
  }
})

function KeyboardGrid() {
  const [data, setData] = useState(productData.slice(0, 5))
  const columns = useMemo<ColumnDef<DataGridFeatures, IProduct>[]>(
    () => [
      { accessorKey: 'id', header: 'SKU', size: 120, meta: { cellEdit: { control: 'text' } } },
      {
        accessorKey: 'name',
        header: 'Product',
        size: 200,
        meta: { cellEdit: { control: 'text' } }
      },
      {
        accessorKey: 'category',
        header: 'Category',
        size: 180,
        meta: { cellEdit: { control: 'text' } }
      }
    ],
    []
  )
  const table = useTable({
    features: dataGridFeatures,
    columns,
    data,
    getRowId: (row: IProduct) => row.id
  })
  const handleCellsChange = (details: DataGridCellsChangeDetails<IProduct>) =>
    setData((old) =>
      old.map((row) => {
        const changes = details.changes.filter((change) => change.rowId === row.id)
        return changes.length
          ? { ...row, ...Object.fromEntries(changes.map((c) => [c.columnId, c.value])) }
          : row
      })
    )
  return (
    <DataGrid
      table={table}
      recordCount={data.length}
      onCellsChange={handleCellsChange}
      tableLayout={{ cellSelection: true }}
    >
      <DataGridCellSelection table={table} />
      <DataGridContainer>
        <DataGridScrollArea table={table}>
          <DataGridTable aria-label='Novels' table={table} />
        </DataGridScrollArea>
      </DataGridContainer>
    </DataGrid>
  )
}

/** Arrow keys move the focused cell; Home, End, and the Ctrl or Cmd arrows jump; Enter edits; Delete clears. */
export const Keyboard = meta.story({
  render: () => <KeyboardGrid />,
  play: async ({ canvasElement, canvas }) => {
    // With cell selection on, the named table is a grid.
    const grid = canvas.getByRole('grid', { name: 'Novels' })
    const cells = (row: number) =>
      Array.from(canvasElement.querySelectorAll<HTMLElement>('tbody tr')[row]?.children ?? [])
    const focused = () => canvasElement.querySelector('td[data-cell-focused]')
    const at = (row: number, column: number) => {
      const cell = cells(row)[column]
      if (!cell) throw new Error(`No cell at ${row}, ${column}`)
      return cell
    }
    const expectFocus = (row: number, column: number) =>
      waitFor(() => expect(focused()).toBe(at(row, column)))

    // A click puts the grid's one Tab stop on that cell; the grid itself holds DOM focus.
    await userEvent.click(at(0, 0))
    await expectFocus(0, 0)
    await waitFor(() => expect(grid).toHaveFocus())
    await waitFor(() => expect(grid).toHaveAttribute('aria-activedescendant', at(0, 0).id))

    // Arrows step one cell, and stay put at an edge.
    await pressUntil('{ArrowRight}', () => expectFocus(0, 1), {
      when: () => focused() === at(0, 0)
    })
    await pressUntil('{ArrowDown}', () => expectFocus(1, 1), { when: () => focused() === at(0, 1) })
    await pressUntil('{ArrowLeft}', () => expectFocus(1, 0), { when: () => focused() === at(1, 1) })
    await userEvent.keyboard('{ArrowLeft}')
    await expectFocus(1, 0)

    // End and Home jump along the row; Ctrl+Arrow jumps along the column.
    await pressUntil('{End}', () => expectFocus(1, 2))
    await pressUntil('{Home}', () => expectFocus(1, 0))
    await pressUntil('{Control>}{ArrowDown}{/Control}', () => expectFocus(4, 0))
    await pressUntil('{Control>}{ArrowUp}{/Control}', () => expectFocus(0, 0))

    // Tab moves to the next cell, and Shift+Tab back, rather than leaving the grid.
    await pressUntil('{Tab}', () => expectFocus(0, 1), { when: () => focused() === at(0, 0) })
    await pressUntil('{Shift>}{Tab}{/Shift}', () => expectFocus(0, 0), {
      when: () => focused() === at(0, 1)
    })

    // Shift+Arrow grows a selection from the focused cell; Escape clears it.
    await pressUntil('{Shift>}{ArrowRight}{/Shift}', () =>
      expect(canvasElement.querySelectorAll('td[data-cell-selected]').length).toBeGreaterThan(1)
    )
    await pressUntil('{Escape}', () =>
      expect(canvasElement.querySelectorAll('td[data-cell-selected]')).toHaveLength(0)
    )

    // Enter opens the editor on the focused cell; Escape closes it, and Enter then edits and commits.
    await userEvent.click(at(2, 1))
    await expectFocus(2, 1)
    await userEvent.keyboard('{Enter}')
    const editor = await screen.findByRole('textbox')
    await expect(editor).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())

    // Delete clears the focused cell through `onCellsChange`.
    await userEvent.click(at(3, 2))
    await expectFocus(3, 2)
    await userEvent.keyboard('{Delete}')
    await waitFor(() => expect(at(3, 2).textContent).toBe(''))
  }
})

/**
 * Where focus shows. A grid that holds focus with no active cell (the first Tab, or after Escape
 * clears the selection) draws the library ring on the table; once a cell is active, the cell's own
 * edge is the indicator and the table draws nothing, so the two never double.
 */
export const Focus = meta.story({
  render: () => <KeyboardGrid />,
  play: async ({ canvasElement, canvas }) => {
    const grid = canvas.getByRole('grid', { name: 'Novels' })
    const focused = () => canvasElement.querySelector<HTMLElement>('td[data-cell-focused]')
    const ring = () => {
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(grid)
      return { style: outlineStyle, width: outlineWidth, color: outlineColor }
    }

    // Tab lands on the grid with no active cell: a 2 px solid ring.
    await pressUntil('{Tab}', () => expect(grid).toHaveFocus(), {
      when: () => document.activeElement !== grid
    })
    await expect(grid).not.toHaveAttribute('aria-activedescendant')
    await expect(focused()).toBeNull()
    const entry = ring()
    await expect(entry.style).toBe('solid')
    await expect(entry.width).toBe('2px')

    // One arrow makes a cell active: the table's ring goes, the cell's 1 px edge (the same color)
    // takes over, and `aria-activedescendant` names the cell.
    await pressUntil('{ArrowDown}', () => expect(focused()).not.toBeNull(), {
      when: () => focused() === null
    })
    const cell = focused()!
    await expect(canvasElement.querySelectorAll('td[data-cell-focused]')).toHaveLength(1)
    await waitFor(() => expect(grid).toHaveAttribute('aria-activedescendant', cell.id))
    await expect(ring().style).toBe('none')
    const edge = getComputedStyle(cell, '::before')
    for (const width of [
      edge.borderTopWidth,
      edge.borderInlineEndWidth,
      edge.borderBottomWidth,
      edge.borderInlineStartWidth
    ]) {
      await expect(width).toBe('1px')
    }
    await expect(edge.borderTopStyle).toBe('solid')
    await expect(edge.borderTopColor).toBe(entry.color)

    // Escape clears the selection and the active cell; the grid still holds focus, so the ring is back.
    await pressUntil('{Escape}', () => expect(focused()).toBeNull())
    await expect(grid).toHaveFocus()
    await waitFor(() => expect(ring()).toEqual(entry))
  }
})

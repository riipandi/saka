import atoms from '@stylexjs/atoms'
import * as stylex from '@stylexjs/stylex'
import { useTable } from '@tanstack/react-table'
import type { ColumnDef, PaginationState, SortingState } from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { expect } from 'storybook/test'
import {
  DataGrid,
  DataGridContainer,
  DataGridScrollArea,
  DataGridTable,
  DataGridTableFootRow,
  DataGridTableFootRowCell,
  dataGridCardEdge,
  dataGridFeatures,
  type DataGridFeatures
} from '../'
import preview from '../../../.storybook/preview'
import { Badge } from '../../extra/badge'
import { Card, CardContent, CardHeader } from '../../extra/card'
import { unit } from '../../styles/tokens.stylex'
import { demoData, type IBook } from './_mocks'
import { stackStyles as s } from './_mocks.stylex'

const meta = preview.meta({
  title: 'Data Components/DataGrid Footers',
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div {...stylex.props(atoms.padding['20px'], atoms.width['100%'])}>
        <Story />
      </div>
    )
  ]
})

const footerStyles = stylex.create({
  muted: {
    color: s.muted.color,
    fontSize: '0.75rem'
  },
  strong: {
    color: s.strong.color,
    fontWeight: 500
  },
  stack: {
    display: 'flex',
    flexDirection: 'column',
    gap: unit.x0_5
  },
  total: { fontWeight: 700, fontVariantNumeric: 'tabular-nums' },
  numeric: { fontVariantNumeric: 'tabular-nums' }
})

const fmt = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2 })

function useDemoTable(columns: ColumnDef<DataGridFeatures, IBook>[]) {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 5
  })
  const [sorting, setSorting] = useState<SortingState>([{ id: 'title', desc: true }])

  return useTable({
    features: dataGridFeatures,
    columns,
    data: demoData,
    pageCount: Math.ceil(demoData.length / pagination.pageSize),
    getRowId: (row: IBook) => row.id,
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting
  })
}

function baseColumns(): ColumnDef<DataGridFeatures, IBook>[] {
  return [
    {
      accessorKey: 'title',
      header: 'Title',
      cell: ({ row }) => <span {...stylex.props(s.strong)}>{row.original.title}</span>,
      size: 170,
      meta: { autoSize: true }
    },
    {
      accessorKey: 'author',
      header: 'Author',
      size: 190
    },
    {
      accessorKey: 'role',
      header: 'Genre',
      size: 150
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
      size: 110
    },
    {
      accessorKey: 'price',
      header: 'Price ($)',
      cell: (info) => (
        <span {...stylex.props(footerStyles.numeric)}>${Number(info.getValue()).toFixed(2)}</span>
      ),
      size: 130
    }
  ]
}

/** The footer rows of the table named `Novels`, and the cells of each, as `[td, …]`. */
function footerOf(canvasElement: HTMLElement) {
  const table = canvasElement.querySelector('table[aria-label="Novels"]')
  if (!table) throw new Error('No Novels table')
  const rows = [...table.querySelectorAll<HTMLTableRowElement>('tfoot tr')]
  const header = (id: string) => {
    const cell = table.querySelector<HTMLElement>(`thead th[data-col-id="${id}"]`)
    if (!cell) throw new Error(`No ${id} header`)
    return cell
  }
  return {
    rows,
    // The filler cell of a resizable grid is the table's own, so it is not one of the footer's.
    cells: rows.map((row) => [
      ...row.querySelectorAll<HTMLTableCellElement>(
        ':scope > td:not([data-slot="data-grid-table-fill-foot-cell"])'
      )
    ]),
    columns: table.querySelectorAll('thead th[data-col-id]').length,
    header,
    body: table.querySelector('tbody')!
  }
}

/** The columns a row's cells cover: each cell's `colSpan`, added up. */
const spanOf = (cells: HTMLTableCellElement[]) =>
  cells.reduce((total, cell) => total + cell.colSpan, 0)

/** Whether `cell` sits under `header`: the same left and right edges, to the pixel. */
async function expectUnder(cell: HTMLElement, header: HTMLElement) {
  const [below, above] = [cell.getBoundingClientRect(), header.getBoundingClientRect()]
  await expect(Math.abs(below.left - above.left)).toBeLessThan(1.5)
  await expect(Math.abs(below.right - above.right)).toBeLessThan(1.5)
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

/** Column totals footer. */
export const ColumnTotalsFooter = meta.story({
  name: 'Column totals footer',
  render: () => {
    const columns = useMemo(() => baseColumns(), [])
    const table = useDemoTable(columns)
    const visibleCount = table.getVisibleLeafColumns().length
    const totalPrice = demoData.reduce((total, row) => total + row.price, 0)

    const footer = (
      <DataGridTableFootRow table={table}>
        {/* The label spans every column before the last: title, author, genre, and status */}
        <DataGridTableFootRowCell colSpan={visibleCount - 1}>
          <span {...stylex.props(footerStyles.muted)}>Total balance</span>
        </DataGridTableFootRowCell>
        {/* The total sits under the Price column */}
        <DataGridTableFootRowCell style={footerStyles.total}>
          ${totalPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </DataGridTableFootRowCell>
      </DataGridTableFootRow>
    )

    return (
      <DataGrid
        table={table}
        recordCount={demoData.length}
        tableStyles={{ edgeCell: dataGridCardEdge }}
        tableLayout={{ columnsPinnable: true, columnsResizable: true, columnsVisibility: true }}
      >
        <Card>
          <CardHeader>
            <span {...stylex.props(s.strong)}>Book Prices</span>
          </CardHeader>
          <CardContent flush>
            <DataGridContainer>
              <DataGridScrollArea table={table}>
                <DataGridTable aria-label='Novels' table={table} footerContent={footer} />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
        </Card>
      </DataGrid>
    )
  },
  play: async ({ canvasElement }) => {
    const { rows, cells, columns, header, body } = footerOf(canvasElement)
    // One footer row, below the body, that covers every column once.
    await expect(rows).toHaveLength(1)
    await expect(spanOf(cells[0]!)).toBe(columns)
    await expect(rows[0]!.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      body.getBoundingClientRect().bottom - 1
    )
    // The total is the sum of the prices and sits under the Price column.
    const total = cells[0]!.at(-1)!
    await expect(total).toHaveTextContent(`$${fmt(sum(demoData.map((row) => row.price)))}`)
    await expectUnder(total, header('price'))
  }
})

/** Summary stats footer. */
export const SummaryStatsFooter = meta.story({
  name: 'Summary stats footer',
  render: () => {
    const columns = useMemo(() => baseColumns(), [])
    const table = useDemoTable(columns)
    const visibleCount = table.getVisibleLeafColumns().length
    const prices = demoData.map((row) => row.price)
    const stats = {
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      avgPrice: prices.reduce((total, value) => total + value, 0) / prices.length,
      inPrintCount: demoData.filter((row) => row.status === 'inPrint').length
    }

    const footer = (
      <>
        {/* Row 1: record count, min balance, max balance */}
        <DataGridTableFootRow table={table}>
          <DataGridTableFootRowCell colSpan={visibleCount - 2} />
          <DataGridTableFootRowCell>
            <div {...stylex.props(footerStyles.stack)}>
              <span {...stylex.props(footerStyles.muted)}>Min</span>
              <span {...stylex.props(footerStyles.numeric)}>{fmt(stats.minPrice)}</span>
            </div>
          </DataGridTableFootRowCell>
          <DataGridTableFootRowCell>
            <div {...stylex.props(footerStyles.stack)}>
              <span {...stylex.props(footerStyles.muted)}>Max</span>
              <span {...stylex.props(footerStyles.numeric)}>{fmt(stats.maxPrice)}</span>
            </div>
          </DataGridTableFootRowCell>
        </DataGridTableFootRow>
        {/* Row 2: avg balance, active count */}
        <DataGridTableFootRow table={table}>
          <DataGridTableFootRowCell colSpan={visibleCount - 2}>
            <div {...stylex.props(s.cellFlex)}>
              <span {...stylex.props(footerStyles.muted)}>Avg balance</span>
              <span {...stylex.props(footerStyles.numeric)}>{fmt(stats.avgPrice)}</span>
            </div>
          </DataGridTableFootRowCell>
          <DataGridTableFootRowCell colSpan={2}>
            <div {...stylex.props(s.cellFlex)}>
              <span {...stylex.props(footerStyles.muted)}>In print</span>
              <Badge variant='faded'>{stats.inPrintCount}</Badge>
            </div>
          </DataGridTableFootRowCell>
        </DataGridTableFootRow>
      </>
    )

    return (
      <DataGrid
        table={table}
        recordCount={demoData.length}
        tableStyles={{ edgeCell: dataGridCardEdge }}
        tableLayout={{ columnsPinnable: true, columnsResizable: true }}
      >
        <Card>
          <CardHeader>
            <span {...stylex.props(s.strong)}>Price Statistics</span>
          </CardHeader>
          <CardContent flush>
            <DataGridContainer>
              <DataGridScrollArea table={table}>
                <DataGridTable aria-label='Novels' table={table} footerContent={footer} />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
        </Card>
      </DataGrid>
    )
  },
  play: async ({ canvasElement }) => {
    const { rows, cells, columns } = footerOf(canvasElement)
    // Two footer rows, each covering every column once.
    await expect(rows).toHaveLength(2)
    for (const row of cells) await expect(spanOf(row)).toBe(columns)
    const prices = demoData.map((row) => row.price)
    await expect(cells[0]![1]).toHaveTextContent(`Min${fmt(Math.min(...prices))}`)
    await expect(cells[0]![2]).toHaveTextContent(`Max${fmt(Math.max(...prices))}`)
    await expect(cells[1]![0]).toHaveTextContent(`Avg balance${fmt(sum(prices) / prices.length)}`)
    await expect(cells[1]![1]).toHaveTextContent(
      `In print${demoData.filter((row) => row.status === 'inPrint').length}`
    )
  }
})

/** Per-column aggregate footer. */
export const PerColumnAggregateFooter = meta.story({
  name: 'Per-column aggregate footer',
  render: () => {
    const columns = useMemo(() => baseColumns(), [])
    const table = useDemoTable(columns)
    const prices = demoData.map((row) => row.price)
    const aggregates = {
      avgPrice: prices.reduce((total, value) => total + value, 0) / prices.length,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices)
    }

    const footer = (
      <DataGridTableFootRow table={table}>
        <DataGridTableFootRowCell colSpan={2}>
          <div {...stylex.props(footerStyles.stack)}>
            <span {...stylex.props(footerStyles.muted)}>Summary</span>
            <span {...stylex.props(footerStyles.strong)}>Across all books</span>
            <span {...stylex.props(footerStyles.muted, footerStyles.numeric)}>
              {demoData.length} books
            </span>
          </div>
        </DataGridTableFootRowCell>
        {/* Genre and Status have no aggregate */}
        <DataGridTableFootRowCell colSpan={2} />
        {/* The aggregate sits under the Price column */}
        <DataGridTableFootRowCell>
          <div {...stylex.props(footerStyles.stack)}>
            <span {...stylex.props(footerStyles.muted)}>Avg</span>
            <span {...stylex.props(footerStyles.numeric)}>{fmt(aggregates.avgPrice)}</span>
            <span {...stylex.props(footerStyles.muted, footerStyles.numeric)}>
              {fmt(aggregates.minPrice)} - {fmt(aggregates.maxPrice)}
            </span>
          </div>
        </DataGridTableFootRowCell>
      </DataGridTableFootRow>
    )

    return (
      <DataGrid
        table={table}
        recordCount={demoData.length}
        tableStyles={{ edgeCell: dataGridCardEdge }}
        tableLayout={{ columnsPinnable: true, columnsResizable: true, columnsVisibility: true }}
      >
        <Card>
          <CardHeader>
            <span {...stylex.props(s.strong)}>Column Aggregates</span>
          </CardHeader>
          <CardContent flush>
            <DataGridContainer>
              <DataGridScrollArea table={table}>
                <DataGridTable aria-label='Novels' table={table} footerContent={footer} />
              </DataGridScrollArea>
            </DataGridContainer>
          </CardContent>
        </Card>
      </DataGrid>
    )
  },
  play: async ({ canvasElement }) => {
    const { rows, cells, columns, header } = footerOf(canvasElement)
    await expect(rows).toHaveLength(1)
    await expect(spanOf(cells[0]!)).toBe(columns)
    // The aggregate of the prices sits under the Price column.
    const prices = demoData.map((row) => row.price)
    const aggregate = cells[0]!.at(-1)!
    await expect(aggregate).toHaveTextContent(fmt(sum(prices) / prices.length))
    await expect(aggregate).toHaveTextContent(
      `${fmt(Math.min(...prices))} - ${fmt(Math.max(...prices))}`
    )
    await expectUnder(aggregate, header('price'))
  }
})

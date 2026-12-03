import { Table } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '../../../base/popover'
import { Switch } from '../../../base/switch'
import { Toggle } from '../../../base/toggle'
import { ToolbarButton } from '../../../base/toolbar'
import { useMediaQuery } from '../../../hooks/use-media-query'
import { glyphSize } from '../../../styles/glyph'
import { insertTable } from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import type { PortextEditorLabels } from '../labels'
import { gridStyles as s } from '../node-views/node-views.stylex'
import { popupCollisionPadding } from '../popup'
import { portextEditorStyles as e } from '../portext-editor.stylex'
import { portextMenuStyles as menus } from '../portext-menus.stylex'
import { keepEditorFocus } from './keep-focus'
import { Tip } from './tips'

/** The grid's size: 10 by 10, 6 by 6 on a phone. The size a plain click inserts is 3 by 3. */
const sizes = { desktop: 10, mobile: 6 } as const
const startSize = 3

export interface PortextTableGridProps {
  view: EditorView | null
  labels: PortextEditorLabels
  keys: PortextKeyOptions
  disabled: boolean
}

interface Size {
  rows: number
  columns: number
}

/**
 * The toolbar's insert-table control: a button that opens a popover with a grid of cells and a
 * title that reads the size ("Table 4 × 3"). Hovering or moving with the arrow keys highlights the
 * top-left rectangle; a click or Enter inserts it. The grid is one `role='grid'` with roving focus
 * (one tab stop; each cell is named by its size), so it works from the keyboard and a screen
 * reader. The Header row switch below sets whether the first row is a header (on by default).
 */
export function PortextTableGrid({ view, labels, keys, disabled }: PortextTableGridProps) {
  const [open, setOpen] = React.useState(false)
  const mobile = useMediaQuery('max-medium')
  const max = mobile ? sizes.mobile : sizes.desktop
  const [active, setActive] = React.useState<Size>({ rows: startSize, columns: startSize })
  const [header, setHeader] = React.useState(true)
  const headerId = React.useId()
  const cells = React.useRef(new Map<string, HTMLElement>())
  const steps = Array.from({ length: max }, (_, index) => index + 1)
  const shown: Size = { rows: Math.min(active.rows, max), columns: Math.min(active.columns, max) }

  const insert = (size: Size) => {
    if (view) {
      insertTable({ rows: size.rows, columns: size.columns, headerRow: header, ...keys })(
        view.state,
        view.dispatch,
        view
      )
    }
    setOpen(false)
  }

  const move = (rows: number, columns: number, focus: boolean) => {
    const next = {
      rows: Math.min(Math.max(rows, 1), max),
      columns: Math.min(Math.max(columns, 1), max)
    }
    setActive(next)
    if (focus) cells.current.get(`${next.rows}:${next.columns}`)?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const { rows, columns } = shown
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault()
        move(rows, columns + 1, true)
        break
      case 'ArrowLeft':
        event.preventDefault()
        move(rows, columns - 1, true)
        break
      case 'ArrowDown':
        event.preventDefault()
        move(rows + 1, columns, true)
        break
      case 'ArrowUp':
        event.preventDefault()
        move(rows - 1, columns, true)
        break
      case 'Home':
        event.preventDefault()
        move(rows, 1, true)
        break
      case 'End':
        event.preventDefault()
        move(rows, max, true)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        insert(shown)
        break
      default:
    }
  }

  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      <Tip
        label={labels.tableInsert}
        render={
          <PopoverTrigger
            render={
              <ToolbarButton
                disabled={disabled}
                render={
                  <Toggle
                    size='xsmall'
                    style={e.touchToggle}
                    pressed={open}
                    disabled={disabled}
                    aria-label={labels.tableInsert}
                    onMouseDown={keepEditorFocus}
                  />
                }
              />
            }
          />
        }
      >
        <Table size={glyphSize.xsmall} aria-hidden />
      </Tip>
      <PopoverContent
        align='start'
        collisionPadding={popupCollisionPadding}
        finalFocus={() => view?.dom ?? true}
        style={menus.fitPopup}
      >
        <PopoverTitle style={s.title}>{labels.tableSize(shown.rows, shown.columns)}</PopoverTitle>
        <div role='grid' aria-label={labels.tableGrid} {...stylex.props(s.grid)}>
          {steps.map((rows) => (
            <div key={rows} role='row' {...stylex.props(s.row)}>
              {steps.map((columnsAt) => {
                const inside = rows <= shown.rows && columnsAt <= shown.columns
                const current = rows === shown.rows && columnsAt === shown.columns
                return (
                  <div
                    key={columnsAt}
                    ref={(element) => {
                      const key = `${rows}:${columnsAt}`
                      if (element) cells.current.set(key, element)
                      else cells.current.delete(key)
                    }}
                    role='gridcell'
                    tabIndex={current ? 0 : -1}
                    aria-selected={inside}
                    aria-label={labels.tableGridCell(rows, columnsAt)}
                    data-active={inside ? '' : undefined}
                    onMouseEnter={() => move(rows, columnsAt, false)}
                    onFocus={() => move(rows, columnsAt, false)}
                    onKeyDown={onKeyDown}
                    onClick={() => insert({ rows, columns: columnsAt })}
                    {...stylex.props(s.cell)}
                  />
                )
              })}
            </div>
          ))}
        </div>
        <div {...stylex.props(s.footer)}>
          <Switch
            size='small'
            checked={header}
            onCheckedChange={setHeader}
            aria-labelledby={headerId}
          />
          <span id={headerId}>{labels.tableHeaderSwitch}</span>
        </div>
      </PopoverContent>
    </Popover>
  )
}

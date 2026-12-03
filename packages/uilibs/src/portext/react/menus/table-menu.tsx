import { ChevronDown, MoreHorizontal } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../../base/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '../../../base/dropdown-menu'
import { Popover, PopoverContent } from '../../../base/popover'
import { Toggle } from '../../../base/toggle'
import type { PortextKeyOptions } from '../../core/keys'
import { headerRowCount } from '../../core/table-shape'
import { canRun } from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { tableMenuStyles as s } from '../node-views/node-views.stylex'
import { popupCollisionPadding } from '../popup'
import { portextEditorStyles as e } from '../portext-editor.stylex'
import { portextMenuStyles as menus } from '../portext-menus.stylex'
import { keepEditorFocus } from '../toolbar/portext-toolbar'
import { tableAround, tableActions, type MenuAction } from './table-actions'

export interface PortextTableMenuProps {
  view: EditorView | null
  state: EditorState
  labels: PortextEditorLabels
  keys: PortextKeyOptions
  /** Whether the editor holds the focus: the menu is not shown for an editor the user left. */
  focused: boolean
}

/**
 * The floating menu of a table: above the table's end while the cursor is in a cell, with
 * a Row menu, a Column menu, a header toggle, and a table menu (reset widths, delete). It is help for
 * the pointer; the keyboard path to the same actions is the context menu (Shift+F10), which draws
 * the same actions. A menu opened from it keeps it up while the focus is in the menu.
 */
export function PortextTableMenu({ view, state, labels, keys, focused }: PortextTableMenuProps) {
  const table = tableAround(state)
  const [opened, setOpened] = React.useState(0)
  const open = view !== null && table !== null && (focused || opened > 0)
  const tablePos = React.useRef(0)
  if (table) tablePos.current = table.pos
  const anchor = React.useMemo(
    () =>
      view
        ? {
            contextElement: view.dom,
            getBoundingClientRect: () => {
              // A view that was destroyed (the editor unmounted) has no DOM to read.
              try {
                const dom = view.nodeDOM(tablePos.current)
                if (dom instanceof Element) return dom.getBoundingClientRect()
              } catch {
                // The position is gone: fall back to the editor's box.
              }
              return view.dom.getBoundingClientRect()
            }
          }
        : undefined,
    [view]
  )
  const actions = tableActions(labels, keys)

  const item = (action: MenuAction) => (
    <DropdownMenuItem
      key={action.id}
      icon={action.icon}
      color={action.color}
      disabled={!view || !canRun(view.state, action.command, view)}
      onClick={() => view && action.command(view.state, view.dispatch, view)}
    >
      {action.label}
    </DropdownMenuItem>
  )

  const menu = (id: string, name: string, items: React.ReactNode, trigger: React.ReactElement) => (
    <DropdownMenu
      key={id}
      onOpenChange={(next) => setOpened((count) => Math.max(count + (next ? 1 : -1), 0))}
    >
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent
        align='start'
        collisionPadding={popupCollisionPadding}
        aria-label={name}
        finalFocus={() => view?.dom ?? true}
        style={menus.menuPopup}
      >
        {items}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const headerOn = table ? headerRowCount(table.node) > 0 : false
  const { header, reset, remove } = actions.table

  return (
    <Popover open={open}>
      <PopoverContent
        anchor={anchor}
        side='top'
        align='end'
        sideOffset={4}
        collisionPadding={popupCollisionPadding}
        padding={1}
        initialFocus={false}
        finalFocus={false}
        aria-label={labels.tableMenu}
        style={menus.fitPopup}
      >
        <div {...stylex.props(s.bar)}>
          {menu(
            'row',
            labels.tableRow,
            actions.row.map(item),
            <Button
              variant='ghost'
              size='xsmall'
              endIcon={ChevronDown}
              style={e.touchRow}
              onMouseDown={keepEditorFocus}
            >
              {labels.tableRow}
            </Button>
          )}
          {menu(
            'column',
            labels.tableColumn,
            actions.column.map(item),
            <Button
              variant='ghost'
              size='xsmall'
              endIcon={ChevronDown}
              style={e.touchRow}
              onMouseDown={keepEditorFocus}
            >
              {labels.tableColumn}
            </Button>
          )}
          <Toggle
            size='xsmall'
            style={e.touchRow}
            pressed={headerOn}
            onPressedChange={() => view && header.command(view.state, view.dispatch, view)}
            onMouseDown={keepEditorFocus}
          >
            {labels.headerRow}
          </Toggle>
          {menu(
            'table',
            labels.tableMenu,
            <>
              {item(reset)}
              <DropdownMenuSeparator />
              {item(remove)}
            </>,
            <Button
              variant='ghost'
              size='xsmall'
              icon={MoreHorizontal}
              style={e.touchSquare}
              aria-label={labels.tableMenu}
              onMouseDown={keepEditorFocus}
            />
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

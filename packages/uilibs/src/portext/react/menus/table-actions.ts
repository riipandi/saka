import {
  Bin,
  Eraser,
  TableColumnsAddAfter,
  TableColumnsAddBefore,
  TableRowsAddAbove,
  TableRowsAddBelow,
  TableRowsRemoveAbove,
  TableColumnsRemoveAfter
} from '@keyline-icons/react'
import type { Node } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'
import type { Glyph } from '../../../styles/types'
import {
  addTableColumnAfter,
  addTableColumnBefore,
  addTableRowAfter,
  addTableRowBefore,
  deleteTableColumn,
  deleteTableRow,
  deleteWholeTable,
  resetColumnWidths,
  toggleTableHeaderRow
} from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import type { PortextEditorLabels } from '../labels'

export interface MenuAction {
  id: string
  label: string
  icon?: Glyph
  command: Command
  /** `critical` marks a destructive action. */
  color?: 'critical'
}

/** The table that holds the selection, with its offset in the document; `null` outside a table. */
export function tableAround(state: EditorState): { node: Node; pos: number } | null {
  const { $from } = state.selection
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.spec.tableRole === 'table') return { node, pos: $from.before(depth) }
  }
  return null
}

/**
 * The actions that edit the table the selection is in, in the groups both the floating table menu
 * and the context menu draw (D28, D30). Every one is a core command, so a `canRun` dry run says
 * whether it applies (the last row and the last column cannot be deleted; the table can).
 */
export function tableActions(labels: PortextEditorLabels, keys: PortextKeyOptions) {
  const row: MenuAction[] = [
    {
      id: 'row-above',
      label: labels.rowAbove,
      icon: TableRowsAddAbove,
      command: addTableRowBefore(keys)
    },
    {
      id: 'row-below',
      label: labels.rowBelow,
      icon: TableRowsAddBelow,
      command: addTableRowAfter(keys)
    },
    {
      id: 'row-delete',
      label: labels.deleteRow,
      icon: TableRowsRemoveAbove,
      command: deleteTableRow,
      color: 'critical'
    }
  ]
  const column: MenuAction[] = [
    {
      id: 'column-before',
      label: labels.columnBefore,
      icon: TableColumnsAddBefore,
      command: addTableColumnBefore(keys)
    },
    {
      id: 'column-after',
      label: labels.columnAfter,
      icon: TableColumnsAddAfter,
      command: addTableColumnAfter(keys)
    },
    {
      id: 'column-delete',
      label: labels.deleteColumn,
      icon: TableColumnsRemoveAfter,
      command: deleteTableColumn,
      color: 'critical'
    }
  ]
  const table = {
    header: { id: 'header', label: labels.headerRow, command: toggleTableHeaderRow },
    reset: {
      id: 'reset-widths',
      label: labels.resetColumnWidths,
      icon: Eraser,
      command: resetColumnWidths
    },
    remove: {
      id: 'table-delete',
      label: labels.deleteTable,
      icon: Bin,
      command: deleteWholeTable,
      color: 'critical'
    }
  } satisfies Record<string, MenuAction>
  return { row, column, table }
}

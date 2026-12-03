import { dropCursor } from 'prosemirror-dropcursor'
import { gapCursor } from 'prosemirror-gapcursor'
import { history } from 'prosemirror-history'
import type { Plugin } from 'prosemirror-state'
import { columnResizing, tableEditing, type ColumnResizingOptions } from 'prosemirror-tables'
import { portextInputRules } from '../input-rules'
import { portextKeymap, type PortextKeymapOptions } from '../keymap'
import type { PortextKeyOptions } from '../keys'
import { keyStampingPlugin } from './keys'
import { listNumberingPlugin } from './list-numbering'
import { placeholderPlugin } from './placeholder'
import { statsPlugin } from './stats'
import { suggestPlugin, type PortextSuggestTrigger } from './suggest'
import { trailingNodePlugin } from './trailing-node'

/** The narrowest a table column can be dragged to, in CSS pixels. Since v0.3.0. */
export const columnMinWidth = 48

/**
 * How wide the grab area on a column border is, in CSS pixels (the library's default is 5).
 * Since v0.3.0.
 */
export const columnHandleWidth = 6

/** Since v0.3.0. */
export interface PortextPluginOptions extends PortextKeymapOptions, PortextKeyOptions {
  placeholder?: string
  /**
   * The class of the drop cursor element, which the view appends beside the editor. The host
   * passes the class its stylesheet generates (the React layer passes a StyleX class); the default
   * is a plain hook name that nothing styles.
   */
  dropCursorClass?: string
  /**
   * The node view of a table (a subclass of `TableView` from `prosemirror-tables`): the host gives
   * the wrapper, the `<table>`, and the column resize handle their styles. The library's own
   * view, with no styles, is the default.
   */
  tableView?: ColumnResizingOptions['View']
}

/**
 * Every plugin an editor needs, in the order they must run: input rules and keys first (they may
 * handle the event), then history, the cursors, and the plugins that only hold state or decorate.
 * Stats, the suggestion state (`/` and `@`), and table editing are on only where the features say
 * so. `keyGenerator` makes every key the plugins and the commands they run create.
 *
 * `columnResizing` goes before `tableEditing`, as the library asks: it handles the mouse on
 * a column border and draws the drag handle. It writes `colwidth` into the cells, which the
 * converter maps to the PT `columnWidths`. `tableEditing` (cell selection, arrow keys across
 * cells, cell-based paste, and the repair of a table that is not rectangular) goes last: it
 * handles mouse and arrow events broadly. Since v0.3.0.
 */
export function portextPlugins(options: PortextPluginOptions): Plugin[] {
  const {
    features,
    placeholder,
    dropCursorClass = 'portext-drop-cursor',
    keyGenerator,
    tableView
  } = options
  const keys: PortextKeyOptions = { keyGenerator }
  const plugins: Plugin[] = [
    portextInputRules(features, keys),
    portextKeymap(options),
    history(),
    // The line is drawn by the stylesheet: no color here, a class as the hook.
    dropCursor({ color: false, class: dropCursorClass }),
    gapCursor(),
    keyStampingPlugin(keys),
    trailingNodePlugin(keys),
    listNumberingPlugin()
  ]
  if (placeholder) plugins.push(placeholderPlugin(placeholder))
  if (features.stats) plugins.push(statsPlugin())
  const triggers: PortextSuggestTrigger[] = []
  if (features.slashMenu) triggers.push('/')
  if (features.mentions) triggers.push('@')
  if (triggers.length > 0) plugins.push(suggestPlugin(triggers))
  if (features.tables) {
    plugins.push(
      columnResizing({
        handleWidth: columnHandleWidth,
        cellMinWidth: columnMinWidth,
        View: tableView
      }),
      tableEditing()
    )
  }
  return plugins
}

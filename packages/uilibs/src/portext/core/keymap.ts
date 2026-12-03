import { baseKeymap, chainCommands } from 'prosemirror-commands'
import { redo, undo } from 'prosemirror-history'
import { undoInputRule } from 'prosemirror-inputrules'
import { keymap } from 'prosemirror-keymap'
import type { Command, Plugin } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { setStyle, toggleStyle } from './commands/blocks'
import { resetEmptyStyle, softBreak } from './commands/breaks'
import { enterInCodeBlock } from './commands/code-block'
import { backspaceInList, dedentList, enterInList, indentList, toggleList } from './commands/lists'
import { toggleDecorator } from './commands/marks'
import { moveBlockDown, moveBlockUp } from './commands/move-block'
import { submit, type PortextSubmit } from './commands/submit'
import { goToNextTableCell, goToPreviousTableCell } from './commands/table'
import { dismissSuggestion } from './plugins/suggest'
import type { PortextFeatures, PortextPreset } from './presets'
import { isDocEmpty } from './toolbar-state'

// Tab and Shift-Tab: a list item first (indent, dedent), then, with tables on, the next cell or the
// previous one. So in a cell Tab indents a list item and moves on from a paragraph; to leave a
// list item inside a cell with the keyboard, dedent it (Shift-Tab) or use the arrow keys. In the
// last cell Tab, and in the first Shift-Tab, is not handled and the focus leaves the editor.
//
// One map of keys per preset: `minimal` and `full` share one (Enter is a new line or block);
// `compact` sends on Enter. Bindings are `Command`s over the state, so a button can run the
// same command a key does.

/** Since v0.3.0. */
export interface PortextKeymapOptions {
  preset: PortextPreset
  features: PortextFeatures
  /** Compact only: what Enter and Mod+Enter send; the host reads the value from the state. */
  onSubmit?: PortextSubmit
  /** Mod-K: the host opens its link editor. Without it the key does nothing. */
  onLink?: (view: EditorView | undefined) => void
}

const { Enter: baseEnter, Backspace: baseBackspace } = baseKeymap

/** An empty document in a compact editor has nothing to send, and Enter must not add a line. */
const holdWhenEmpty: Command = (state) => isDocEmpty(state.doc)

/** Since v0.3.0. */
export function portextBindings({
  preset,
  features,
  onSubmit,
  onLink
}: PortextKeymapOptions): Record<string, Command> {
  const bindings: Record<string, Command> = {
    ...baseKeymap,
    'Mod-z': undo,
    'Mod-y': redo,
    'Shift-Mod-z': redo,
    'Mod-b': toggleDecorator('strong'),
    'Mod-i': toggleDecorator('em'),
    'Mod-u': toggleDecorator('underline'),
    'Mod-e': toggleDecorator('code'),
    'Shift-Mod-x': toggleDecorator('strike-through'),
    'Mod-k': (_state, dispatch, view) => {
      if (!onLink) return false
      // A dry run (no `dispatch`) only says that the key applies.
      if (dispatch) onLink(view)
      return true
    },
    Tab: features.tables ? chainCommands(indentList, goToNextTableCell) : indentList,
    'Shift-Tab': features.tables ? chainCommands(dedentList, goToPreviousTableCell) : dedentList,
    'Mod-Alt-0': setStyle('normal'),
    'Shift-Mod-7': toggleList('number'),
    'Shift-Mod-8': toggleList('bullet'),
    'Shift-Enter': softBreak,
    Backspace: chainCommands(undoInputRule, backspaceInList, baseBackspace!)
  }
  for (const level of [1, 2, 3, 4, 5, 6] as const) {
    bindings[`Mod-Alt-${level}`] = toggleStyle(`h${level}`)
  }
  if (features.taskLists) bindings['Shift-Mod-9'] = toggleList('task')
  if (features.slashMenu || features.mentions) bindings.Escape = dismissSuggestion()
  // The keyboard path of the drag handle: it moves the block (or the blocks) holding the selection.
  if (features.dragHandle) {
    bindings['Alt-Shift-ArrowUp'] = moveBlockUp
    bindings['Alt-Shift-ArrowDown'] = moveBlockDown
  }

  if (preset === 'compact' && onSubmit) {
    const send = submit(onSubmit)
    bindings.Enter = chainCommands(enterInList, enterInCodeBlock, send, holdWhenEmpty)
    bindings['Mod-Enter'] = chainCommands(send, holdWhenEmpty)
  } else {
    bindings.Enter = chainCommands(enterInList, enterInCodeBlock, resetEmptyStyle, baseEnter!)
  }
  return bindings
}

/** Since v0.3.0. */
export const portextKeymap = (options: PortextKeymapOptions): Plugin =>
  keymap(portextBindings(options))

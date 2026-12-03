import { toggleMark } from 'prosemirror-commands'
import { TextSelection, type Command } from 'prosemirror-state'
import { markTypeOf } from '../pm-schema'
import type { PortextDecorator } from '../schema'
import { isMarkActive } from '../toolbar-state'

// Subscript and superscript are one choice: turning one on turns the other off.
function toggleScript(script: 'sub' | 'sup'): Command {
  return (state, dispatch) => {
    const type = markTypeOf(state.schema, script)
    const toggle = toggleMark(type)
    if (!toggle(state)) return false
    if (!dispatch || isMarkActive(state, type)) return toggle(state, dispatch)

    const other = markTypeOf(state.schema, script === 'sub' ? 'sup' : 'sub')
    const { selection } = state
    const tr = state.tr
    if (selection instanceof TextSelection && selection.$cursor) {
      tr.removeStoredMark(other).addStoredMark(type.create())
    } else {
      for (const { $from, $to } of selection.ranges) {
        tr.removeMark($from.pos, $to.pos, other).addMark($from.pos, $to.pos, type.create())
      }
    }
    dispatch(tr.scrollIntoView())
    return true
  }
}

/**
 * Turns `decorator` on for the selection, or off when the selection already has it.
 * Since v0.3.0.
 */
export function toggleDecorator(decorator: PortextDecorator): Command {
  if (decorator === 'sub' || decorator === 'sup') return toggleScript(decorator)
  return (state, dispatch) => toggleMark(markTypeOf(state.schema, decorator))(state, dispatch)
}

/**
 * Takes every decorator and link off the selected text (the context menu's "Clear formatting").
 * The `span` mark is identity, not formatting, and stays. False for a cursor and for text that has
 * nothing to clear, so a menu item can read `canRun`. Since v0.3.0.
 */
export const clearFormatting: Command = (state, dispatch) => {
  const { selection } = state
  if (selection.empty) return false
  const types = Object.values(state.schema.marks).filter(({ name }) => name !== 'span')
  const used = types.filter((type) =>
    selection.ranges.some(({ $from, $to }) => state.doc.rangeHasMark($from.pos, $to.pos, type))
  )
  if (used.length === 0) return false
  if (dispatch) {
    const tr = state.tr
    for (const { $from, $to } of selection.ranges) {
      for (const type of used) tr.removeMark($from.pos, $to.pos, type)
    }
    dispatch(tr.scrollIntoView())
  }
  return true
}

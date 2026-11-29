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

/** Turns `decorator` on for the selection, or off when the selection already has it. */
export function toggleDecorator(decorator: PortextDecorator): Command {
  if (decorator === 'sub' || decorator === 'sup') return toggleScript(decorator)
  return (state, dispatch) => toggleMark(markTypeOf(state.schema, decorator))(state, dispatch)
}

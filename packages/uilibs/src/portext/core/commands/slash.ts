import { TextSelection, type Command } from 'prosemirror-state'
import { markTypeOf } from '../pm-schema'

/**
 * Types a `/` at the selection, which opens the slash menu (`plugins/slash.ts`). A `/` only opens
 * it at the start of a block or after a space, so one is put in front when the text before the
 * selection ends in anything else. This is what the compact preset's slash button runs.
 * Since v0.3.0.
 */
export const insertSlash: Command = (state, dispatch) => {
  const { selection } = state
  const { $from, from, to } = selection
  if (!(selection instanceof TextSelection) || $from.parent.type.name !== 'textblock') return false
  const code = markTypeOf(state.schema, 'code')
  if (code.isInSet(state.storedMarks ?? $from.marks())) return false
  if (dispatch) {
    const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
    const prefix = before === '' || /\s$/.test(before) ? '' : ' '
    dispatch(state.tr.insertText(`${prefix}/`, from, to).scrollIntoView())
  }
  return true
}

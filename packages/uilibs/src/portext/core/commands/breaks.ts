import { chainCommands, splitBlock } from 'prosemirror-commands'
import { TextSelection, type Command } from 'prosemirror-state'
import { updateTextblocks } from './blocks'

/**
 * Shift+Enter: a `hard_break` at the selection. It takes the marks at the cursor, the span mark
 * among them, so the line break stays in the span it was typed in (one PT span, `\n` in its text).
 * Since v0.3.0.
 */
export const insertHardBreak: Command = (state, dispatch) => {
  const { $from } = state.selection
  if (!$from.parent.inlineContent) return false
  if (dispatch) {
    const marks = state.storedMarks ?? $from.marks()
    const tr = state.tr.replaceSelectionWith(
      state.schema.nodes.hard_break!.create(null, null, marks),
      false
    )
    dispatch(tr.scrollIntoView())
  }
  return true
}

/** Shift+Enter: a line break in a text block, a split anywhere else. Since v0.3.0. */
export const softBreak: Command = chainCommands(insertHardBreak, splitBlock)

/**
 * Enter in an empty heading or quote: the block becomes a plain paragraph instead of leaving an
 * empty heading behind. False for any other block, so the next Enter command goes on. Since v0.3.0.
 */
export const resetEmptyStyle: Command = (state, dispatch) => {
  const { $cursor } = state.selection instanceof TextSelection ? state.selection : { $cursor: null }
  const block = $cursor?.parent
  if (!$cursor || block?.type.name !== 'textblock') return false
  if (block.content.size > 0 || block.attrs.style === 'normal' || block.attrs.listItem) return false
  if (dispatch) {
    const tr = updateTextblocks(state.tr, [{ node: block, pos: $cursor.before() }], () => ({
      style: 'normal'
    }))
    dispatch(tr.scrollIntoView())
  }
  return true
}

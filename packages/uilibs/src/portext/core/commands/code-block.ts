import { createParagraphNear } from 'prosemirror-commands'
import { NodeSelection, type Command } from 'prosemirror-state'

/**
 * Enter with a code block selected (its editor handles Enter once it has the focus):
 * opens a paragraph next to it, so the key never sends a message or splits something else. False
 * for any other selection. Since v0.3.0.
 */
export const enterInCodeBlock: Command = (state, dispatch) => {
  const { selection } = state
  if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'code_block') {
    return false
  }
  return createParagraphNear(state, dispatch)
}

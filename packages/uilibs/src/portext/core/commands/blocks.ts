import type { Attrs, Node } from 'prosemirror-model'
import type { Command, EditorState, Transaction } from 'prosemirror-state'
import type { PortextStyle, PortextTextAlign } from '../schema'
import { activeStyle, selectedTextblocks, type SelectedTextblock } from '../toolbar-state'

/** The attributes that make a text block a plain one. Since v0.3.0. */
export const noListAttrs = { listItem: null, level: null, checked: null } as const

/**
 * Writes `attrsOf(node)` over each block; a block whose attributes would not change is left alone.
 * Since v0.3.0.
 */
export function updateTextblocks(
  tr: Transaction,
  blocks: readonly SelectedTextblock[],
  attrsOf: (node: Node) => Attrs
): Transaction {
  for (const { node, pos } of blocks) {
    const attrs = attrsOf(node)
    if (Object.entries(attrs).some(([name, value]) => node.attrs[name] !== value)) {
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs })
    }
  }
  return tr
}

/**
 * A command that applies `attrsOf` to the selected text blocks; false when there are none.
 * Since v0.3.0.
 */
export function setTextblockAttrs(attrsOf: (node: Node) => Attrs): Command {
  return (state: EditorState, dispatch) => {
    const blocks = selectedTextblocks(state)
    if (blocks.length === 0) return false
    if (dispatch) {
      const tr = updateTextblocks(state.tr, blocks, attrsOf)
      if (tr.docChanged) dispatch(tr.scrollIntoView())
    }
    return true
  }
}

/**
 * Sets the style of the selected blocks. A block is a list item or a styled one, never both, so a
 * heading or quote drops its list attributes. Since v0.3.0.
 */
export const setStyle = (style: PortextStyle): Command =>
  setTextblockAttrs(() => (style === 'normal' ? { style } : { style, ...noListAttrs }))

/**
 * `setStyle`, except that a style the whole selection already has goes back to `normal`.
 * Since v0.3.0.
 */
export const toggleStyle =
  (style: PortextStyle): Command =>
  (state, dispatch) =>
    setStyle(activeStyle(state) === style ? 'normal' : style)(state, dispatch)

/** Aligns the selected blocks; `null` removes the alignment. Since v0.3.0. */
export const setAlign = (align: PortextTextAlign | null): Command =>
  setTextblockAttrs(() => ({ textAlign: align }))

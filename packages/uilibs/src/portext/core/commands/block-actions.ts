import type { Node } from 'prosemirror-model'
import { NodeSelection, Selection, TextSelection, type Command } from 'prosemirror-state'
import { createKey, type PortextKeyOptions } from '../keys'

// The block actions of the context menu: duplicate and delete. A block is a child of the
// document, as for moving (`./move-block`): a caret or selection anywhere inside one acts on that
// block (a caret in a table cell acts on the whole table), and a selection across several blocks
// acts on all of them.

const offsetOf = (doc: Node, index: number) => {
  let offset = 0
  for (let i = 0; i < index; i += 1) offset += doc.child(i).nodeSize
  return offset
}

/** The top-level blocks the selection touches, as `[from, to)` offsets in the document. */
function blockRange(selection: Selection) {
  const {
    $from,
    $to,
    $from: { doc }
  } = selection
  if (selection instanceof NodeSelection && $from.depth === 0) {
    return { from: selection.from, to: selection.to }
  }
  if (!$from.depth || !$to.depth) return null
  const first = $from.index(0)
  let last = $to.index(0)
  // A selection that ends at the very start of a block (a triple click does) did not take it.
  if (last > first && $to.depth === 1 && $to.parentOffset === 0) last -= 1
  return { from: offsetOf(doc, first), to: offsetOf(doc, last + 1) }
}

/**
 * Puts a copy of the block (or blocks) holding the selection right after it, and moves the
 * selection to the copy. The copy keeps every `_key` until `keyStampingPlugin` runs on the same
 * transaction, which gives the copy fresh keys where a sibling already holds one. False when the
 * selection is in no block. Since v0.3.0.
 */
export const duplicateBlock: Command = (state, dispatch) => {
  const range = blockRange(state.selection)
  if (!range) return false
  if (dispatch) {
    const { selection } = state
    const copy = state.doc.slice(range.from, range.to).content
    const tr = state.tr.insert(range.to, copy)
    const delta = range.to - range.from
    tr.setSelection(
      selection instanceof NodeSelection
        ? NodeSelection.create(tr.doc, selection.from + delta)
        : TextSelection.create(tr.doc, selection.anchor + delta, selection.head + delta)
    )
    dispatch(tr.scrollIntoView())
  }
  return true
}

/**
 * Deletes the block (or blocks) holding the selection and puts the cursor in the block that
 * follows, or the one before when it was the last. A document cannot be empty, so deleting every
 * block leaves one empty paragraph, keyed by `options.keyGenerator`. False when the selection is
 * in no block. Since v0.3.0.
 */
export const deleteBlock =
  (options: PortextKeyOptions = {}): Command =>
  (state, dispatch) => {
    const range = blockRange(state.selection)
    if (!range) return false
    if (dispatch) {
      const { textblock } = state.schema.nodes
      // The schema would fill an emptied document with a default block that has no key (or one of
      // its own making), so the replacement is made here, with the host's generator.
      const tr =
        range.from === 0 && range.to === state.doc.content.size
          ? state.tr.replaceWith(0, range.to, textblock!.create({ key: createKey(options) }))
          : state.tr.delete(range.from, range.to)
      const $at = tr.doc.resolve(Math.min(range.from, tr.doc.content.size))
      tr.setSelection(
        Selection.findFrom($at, 1, true) ?? Selection.findFrom($at, -1, true) ?? Selection.near($at)
      )
      dispatch(tr.scrollIntoView())
    }
    return true
  }

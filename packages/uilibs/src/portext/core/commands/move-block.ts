import type { Node } from 'prosemirror-model'
import { NodeSelection, TextSelection, type Command, type Selection } from 'prosemirror-state'

// Moving a block with the keyboard (Alt+Shift+↑ and ↓): the path that goes with the drag handle.
// A block here is a child of the document: a text block (a list item is one, as in PT), a callout,
// a table, a code block, a divider, an image. A caret or selection anywhere inside one moves that
// block, so a caret in a table cell or in a callout moves the whole table or callout; a selection
// across several blocks moves them together and keeps their order.

interface BlockRange {
  /** Index of the first and last block of the range. */
  first: number
  last: number
}

/** The top-level blocks the selection touches; null for a gap cursor or when it is in no block. */
function selectedBlocks(selection: Selection): BlockRange | null {
  if (selection instanceof NodeSelection && selection.$from.depth === 0) {
    const index = selection.$from.index(0)
    return { first: index, last: index }
  }
  const { $from, $to } = selection
  if (!$from.depth || !$to.depth) return null
  const first = $from.index(0)
  let last = $to.index(0)
  // A selection that ends at the very start of a block (a triple click does) did not take it.
  if (last > first && $to.depth === 1 && $to.parentOffset === 0) last -= 1
  return { first, last }
}

const offsetOf = (doc: Node, index: number) => {
  let offset = 0
  for (let i = 0; i < index; i += 1) offset += doc.child(i).nodeSize
  return offset
}

function moveBlocks(direction: -1 | 1): Command {
  return (state, dispatch) => {
    const range = selectedBlocks(state.selection)
    if (!range) return false
    const { doc, selection } = state
    const neighbor = direction === -1 ? range.first - 1 : range.last + 1
    if (neighbor < 0 || neighbor >= doc.childCount) return false
    if (dispatch) {
      const from = offsetOf(doc, range.first)
      const to = offsetOf(doc, range.last + 1)
      const moved = doc.slice(from, to).content
      const neighborSize = doc.child(neighbor).nodeSize
      const tr = state.tr.delete(from, to)
      // After the delete, the neighbor above ends where the range began; the one below starts there.
      tr.insert(direction === -1 ? from - neighborSize : from + neighborSize, moved)
      const delta = direction * neighborSize
      tr.setSelection(
        selection instanceof NodeSelection
          ? NodeSelection.create(tr.doc, selection.from + delta)
          : TextSelection.create(tr.doc, selection.anchor + delta, selection.head + delta)
      )
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

/**
 * Moves the block (or blocks) holding the selection one place up; false at the top.
 * Since v0.3.0.
 */
export const moveBlockUp: Command = moveBlocks(-1)

/**
 * Moves the block (or blocks) holding the selection one place down; false at the bottom.
 * Since v0.3.0.
 */
export const moveBlockDown: Command = moveBlocks(1)

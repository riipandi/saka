/* oxlint-disable no-underscore-dangle -- an `unknown` block holds a raw Portable Text object with `_key` */
import { Plugin } from 'prosemirror-state'
import { createKey, type PortextKeyOptions } from '../keys'

// Keeps an empty paragraph after the last block when that block is not a text block (a code block,
// an image, a divider, an embed, a snippet, a table, a callout, or an unknown block), so the caret
// can always reach the end of the document (the idea of `prosemirror-trailing-node`).
//
// - It runs after a transaction that changed the document, as the emitted value does: the document
//   and the value `onChange` hands out never differ by a paragraph that only the view holds.
// - The paragraph is made with its key, so `keyStampingPlugin` finds nothing to stamp; the key
//   avoids every key of the top-level blocks, `unknown` blocks' raw keys included.
// - It is not marked `addToHistory: false`: ProseMirror gives an appended transaction the history
//   event of the one that caused it, so one undo removes the block and its paragraph together.
//   The paragraph is not undone alone, because a transaction that holds only it never exists.
// - It does not act on an undo or a redo: history restores a state the user already had, and
//   adding the paragraph back would make undo stop short of it (and redo apply on top of it).
//   The next edit makes the paragraph again.

// `prosemirror-history` does not export the key of its plugin (`new PluginKey('history')`, which
// names its meta `history$`). A test undoes and redoes through this plugin, so a rename fails there.
const historyMeta = 'history$'

/** Since v0.3.0. */
export const trailingNodePlugin = (options: PortextKeyOptions = {}): Plugin =>
  new Plugin({
    appendTransaction(transactions, _oldState, newState) {
      if (!transactions.some((tr) => tr.docChanged)) return null
      if (transactions.some((tr) => tr.getMeta(historyMeta) !== undefined)) return null
      const { doc, schema } = newState
      const textblock = schema.nodes.textblock!
      if (!doc.lastChild || doc.lastChild.type === textblock) return null
      const taken = new Set<string>()
      doc.forEach((block) => {
        const key: unknown = block.attrs.key ?? block.attrs.value?._key
        if (typeof key === 'string') taken.add(key)
      })
      return newState.tr.insert(
        doc.content.size,
        textblock.create({ key: createKey(options, taken) })
      )
    }
  })

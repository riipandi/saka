import { defaultKeymap } from '@codemirror/commands'
import { Prec, type Extension } from '@codemirror/state'
import { keymap, type EditorView as CodeView } from '@codemirror/view'
import { NodeSelection, Selection, TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { deleteBlock, redo, undo } from '../../core/commands'
import { createKey, type PortextKeyOptions } from '../../core/keys'

// How a CodeMirror editor inside a node view hands the keyboard back to ProseMirror (the official
// example, https://prosemirror.net/examples/codemirror/). The node is an atom whose text is an
// attribute, so the cursor never crosses into it by itself: a node the arrows select takes the
// focus (`selectNode`), and these keys give it back.

export interface CodeHost {
  view: EditorView
  getPos: () => number | undefined
  keys: PortextKeyOptions
  /** Backspace and Delete in an empty editor remove the node: right for a code block, not a snippet (its other tabs hold code). */
  removeWhenEmpty?: boolean
}

/**
 * True when an arrow key has nowhere to go inside the text: for `line` (up and down) the cursor is
 * on the first or last line, for `char` (left and right) it is at the very start or end of the text.
 * A selection that is not a cursor is collapsed by the arrow key first, as in any editor.
 */
function atEdge(code: CodeView, unit: 'char' | 'line', dir: -1 | 1) {
  const range = code.state.selection.main
  if (!range.empty) return false
  const { doc } = code.state
  if (unit === 'line') {
    return doc.lineAt(range.head).number === (dir < 0 ? 1 : doc.lines)
  }
  return dir < 0 ? range.head === 0 : range.head === doc.length
}

/**
 * Moves the ProseMirror selection past the node in direction `dir` and puts the focus back in the
 * editor. Another code block or snippet that is next to this one is selected and takes the focus in
 * turn; at the first or last block of the document there is nowhere to go and the key does nothing.
 */
function leave({ view, getPos }: CodeHost, dir: -1 | 1) {
  const pos = getPos()
  const node = pos === undefined ? null : view.state.doc.nodeAt(pos)
  if (pos === undefined || !node) return false
  // `findFrom` never turns back: at the first or last block of the document there is nowhere to go.
  const next = Selection.findFrom(view.state.doc.resolve(dir < 0 ? pos : pos + node.nodeSize), dir)
  if (!next) return true
  view.dispatch(view.state.tr.setSelection(next).scrollIntoView())
  view.focus()
  return true
}

/** Ctrl-Enter: the cursor goes to the paragraph after the node, which is made when there is none. */
function exitBlock({ view, getPos, keys }: CodeHost) {
  const pos = getPos()
  const node = pos === undefined ? null : view.state.doc.nodeAt(pos)
  if (pos === undefined || !node) return false
  const after = pos + node.nodeSize
  const tr = view.state.tr
  if (view.state.doc.nodeAt(after)?.type !== view.state.schema.nodes.textblock) {
    tr.insert(after, view.state.schema.nodes.textblock!.create({ key: createKey(keys) }))
  }
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView())
  view.focus()
  return true
}

/** Deletes the node; the cursor goes to the block that takes its place. */
export function removeBlock({ view, getPos, keys }: CodeHost) {
  const pos = getPos()
  if (pos === undefined) return
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
  deleteBlock(keys)(view.state, view.dispatch)
  view.focus()
}

/**
 * The keymap of a CodeMirror editor in a node view:
 * - the arrow keys leave at the edge of the text (up and left at the first line, down and right at
 *   the last);
 * - Ctrl-Enter (and Mod-Enter) exits to the paragraph after;
 * - undo and redo are ProseMirror's, because the history of the document holds the edits of the text;
 * - Backspace and Delete in an empty editor remove the node.
 * CodeMirror's default keymap follows.
 */
export function codeKeymap(host: CodeHost): Extension {
  const arrow = (unit: 'char' | 'line', dir: -1 | 1) => (code: CodeView) =>
    atEdge(code, unit, dir) && leave(host, dir)
  const whenEmpty = (code: CodeView) => {
    if (host.removeWhenEmpty === false || code.state.doc.length > 0) return false
    removeBlock(host)
    return true
  }
  return [
    Prec.high(
      keymap.of([
        { key: 'ArrowUp', run: arrow('line', -1) },
        { key: 'ArrowLeft', run: arrow('char', -1) },
        { key: 'ArrowDown', run: arrow('line', 1) },
        { key: 'ArrowRight', run: arrow('char', 1) },
        { key: 'Ctrl-Enter', mac: 'Mod-Enter', run: () => exitBlock(host) },
        {
          key: 'Mod-z',
          run: () => undo(host.view.state, host.view.dispatch),
          preventDefault: true
        },
        {
          key: 'Mod-y',
          mac: 'Mod-Shift-z',
          run: () => redo(host.view.state, host.view.dispatch),
          preventDefault: true
        },
        {
          key: 'Shift-Mod-z',
          run: () => redo(host.view.state, host.view.dispatch),
          preventDefault: true
        },
        { key: 'Backspace', run: whenEmpty },
        { key: 'Delete', run: whenEmpty }
      ])
    ),
    keymap.of(defaultKeymap)
  ]
}

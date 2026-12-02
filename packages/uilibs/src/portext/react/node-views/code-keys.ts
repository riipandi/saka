import { defaultKeymap } from '@codemirror/commands'
import { Prec, type Extension } from '@codemirror/state'
import { EditorView as CodeView, keymap } from '@codemirror/view'
import { NodeSelection, Selection, TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { deleteBlock, redo, undo } from '../../core/commands'
import { createKey, type PortextKeyOptions } from '../../core/keys'
import { rememberArrow } from '../prose-dom'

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
  /**
   * Mod+Enter sends the message when this returns true; without it, or when it returns false,
   * the key exits the block.
   */
  submit?: () => boolean
}

/**
 * True when an arrow key has nowhere to go inside the text: for `line` (up and down) the cursor is
 * on the first or last row of the text, for `char` (left and right) it is at the very start or end.
 * A selection that is not a cursor is collapsed by the arrow key first, as in any editor. Long
 * lines wrap, so a row is not a line: a move that lands on another row is not at the edge.
 */
function atEdge(code: CodeView, unit: 'char' | 'line', dir: -1 | 1) {
  const range = code.state.selection.main
  if (!range.empty) return false
  const { doc } = code.state
  if (unit === 'line') {
    if (doc.lineAt(range.head).number !== (dir < 0 ? 1 : doc.lines)) return false
    // On the last row the move only reaches the end of that row, so the row does not change.
    const moved = code.moveVertically(range, dir > 0)
    return code.coordsAtPos(moved.head)?.top === code.coordsAtPos(range.head)?.top
  }
  return dir < 0 ? range.head === 0 : range.head === doc.length
}

/** The node views that put the focus in their own text when they are selected by an arrow key. */
const focusingNodes = new Set(['code_block', 'snippet'])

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
  rememberArrow(view, dir < 0 ? 'up' : 'down')
  view.dispatch(view.state.tr.setSelection(next).scrollIntoView())
  // A code block or snippet that the selection reaches takes the focus when it renders; a `focus()`
  // here would take it back to the editor root. Any other target gets the focus now.
  const takesFocus = next instanceof NodeSelection && focusingNodes.has(next.node.type.name)
  if (!takesFocus) view.focus()
  return true
}

/**
 * Ctrl-Enter: the cursor goes to the paragraph after the node, which is made when there is none.
 * A read only editor keeps its document, so the key does nothing there.
 */
function exitBlock({ view, getPos, keys }: CodeHost, code: CodeView) {
  if (code.state.readOnly) return false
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

/**
 * Whether the node is the node selection now. A node view renders after the selection changed, and
 * a render that is late must not act on a selection the next key has already moved.
 */
export function isNodeSelected({ view, getPos }: Pick<CodeHost, 'view' | 'getPos'>) {
  const { selection } = view.state
  return selection instanceof NodeSelection && selection.from === getPos()
}

/** Selects the node in the document, unless it is the selection already. */
function selectNode(host: CodeHost) {
  const pos = host.getPos()
  if (pos === undefined || isNodeSelected(host)) return
  host.view.dispatch(
    host.view.state.tr.setSelection(NodeSelection.create(host.view.state.doc, pos))
  )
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
 * - Ctrl-Enter (and Mod-Enter) sends the message in a compact editor, else exits to the paragraph after;
 * - undo and redo are ProseMirror's, because the history of the document holds the edits of the text;
 * - Backspace and Delete in an empty editor remove the node, unless the editor is read only;
 * - focusing the text selects the node in the document.
 * CodeMirror's default keymap follows.
 */
export function codeKeymap(host: CodeHost): Extension {
  const arrow = (unit: 'char' | 'line', dir: -1 | 1) => (code: CodeView) =>
    atEdge(code, unit, dir) && leave(host, dir)
  const whenEmpty = (code: CodeView) => {
    if (host.removeWhenEmpty === false || code.state.doc.length > 0) return false
    if (code.state.readOnly) return false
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
        {
          key: 'Ctrl-Enter',
          mac: 'Mod-Enter',
          run: (code) => (host.submit?.() ?? false) || exitBlock(host, code)
        },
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
    keymap.of(defaultKeymap),
    // A click or a Tab into the text never reaches ProseMirror (the node view stops every event),
    // so its selection would stay where it was, and the toolbar and its actions would still
    // address that other block. The editor root keeps the focus where it is: only the selection moves.
    CodeView.domEventHandlers({
      focus: () => {
        selectNode(host)
        return false
      }
    })
  ]
}

import type { Node } from 'prosemirror-model'
import { TextSelection, type Command, type Transaction } from 'prosemirror-state'
import type { PortextList } from '../schema'
import { selectedTextblocks, type SelectedTextblock } from '../toolbar-state'
import { noListAttrs, setTextblockAttrs, updateTextblocks } from './blocks'

// Flat lists: a list item is a text block with `listItem` and `level`, as in PT, so there is no
// list node to wrap, join, or lift. These five commands (toggle, indent, dedent, Enter, Backspace)
// do what `prosemirror-flat-list` does for a nested list, by changing attributes.

/** The deepest level Tab can reach; PT has no limit, a screen does. Since v0.3.0. */
export const maxListLevel = 8

const isListItem = (node: Node) => typeof node.attrs.listItem === 'string'
const listItems = (blocks: readonly SelectedTextblock[]) =>
  blocks.filter(({ node }) => isListItem(node))

/** One level out: a level above 1 loses one, a level 1 item becomes a plain paragraph. */
const dedentAttrs = (node: Node) =>
  node.attrs.level > 1 ? { level: node.attrs.level - 1 } : noListAttrs

/**
 * Makes the selected blocks items of `kind`, or plain paragraphs when they all are one already.
 * An item that changes kind keeps its level; a heading or quote becomes a normal item.
 * Since v0.3.0.
 */
export const toggleList =
  (kind: PortextList): Command =>
  (state, dispatch) => {
    const remove = selectedTextblocks(state).every(({ node }) => node.attrs.listItem === kind)
    return setTextblockAttrs((node) =>
      remove
        ? noListAttrs
        : {
            style: 'normal',
            listItem: kind,
            level: isListItem(node) ? node.attrs.level : 1,
            checked: kind === 'task' ? (node.attrs.checked ?? false) : null
          }
    )(state, dispatch)
  }

/**
 * One level deeper for each selected list item; false when the selection holds none or every one
 * is at the deepest level, so Tab leaves the editor there instead of being trapped in the item.
 * Since v0.3.0.
 */
export const indentList: Command = (state, dispatch) => {
  const items = listItems(selectedTextblocks(state))
  if (items.every(({ node }) => node.attrs.level >= maxListLevel)) return false
  if (dispatch) {
    const tr = updateTextblocks(state.tr, items, (node) => ({
      level: Math.min(node.attrs.level + 1, maxListLevel)
    }))
    if (tr.docChanged) dispatch(tr.scrollIntoView())
  }
  return true
}

/**
 * One level out for each selected list item (a level 1 item leaves the list); false for none.
 * Since v0.3.0.
 */
export const dedentList: Command = (state, dispatch) => {
  const items = listItems(selectedTextblocks(state))
  if (items.length === 0) return false
  if (dispatch) dispatch(updateTextblocks(state.tr, items, dedentAttrs).scrollIntoView())
  return true
}

/**
 * Enter in a list item:
 * - on an empty item it takes the item one level out, and a level 1 item becomes a paragraph;
 * - at the start of a text it opens an empty item above, so the text keeps its block (and key);
 * - elsewhere it splits the item in two, the second one unchecked when it is a task.
 * False outside a list item, so the next command (the base Enter) handles it. Since v0.3.0.
 */
export const enterInList: Command = (state, dispatch) => {
  const { selection } = state
  if (!(selection instanceof TextSelection)) return false
  const { $from, $to } = selection
  const block = $from.parent
  if (!$from.sameParent($to) || block.type.name !== 'textblock' || !isListItem(block)) return false

  if (dispatch) {
    const tr: Transaction = state.tr
    const attrs = {
      ...block.attrs,
      key: null,
      checked: block.attrs.listItem === 'task' ? false : null
    }
    if (block.content.size === 0) {
      updateTextblocks(tr, [{ node: block, pos: $from.before() }], dedentAttrs)
    } else if (selection.empty && $from.parentOffset === 0) {
      tr.insert($from.before(), block.type.create(attrs))
    } else {
      if (!selection.empty) tr.deleteSelection()
      tr.split(tr.selection.from, 1, [{ type: block.type, attrs }])
    }
    dispatch(tr.scrollIntoView())
  }
  return true
}

/**
 * Backspace at the start of a list item takes it one level out, as Shift-Tab would.
 * Since v0.3.0.
 */
export const backspaceInList: Command = (state, dispatch) => {
  const { selection } = state
  if (!(selection instanceof TextSelection) || !selection.$cursor) return false
  const { $cursor } = selection
  const block = $cursor.parent
  if ($cursor.parentOffset !== 0 || block.type.name !== 'textblock' || !isListItem(block)) {
    return false
  }
  if (dispatch) {
    const tr = updateTextblocks(state.tr, [{ node: block, pos: $cursor.before() }], dedentAttrs)
    dispatch(tr.scrollIntoView())
  }
  return true
}

/**
 * Checks or unchecks a task item: the one at `pos` (a click on its box), or each selected one,
 * all set to the opposite of the first. False when there is no task item to toggle. Since v0.3.0.
 */
export const toggleTaskChecked =
  (pos?: number): Command =>
  (state, dispatch) => {
    const target = pos === undefined ? undefined : state.doc.nodeAt(pos)
    const blocks: SelectedTextblock[] =
      pos === undefined ? selectedTextblocks(state) : target ? [{ node: target, pos }] : []
    const tasks = blocks.filter(({ node }) => node.attrs.listItem === 'task')
    const [first] = tasks
    if (!first) return false
    if (dispatch) {
      const checked = first.node.attrs.checked !== true
      dispatch(updateTextblocks(state.tr, tasks, () => ({ checked })))
    }
    return true
  }

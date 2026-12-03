import type { Mark, MarkType, Node } from 'prosemirror-model'
import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import { markTypeOf } from './pm-schema'
import {
  portextLists,
  portextStyles,
  portextTextAligns,
  type PortextDecorator,
  type PortextList,
  type PortextStyle,
  type PortextTextAlign
} from './schema'

// Pure selectors over an `EditorState`: what the toolbar, the menus, and the commands need to know
// about the selection. They never dispatch, and they hold no state.

/** Since v0.3.0. */
export interface SelectedTextblock {
  node: Node
  pos: number
}

/**
 * Every text block the selection touches, in document order (a callout's children count).
 * Since v0.3.0.
 */
export function selectedTextblocks(state: EditorState): SelectedTextblock[] {
  const blocks: SelectedTextblock[] = []
  for (const { $from, $to } of state.selection.ranges) {
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name !== 'textblock') return true
      // A selection that ends at the very start of a block (a triple click does) did not select it.
      const untouched = $from.pos < $to.pos && $to.pos <= pos + 1
      if (!untouched && !blocks.some((block) => block.pos === pos)) blocks.push({ node, pos })
      return false
    })
  }
  return blocks
}

/**
 * Whether the cursor carries `mark`, or any of the selected text does (as `toggleMark` reads it).
 * Since v0.3.0.
 */
export function isMarkActive(state: EditorState, mark: MarkType | PortextDecorator | 'link') {
  const type = typeof mark === 'string' ? markTypeOf(state.schema, mark) : mark
  const { from, to, empty, $from } = state.selection
  if (empty) return type.isInSet(state.storedMarks ?? $from.marks()) !== undefined
  return state.doc.rangeHasMark(from, to, type)
}

const isStyle = (value: unknown): value is PortextStyle => portextStyles.some((s) => s === value)
const isList = (value: unknown): value is PortextList => portextLists.some((l) => l === value)

/**
 * The style every selected block has, or `null` when they differ or nothing is selected.
 * Since v0.3.0.
 */
export function activeStyle(state: EditorState): PortextStyle | null {
  const styles = new Set(selectedTextblocks(state).map(({ node }) => node.attrs.style))
  const [style] = styles
  return styles.size === 1 && isStyle(style) ? style : null
}

/**
 * The list kind every selected block belongs to, or `null` when one is not an item or they differ.
 * Since v0.3.0.
 */
export function activeList(state: EditorState): PortextList | null {
  const kinds = new Set(selectedTextblocks(state).map(({ node }) => node.attrs.listItem))
  const [kind] = kinds
  return kinds.size === 1 && isList(kind) ? kind : null
}

const isAlign = (value: unknown): value is PortextTextAlign =>
  portextTextAligns.some((a) => a === value)

/**
 * The alignment every selected block has, or `null` when none is set, they differ, or nothing is selected.
 * Since v0.3.0.
 */
export function activeAlign(state: EditorState): PortextTextAlign | null {
  const aligns = new Set(selectedTextblocks(state).map(({ node }) => node.attrs.textAlign))
  const [align] = aligns
  return aligns.size === 1 && isAlign(align) ? align : null
}

/** Since v0.3.0. */
export interface ActiveLink {
  mark: Mark
  /** The whole run of text that carries the mark, not only the part at the cursor. */
  from: number
  to: number
}

/** The link under the cursor (at either edge counts), with its extent, or `null`. Since v0.3.0. */
export function activeLink(state: EditorState): ActiveLink | null {
  const { selection } = state
  if (!selection.empty) return null
  const { $from: $pos } = selection
  const type = markTypeOf(state.schema, 'link')
  const mark = [$pos.nodeAfter, $pos.nodeBefore]
    .map((node) => (node ? type.isInSet(node.marks) : undefined))
    .find((found) => found !== undefined)
  if (!mark) return null

  const runs: Array<{ from: number; to: number }> = []
  const start = $pos.start()
  $pos.parent.forEach((child, offset) => {
    if (!mark.isInSet(child.marks)) return
    const from = start + offset
    const last = runs.at(-1)
    if (last && last.to === from) last.to = from + child.nodeSize
    else runs.push({ from, to: from + child.nodeSize })
  })
  const run = runs.find(({ from, to }) => from <= $pos.pos && $pos.pos <= to)
  return run ? { mark, ...run } : null
}

/**
 * True when nothing in `doc` would be sent: no text but whitespace, no block object, no mention.
 * Since v0.3.0.
 */
export function isDocEmpty(doc: Node): boolean {
  let empty = true
  doc.descendants((node) => {
    if (!empty) return false
    if (node.isText) empty = (node.text ?? '').trim() === ''
    else if (node.isAtom && node.type.name !== 'hard_break') empty = false
    return empty
  })
  return empty
}

/**
 * Whether `command` applies to `state`: a dry run, so nothing is dispatched or called.
 * Since v0.3.0.
 */
export const canRun = (state: EditorState, command: Command, view?: EditorView): boolean =>
  command(state, undefined, view)

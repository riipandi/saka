import { Mark, type Node } from 'prosemirror-model'
import { Plugin, type Transaction } from 'prosemirror-state'
import { createKey, type PortextKeyOptions } from '../keys'

// Key stamping. A PT `_key` has to be unique among its siblings and the same every time the value
// is read, or `docToPt` would hand out a new one on each call and a controlled editor would never
// see its own value equal to the one it emitted. This plugin makes every key the document holds
// non-null and unique:
//
// - the `key` of each block: a top-level block, a child of a callout, and the table, rows, and
//   cells of a table, with the text blocks in a cell (the walk goes into every node that is not an
//   atom, so a new kind of container needs nothing here). Row keys are unique among the rows of a
//   table and cell keys among the cells of a row, as PT needs, not across the whole table;
// - the key of each span, that is, the `span` mark of the text and line breaks of a block. A run
//   of adjacent nodes with the same span key and the same other marks is one span, as `docToPt`
//   groups them, so a key that two runs of one block share (bold on the middle of a span splits it
//   in three) is given fresh to the later runs. A mention is a child of the block like a span, so
//   its `key` is unique among the spans and mentions of the block;
// - the key of each link mark that has none: a link that came in through a paste (`parseDOM`)
//   has no key, and the equal links that touch share one new key, as `docToPt` joins them.
//
// A key is never stamped in a block that did not change, except to make a duplicate unique, and the
// block that changed gives way: a pasted copy of a block takes the fresh key, the original keeps its
// own. A split leaves both halves with the same key; the first half keeps it. A new key comes from
// `keyGenerator` and avoids the keys the changed blocks already hold, so a key that is stored
// is never given to a node that has none.
//
// The appended transaction is `addToHistory: false`, so it is not an undo step of its own: the
// history plugin maps over it (and records it with the redo event after an undo).

interface Range {
  from: number
  to: number
}

const overlaps = ({ from, to }: Range, pos: number, node: Node) =>
  pos <= to && pos + node.nodeSize >= from

const hasKey = (node: Node) => node.type.spec.attrs !== undefined && 'key' in node.type.spec.attrs

const isUsable = (key: unknown): key is string => typeof key === 'string' && key !== ''

/** A key for `taken`'s siblings that no changed sibling already holds (`reserved`). */
const freshKey = (
  options: PortextKeyOptions,
  taken: ReadonlySet<string>,
  reserved: ReadonlySet<string> = new Set()
) => createKey(options, { has: (key) => taken.has(key) || reserved.has(key) })

/** The range of the new document that differs from the old one. */
function changedRange(before: Node, after: Node): Range | null {
  const start = before.content.findDiffStart(after.content)
  const end = before.content.findDiffEnd(after.content)
  if (start === null || end === null) return null
  let { a, b } = end
  const overlap = start - Math.min(a, b)
  if (overlap > 0) b += overlap
  return { from: start, to: b }
}

function linkSignature(mark: Mark) {
  const { href, title, blank } = mark.attrs
  return JSON.stringify([href, title, blank])
}

/** Gives a key to each link mark of `block` that has none (see the header). */
function stampLinks(tr: Transaction, block: Node, blockPos: number, options: PortextKeyOptions) {
  const linkType = block.type.schema.marks.link!
  const taken = new Set<string>()
  block.descendants((child) => {
    for (const mark of child.marks) {
      if (mark.type === linkType && isUsable(mark.attrs.key)) taken.add(mark.attrs.key)
    }
    return true
  })
  // The key each link signature was given by the child before, so touching equal links share one.
  let previous = new Map<string, string>()
  block.forEach((child, offset) => {
    const from = blockPos + 1 + offset
    const given = new Map<string, string>()
    for (const mark of child.marks) {
      if (mark.type !== linkType || isUsable(mark.attrs.key)) continue
      const signature = linkSignature(mark)
      const key = given.get(signature) ?? previous.get(signature) ?? freshKey(options, taken)
      taken.add(key)
      given.set(signature, key)
      tr.removeMark(from, from + child.nodeSize, mark).addMark(
        from,
        from + child.nodeSize,
        linkType.create({ ...mark.attrs, key })
      )
    }
    previous = given
  })
}

function stampSpans(tr: Transaction, block: Node, blockPos: number, options: PortextKeyOptions) {
  const spanType = block.type.schema.marks.span!
  type Item =
    | { kind: 'mention'; pos: number; key: string | null }
    | { kind: 'run'; from: number; to: number; key: string | null; marks: readonly Mark[] }
  const items: Item[] = []
  block.forEach((child, offset) => {
    const from = blockPos + 1 + offset
    if (child.type.name === 'mention') {
      items.push({
        kind: 'mention',
        pos: from,
        key: isUsable(child.attrs.key) ? child.attrs.key : null
      })
      return
    }
    const key = spanType.isInSet(child.marks)?.attrs.key
    const marks = spanType.removeFromSet(child.marks)
    const last = items.at(-1)
    if (
      last?.kind === 'run' &&
      last.key === (isUsable(key) ? key : null) &&
      Mark.sameSet(last.marks, marks)
    ) {
      last.to = from + child.nodeSize
    } else {
      items.push({
        kind: 'run',
        from,
        to: from + child.nodeSize,
        key: isUsable(key) ? key : null,
        marks
      })
    }
  })

  // The first holder of a key keeps it; the keys the block holds are off limits to new ones.
  const reserved = new Set(items.flatMap(({ key }) => (key === null ? [] : [key])))
  const taken = new Set<string>()
  for (const item of items) {
    let { key } = item
    if (key === null || taken.has(key)) {
      key = freshKey(options, taken, reserved)
      if (item.kind === 'mention') tr.setNodeAttribute(item.pos, 'key', key)
      else
        tr.removeMark(item.from, item.to, spanType).addMark(
          item.from,
          item.to,
          spanType.create({ key })
        )
    }
    taken.add(key)
  }
  stampLinks(tr, block, blockPos, options)
}

function stampBlocks(
  tr: Transaction,
  parent: Node,
  contentStart: number,
  range: Range,
  options: PortextKeyOptions
) {
  const taken = new Set<string>()
  const changed: Array<{ node: Node; pos: number }> = []
  parent.forEach((node, offset) => {
    const pos = contentStart + offset
    if (overlaps(range, pos, node)) changed.push({ node, pos })
    else if (hasKey(node) && isUsable(node.attrs.key)) taken.add(node.attrs.key)
  })
  const reserved = new Set(
    changed.flatMap(({ node }) =>
      hasKey(node) && isUsable(node.attrs.key) ? [node.attrs.key] : []
    )
  )

  for (const { node, pos } of changed) {
    if (hasKey(node)) {
      let { key } = node.attrs
      if (!isUsable(key) || taken.has(key)) {
        key = freshKey(options, taken, reserved)
        tr.setNodeAttribute(pos, 'key', key)
      }
      taken.add(key)
    }
    if (node.isTextblock) stampSpans(tr, node, pos, options)
    else if (!node.isAtom && node.childCount > 0) stampBlocks(tr, node, pos + 1, range, options)
  }
}

/** Since v0.3.0. */
export const keyStampingPlugin = (options: PortextKeyOptions = {}): Plugin =>
  new Plugin({
    appendTransaction(transactions, oldState, newState) {
      if (!transactions.some((tr) => tr.docChanged)) return null
      const range = changedRange(oldState.doc, newState.doc)
      if (!range) return null
      const tr = newState.tr
      stampBlocks(tr, newState.doc, 0, range, options)
      return tr.docChanged ? tr.setMeta('addToHistory', false) : null
    }
  })

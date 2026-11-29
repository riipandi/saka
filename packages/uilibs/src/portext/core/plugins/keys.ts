import { Mark, type Node } from 'prosemirror-model'
import { Plugin, type Transaction } from 'prosemirror-state'
import { randomKey } from '../keys'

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
//   in three) is given fresh to the later runs.
//
// A key is never stamped in a block that did not change, except to make a duplicate unique, and the
// block that changed gives way: a pasted copy of a block takes the fresh key, the original keeps its
// own. A split leaves both halves with the same key; the first half keeps it. Link keys are not
// stamped: a link gets its key when it is made (`setLink`, `parseDOM`, `ptToDoc`).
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

function freshKey(taken: ReadonlySet<string>) {
  let key = randomKey()
  while (taken.has(key)) key = randomKey()
  return key
}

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

function stampSpans(tr: Transaction, block: Node, blockPos: number) {
  const spanType = block.type.schema.marks.span!
  const runs: Array<{ from: number; to: number; key: string | null; marks: readonly Mark[] }> = []
  block.forEach((child, offset) => {
    const from = blockPos + 1 + offset
    const key = spanType.isInSet(child.marks)?.attrs.key
    const marks = spanType.removeFromSet(child.marks)
    const last = runs.at(-1)
    if (last && last.key === (isUsable(key) ? key : null) && Mark.sameSet(last.marks, marks)) {
      last.to = from + child.nodeSize
    } else {
      runs.push({ from, to: from + child.nodeSize, key: isUsable(key) ? key : null, marks })
    }
  })

  const taken = new Set<string>()
  for (const run of runs) {
    let { key } = run
    if (key === null || taken.has(key)) {
      key = freshKey(taken)
      tr.removeMark(run.from, run.to, spanType).addMark(run.from, run.to, spanType.create({ key }))
    }
    taken.add(key)
  }
}

function stampBlocks(tr: Transaction, parent: Node, contentStart: number, range: Range) {
  const taken = new Set<string>()
  const changed: Array<{ node: Node; pos: number }> = []
  parent.forEach((node, offset) => {
    const pos = contentStart + offset
    if (overlaps(range, pos, node)) changed.push({ node, pos })
    else if (hasKey(node) && isUsable(node.attrs.key)) taken.add(node.attrs.key)
  })

  for (const { node, pos } of changed) {
    if (hasKey(node)) {
      let { key } = node.attrs
      if (!isUsable(key) || taken.has(key)) {
        key = freshKey(taken)
        tr.setNodeAttribute(pos, 'key', key)
      }
      taken.add(key)
    }
    if (node.isTextblock) stampSpans(tr, node, pos)
    else if (!node.isAtom && node.childCount > 0) stampBlocks(tr, node, pos + 1, range)
  }
}

export const keyStampingPlugin = (): Plugin =>
  new Plugin({
    appendTransaction(transactions, oldState, newState) {
      if (!transactions.some((tr) => tr.docChanged)) return null
      const range = changedRange(oldState.doc, newState.doc)
      if (!range) return null
      const tr = newState.tr
      stampBlocks(tr, newState.doc, 0, range)
      return tr.docChanged ? tr.setMeta('addToHistory', false) : null
    }
  })

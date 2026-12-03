import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

/**
 * The number of every number-list item, by the position of its block. Each level counts apart: a
 * deeper level starts again at 1 after each shallower item, and a block that is not a number item
 * of that level (a bullet, a paragraph) ends the run at its level and deeper. A callout and each
 * table cell number their own children from 1. Since v0.3.0.
 */
export function numberListItems(doc: Node): Map<number, number> {
  const numbers = new Map<number, number>()
  const walk = (parent: Node, contentStart: number) => {
    let counters: number[] = []
    parent.forEach((child, offset) => {
      const pos = contentStart + offset
      if (child.type.name === 'callout') {
        walk(child, pos + 1)
        counters = []
        return
      }
      if (child.type.name === 'table') {
        child.forEach((row, rowOffset) =>
          row.forEach((cell, cellOffset) => walk(cell, pos + 1 + rowOffset + 1 + cellOffset + 1))
        )
        counters = []
        return
      }
      const kind = child.type.name === 'textblock' ? child.attrs.listItem : null
      const level: number = child.attrs.level ?? 1
      if (kind === 'number') {
        counters = counters.slice(0, level)
        while (counters.length < level) counters.push(0)
        const count = (counters[level - 1] ?? 0) + 1
        counters[level - 1] = count
        numbers.set(pos, count)
      } else {
        counters = kind ? counters.slice(0, level - 1) : []
      }
    })
  }
  walk(doc, 0)
  return numbers
}

const decorate = (doc: Node) =>
  DecorationSet.create(
    doc,
    [...numberListItems(doc)].map(([pos, number]) =>
      Decoration.node(pos, pos + doc.nodeAt(pos)!.nodeSize, { 'data-number': String(number) })
    )
  )

const numberingKey = new PluginKey<DecorationSet>('portextListNumbering')

/** `data-number` on each number-list item, for the stylesheet to draw its marker. Since v0.3.0. */
export const listNumberingPlugin = (): Plugin<DecorationSet> =>
  new Plugin({
    key: numberingKey,
    state: {
      init: (_config, { doc }) => decorate(doc),
      apply: (tr, set) => (tr.docChanged ? decorate(tr.doc) : set)
    },
    props: { decorations: (state) => numberingKey.getState(state) }
  })

import { Plugin } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

/**
 * Marks the only block of an empty document with `data-placeholder` (the text) and `data-empty`,
 * for the stylesheet to draw. Core draws nothing and sets no class. Since v0.3.0.
 */
export function placeholderPlugin(text: string): Plugin {
  return new Plugin({
    props: {
      decorations: ({ doc }) => {
        const block = doc.firstChild
        if (!text || !block || doc.childCount !== 1) return null
        const plain = block.type.name === 'textblock' && block.attrs.style === 'normal'
        if (!plain || block.attrs.listItem || block.content.size > 0) return null
        return DecorationSet.create(doc, [
          Decoration.node(0, block.nodeSize, { 'data-placeholder': text, 'data-empty': 'true' })
        ])
      }
    }
  })
}

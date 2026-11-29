import type { EditorView } from 'prosemirror-view'

/**
 * A virtual element for a popup that sits on text: the box from `from` to `to` in the document,
 * read from the view each time the popup is positioned, so it follows the text when it wraps or
 * scrolls. `contextElement` makes the popup follow the scrolling of the editor too.
 */
export function textAnchor(view: EditorView, range: () => { from: number; to: number }) {
  return {
    contextElement: view.dom,
    getBoundingClientRect() {
      try {
        const { from, to } = range()
        const start = view.coordsAtPos(from)
        const end = view.coordsAtPos(to)
        const left = Math.min(start.left, end.left)
        const top = Math.min(start.top, end.top)
        return new DOMRect(
          left,
          top,
          Math.max(Math.max(start.right, end.right) - left, 0),
          Math.max(start.bottom, end.bottom) - top
        )
      } catch {
        // The position is gone (the document changed under it): fall back to the editor's box.
        return view.dom.getBoundingClientRect()
      }
    }
  }
}

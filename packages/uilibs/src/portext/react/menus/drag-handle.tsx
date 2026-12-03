import { GripVertical } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import { NodeSelection, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { glyphSize } from '../../../styles/glyph'
import { portextMenuStyles as s } from '../portext-menus.stylex'

export interface PortextDragHandleProps {
  view: EditorView | null
  state: EditorState
  /** The positioned box the handle is drawn in: it holds the writing area. */
  area: React.RefObject<HTMLElement | null>
}

interface HandleAt {
  /** The offset of the block in the document, and its top inside the area. */
  pos: number
  top: number
  /** How far the text column starts from the area's inline start edge: a centered column moves it. */
  inline: number
  /** The document it was found in: a change moves the blocks, so the handle waits for the pointer. */
  doc: EditorState['doc']
}

/**
 * The top-level block under the pointer, as its offset in the document and its element: the one
 * the event's target is in, or, over the padding and the gaps between blocks, the one at its height.
 */
function blockUnder(view: EditorView, event: MouseEvent) {
  const { doc } = view.state
  if (doc.childCount === 0) return null
  const { target } = event
  let at: number
  if (target instanceof Node && target !== view.dom && view.dom.contains(target)) {
    at = view.posAtDOM(target, 0)
  } else {
    const box = view.dom.getBoundingClientRect()
    const hit = view.posAtCoords({ left: box.left + box.width / 2, top: event.clientY })
    if (!hit) return null
    at = hit.inside >= 0 ? hit.inside : hit.pos
  }
  const index = Math.min(doc.resolve(at).index(0), doc.childCount - 1)
  let pos = 0
  for (let i = 0; i < index; i += 1) pos += doc.child(i).nodeSize
  const dom = view.nodeDOM(pos)
  return dom instanceof HTMLElement ? { pos, dom } : null
}

/** The grip's side in pixels: `unit.x6` in `portextMenuStyles.handle`, which the placement math here reads. */
const handleSize = 24

/**
 * The block drag handle of the full preset: a grip in the gutter beside the block the pointer is
 * over. It drags the block the way ProseMirror drags a selection, natively: the block becomes the
 * selection and `view.dragging` carries it, so the view's own drop handler moves it and the drop
 * cursor shows where it lands. A click selects the block. It is for the pointer and is hidden
 * from assistive technology; the keyboard path is Alt+Shift+ArrowUp and ArrowDown (`core`).
 */
export function PortextDragHandle({ view, state, area }: PortextDragHandleProps) {
  const [stored, setAt] = React.useState<HandleAt | null>(null)
  const at = stored?.doc === state.doc ? stored : null
  const draggingRef = React.useRef(false)

  React.useEffect(() => {
    const host = area.current
    if (!view || !host) return undefined
    const move = (event: MouseEvent) => {
      if (
        draggingRef.current ||
        (event.target instanceof Element && event.target.closest('[data-portext-handle]'))
      ) {
        return
      }
      const found = view.editable ? blockUnder(view, event) : null
      if (!found) {
        setAt(null)
        return
      }
      const style = getComputedStyle(found.dom)
      const line = Number.parseFloat(style.lineHeight) || handleSize
      const top =
        found.dom.getBoundingClientRect().top -
        host.getBoundingClientRect().top +
        (Number.parseFloat(style.paddingTop) || 0) +
        (line - handleSize) / 2
      const column = view.dom.getBoundingClientRect()
      const box = host.getBoundingClientRect()
      const inline =
        getComputedStyle(host).direction === 'rtl'
          ? box.right - column.right
          : column.left - box.left
      setAt((current) =>
        current?.pos === found.pos &&
        current.top === top &&
        current.inline === inline &&
        current.doc === view.state.doc
          ? current
          : { pos: found.pos, top, inline, doc: view.state.doc }
      )
    }
    const leave = () => {
      if (!draggingRef.current) setAt(null)
    }
    host.addEventListener('mousemove', move)
    host.addEventListener('mouseleave', leave)
    return () => {
      host.removeEventListener('mousemove', move)
      host.removeEventListener('mouseleave', leave)
    }
  }, [view, area])

  const dragStart = (event: React.DragEvent) => {
    if (!view || !at) return
    const node = view.state.doc.nodeAt(at.pos)
    if (!node) return
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at.pos)))
    const slice = view.state.selection.content()
    const { dom, text } = view.serializeForClipboard(slice)
    const { dataTransfer } = event
    dataTransfer.clearData()
    dataTransfer.setData('text/html', dom.innerHTML)
    dataTransfer.setData('text/plain', text)
    dataTransfer.effectAllowed = 'copyMove'
    const element = view.nodeDOM(at.pos)
    if (element instanceof HTMLElement) dataTransfer.setDragImage(element, 0, 0)
    draggingRef.current = true
    view.dragging = { slice, move: true }
  }

  const dragEnd = () => {
    draggingRef.current = false
    if (view) view.dragging = null
    setAt(null)
  }

  return (
    <div
      draggable
      aria-hidden
      data-portext-handle=''
      onDragStart={dragStart}
      onDragEnd={dragEnd}
      onClick={() => {
        if (!view || !at) return
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at.pos)))
        view.focus()
      }}
      {...stylex.props(s.handle, !at && s.handleHidden, s.handleAt(at?.top ?? 0, at?.inline ?? 0))}
    >
      <GripVertical size={glyphSize.small} aria-hidden />
    </div>
  )
}

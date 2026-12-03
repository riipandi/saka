import { TextSelection, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'

export interface UseFloatingToolbarOptions {
  view: EditorView | null
  state: EditorState
  /** `features.floatingToolbar` in an editor that can be edited. */
  enabled: boolean
  /** Whether the editor holds the focus (`useEditorFocus`). */
  focused: boolean
  /** A menu, a dialog, or the link form is open: the toolbar steps aside until it closes. */
  blocked: boolean
}

/**
 * When the floating toolbar shows: over a non-empty text selection (a code editor, a node
 * selection, and a table cell selection are not one), while the editor or the toolbar holds the
 * focus, and not while the pointer is still dragging the selection, a menu or dialog is open, or
 * the user has dismissed it for this selection with Escape. It never takes the focus itself;
 * `Alt+F10` does, through `focusBar`. Since v0.6.0.
 */
export function useFloatingToolbar({
  view,
  state,
  enabled,
  focused,
  blocked
}: UseFloatingToolbarOptions) {
  const [dragging, setDragging] = React.useState(false)
  // The focus is inside the toolbar (it is not in the editor then).
  const [within, setWithin] = React.useState(false)
  // The toolbar's own style menu is open: the focus is in a popup, outside the toolbar.
  const [holding, setHolding] = React.useState(false)
  const [dismissed, setDismissed] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!view || !enabled) return undefined
    const start = (event: PointerEvent) => {
      if (event.button === 0) setDragging(true)
    }
    const stop = () => setDragging(false)
    view.dom.addEventListener('pointerdown', start)
    document.addEventListener('pointerup', stop, true)
    document.addEventListener('pointercancel', stop, true)
    return () => {
      view.dom.removeEventListener('pointerdown', start)
      document.removeEventListener('pointerup', stop, true)
      document.removeEventListener('pointercancel', stop, true)
    }
  }, [view, enabled])

  const { selection } = state
  const range =
    selection instanceof TextSelection && !selection.empty
      ? { from: selection.from, to: selection.to }
      : null
  const key = range ? `${range.from}:${range.to}` : null
  const shown =
    enabled &&
    key !== null &&
    !dragging &&
    !blocked &&
    dismissed !== key &&
    (focused || within || holding)

  return {
    shown,
    /** The selection the toolbar is for; it changes when the selection does. */
    key,
    range,
    setWithin,
    setHolding,
    /** Hides the toolbar until the selection changes. */
    dismiss: () => setDismissed(key)
  }
}

export type PortextFloatingToolbarState = ReturnType<typeof useFloatingToolbar>

/** Moves the focus to the first stop of `toolbar`: the item Base UI made tabbable, else a button. */
export function focusToolbar(toolbar: Element | null | undefined) {
  const target =
    toolbar?.querySelector<HTMLElement>('[tabindex="0"]:not([disabled])') ??
    toolbar?.querySelector<HTMLElement>('button:not([disabled])')
  target?.focus()
  return target !== null && target !== undefined
}

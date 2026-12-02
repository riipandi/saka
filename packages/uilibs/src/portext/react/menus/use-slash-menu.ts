import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import type { PortextKeyOptions } from '../../core/keys'
import { slashKey } from '../../core/plugins/slash'
import type { PortextFeatures } from '../../core/presets'
import {
  filterSlashItems,
  runSlashItem,
  slashItemsFor,
  type PortextSlashItem
} from '../../core/slash-items'
import type { PortextEditorLabels } from '../labels'

/** Whether the editor holds the focus; the menus belong to a focused editor. */
export function useEditorFocus(view: EditorView | null) {
  const [focused, setFocused] = React.useState(false)
  React.useEffect(() => {
    if (!view) return undefined
    const sync = () => setFocused(view.hasFocus())
    sync()
    view.dom.addEventListener('focus', sync)
    view.dom.addEventListener('blur', sync)
    return () => {
      view.dom.removeEventListener('focus', sync)
      view.dom.removeEventListener('blur', sync)
    }
  }, [view])
  return focused
}

export interface UseSlashMenuOptions {
  view: EditorView | null
  state: EditorState
  features: PortextFeatures
  labels: PortextEditorLabels
  editable: boolean
  /** Whether the editor holds the focus (`useEditorFocus`): the menu belongs to a focused editor. */
  focused: boolean
  /** The key options the items that create nodes are keyed with (D33). */
  keys?: PortextKeyOptions
  /** Called after an item that needs a dialog (an image, an embed) has cleared the `/` and its query. */
  onOpen?: (dialog: 'image' | 'embed') => void
}

export type PortextKeyHandler = (view: EditorView, event: KeyboardEvent) => boolean

/**
 * What the slash menu shows and how its keys work. The state of the menu is core's (`slashKey`):
 * a `/` and its query. This adds what only a menu has: the items the query finds (offered by the
 * features and named by the labels), the highlighted one, and the keys. The focus never leaves
 * the writing area, so the arrows, Enter, and Tab reach the menu through `handleKeyDown`, which
 * the view calls before its keymap; the editor names the highlighted item with
 * `aria-activedescendant`.
 */
export function useSlashMenu({
  view,
  state,
  features,
  labels,
  editable,
  focused,
  keys,
  onOpen
}: UseSlashMenuOptions) {
  const listId = React.useId()
  const slash = features.slashMenu ? slashKey.getState(state) : undefined
  const query = slash?.query ?? ''
  const items = React.useMemo(
    () =>
      filterSlashItems(slashItemsFor(features, keys), query, ({ id }) => ({
        title: labels.slashTitle(id),
        description: labels.slashDescription(id)
      })),
    // `features` is a new object every render; the names that decide the items are the key.
    // oxlint-disable-next-line react-hooks/exhaustive-deps, react/use-memo
    [JSON.stringify(features), query, labels.slashTitle, labels.slashDescription, keys]
  )
  const open = editable && focused && slash?.active === true
  const token = `${slash?.from}:${query}`
  const [nav, setNav] = React.useState({ token: '', index: 0 })
  const index = nav.token === token ? Math.min(nav.index, Math.max(items.length - 1, 0)) : 0
  const move = (next: number) => setNav({ token, index: next })

  const optionId = (item: PortextSlashItem) => `${listId}-${item.id}`
  const choose = (item: PortextSlashItem) => {
    if (!view || !runSlashItem(item)(view.state, view.dispatch, view)) return
    // A dialog item only cleared the `/`: the dialog makes the block and takes the focus.
    if (item.opens) onOpen?.(item.opens)
    else view.focus()
  }

  const handleKeyDown: PortextKeyHandler = (_view, event) => {
    if (!open || items.length === 0 || event.isComposing) return false
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false
    const last = items.length - 1
    switch (event.key) {
      case 'ArrowDown':
        move(index === last ? 0 : index + 1)
        return true
      case 'ArrowUp':
        move(index === 0 ? last : index - 1)
        return true
      case 'Enter':
      case 'Tab':
        choose(items[index]!)
        return true
      default:
        return false
    }
  }

  return {
    open,
    /** The `/` the menu is anchored to. */
    from: slash?.from ?? 0,
    /** What was typed after the `/`. */
    query,
    listId,
    items,
    index,
    move,
    choose,
    optionId,
    handleKeyDown,
    /** The id of the highlighted option while the menu is open, for the editor's `aria-activedescendant`. */
    activeId: open && items.length > 0 ? optionId(items[index]!) : undefined
  }
}

export type PortextSlashMenu = ReturnType<typeof useSlashMenu>

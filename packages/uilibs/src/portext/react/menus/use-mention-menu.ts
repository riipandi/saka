import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { insertMention } from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import { getSuggestion } from '../../core/plugins/suggest'
import type { PortextMentionItem } from '../../core/types'
import type { PortextKeyHandler } from './use-slash-menu'

/** Since v0.3.0. */
export type PortextMentionSearch = (query: string) => Promise<PortextMentionItem[]>

export interface UseMentionMenuOptions {
  view: EditorView | null
  state: EditorState
  /** The consumer's search. Without it the menu never opens. */
  search: PortextMentionSearch | undefined
  editable: boolean
  focused: boolean
  keys?: PortextKeyOptions
}

interface Answer {
  /** The query this answer is for. */
  query: string
  status: 'ready' | 'failed'
  items: PortextMentionItem[]
}

/**
 * What the mention menu shows and how its keys work. The `@` and its query are core's
 * (`getSuggestion(state, '@')`); the items come from the consumer's async `search`.
 *
 * - **The latest request wins.** Every query starts a request with the next number; an answer that
 *   arrives after a newer request was made is dropped, so a slow answer for `ro` never replaces the
 *   answer for `ron`.
 * - **Loading and empty.** While the answer for the current query has not arrived the menu is
 *   `loading` (the earlier answer is not shown: it is for another query). A search that rejects is
 *   `failed`.
 * - Keys are the slash menu's: the arrows move, Enter and Tab choose, through `handleKeyDown`.
 */
export function useMentionMenu({
  view,
  state,
  search,
  editable,
  focused,
  keys
}: UseMentionMenuOptions) {
  const listId = React.useId()
  const mention = search ? getSuggestion(state, '@') : undefined
  const query = mention?.query ?? ''
  const open = editable && focused && mention?.active === true
  const [answer, setAnswer] = React.useState<Answer | null>(null)
  const requests = React.useRef(0)
  const searchRef = React.useRef(search)
  React.useEffect(() => {
    searchRef.current = search
  })

  React.useEffect(() => {
    if (!open) return
    const request = ++requests.current
    const ask = searchRef.current
    if (!ask) return
    void ask(query).then(
      (items) => {
        if (request === requests.current) setAnswer({ query, status: 'ready', items })
      },
      () => {
        if (request === requests.current) setAnswer({ query, status: 'failed', items: [] })
      }
    )
  }, [open, query])

  const current = answer?.query === query ? answer : null
  const status = !open ? 'idle' : current ? current.status : 'loading'
  const items = React.useMemo(() => current?.items ?? [], [current])

  const token = `${mention?.from}:${query}`
  const [nav, setNav] = React.useState({ token: '', index: 0 })
  const index = nav.token === token ? Math.min(nav.index, Math.max(items.length - 1, 0)) : 0
  const move = (next: number) => setNav({ token, index: next })
  const optionId = (item: PortextMentionItem) => `${listId}-${item.id}`

  const choose = (item: PortextMentionItem) => {
    if (!view) return
    if (insertMention(item, keys)(view.state, view.dispatch, view)) view.focus()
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
    status,
    from: mention?.from ?? 0,
    query,
    listId,
    items,
    index,
    move,
    choose,
    optionId,
    handleKeyDown,
    activeId: open && items.length > 0 ? optionId(items[index]!) : undefined
  }
}

export type PortextMentionMenu = ReturnType<typeof useMentionMenu>

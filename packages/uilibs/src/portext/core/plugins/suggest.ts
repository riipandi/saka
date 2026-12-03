import { Plugin, PluginKey, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import { markTypeOf } from '../pm-schema'

// The typeahead state of the editor, with no UI (the React menus read it). One plugin holds one
// entry per trigger, so dismissal, query, and range work the same way for each:
//
// - `/` opens the block menu and `@` the mention menu;
// - a trigger counts at the start of a block or after whitespace, so `me/you` and an email address
//   open nothing;
// - what follows the trigger up to the cursor is the query. It holds no whitespace, so a sentence
//   that follows a trigger does not keep its menu open;
// - nothing opens inside inline code, and a trigger is inert in a block that is not a text block.

/** Since v0.3.0. */
export const portextSuggestTriggers = ['/', '@'] as const
/** Since v0.3.0. */
export type PortextSuggestTrigger = (typeof portextSuggestTriggers)[number]

/** Since v0.3.0. */
export interface PortextSuggestion {
  active: boolean
  /** The trigger through the cursor: what choosing an item deletes. */
  from: number
  to: number
  query: string
  /** The trigger the user closed with Escape: it stays closed until that trigger is gone. */
  dismissedFrom: number | null
}

/** One entry per trigger the editor installed. Since v0.3.0. */
export type PortextSuggestState = Partial<Record<PortextSuggestTrigger, PortextSuggestion>>

/** Since v0.3.0. */
export const suggestKey = new PluginKey<PortextSuggestState>('portextSuggest')

const idle: PortextSuggestion = { active: false, from: 0, to: 0, query: '', dismissedFrom: null }

const patterns: Record<PortextSuggestTrigger, RegExp> = {
  '/': /(?:^|\s)\/([^\s/]*)$/,
  '@': /(?:^|\s)@([^\s@]*)$/
}

function findTrigger(state: EditorState, trigger: PortextSuggestTrigger) {
  const { selection } = state
  if (!(selection instanceof TextSelection) || !selection.$cursor) return null
  const { $cursor } = selection
  if (markTypeOf(state.schema, 'code').isInSet(state.storedMarks ?? $cursor.marks())) return null
  const before = $cursor.parent.textBetween(0, $cursor.parentOffset, undefined, (leaf) =>
    leaf.type.name === 'hard_break' ? '\n' : '\ufffc'
  )
  const query = patterns[trigger].exec(before)?.[1]
  if (query === undefined) return null
  return { from: $cursor.pos - query.length - 1, to: $cursor.pos, query }
}

/** The suggestion plugin for `triggers`: only these have an entry in its state. Since v0.3.0. */
export const suggestPlugin = (
  triggers: readonly PortextSuggestTrigger[]
): Plugin<PortextSuggestState> =>
  new Plugin({
    key: suggestKey,
    state: {
      init: () => Object.fromEntries(triggers.map((trigger) => [trigger, idle])),
      apply(tr, previous, _before, state) {
        const next: PortextSuggestState = {}
        for (const trigger of triggers) {
          const entry = previous[trigger] ?? idle
          let { dismissedFrom } = entry
          if (dismissedFrom !== null) dismissedFrom = tr.mapping.map(dismissedFrom)
          const dismiss = tr.getMeta(suggestKey)?.dismiss
          if ((dismiss === true || dismiss === trigger) && entry.active) {
            dismissedFrom = tr.mapping.map(entry.from)
          }
          const found = findTrigger(state, trigger)
          next[trigger] = found
            ? { ...found, active: found.from !== dismissedFrom, dismissedFrom }
            : idle
        }
        return next
      }
    }
  })

/** The entry of `trigger`, or `undefined` when the editor did not install it. Since v0.3.0. */
export const getSuggestion = (
  state: EditorState,
  trigger: PortextSuggestTrigger
): PortextSuggestion | undefined => suggestKey.getState(state)?.[trigger]

/**
 * Closes the open menu of `trigger`, or of whichever trigger is open, and keeps it closed for this
 * trigger character; false when no menu is open. Since v0.3.0.
 */
export const dismissSuggestion =
  (trigger?: PortextSuggestTrigger): Command =>
  (state, dispatch) => {
    const entries = suggestKey.getState(state)
    const open = trigger
      ? entries?.[trigger]?.active
      : portextSuggestTriggers.some((name) => entries?.[name]?.active)
    if (!open) return false
    if (dispatch) dispatch(state.tr.setMeta(suggestKey, { dismiss: trigger ?? true }))
    return true
  }

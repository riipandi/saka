import { closeHistory } from 'prosemirror-history'
import { TextSelection, type Command } from 'prosemirror-state'
import { createKey, type PortextKeyOptions } from '../keys'
import { getSuggestion } from '../plugins/suggest'

/**
 * The mention to insert: what the consumer's search returns, less the line the menu shows.
 * Since v0.3.0.
 */
export interface PortextMentionAttrs {
  id: string
  label: string
  kind?: string
}

/**
 * Chooses `item` in the open mention menu (the `@` of `plugins/suggest.ts`): `@query` is replaced
 * by the mention and a space, and the cursor goes after the space. One history step after
 * `closeHistory`, so one undo brings back the typed `@query`. False when no menu is open, the
 * item has no `id` or `label`, or the cursor is not in a text block; a dry run changes nothing.
 * Since v0.3.0.
 */
export const insertMention =
  ({ id, label, kind }: PortextMentionAttrs, options: PortextKeyOptions = {}): Command =>
  (state, dispatch) => {
    const suggestion = getSuggestion(state, '@')
    if (!suggestion?.active || id === '' || label === '') return false
    if (state.selection.$from.parent.type !== state.schema.nodes.textblock) return false
    if (dispatch) {
      const mention = state.schema.nodes.mention!.create({
        id,
        label,
        kind: kind ?? null,
        key: createKey(options)
      })
      const tr = closeHistory(state.tr).replaceWith(suggestion.from, suggestion.to, [
        mention,
        state.schema.text(' ')
      ])
      tr.setSelection(TextSelection.create(tr.doc, suggestion.from + mention.nodeSize + 1))
      dispatch(tr.scrollIntoView())
    }
    return true
  }

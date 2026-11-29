import { Plugin, PluginKey, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import { markTypeOf } from '../pm-schema'

// The state of the slash menu, with no UI (phase 8 reads it). A `/` at the start of a block or after
// a space opens it; what follows the `/` up to the cursor is the query. A query holds no space, so
// a sentence that follows a `/` does not keep the menu open.

export interface PortextSlashState {
  active: boolean
  /** The `/` through the cursor: what choosing an item deletes. */
  from: number
  to: number
  query: string
  /** The `/` the user closed with Escape: it stays closed until that `/` is gone. */
  dismissedFrom: number | null
}

export const slashKey = new PluginKey<PortextSlashState>('portextSlash')

const idle: PortextSlashState = { active: false, from: 0, to: 0, query: '', dismissedFrom: null }
const trigger = /(?:^|\s)\/([^\s/]*)$/

function findTrigger(state: EditorState) {
  const { selection } = state
  if (!(selection instanceof TextSelection) || !selection.$cursor) return null
  const { $cursor } = selection
  if (markTypeOf(state.schema, 'code').isInSet(state.storedMarks ?? $cursor.marks())) return null
  const before = $cursor.parent.textBetween(0, $cursor.parentOffset, undefined, (leaf) =>
    leaf.type.name === 'hard_break' ? '\n' : '\ufffc'
  )
  const match = trigger.exec(before)
  const query = match?.[1]
  if (query === undefined) return null
  return { from: $cursor.pos - query.length - 1, to: $cursor.pos, query }
}

export const slashPlugin = (): Plugin<PortextSlashState> =>
  new Plugin({
    key: slashKey,
    state: {
      init: () => idle,
      apply(tr, previous, _before, state) {
        let { dismissedFrom } = previous
        if (dismissedFrom !== null) dismissedFrom = tr.mapping.map(dismissedFrom)
        if (tr.getMeta(slashKey)?.dismiss === true && previous.active) {
          dismissedFrom = tr.mapping.map(previous.from)
        }
        const found = findTrigger(state)
        if (!found) return idle
        return { ...found, active: found.from !== dismissedFrom, dismissedFrom }
      }
    }
  })

/** Closes the open menu and keeps it closed for this `/`; false when no menu is open. */
export const dismissSlash: Command = (state, dispatch) => {
  if (!slashKey.getState(state)?.active) return false
  if (dispatch) dispatch(state.tr.setMeta(slashKey, { dismiss: true }))
  return true
}

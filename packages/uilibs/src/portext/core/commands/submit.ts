import type { Command, EditorState } from 'prosemirror-state'
import { isDocEmpty } from '../toolbar-state'

/**
 * Called with the state to send: the host reads the value from it (`docToPt(state.doc)`).
 * Since v0.3.0.
 */
export type PortextSubmit = (state: EditorState) => void

/**
 * Hands the document to `onSubmit`. It applies only when there is something to send: with an empty
 * document, or without a callback, it is false, so a key chain goes on to the next command (and
 * a Send button can read `canRun`). The callback is injected, never global, and a dry run (no
 * `dispatch`) does not call it. Since v0.3.0.
 */
export const submit =
  (onSubmit?: PortextSubmit): Command =>
  (state, dispatch) => {
    if (!onSubmit || isDocEmpty(state.doc)) return false
    if (dispatch) onSubmit(state)
    return true
  }

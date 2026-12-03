import type { EditorState } from 'prosemirror-state'
import { dismissSuggestion, getSuggestion, type PortextSuggestion } from './suggest'

// The slash menu is the `/` entry of the suggestion plugin (`./suggest`): a `/` at the start of a
// block or after a space opens it, and what follows up to the cursor is the query. These names
// are what the slash menu and its tests read.

/** Since v0.3.0. */
export type PortextSlashState = PortextSuggestion

/**
 * `slashKey.getState(state)` is the `/` entry of the suggestion state, `undefined` when not installed.
 * Since v0.3.0.
 */
export const slashKey = {
  getState: (state: EditorState): PortextSlashState | undefined => getSuggestion(state, '/')
}

/**
 * Closes the open slash menu and keeps it closed for this `/`; false when no menu is open.
 * Since v0.3.0.
 */
export const dismissSlash = dismissSuggestion('/')

import * as stylex from '@stylexjs/stylex'

/**
 * Marks the editable element of a `PortextEditor`. The frame reads `when.descendant(':focus-visible')`
 * from it, so only the writing area draws the focus ring, not a toolbar button inside the frame, and
 * the gap cursor shows only while the editor has focus.
 */
export const editableMarker = stylex.defineMarker()

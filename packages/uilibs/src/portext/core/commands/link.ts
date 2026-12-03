import type { Command, EditorState } from 'prosemirror-state'
import { createKey, type PortextKeyOptions } from '../keys'
import { markTypeOf } from '../pm-schema'
import { isSafeLinkHref } from '../safe-url'
import { activeLink } from '../toolbar-state'

/** Since v0.3.0. */
export interface PortextLinkAttrs {
  href: string
  title?: string | null
  blank?: boolean | null
}

interface Range {
  from: number
  to: number
}

/** What a link command acts on: the selection, or the whole link under a cursor. */
function linkRanges(state: EditorState): Range[] {
  const { selection } = state
  if (!selection.empty)
    return selection.ranges.map(({ $from, $to }) => ({ from: $from.pos, to: $to.pos }))
  const link = activeLink(state)
  return link ? [{ from: link.from, to: link.to }] : []
}

const hasInline = (state: EditorState, { from, to }: Range) => {
  let found = false
  state.doc.nodesBetween(from, to, (node) => {
    if (node.isInline) found = true
    return !found
  })
  return found
}

/**
 * Links the selected text, or the whole link under a cursor (its attributes change and its key
 * stays). The link mark allows several on one text, so any link already in the range is removed
 * first. An `href` that is not `http`, `https`, `mailto`, `tel`, or relative is refused.
 * Since v0.3.0.
 */
export function setLink(
  { href, title, blank }: PortextLinkAttrs,
  options: PortextKeyOptions = {}
): Command {
  return (state, dispatch) => {
    const target = href.trim()
    if (target === '' || !isSafeLinkHref(target)) return false
    const ranges = linkRanges(state).filter((range) => hasInline(state, range))
    if (ranges.length === 0) return false
    if (dispatch) {
      const type = markTypeOf(state.schema, 'link')
      const existing = state.selection.empty ? activeLink(state) : null
      // A fresh key per link: a selection that covers part of an old link leaves the rest of it
      // with the old key, and two different links must not share one.
      const mark = type.create({
        href: target,
        title: title || null,
        blank: blank ? true : null,
        key: existing?.mark.attrs.key ?? createKey(options)
      })
      const tr = state.tr
      for (const { from, to } of ranges) tr.removeMark(from, to, type).addMark(from, to, mark)
      dispatch(tr.scrollIntoView())
    }
    return true
  }
}

/** Removes the links from the selection, or the whole link under a cursor. Since v0.3.0. */
export const unsetLink: Command = (state, dispatch) => {
  const type = markTypeOf(state.schema, 'link')
  const ranges = linkRanges(state).filter(({ from, to }) => state.doc.rangeHasMark(from, to, type))
  if (ranges.length === 0) return false
  if (dispatch) {
    const tr = state.tr
    for (const { from, to } of ranges) tr.removeMark(from, to, type)
    dispatch(tr.scrollIntoView())
  }
  return true
}

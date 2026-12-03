import * as React from 'react'
import type { PortextKeyOptions } from '../core/keys'
import { applyMarkdownEdit, toMarkdown, type PortextMarkdownDegradation } from '../core/markdown'
import type { PortextValue } from '../core/types'
import { sameContent, useLatest } from './use-portext-view'

/**
 * One visit to the markdown source: the value it opened with, the markdown of that value (with what
 * markdown could not hold), and nothing else. The text the user edits lives in the source view.
 */
export interface SourceSession {
  /** Changes with every visit and every reopening, so the view of the text can key on it. */
  id: number
  /** The Portable Text the source opened with. Every edit is read against it, so untouched blocks keep their `_key`. */
  base: PortextValue
  /** `toMarkdown(base)`: the text the source opened with. */
  markdown: string
  /** What `toMarkdown` left out of `markdown`. */
  degradations: PortextMarkdownDegradation[]
}

let sessions = 0

/**
 * How long after the last keystroke the source text is converted and reported. Converting is
 * linear in the length of the document, so it waits for a pause instead of running on every key.
 */
export const sourceSyncDelay = 150

function openSession(base: PortextValue): SourceSession {
  const degradations: PortextMarkdownDegradation[] = []
  const markdown = toMarkdown(base, { onDegradation: (found) => degradations.push(found) })
  return { id: ++sessions, base, markdown, degradations }
}

export interface UseSourceSessionOptions {
  /** True while the source is the view in front. */
  active: boolean
  /** The Portable Text of the rich document, read when the source opens. */
  current: () => PortextValue
  /** The controlled value: one that is not what the source last reported reopens the source. */
  value?: PortextValue
  onChange?: (value: PortextValue) => void
  onDegradation?: (degradations: PortextMarkdownDegradation[]) => void
  /** Puts a Portable Text value into the rich document without reporting it. */
  replace: (value: PortextValue) => void
  /** The key generator the edited markdown is keyed with (D33). */
  keys?: PortextKeyOptions
}

/**
 * The conversion between the rich document and its markdown source.
 *
 * - **Opening.** The source opens from `toMarkdown` of the rich document. Entering is what costs a
 *   conversion; the rich document itself is not touched, so its undo history stays.
 * - **Editing.** The text is converted, `applyMarkdownEdit(base, text)`, and reported through
 *   `onChange` once the typing pauses (`sourceSyncDelay`), and at once when the source closes or the
 *   editor unmounts, so a change is never lost and `value` is never behind by more than a pause. An
 *   edit whose text is the opening markdown reports `base` itself, so a visit that changes nothing
 *   changes nothing: a block markdown cannot hold (an aligned paragraph) keeps what it has. A block
 *   the edit left alone is returned as stored, with its `_key` and every field.
 * - **Leaving.** The text not yet converted is converted first. The rich document then takes the
 *   last value the source reported, once, and only when the source changed something. It is not
 *   reported again: `onChange` already carried it.
 * - **A new `value` from outside** while the source is open (one that is not what the source last
 *   reported) reopens the source from it.
 */
export function useSourceSession({
  active,
  current,
  value,
  onChange,
  onDegradation,
  replace,
  keys
}: UseSourceSessionOptions) {
  const keysRef = useLatest(keys)
  const [session, setSession] = React.useState<SourceSession | null>(null)
  const sessionRef = React.useRef<SourceSession | null>(null)
  /** The Portable Text the source last reported, or the one it opened with. */
  const latest = React.useRef<PortextValue | null>(null)
  const onChangeRef = useLatest(onChange)
  const onDegradationRef = useLatest(onDegradation)
  const replaceRef = useLatest(replace)

  // The text typed since the last conversion, and the pause that converts it.
  const pending = React.useRef<string | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  /** Converts and reports the pending text against `open`, if there is any. */
  const flush = React.useCallback(
    (open: SourceSession | null) => {
      clearTimeout(timer.current)
      const text = pending.current
      pending.current = null
      if (!open || text === null) return
      const next =
        text === open.markdown ? open.base : applyMarkdownEdit(open.base, text, keysRef.current)
      latest.current = next
      onChangeRef.current?.(next)
    },
    [keysRef, onChangeRef]
  )

  // Derived from `active`, not from an event, so a `view` that the parent sets opens it too.
  if (active && session === null) setSession(openSession(current()))
  if (!active && session !== null) setSession(null)

  React.useLayoutEffect(() => {
    const was = sessionRef.current
    // The source is closing: what was typed last is converted before the rich document takes it.
    if (session === null && was !== null) flush(was)
    sessionRef.current = session
    if (session !== null && session !== was) latest.current = session.base
    if (session === null && was !== null && latest.current !== was.base && latest.current) {
      replaceRef.current(latest.current)
    }
  }, [session, replaceRef, flush])

  // An editor that unmounts with the source open reports the last text it holds.
  React.useEffect(() => () => flush(sessionRef.current), [flush])

  React.useEffect(() => {
    if (session && session.degradations.length > 0) onDegradationRef.current?.(session.degradations)
  }, [session, onDegradationRef])

  React.useEffect(() => {
    const open = sessionRef.current
    const reported = latest.current
    if (!open || !reported || value === undefined || value === reported) return
    if (!sameContent(value, reported)) {
      // The text typed so far belongs to the session that is replaced.
      clearTimeout(timer.current)
      pending.current = null
      setSession(openSession(value))
    }
  }, [value])

  /** The source text changed: convert and report it after a pause in the typing. */
  const edit = React.useCallback(
    (text: string) => {
      if (!sessionRef.current) return
      pending.current = text
      clearTimeout(timer.current)
      timer.current = setTimeout(() => flush(sessionRef.current), sourceSyncDelay)
    },
    [flush]
  )

  return { session, edit }
}

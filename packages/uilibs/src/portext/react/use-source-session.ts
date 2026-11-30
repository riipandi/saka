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
 * The conversion between the rich document and its markdown source (plan-00016, phase 7).
 *
 * - **Opening.** The source opens from `toMarkdown` of the rich document. Entering is what costs a
 *   conversion; the rich document itself is not touched, so its undo history stays.
 * - **Editing.** Each edit is converted at once, `applyMarkdownEdit(base, text)`, and reported through
 *   `onChange`, so `value` (and a form that reads it) is never behind the text on screen. An edit
 *   whose text is the opening markdown reports `base` itself, so a visit that changes nothing changes
 *   nothing: a block markdown cannot hold (an aligned paragraph) keeps what it has. A block the
 *   edit left alone is returned as stored, with its `_key` and every field.
 * - **Leaving.** The rich document takes the last value the source reported, once, and only when the
 *   source changed something. It is not reported again: `onChange` already carried it.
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

  // Derived from `active`, not from an event, so a `view` that the parent sets opens it too.
  if (active && session === null) setSession(openSession(current()))
  if (!active && session !== null) setSession(null)

  React.useLayoutEffect(() => {
    const was = sessionRef.current
    sessionRef.current = session
    if (session !== null && session !== was) latest.current = session.base
    if (session === null && was !== null && latest.current !== was.base && latest.current) {
      replaceRef.current(latest.current)
    }
  }, [session, replaceRef])

  React.useEffect(() => {
    if (session && session.degradations.length > 0) onDegradationRef.current?.(session.degradations)
  }, [session, onDegradationRef])

  React.useEffect(() => {
    const open = sessionRef.current
    const reported = latest.current
    if (!open || !reported || value === undefined || value === reported) return
    if (!sameContent(value, reported)) setSession(openSession(value))
  }, [value])

  /** The source text changed: convert it and report it. */
  const edit = React.useCallback(
    (text: string) => {
      const open = sessionRef.current
      if (!open) return
      const next =
        text === open.markdown ? open.base : applyMarkdownEdit(open.base, text, keysRef.current)
      latest.current = next
      onChangeRef.current?.(next)
    },
    [onChangeRef, keysRef]
  )

  return { session, edit }
}

import { Check, Copy } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Button } from '../../base/button'
import { visuallyHidden } from '../../styles/utils.stylex'
import { Tip } from './toolbar/tips'

/** How long the check stays in place of the copy glyph. */
const copiedMillis = 2000

/** The empty beat between two identical announcements: the live region must change to be heard again. */
const repeatGapMillis = 100

/**
 * Copying through the Clipboard API, and what the user is told about it. The glyph shows a check
 * for a moment, and `status` holds the words for a polite live region (`LiveStatus`). A failure (no
 * permission, an insecure page) is said the same way and changes nothing else. A copy while the
 * words from the last one still show clears them for a moment first, since a live region does not
 * announce the same text twice.
 */
export function useCopy(words: { copied: string; failed: string }) {
  const [result, setResult] = React.useState<'copied' | 'failed' | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const shown = React.useRef(false)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const copy = async (text: string) => {
    let next: 'copied' | 'failed' = 'copied'
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      next = 'failed'
    }
    clearTimeout(timer.current)
    if (shown.current) {
      setResult(null)
      await new Promise((resolve) => setTimeout(resolve, repeatGapMillis))
    }
    shown.current = true
    setResult(next)
    timer.current = setTimeout(() => {
      shown.current = false
      setResult(null)
    }, copiedMillis)
  }

  return {
    copy,
    copied: result === 'copied',
    status: result === 'copied' ? words.copied : result === 'failed' ? words.failed : ''
  }
}

/**
 * A polite live region. It is always in the page, so a screen reader that watches it hears the
 * change. Beside a copy button keep it outside the `ButtonGroup`, which would count it as a
 * member. `announce` names the region in the DOM (`data-portext="announce-<name>"`).
 */
export function LiveStatus({ status, announce }: { status: string; announce?: string }) {
  return (
    <span
      role='status'
      aria-live='polite'
      data-portext={announce ? `announce-${announce}` : undefined}
      {...stylex.props(visuallyHidden.root)}
    >
      {status}
    </span>
  )
}

export interface PortextCopyButtonProps {
  /** The name of the button. */
  label: string
  /** The button's fill; `ghost` by default. */
  variant?: 'ghost' | 'faded'
  /** True for a moment after a copy worked: the glyph is a check. */
  copied: boolean
  onCopy: () => void
  /** A press that must not take the focus (the editor's own buttons keep it in the text). */
  onMouseDown?: (event: React.MouseEvent) => void
}

/** A ghost icon button with a tooltip that copies; the state is `useCopy`'s. */
export function PortextCopyButton({
  label,
  variant = 'ghost',
  copied,
  onCopy,
  onMouseDown
}: PortextCopyButtonProps) {
  return (
    <Tip
      label={label}
      render={
        <Button
          variant={variant}
          size='xsmall'
          icon={copied ? Check : Copy}
          aria-label={label}
          onMouseDown={onMouseDown}
          onClick={onCopy}
        />
      }
    />
  )
}

import { foldGutter } from '@codemirror/language'
import { lineNumbers } from '@codemirror/view'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import type { PortextValue } from '../core/types'
import { LiveStatus, PortextCopyButton, useCopy } from './copy-button'
import type { PortextEditorLabels } from './labels'
import { useCodeMirror } from './node-views/codemirror'
import { codeStyles, outputStyles as s } from './node-views/node-views.stylex'
import { useLanguage } from './use-language'

export interface PortextOutputViewProps {
  /** The Portable Text the editor emits: the view shows `JSON.stringify(value, null, 2)` of it. */
  value: PortextValue
  labels: PortextEditorLabels
}

const gutters = [lineNumbers(), foldGutter()]

/**
 * The Output view: the generated Portable Text as read only JSON, in CodeMirror with line
 * numbers and folding, and a copy button. It is the value `onChange` emits, keys included. The text
 * can be focused, selected, and copied but not edited; it follows `value`, so an edit made in
 * another view shows the next time the tab is in front.
 */
export function PortextOutputView({ value, labels }: PortextOutputViewProps) {
  const text = React.useMemo(() => JSON.stringify(value, null, 2), [value])
  const copy = useCopy({ copied: labels.copied, failed: labels.copyFailed })
  const support = useLanguage('json')
  const attributes = React.useMemo(() => ({ 'aria-label': labels.outputName }), [labels])
  // What the focus came from. The text is read only but still a caret and a selection, and a
  // `contenteditable` matches `:focus-visible` on every focus, so the browser cannot say. The last
  // pointer press or key does: a press shows no ring (the caret is the mark), and a key does. The
  // Tab that brings the focus in is a keydown on the element it leaves, so the default is the
  // keyboard, and the focus leaving puts it back.
  const [input, setInput] = React.useState<'keyboard' | 'pointer'>('keyboard')
  const { hostRef } = useCodeMirror({
    doc: text,
    readOnly: true,
    language: support,
    extensions: gutters,
    contentClass: stylex.props(codeStyles.content).className ?? '',
    editorClass: stylex.props(codeStyles.editor).className,
    attributes
  })
  return (
    <div
      {...stylex.props(codeStyles.frame, s.frame)}
      data-portext='output'
      data-input={input}
      onPointerDownCapture={() => setInput('pointer')}
      onKeyDownCapture={() => setInput('keyboard')}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setInput('keyboard')
      }}
    >
      <div {...stylex.props(codeStyles.strip)}>
        <span {...stylex.props(codeStyles.label)}>{labels.outputTitle}</span>
        <PortextCopyButton
          label={labels.copyOutput}
          variant='faded'
          copied={copy.copied}
          onCopy={() => void copy.copy(text)}
        />
        <LiveStatus status={copy.status} />
      </div>
      <div ref={hostRef} {...stylex.props(codeStyles.host, codeStyles.outputEditor, s.surface)} />
    </div>
  )
}

import { foldGutter } from '@codemirror/language'
import { lineNumbers } from '@codemirror/view'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { ButtonGroup } from '../../extra/button-group'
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
 * The Output view (D32): the generated Portable Text as read only JSON, in CodeMirror with line
 * numbers and folding, and a copy button. It is the value `onChange` emits, keys included. The text
 * can be focused, selected, and copied but not edited; it follows `value`, so an edit made in
 * another view shows the next time the tab is in front.
 */
export function PortextOutputView({ value, labels }: PortextOutputViewProps) {
  const text = React.useMemo(() => JSON.stringify(value, null, 2), [value])
  const copy = useCopy({ copied: labels.copied, failed: labels.copyFailed })
  const support = useLanguage('json')
  const attributes = React.useMemo(() => ({ 'aria-label': labels.outputName }), [labels])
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
    <div {...stylex.props(codeStyles.frame, s.frame)} data-portext='output'>
      <div {...stylex.props(s.strip)}>
        <ButtonGroup size='small'>
          <PortextCopyButton
            label={labels.copyOutput}
            variant='faded'
            copied={copy.copied}
            onCopy={() => void copy.copy(text)}
          />
        </ButtonGroup>
        <LiveStatus status={copy.status} />
      </div>
      <div ref={hostRef} {...stylex.props(codeStyles.host, codeStyles.outputEditor, s.surface)} />
    </div>
  )
}

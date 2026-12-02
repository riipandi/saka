import { useNodeViewContext } from '@prosemirror-adapter/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { ButtonGroup, ButtonGroupText } from '../../../extra/button-group'
import { LiveStatus, PortextCopyButton, useCopy } from '../copy-button'
import { lastArrow } from '../prose-dom'
import { useLanguage } from '../use-language'
import { useLatest } from '../use-portext-view'
import { codeKeymap, isNodeSelected } from './code-keys'
import { useCodeMirror } from './codemirror'
import { useNodeEnv } from './env'
import { FieldReset } from './field-reset'
import { languageName, PortextLanguagePicker } from './language-picker'
import { codeStyles as s } from './node-views.stylex'

/**
 * The code block (D29): a CodeMirror editor in a node view, with its language and a copy button in
 * a strip above the code. The node is an atom with its text in the `code` attribute, as Portable
 * Text has it, so each edit is one `setNodeMarkup` and the document's own history undoes it.
 */
export function CodeBlockView() {
  const { node, view, getPos, selected, setAttrs } = useNodeViewContext()
  const { labels, editable, disabled, keys, submit } = useNodeEnv()
  const submitRef = useLatest(submit)
  const language = typeof node.attrs.language === 'string' ? node.attrs.language : null
  const code = String(node.attrs.code ?? '')
  const name = languageName(language, labels.plainText)
  const support = useLanguage(language)
  const copy = useCopy({ copied: labels.copied, failed: labels.copyFailed })

  const extensions = React.useMemo(
    () => codeKeymap({ view, getPos, keys, submit: () => submitRef.current?.() ?? false }),
    [view, getPos, keys, submitRef]
  )
  const attributes = React.useMemo(
    () => ({ 'aria-label': labels.codeEditor(name) }),
    [labels, name]
  )
  const { hostRef, viewRef } = useCodeMirror({
    doc: code,
    editable: !disabled,
    readOnly: !editable,
    language: support,
    onChange: (text) => setAttrs({ code: text }),
    extensions,
    contentClass: stylex.props(s.content).className ?? '',
    editorClass: stylex.props(s.editor).className,
    attributes
  })

  // A node the arrow keys selected takes the focus, with the cursor at the edge the user came in
  // from. A selection made by a click or a drag (the focus is outside the editor) leaves it alone.
  React.useEffect(() => {
    const editor = viewRef.current
    if (!selected || !editor || !editable || !view.dom.contains(document.activeElement)) return
    // A click already put the focus and the cursor where the user pointed.
    if (editor.hasFocus || !isNodeSelected({ view, getPos })) return
    editor.focus()
    editor.dispatch({
      selection: { anchor: lastArrow(view) === 'up' ? editor.state.doc.length : 0 }
    })
  }, [selected, editable, view, getPos, viewRef])

  return (
    <FieldReset>
      <div {...stylex.props(s.frame)} data-portext-chrome=''>
        <div {...stylex.props(s.strip)}>
          <ButtonGroup size='small' aria-label={labels.codeBlock}>
            {editable ? (
              <PortextLanguagePicker
                language={language}
                labels={labels}
                variant='faded'
                onChange={(next) => setAttrs({ language: next })}
                onClose={() => viewRef.current?.focus()}
              />
            ) : (
              <ButtonGroupText style={s.label}>{name}</ButtonGroupText>
            )}
            <PortextCopyButton
              label={labels.copyCode}
              variant='faded'
              copied={copy.copied}
              onCopy={() => void copy.copy(code)}
            />
          </ButtonGroup>
          <LiveStatus status={copy.status} />
        </div>
        <div ref={hostRef} {...stylex.props(s.host)} />
      </div>
    </FieldReset>
  )
}

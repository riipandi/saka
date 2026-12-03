import { MoreVertical, Bin } from '@keyline-icons/react'
import { useNodeViewContext } from '@prosemirror-adapter/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Button } from '../../../base/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '../../../base/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../base/tabs'
import type { PortextSnippetMode } from '../../core/schema'
import { PortextInlineHtml } from '../inline-html'
import { popupCollisionPadding } from '../popup'
import { portextMenuStyles as menus } from '../portext-menus.stylex'
import { lastArrow } from '../prose-dom'
import { prose } from '../prose.stylex'
import { PortextSnippetFrame } from '../snippet-frame'
import { Tip } from '../toolbar/tips'
import { useLanguage } from '../use-language'
import { useLatest } from '../use-portext-view'
import { codeKeymap, isNodeSelected, removeBlock } from './code-keys'
import { useCodeMirror } from './codemirror'
import { useNodeEnv } from './env'
import { FieldReset } from './field-reset'
import { codeStyles, snippetStyles as s } from './node-views.stylex'

type Tab = 'html' | 'css' | 'js' | 'preview'
type CodeTab = Exclude<Tab, 'preview'>

/** The language each code tab is highlighted as (`@codemirror/language-data` names). */
const languageOf = { html: 'html', css: 'css', js: 'javascript' } as const

/** The preview waits this long after the last keystroke before it reaches the frame. */
const previewPause = 400

interface SnippetCodeProps {
  tab: CodeTab
  value: string
  onChange: (value: string) => void
  /** Takes the focus when it mounts: the tab the user just chose, or the block they arrived at. */
  autofocus: boolean
  edge: 'up' | 'down'
}

/** One CodeMirror editor of a snippet: the HTML, CSS, or JavaScript text. */
function SnippetCode({ tab, value, onChange, autofocus, edge }: SnippetCodeProps) {
  const { view, getPos } = useNodeViewContext()
  const { labels, editable, disabled, codeLineNumbers, keys, submit } = useNodeEnv()
  const submitRef = useLatest(submit)
  const support = useLanguage(languageOf[tab])
  const extensions = React.useMemo(
    () =>
      codeKeymap({
        view,
        getPos,
        keys,
        removeWhenEmpty: false,
        submit: () => submitRef.current?.() ?? false
      }),
    [view, getPos, keys, submitRef]
  )
  const attributes = React.useMemo(
    () => ({ 'aria-label': labels.snippetEditor(tab) }),
    [labels, tab]
  )
  const { hostRef, viewRef } = useCodeMirror({
    doc: value,
    editable: !disabled,
    readOnly: !editable,
    lineNumbers: codeLineNumbers,
    language: support,
    onChange,
    extensions,
    contentClass: stylex.props(codeStyles.content).className ?? '',
    editorClass: stylex.props(codeStyles.editor).className,
    attributes,
    placeholder: labels.snippetPlaceholder(tab)
  })
  React.useEffect(() => {
    const code = viewRef.current
    if (!autofocus || !code || !editable || code.hasFocus || !isNodeSelected({ view, getPos }))
      return
    code.focus()
    code.dispatch({ selection: { anchor: edge === 'up' ? code.state.doc.length : 0 } })
  }, [autofocus, edge, editable, view, getPos, viewRef])
  return <div ref={hostRef} {...stylex.props(s.code, s.codeEditor)} />
}

/**
 * The snippet block: tabs HTML, CSS, JS, and Preview, a CodeMirror editor in each code tab,
 * and a menu with the two render modes and Delete. `inline` hides the CSS and JavaScript tabs (their
 * text stays in the node) and previews the sanitized HTML in the page; `isolated` previews all
 * three in a sandboxed frame (`PortextSnippetFrame`). The tab list scrolls sideways when it does not
 * fit, so a label is never cut.
 */
export function SnippetView() {
  const { node, view, getPos, selected, setAttrs } = useNodeViewContext()
  const { labels, editable, disabled, keys } = useNodeEnv()
  const html = String(node.attrs.html ?? '')
  const css = String(node.attrs.css ?? '')
  const js = String(node.attrs.js ?? '')
  const mode: PortextSnippetMode = node.attrs.mode === 'inline' ? 'inline' : 'isolated'
  const [chosen, setChosen] = React.useState<Tab>('html')
  // A hidden tab is never the one in front: `inline` shows HTML and Preview only.
  const tab: Tab = mode === 'inline' && (chosen === 'css' || chosen === 'js') ? 'html' : chosen

  // A snippet that the arrow keys selected takes the focus in its HTML tab, at the edge the user
  // came from; a click or a drag that selected it leaves the focus alone. The node view renders
  // when it is selected, at which moment the focus is still in the editor that selected it.
  const edge = lastArrow(view)
  const arrived = selected && view.dom.contains(document.activeElement)

  const names: Record<Tab, string> = {
    html: labels.snippetHtml,
    css: labels.snippetCss,
    js: labels.snippetJs,
    preview: labels.snippetPreview
  }
  const tabs: Tab[] = mode === 'inline' ? ['html', 'preview'] : ['html', 'css', 'js', 'preview']
  const values = { html, css, js }

  return (
    <FieldReset>
      <Tabs
        data-portext-chrome=''
        value={tab}
        onValueChange={(next: Tab) => setChosen(next)}
        style={s.frame}
        aria-label={labels.snippetTabs}
      >
        <div {...stylex.props(s.header)}>
          <TabsList
            variant='borderless'
            size='small'
            aria-label={labels.snippetTabs}
            style={s.tabs}
          >
            {tabs.map((name) => (
              <TabsTrigger key={name} value={name} disabled={disabled} style={s.tab}>
                {names[name]}
              </TabsTrigger>
            ))}
          </TabsList>
          {editable ? (
            <div {...stylex.props(s.actions)}>
              <DropdownMenu>
                <Tip
                  label={labels.snippetMenu}
                  render={
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant='ghost'
                          size='xsmall'
                          icon={MoreVertical}
                          aria-label={labels.snippetMenu}
                        />
                      }
                    />
                  }
                />
                <DropdownMenuContent
                  align='end'
                  collisionPadding={popupCollisionPadding}
                  style={menus.menuPopup}
                >
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>{labels.snippetOnThisPage}</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={mode}
                      onValueChange={(next) => setAttrs({ mode: next })}
                    >
                      <DropdownMenuRadioItem value='isolated'>
                        {labels.snippetIsolated}
                      </DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value='inline'>
                        {labels.snippetInline}
                      </DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    color='critical'
                    icon={Bin}
                    onClick={() => removeBlock({ view, getPos, keys })}
                  >
                    {labels.snippetDelete}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null}
        </div>
        {tabs
          .filter((name): name is CodeTab => name !== 'preview')
          .map((name) => (
            <TabsContent key={name} value={name} style={s.panel}>
              <SnippetCode
                tab={name}
                value={values[name]}
                onChange={(text) => setAttrs({ [name]: text })}
                autofocus={arrived && tab === name}
                edge={edge}
              />
            </TabsContent>
          ))}
        <TabsContent value='preview' style={s.panel}>
          <div {...stylex.props(s.preview)}>
            {mode === 'inline' ? (
              <>
                <p {...stylex.props(s.note)}>{labels.snippetInlineNote}</p>
                {html.trim() === '' ? (
                  <div {...stylex.props(prose.empty)}>{labels.snippetEmpty}</div>
                ) : (
                  <div {...stylex.props(prose.viewer)}>
                    <PortextInlineHtml html={html} labels={labels} />
                  </div>
                )}
              </>
            ) : (
              <PortextSnippetFrame
                html={html}
                css={css}
                js={js}
                title={labels.snippetFrame}
                empty={labels.snippetEmpty}
                debounce={previewPause}
              />
            )}
          </div>
        </TabsContent>
      </Tabs>
    </FieldReset>
  )
}

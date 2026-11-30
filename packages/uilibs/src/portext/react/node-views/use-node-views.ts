import { useNodeViewFactory } from '@prosemirror-adapter/react'
import type { NodeViewConstructor } from 'prosemirror-view'
import * as React from 'react'
import { CodeBlockView } from './code-block-view'
import { CalloutView, EmbedView, ImageView } from './simple-views'
import { SnippetView } from './snippet-view'

/** An event from the chrome of a node view (a menu, a select, a tab) is the node view's, not the editor's. */
const fromChrome = (event: Event) => {
  const { target } = event
  const element =
    target instanceof Element ? target : target instanceof Node ? target.parentElement : null
  return element?.closest('[data-portext-chrome]') != null
}

/**
 * The React node views of the editor (D9), by node type name. A code block and a snippet own every
 * event inside them: a CodeMirror editor handles its own keys, clicks, and paste, so ProseMirror
 * must not. An image and an embed leave the events alone, so a click selects the node.
 */
export function useNodeViews(): Record<string, NodeViewConstructor> {
  const create = useNodeViewFactory()
  return React.useMemo(
    () => ({
      code_block: create({ component: CodeBlockView, as: 'div', stopEvent: () => true }),
      snippet: create({ component: SnippetView, as: 'div', stopEvent: () => true }),
      image: create({ component: ImageView, as: 'div' }),
      embed: create({ component: EmbedView, as: 'div' }),
      callout: create({
        component: CalloutView,
        as: 'div',
        contentAs: 'div',
        stopEvent: fromChrome
      })
    }),
    [create]
  )
}

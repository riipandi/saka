/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { undoDepth } from 'prosemirror-history'
import type { Node } from 'prosemirror-model'
import { EditorState, TextSelection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import { docToPt, ptToDoc } from './convert'
import { createKey } from './keys'
import { portextPlugins, type PortextPluginOptions } from './plugins'
import { resolveFeatures, type PortextPreset } from './presets'
import type {
  PortextBlock,
  PortextMention,
  PortextSpan,
  PortextTextBlock,
  PortextValue
} from './types'

// A real `EditorView` in the page for the behavior tests (the `unit` project runs in a browser).
// It is driven the way a user drives it: keys are `keydown` events on the editor, and typing goes
// through `handleTextInput` before any text is inserted, as ProseMirror does it.

const isMac = /Mac|iP(hone|[oa]d)/.test(navigator.platform)
export const modKey = isMac ? { metaKey: true } : { ctrlKey: true }

const views: EditorView[] = []

export interface TestEditorOptions extends Partial<Omit<PortextPluginOptions, 'features'>> {
  value?: PortextValue
  features?: Partial<ReturnType<typeof resolveFeatures>>
  preset?: PortextPreset
}

export function createEditor({
  value = [],
  preset = 'full',
  features,
  ...rest
}: TestEditorOptions = {}) {
  const resolved = resolveFeatures(preset, features)
  const state = EditorState.create({
    doc: ptToDoc(value, undefined, { keyGenerator: rest.keyGenerator }),
    plugins: portextPlugins({ preset, ...rest, features: resolved })
  })
  const host = document.createElement('div')
  document.body.append(host)
  const view = new EditorView(host, { state })
  views.push(view)
  return view
}

export function destroyEditors() {
  for (const view of views.splice(0)) {
    const host = view.dom.parentElement
    view.destroy()
    host?.remove()
  }
}

/** Puts the cursor at `pos`, or the selection from `pos` to `to`. */
export function select(view: EditorView, pos: number, to = pos) {
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos, to)))
}

/** Puts the cursor at the end of the `index`th top-level block. */
export function cursorAtEndOf(view: EditorView, index: number) {
  let pos = 0
  view.state.doc.forEach((node, offset, i) => {
    if (i === index) pos = offset + node.nodeSize - 1
  })
  select(view, pos)
}

/** Types `text` one character at a time at the selection, through the input rules. */
export function type(view: EditorView, text: string) {
  for (const char of text) {
    const { from, to } = view.state.selection
    const insert = () => view.state.tr.insertText(char, from, to)
    const handled = view.someProp('handleTextInput', (handler) =>
      handler(view, from, to, char, insert)
    )
    if (!handled) view.dispatch(insert())
  }
}

export interface KeyOptions {
  mod?: boolean
  shift?: boolean
  alt?: boolean
}

/** Presses `key`; returns whether the editor handled it (the event was canceled). */
export function press(view: EditorView, key: string, { mod, shift, alt }: KeyOptions = {}) {
  const event = new KeyboardEvent('keydown', {
    key,
    shiftKey: shift,
    altKey: alt,
    ...(mod ? modKey : null),
    bubbles: true,
    cancelable: true
  })
  view.dom.dispatchEvent(event)
  return event.defaultPrevented
}

/** The value the editor would emit, and a shape of the blocks that is easy to compare by hand. */
export const valueOf = (view: EditorView) => docToPt(view.state.doc)

const isTextBlock = (block: PortextBlock): block is PortextTextBlock => block._type === 'block'

/** The spans among the children of a text block, mentions left out. */
export const spansOf = (children: ReadonlyArray<PortextSpan | PortextMention>): PortextSpan[] =>
  children.filter((child): child is PortextSpan => child._type === 'span')

/** The text blocks of the value the editor would emit. */
export const textBlocksOf = (view: EditorView): PortextTextBlock[] =>
  valueOf(view).filter(isTextBlock)

export function undoSteps(view: EditorView) {
  return undoDepth(view.state)
}

// ── Fixtures and readable summaries ───────────────────────────────────────────────────────────

/** A canonical text block of one span; `fields` are the style, list, and alignment attributes. */
export const paragraph = (
  text: string,
  fields: Partial<
    Pick<PortextTextBlock, 'style' | 'listItem' | 'level' | 'checked' | 'textAlign'>
  > = {},
  key = createKey()
): PortextTextBlock => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  ...fields,
  markDefs: [],
  children: [{ _type: 'span', _key: createKey(), text, marks: [] }]
})

/** One line per node, for comparing a document by hand: `h1:Title`, `bullet2:Item`, `task1[x]:Done`. */
export function describeNode(node: Node): string {
  const { attrs } = node
  switch (node.type.name) {
    case 'textblock': {
      const text = node.textBetween(0, node.content.size, '', '\n')
      if (typeof attrs.listItem !== 'string') return `${attrs.style}:${text}`
      const box = attrs.listItem === 'task' ? (attrs.checked ? '[x]' : '[ ]') : ''
      return `${attrs.listItem}${attrs.level}${box}:${text}`
    }
    case 'callout': {
      const lines: string[] = []
      node.forEach((child) => lines.push(describeNode(child)))
      return `callout(${attrs.tone})[${lines.join(' | ')}]`
    }
    case 'code_block':
      return `code(${attrs.language ?? ''}):${attrs.code}`
    case 'horizontal_rule':
      return 'hr'
    case 'image':
      return `image(${attrs.src})`
    case 'embed':
      return `embed(${attrs.provider ?? ''})`
    default:
      return node.type.name
  }
}

export function shape(view: EditorView): string[] {
  const lines: string[] = []
  view.state.doc.forEach((node) => lines.push(describeNode(node)))
  return lines
}

/** Each text node of the document with the names of its marks, the span key mark left out. */
export function textMarks(view: EditorView): Array<[string, string[]]> {
  const out: Array<[string, string[]]> = []
  view.state.doc.descendants((node) => {
    if (node.isText) {
      out.push([
        node.text!,
        node.marks.map((mark) => mark.type.name).filter((name) => name !== 'span')
      ])
    }
    return true
  })
  return out
}

import { syntaxTree, type LanguageSupport } from '@codemirror/language'
import {
  Annotation,
  Compartment,
  EditorState,
  RangeSetBuilder,
  type Extension
} from '@codemirror/state'
import {
  Decoration,
  EditorView,
  ViewPlugin,
  lineNumbers,
  placeholder as placeholderExtension,
  type DecorationSet,
  type ViewUpdate
} from '@codemirror/view'
import * as React from 'react'
import { colors } from '../../../styles/colors.stylex'
import { unit } from '../../../styles/tokens.stylex'
import { highlightRanges, type PortextTokenKind } from '../../core/highlight'
import { classOf } from '../prose-maps'
import { proseTokens } from '../prose.stylex'
import { useLatest } from '../use-portext-view'

// The CodeMirror 6 pieces the code block, the snippet, the Output view, and the source view share.
//
// How they are styled: CodeMirror draws with its own style module, which is unlayered CSS, and the
// StyleX sheet lives in a cascade layer, so a StyleX rule loses to a CodeMirror rule that sets the
// same property on the same element. Where CodeMirror does not set the property, a StyleX class
// goes on through its attribute hooks (`contentClass`, `editorClass`) and `Decoration.mark` carries
// the class of each token kind; the few properties CodeMirror does set go through `codeTheme`, in
// token variables.

/**
 * The focus ring and padding CodeMirror draws itself, replaced: the frame draws the ring. Code reads
 * left to right on a right to left page, so the editor sets its own direction.
 */
const codeTheme = EditorView.theme({
  '&': { direction: 'ltr' },
  '&.cm-focused': { outline: 'none' },
  '.cm-content': { padding: 0, caretColor: colors.foregroundNeutral },
  '.cm-line': { padding: 0 },
  '.cm-scroller': { fontFamily: 'inherit', lineHeight: 'inherit' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: colors.foregroundNeutralFaded
  },
  // Numbers end on a gap of one step before the code (CodeMirror sets none on that side), and
  // start on the frame's inset, as the viewer's gutter does.
  '.cm-lineNumbers .cm-gutterElement': { padding: `0 ${unit.x4} 0 0`, textAlign: 'end' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
  '.cm-placeholder': { color: colors.foregroundNeutralFaded }
})

const tokenClass = (kinds: PortextTokenKind[]) =>
  classOf(`token|${kinds.join('|')}`, ...kinds.map((kind) => proseTokens[kind]))

/** Marks every token of the syntax tree in view with the class of its kinds (`core/highlight.ts`). */
export const tokenHighlight = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = this.build(view)
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = this.build(update.view)
      }
    }
    build(view: EditorView) {
      const builder = new RangeSetBuilder<Decoration>()
      const tree = syntaxTree(view.state)
      for (const { from, to } of view.visibleRanges) {
        highlightRanges(
          tree,
          (start, end, kinds) =>
            builder.add(start, end, Decoration.mark({ class: tokenClass(kinds) })),
          from,
          to
        )
      }
      return builder.finish()
    }
  },
  { decorations: (plugin) => plugin.decorations }
)

/** A document change that came from the outside (the host's state), not from the user's typing. */
const external = Annotation.define<boolean>()

/** The smallest single change that turns `before` into `after` (a common prefix and suffix). */
function diffText(before: string, after: string) {
  let start = 0
  const shortest = Math.min(before.length, after.length)
  while (start < shortest && before.charCodeAt(start) === after.charCodeAt(start)) start += 1
  let endBefore = before.length
  let endAfter = after.length
  while (
    endBefore > start &&
    endAfter > start &&
    before.charCodeAt(endBefore - 1) === after.charCodeAt(endAfter - 1)
  ) {
    endBefore -= 1
    endAfter -= 1
  }
  return { from: start, to: endBefore, insert: after.slice(start, endAfter) }
}

export interface UseCodeMirrorOptions {
  /** The text. A new value that differs from the editor's replaces the difference, not the whole text. */
  doc: string
  /** False takes the text out of the tab order (a disabled editor). */
  editable?: boolean
  /** True for a read only view: the text can be focused, selected, and copied, but not changed. */
  readOnly?: boolean
  /** Draws a line number gutter. Can change over the editor's life without touching the text or the selection. */
  lineNumbers?: boolean
  /** The language to highlight with, once loaded. */
  language: LanguageSupport | null
  /** Called with the whole text after each edit the user made. */
  onChange?: (text: string) => void
  /** Fixed for the life of the editor: keymaps, line numbers, and the like. */
  extensions?: Extension
  /** The StyleX class of the content: its type and color. */
  contentClass: string
  /** The StyleX class of the whole editor. */
  editorClass?: string
  /** Attributes of the content element: its accessible name. */
  attributes?: Record<string, string>
  placeholder?: string
}

/**
 * A CodeMirror editor in a host element. The view is created once and destroyed on unmount; every
 * option but `extensions`, `placeholder`, and `editorClass` can change over its life. An edit goes out through `onChange`, and a
 * `doc` that differs from the text comes in as one minimal change, annotated so it is not
 * reported back.
 */
export function useCodeMirror({
  doc,
  editable = true,
  readOnly = false,
  lineNumbers: numbered = false,
  language,
  onChange,
  extensions,
  contentClass,
  editorClass,
  attributes,
  placeholder
}: UseCodeMirrorOptions) {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const viewRef = React.useRef<EditorView | null>(null)
  const onChangeRef = useLatest(onChange)
  const languageCompartment = React.useRef(new Compartment())
  const accessCompartment = React.useRef(new Compartment())
  const contentCompartment = React.useRef(new Compartment())
  const gutterCompartment = React.useRef(new Compartment())
  const opening = React.useRef({ doc, language, extensions, numbered })
  const content = React.useMemo(
    () => EditorView.contentAttributes.of({ ...attributes, class: contentClass }),
    [attributes, contentClass]
  )
  const access = React.useMemo(
    () => [EditorView.editable.of(editable), EditorState.readOnly.of(readOnly)],
    [editable, readOnly]
  )
  const contentRef = useLatest(content)
  const accessRef = useLatest(access)

  React.useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const start = opening.current
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: start.doc,
        extensions: [
          start.extensions ?? [],
          tokenHighlight,
          codeTheme,
          // Long lines wrap: a scroller that nothing focusable sits in is not reachable with the
          // keyboard (axe `scrollable-region-focusable`), and a code block in a narrow column is
          // read without scrolling sideways.
          EditorView.lineWrapping,
          placeholder ? placeholderExtension(placeholder) : [],
          EditorView.editorAttributes.of({ class: editorClass ?? '' }),
          languageCompartment.current.of(start.language ?? []),
          gutterCompartment.current.of(start.numbered ? lineNumbers() : []),
          contentCompartment.current.of(contentRef.current),
          accessCompartment.current.of(accessRef.current),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((tr) => tr.annotation(external))) {
              onChangeRef.current?.(update.state.doc.toString())
            }
          })
        ]
      })
    })
    viewRef.current = view
    return () => {
      view.destroy()
      viewRef.current = null
    }
    // The options that can change are reconfigured by the effects below; the rest are fixed.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    viewRef.current?.dispatch({ effects: languageCompartment.current.reconfigure(language ?? []) })
  }, [language])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: gutterCompartment.current.reconfigure(numbered ? lineNumbers() : [])
    })
  }, [numbered])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        contentCompartment.current.reconfigure(content),
        accessCompartment.current.reconfigure(access)
      ]
    })
  }, [content, access])

  React.useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current === doc) return
    view.dispatch({ changes: diffText(current, doc), annotations: external.of(true) })
  }, [doc])

  return { hostRef, viewRef }
}

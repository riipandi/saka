import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { syntaxTree } from '@codemirror/language'
import { Compartment, EditorState, RangeSetBuilder } from '@codemirror/state'
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  type DecorationSet,
  type ViewUpdate
} from '@codemirror/view'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { colors } from '../../styles/colors.stylex'
import { highlightRanges, type PortextTokenKind } from '../core/highlight'
import {
  portextEditorSizes,
  portextEditorStyles as s,
  portextSurfaceSizes
} from './portext-editor.stylex'
import { editableMarker } from './portext-marker.stylex'
import { classOf } from './prose-maps'
import { proseSizes, proseTokens } from './prose.stylex'
import { useLatest } from './use-portext-view'

// The markdown source view: CodeMirror 6 with `@codemirror/lang-markdown`.
//
// How it is styled. CodeMirror draws with its own style module, which is unlayered CSS, and the
// StyleX sheet lives in a cascade layer, so a StyleX rule loses to a CodeMirror rule that sets the
// same property on the same element. Where CodeMirror does not set the property, the StyleX class
// goes on through its attribute hooks, as the editor does for ProseMirror (`prose.stylex.ts`):
// `editorAttributes` and `contentAttributes` carry the classes, and a `Decoration.mark` carries the
// class of each token kind (`core/highlight.ts` says which ranges have which kinds). The few
// properties CodeMirror does set (its focus outline, the padding of its lines, its caret color)
// go through its `theme` extension, in token variables: the frame draws the focus ring, and the
// padding is the writing area's own.
const sourceTheme = EditorView.theme({
  '&.cm-focused': { outline: 'none' },
  '.cm-content': { padding: 0, caretColor: colors.foregroundNeutral },
  '.cm-line': { padding: 0 }
})

const tokenClass = (kinds: PortextTokenKind[]) =>
  classOf(`token|${kinds.join('|')}`, ...kinds.map((kind) => proseTokens[kind]))

/** Marks every token of the markdown tree in view with the class of its kinds. */
const sourceHighlight = ViewPlugin.fromClass(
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

export interface PortextSourceViewProps {
  /** The markdown the view opens with. Later values are ignored: remount with a new `key` to reset. */
  text: string
  /** Called once per edit, with the whole text. */
  onChange: (text: string) => void
  /** False while the editor is read only or disabled. */
  editable: boolean
  size: 'small' | 'medium' | 'large'
  /** The minimal preset can be resized, like a textarea. */
  resizable: boolean
  /** The accessible name, description, and state of the text, the same as the rich text editor's. */
  attributes: Record<string, string>
  /** Moves focus into the text when it opens, for a switch the user made with the button. */
  focusOnOpen: boolean
}

/**
 * The markdown of the content, in a CodeMirror editor drawn with the writing area's own surface.
 * The text is the view's own state: it opens from `text` and reports each edit, and the host keeps
 * the Portable Text in step.
 */
export function PortextSourceView({
  text,
  onChange,
  editable,
  size,
  resizable,
  attributes,
  focusOnOpen
}: PortextSourceViewProps) {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const viewRef = React.useRef<EditorView | null>(null)
  const onChangeRef = useLatest(onChange)
  const opening = React.useRef({ text, focusOnOpen })
  const contentClass = stylex.props(editableMarker, s.sourceContent, proseSizes[size]).className
  const content = React.useRef(new Compartment())
  const access = React.useRef(new Compartment())
  const contentAttributes = React.useMemo(
    () => ({ ...attributes, class: contentClass ?? '' }),
    [attributes, contentClass]
  )
  const contentAttributesRef = useLatest(contentAttributes)
  const editableRef = useLatest(editable)

  React.useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: opening.current.text,
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          markdown({ base: markdownLanguage }),
          EditorView.lineWrapping,
          sourceHighlight,
          sourceTheme,
          EditorView.editorAttributes.of({
            class: classOf('source-editor', s.sourceEditor)
          }),
          content.current.of(EditorView.contentAttributes.of(contentAttributesRef.current)),
          access.current.of([
            EditorView.editable.of(editableRef.current),
            EditorState.readOnly.of(!editableRef.current)
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString())
          })
        ]
      })
    })
    viewRef.current = view
    if (opening.current.focusOnOpen) view.focus()
    return () => {
      view.destroy()
      viewRef.current = null
    }
  }, [contentAttributesRef, editableRef, onChangeRef])

  React.useEffect(() => {
    viewRef.current?.dispatch({
      effects: [
        content.current.reconfigure(EditorView.contentAttributes.of(contentAttributes)),
        access.current.reconfigure([
          EditorView.editable.of(editable),
          EditorState.readOnly.of(!editable)
        ])
      ]
    })
  }, [contentAttributes, editable])

  return (
    <div
      ref={hostRef}
      // A click in the padding, or below the last line, still lands in the text.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && editable) {
          event.preventDefault()
          viewRef.current?.focus()
        }
      }}
      role='presentation'
      {...stylex.props(
        s.surface,
        s.sourceSurface,
        resizable && s.resizable,
        portextSurfaceSizes[size],
        portextEditorSizes[size]
      )}
    />
  )
}

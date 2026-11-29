import * as stylex from '@stylexjs/stylex'
import type { PortextCalloutTone, PortextStyle } from '../core/schema'
import { prose } from './prose.stylex'

// The prose styles by the names Portable Text uses, for the places that draw prose: the editor's
// decorations (`prose-dom.ts`, which needs ProseMirror), the source view's token marks, and the
// viewer's components (`portext-viewer.component.tsx`, which must not pull ProseMirror in).

type Style = stylex.CompiledStyles | null | undefined | false

const classes = new Map<string, string>()

/**
 * The class of a set of styles, for a library that takes a class and not a style prop (ProseMirror's
 * decorations, CodeMirror's marks). Generated once per `key`: the same key always means the same styles.
 */
export function classOf(key: string, ...styles: Style[]): string {
  let value = classes.get(key)
  if (value === undefined) {
    value = stylex.props(...styles).className ?? ''
    classes.set(key, value)
  }
  return value
}

export const styleStyles = {
  normal: prose.normal,
  h1: prose.h1,
  h2: prose.h2,
  h3: prose.h3,
  h4: prose.h4,
  h5: prose.h5,
  h6: prose.h6,
  blockquote: prose.blockquote
} as const satisfies Record<PortextStyle, stylex.CompiledStyles>

export const alignStyles = {
  start: prose.alignStart,
  center: prose.alignCenter,
  end: prose.alignEnd,
  justify: prose.alignJustify
} as const

export const cellAlignStyles = {
  left: prose.cellStart,
  center: prose.cellCenter,
  right: prose.cellEnd
} as const

/** The look of each callout tone. */
export const calloutToneStyles = {
  note: prose.calloutNote,
  tip: prose.calloutTip,
  important: prose.calloutImportant,
  warning: prose.calloutWarning,
  caution: prose.calloutCaution
} as const satisfies Record<PortextCalloutTone, stylex.CompiledStyles>

export const isTone = (value: unknown): value is PortextCalloutTone =>
  typeof value === 'string' && Object.hasOwn(calloutToneStyles, value)
export const isStyle = (value: unknown): value is PortextStyle =>
  typeof value === 'string' && Object.hasOwn(styleStyles, value)
export const isAlign = (value: unknown): value is keyof typeof alignStyles =>
  typeof value === 'string' && Object.hasOwn(alignStyles, value)
export const isCellAlign = (value: unknown): value is keyof typeof cellAlignStyles =>
  typeof value === 'string' && Object.hasOwn(cellAlignStyles, value)

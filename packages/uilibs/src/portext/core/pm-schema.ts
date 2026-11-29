import { Schema, type MarkSpec, type NodeSpec } from 'prosemirror-model'
import {
  portextCalloutTones,
  portextDecorators,
  portextStyles,
  type PortextDecorator
} from './schema'

// The ProseMirror mirror of the Portable Text schema (`./schema`). One PT block is one top-level
// node (`./convert`); lists are flat (D5), so a list item is a `textblock` with `listItem` and
// `level` attributes, and there is no list node.

/**
 * The ProseMirror mark name of each PT decorator, in one place: a mark name is an identifier
 * (`strike-through` is not a valid one), so it is mapped explicitly.
 */
export const decoratorMarkNames = {
  strong: 'strong',
  em: 'em',
  underline: 'underline',
  'strike-through': 'strike_through',
  code: 'code',
  sub: 'sub',
  sup: 'sup'
} as const satisfies Record<PortextDecorator, string>

// Every attribute is `null` unless a PT value or a command sets it. `key` is the PT `_key`: kept
// through edits, `null` on a node created without one (docToPt stamps it on the way out).
const keyAttr = { key: { default: null } }

const nodes: Record<string, NodeSpec> = {
  doc: { content: 'block+' },
  textblock: {
    group: 'block',
    content: 'inline*',
    attrs: {
      style: { default: portextStyles[0] },
      listItem: { default: null },
      level: { default: null },
      checked: { default: null },
      textAlign: { default: null },
      ...keyAttr
    }
  },
  text: { group: 'inline' },
  // PT keeps a line break as `\n` inside the span text.
  hard_break: { group: 'inline', inline: true, selectable: false },
  // The code is an attribute string, as in PT; the CodeMirror node view (phase 9) edits it.
  code_block: {
    group: 'block',
    atom: true,
    attrs: { language: { default: null }, code: { default: '' }, ...keyAttr }
  },
  image: {
    group: 'block',
    atom: true,
    attrs: {
      src: {},
      alt: { default: null },
      title: { default: null },
      width: { default: null },
      height: { default: null },
      ...keyAttr
    }
  },
  horizontal_rule: { group: 'block', atom: true, attrs: { ...keyAttr } },
  embed: {
    group: 'block',
    atom: true,
    attrs: { url: {}, provider: { default: null }, ...keyAttr }
  },
  // Only text blocks, which may carry list attributes, so a list can live inside a callout.
  callout: {
    group: 'block',
    content: 'textblock+',
    attrs: { tone: { default: portextCalloutTones[0] }, ...keyAttr }
  },
  // Any block the schema does not know: the raw PT object, returned unchanged on save. A `table`
  // is one until phase 5 adds `prosemirror-tables`.
  unknown: { group: 'block', atom: true, attrs: { value: { default: null } } }
}

const marks: Record<string, MarkSpec> = {
  ...Object.fromEntries(
    portextDecorators.map((decorator) => [decoratorMarkNames[decorator], {} satisfies MarkSpec])
  ),
  // Two links with different keys never merge, because marks compare by attributes (`key` is one).
  // `excludes: ''` lets one text carry several links, as PT annotations allow: a command that
  // sets a link on a range removes the old one first. A link does not grow when typing at its end.
  link: {
    inclusive: false,
    excludes: '',
    attrs: {
      href: {},
      title: { default: null },
      blank: { default: null },
      key: { default: null }
    }
  },
  // Span identity. A PM text node cannot carry the PT span `_key`, and two adjacent PT spans with
  // the same marks would merge into one text node, so each text and `hard_break` carries this
  // mark with the key of the span it came from. The default exclusion (one per type) keeps it single.
  span: { attrs: { key: { default: null } } }
}

export const portextPmSchema = new Schema({ nodes, marks })

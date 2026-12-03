import {
  Schema,
  type Attrs,
  type DOMOutputSpec,
  type MarkSpec,
  type MarkType,
  type Node,
  type NodeSpec,
  type TagParseRule
} from 'prosemirror-model'
import { tableNodes } from 'prosemirror-tables'
import { isHttpUrl, isSafeImageSrc, isSafeLinkHref } from './safe-url'
import {
  portextCalloutTones,
  portextDecorators,
  portextLists,
  portextSnippetModes,
  portextStyles,
  portextTextAligns,
  type PortextDecorator
} from './schema'
import { isTableAlign } from './table-shape'

// The ProseMirror mirror of the Portable Text schema (`./schema`). One PT block is one top-level
// node (`./convert`); lists are flat, so a list item is a `textblock` with `listItem` and
// `level` attributes, and there is no list node.

/**
 * The ProseMirror mark name of each PT decorator, in one place: a mark name is an identifier
 * (`strike-through` is not a valid one), so it is mapped explicitly. Since v0.3.0.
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

// ── DOM ──────────────────────────────────────────────────────────────────────────────────────
//
// What an `EditorView` renders and parses: plain semantic elements, the attributes as `data-*`,
// and no inline style but one custom property, `--portext-level` (the indent of a list item, a
// hook for `react/prose.stylex.ts`). A `key` is identity, not content, so it is never rendered: a
// block, row, cell, span, link, or mention parsed back from the DOM (a paste, a drop) arrives
// without one and `./plugins/keys` stamps it. Atom nodes render a placeholder that the
// editor's node views replace.

const styleTags = {
  normal: 'p',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  blockquote: 'blockquote'
} as const satisfies Record<(typeof portextStyles)[number], string>

const listKinds = new Set<string>(portextLists)
const textAligns = new Set<string>(portextTextAligns)
const calloutTones = new Set<string>(portextCalloutTones)
const snippetModes = new Set<string>(portextSnippetModes)

/** The attributes of `fields` that are set, as strings (`''` and `0` are set). */
const dataAttrs = (fields: Record<string, string | number | boolean | null | undefined>) =>
  Object.fromEntries(
    Object.entries(fields)
      .filter(([, value]) => value != null)
      .map(([name, value]) => [name, String(value)])
  )

const toInteger = (value: string | null) => {
  const parsed = value === null ? Number.NaN : Number(value)
  return Number.isInteger(parsed) ? parsed : null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function textblockToDOM(node: Node): DOMOutputSpec {
  const { style, listItem, level, checked, textAlign } = node.attrs
  const isListItem = typeof listItem === 'string'
  return [
    styleTags[portextStyles.find((name) => name === style) ?? 'normal'],
    {
      ...dataAttrs({
        'data-list-item': listItem,
        'data-level': isListItem ? (level ?? 1) : null,
        'data-checked': isListItem && listItem === 'task' ? checked === true : null,
        'data-text-align': textAlign
      }),
      ...(isListItem ? { style: `--portext-level: ${level ?? 1}` } : null)
    },
    0
  ]
}

/** The list, alignment, and checked attributes of a block element; `style` comes from its tag. */
function readTextblockAttrs(dom: HTMLElement): Attrs {
  const listItem = dom.getAttribute('data-list-item')
  const textAlign = dom.getAttribute('data-text-align')
  const isListItem = listItem !== null && listKinds.has(listItem)
  return {
    listItem: isListItem ? listItem : null,
    level: isListItem ? Math.max(toInteger(dom.getAttribute('data-level')) ?? 1, 1) : null,
    checked: isListItem && listItem === 'task' ? dom.getAttribute('data-checked') === 'true' : null,
    textAlign: textAlign !== null && textAligns.has(textAlign) ? textAlign : null
  }
}

const textblockParseRules: TagParseRule[] = portextStyles.map((style) => ({
  tag: styleTags[style],
  getAttrs: (dom) => ({ style, ...readTextblockAttrs(dom) })
}))

/** The `language-xxx` class of a `<pre><code>` that came from another editor, if there is one. */
const languageOfClass = (dom: HTMLElement) =>
  /(?:^|\s)language-(\S+)/.exec(dom.querySelector('code')?.className ?? '')?.[1] ?? null

// Every attribute is `null` unless a PT value or a command sets it. `key` is the PT `_key`: kept
// through edits, `null` on a node created without one (`./plugins/keys` stamps one).
const keyAttr = { key: { default: null } }

// ── Tables ───────────────────────────────────────────────────────────────────────────────────
//
// `table > table_row > (table_cell | table_header)`, from `prosemirror-tables`, with the PT shape
// laid over it:
// - the table and each row and cell carry the PT `_key` as `key`;
// - a column's alignment is the `align` attribute of its cells (`left`, `center`, `right`, or
//   `null`), so a column added or removed takes its alignment with it;
// - a cell holds text blocks, so a list can live in a cell, as in a callout;
// - PT has no merged cells: `colspan` and `rowspan` stay because the library reads them
//   everywhere, but they are fixed at 1;
// - a column's width is the `colwidth` of its cells, `[pixels]` as `columnResizing` writes it
//   or `null` for a column that takes its share; `ptToDoc` sets it on every cell of the column and
//   `docToPt` reads it off the first row. A pasted cell never brings one (see `cellSpec`).

const unitSpan = {
  default: 1,
  validate: (value: unknown) => {
    if (value !== 1) throw new RangeError('portext: a table cell cannot span rows or columns')
  }
}

/** The alignment of a pasted cell: ours, HTML's `align` (GitHub), or `text-align` (Word, Docs). */
function readCellAlign(dom: HTMLElement) {
  const value = dom.getAttribute('data-align') ?? dom.getAttribute('align') ?? dom.style.textAlign
  const align = value.toLowerCase()
  return isTableAlign(align) ? align : null
}

const tableSpecs = tableNodes({
  tableGroup: 'block',
  cellContent: 'textblock+',
  cellAttributes: { align: { default: null }, key: { default: null } }
})

const cellSpec = (spec: NodeSpec, tag: 'td' | 'th'): NodeSpec => ({
  ...spec,
  attrs: { ...spec.attrs, colspan: unitSpan, rowspan: unitSpan },
  // `colspan` and `colwidth` of a pasted cell are not read: the cell is one cell, as PT has it,
  // and a width belongs to the table it was set in, not to the page it was copied from.
  parseDOM: [{ tag, getAttrs: (dom) => ({ align: readCellAlign(dom) }) }],
  toDOM: ({ attrs }) => [
    tag,
    { ...(tag === 'th' ? { scope: 'col' } : null), ...dataAttrs({ 'data-align': attrs.align }) },
    0
  ]
})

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
    },
    toDOM: textblockToDOM,
    parseDOM: textblockParseRules
  },
  text: { group: 'inline' },
  // An inline atom; the React layer draws it as a chip. `leafText` is what a text range of
  // the document reads (stats, the trigger scan): `@label`, as markdown writes it.
  mention: {
    group: 'inline',
    inline: true,
    atom: true,
    attrs: { id: {}, label: {}, kind: { default: null }, ...keyAttr },
    leafText: (node) => `@${node.attrs.label}`,
    toDOM: ({ attrs }) => [
      'span',
      dataAttrs({
        'data-mention-id': attrs.id,
        'data-mention-label': attrs.label,
        'data-mention-kind': attrs.kind
      }),
      `@${attrs.label}`
    ],
    parseDOM: [
      {
        tag: 'span[data-mention-id]',
        getAttrs: (dom) => {
          const id = dom.getAttribute('data-mention-id')
          const label = dom.getAttribute('data-mention-label')
          if (!id || !label) return false
          return { id, label, kind: dom.getAttribute('data-mention-kind') }
        }
      }
    ]
  },
  // PT keeps a line break as `\n` inside the span text.
  hard_break: {
    group: 'inline',
    inline: true,
    selectable: false,
    toDOM: () => ['br'],
    parseDOM: [{ tag: 'br' }]
  },
  // The code is an attribute string, as in PT; the CodeMirror node view edits it.
  code_block: {
    group: 'block',
    atom: true,
    attrs: { language: { default: null }, code: { default: '' }, ...keyAttr },
    toDOM: (node) => [
      'pre',
      dataAttrs({ 'data-language': node.attrs.language }),
      ['code', node.attrs.code]
    ],
    parseDOM: [
      {
        tag: 'pre',
        getAttrs: (dom) => ({
          language: dom.getAttribute('data-language') || languageOfClass(dom),
          code: dom.textContent
        })
      }
    ]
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
    },
    toDOM: ({ attrs }) => [
      'div',
      dataAttrs({
        'data-portext': 'image',
        'data-src': attrs.src,
        'data-alt': attrs.alt,
        'data-title': attrs.title,
        'data-width': attrs.width,
        'data-height': attrs.height
      })
    ],
    parseDOM: [
      {
        tag: 'div[data-portext="image"]',
        getAttrs: (dom) => {
          const src = dom.getAttribute('data-src')
          if (src === null || !isSafeImageSrc(src)) return false
          return {
            src,
            alt: dom.getAttribute('data-alt'),
            title: dom.getAttribute('data-title'),
            width: toInteger(dom.getAttribute('data-width')),
            height: toInteger(dom.getAttribute('data-height'))
          }
        }
      }
    ]
  },
  horizontal_rule: {
    group: 'block',
    atom: true,
    attrs: { ...keyAttr },
    toDOM: () => ['hr'],
    parseDOM: [{ tag: 'hr' }]
  },
  embed: {
    group: 'block',
    atom: true,
    attrs: { url: {}, provider: { default: null }, ...keyAttr },
    toDOM: ({ attrs }) => [
      'div',
      dataAttrs({
        'data-portext': 'embed',
        'data-url': attrs.url,
        'data-provider': attrs.provider
      })
    ],
    parseDOM: [
      {
        tag: 'div[data-portext="embed"]',
        getAttrs: (dom) => {
          const url = dom.getAttribute('data-url')
          if (url === null || !isHttpUrl(url)) return false
          return { url, provider: dom.getAttribute('data-provider') }
        }
      }
    ]
  },
  // HTML, CSS, and JavaScript as attribute strings, as PT has them. The DOM holds them as
  // `data-*` text only, never as markup, so nothing in it can run; the snippet node view replaces it with one
  // that shows the preview in a sandboxed frame or through `./sanitize`.
  snippet: {
    group: 'block',
    atom: true,
    attrs: {
      html: { default: '' },
      css: { default: '' },
      js: { default: '' },
      mode: { default: portextSnippetModes[0] },
      ...keyAttr
    },
    toDOM: ({ attrs }) => [
      'div',
      dataAttrs({
        'data-portext': 'snippet',
        'data-html': attrs.html,
        'data-css': attrs.css,
        'data-js': attrs.js,
        'data-mode': attrs.mode
      })
    ],
    parseDOM: [
      {
        tag: 'div[data-portext="snippet"]',
        getAttrs: (dom) => {
          const mode = dom.getAttribute('data-mode')
          return {
            html: dom.getAttribute('data-html') ?? '',
            css: dom.getAttribute('data-css') ?? '',
            js: dom.getAttribute('data-js') ?? '',
            mode: mode !== null && snippetModes.has(mode) ? mode : portextSnippetModes[0]
          }
        }
      }
    ]
  },
  // Only text blocks, which may carry list attributes, so a list can live inside a callout.
  callout: {
    group: 'block',
    content: 'textblock+',
    attrs: { tone: { default: portextCalloutTones[0] }, ...keyAttr },
    toDOM: (node) => [
      'div',
      dataAttrs({ 'data-portext': 'callout', 'data-tone': node.attrs.tone }),
      0
    ],
    parseDOM: [
      {
        tag: 'div[data-portext="callout"]',
        getAttrs: (dom) => {
          const tone = dom.getAttribute('data-tone')
          return { tone: tone !== null && calloutTones.has(tone) ? tone : portextCalloutTones[0] }
        }
      }
    ]
  },
  table: { ...tableSpecs.table, attrs: { ...keyAttr } },
  table_row: { ...tableSpecs.table_row, attrs: { ...keyAttr } },
  table_cell: cellSpec(tableSpecs.table_cell, 'td'),
  table_header: cellSpec(tableSpecs.table_header, 'th'),
  // Any block the schema does not know: the raw PT object, returned unchanged on save. A `table`
  // that is not well formed (`./convert`) is one too. Its DOM carries the object as JSON, so a
  // copy inside the editor keeps it.
  unknown: {
    group: 'block',
    atom: true,
    attrs: { value: { default: null } },
    toDOM: (node) => [
      'div',
      dataAttrs({ 'data-portext': 'unknown', 'data-value': JSON.stringify(node.attrs.value) })
    ],
    parseDOM: [
      {
        tag: 'div[data-portext="unknown"]',
        getAttrs: (dom) => {
          try {
            const value: unknown = JSON.parse(dom.getAttribute('data-value') ?? '')
            return isRecord(value) ? { value } : false
          } catch {
            return false
          }
        }
      }
    ]
  }
}

// Pasted HTML from another editor marks bold and italic with `<b>`/`<i>` or a wrapper that says
// `font-weight: normal`; the wrapper is not formatting.
const notNormal = (property: 'fontWeight' | 'fontStyle') => (dom: HTMLElement) =>
  dom.style[property] === 'normal' ? false : null

const decoratorMarks: Record<PortextDecorator, MarkSpec> = {
  strong: {
    toDOM: () => ['strong', 0],
    parseDOM: [{ tag: 'strong' }, { tag: 'b', getAttrs: notNormal('fontWeight') }]
  },
  em: {
    toDOM: () => ['em', 0],
    parseDOM: [{ tag: 'em' }, { tag: 'i', getAttrs: notNormal('fontStyle') }]
  },
  underline: { toDOM: () => ['u', 0], parseDOM: [{ tag: 'u' }] },
  'strike-through': {
    toDOM: () => ['s', 0],
    parseDOM: [{ tag: 's' }, { tag: 'del' }, { tag: 'strike' }]
  },
  // `code: true` is what input rules and commands read to leave inline code alone.
  code: { code: true, toDOM: () => ['code', 0], parseDOM: [{ tag: 'code' }] },
  sub: { toDOM: () => ['sub', 0], parseDOM: [{ tag: 'sub' }] },
  sup: { toDOM: () => ['sup', 0], parseDOM: [{ tag: 'sup' }] }
}

const marks: Record<string, MarkSpec> = {
  ...Object.fromEntries(
    portextDecorators.map((decorator) => [decoratorMarkNames[decorator], decoratorMarks[decorator]])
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
    },
    // The only place a `href` reaches the DOM: a protocol that could run code renders as a plain
    // span, so even a document that holds a `javascript:` link (ProseMirror does not filter what
    // `ptToDoc` hands it) never gets an anchor that executes.
    toDOM: (mark) => {
      const { href, title, blank } = mark.attrs
      if (typeof href !== 'string' || !isSafeLinkHref(href)) {
        return ['span', { 'data-portext': 'unsafe-link' }, 0]
      }
      return [
        'a',
        {
          href,
          title,
          ...(blank === true ? { target: '_blank', rel: 'noopener noreferrer' } : null)
        },
        0
      ]
    },
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (dom) => {
          const href = dom.getAttribute('href')
          if (href === null || !isSafeLinkHref(href)) return false
          return {
            href,
            title: dom.getAttribute('title') || null,
            blank: dom.getAttribute('target') === '_blank' ? true : null
          }
        }
      }
    ]
  },
  // Span identity. A PM text node cannot carry the PT span `_key`, and two adjacent PT spans with
  // the same marks would merge into one text node, so each text and `hard_break` carries this
  // mark with the key of the span it came from. The default exclusion (one per type) keeps it
  // single. It has no `parseDOM`: a key is identity, so DOM content never brings one.
  span: { attrs: { key: { default: null } }, toDOM: () => ['span', 0] }
}

/** Since v0.3.0. */
export const portextPmSchema = new Schema({ nodes, marks })

/** The mark type of a PT decorator, or of the `link` annotation. Since v0.3.0. */
export function markTypeOf(schema: Schema, name: PortextDecorator | 'link'): MarkType {
  const type = schema.marks[name === 'link' ? 'link' : decoratorMarkNames[name]]
  if (!type) throw new Error(`portext: the schema has no mark for ${name}`)
  return type
}

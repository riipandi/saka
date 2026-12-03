import { highlightTree, tagHighlighter, tags as t, type Tag } from '@lezer/highlight'

// Syntax highlighting as data: a Lezer syntax tree in, a list of ranges with the
// kinds of token they hold out. Nothing here knows a color or a class: the viewer draws the ranges
// as spans (`react/portext-viewer.component.tsx`) and the source view as CodeMirror decorations
// (`react/source-view.tsx`), both with the same StyleX styles for each kind (`prose.stylex.ts`).
// The parsers come from the caller, so core carries no language and the editor can add any language of
// `@codemirror/language-data` without touching this file.

/** What a range of code is, from the Lezer tags the grammar gave it. Since v0.3.0. */
export const portextTokenKinds = [
  'keyword',
  'string',
  'constant',
  'comment',
  'type',
  'operator',
  'punctuation',
  'meta',
  'heading',
  'emphasis',
  'strong',
  'strikethrough',
  'link',
  'quote',
  'monospace',
  'invalid'
] as const

/** Since v0.3.0. */
export type PortextTokenKind = (typeof portextTokenKinds)[number]

const kindTags: ReadonlyArray<readonly [PortextTokenKind, readonly Tag[]]> = [
  ['keyword', [t.keyword]],
  ['string', [t.string, t.regexp, t.escape]],
  ['constant', [t.number, t.bool, t.null, t.atom]],
  ['comment', [t.comment]],
  ['type', [t.typeName, t.className, t.namespace]],
  ['operator', [t.operator]],
  ['punctuation', [t.punctuation]],
  // Markdown's own marks (`#`, `*`, `>`, the code fence) are `processingInstruction`, a `meta`.
  ['meta', [t.meta]],
  ['heading', [t.heading]],
  ['emphasis', [t.emphasis]],
  ['strong', [t.strong]],
  ['strikethrough', [t.strikethrough]],
  ['link', [t.link, t.url]],
  ['quote', [t.quote]],
  ['monospace', [t.monospace]],
  ['invalid', [t.invalid]]
]

// The class of a range is its kind's name; ranges nested in each other (a `meta` mark inside a
// `heading`) arrive as a space-separated list, outer first, which `kindsOf` splits again.
const highlighter = tagHighlighter(
  kindTags.flatMap(([kind, tags]) => tags.map((tag) => ({ tag, class: kind })))
)

const isKind = (name: string): name is PortextTokenKind =>
  (portextTokenKinds as readonly string[]).includes(name)

const kindsOf = (classes: string) => [...new Set(classes.split(' ').filter(isKind))]

/** A Lezer syntax tree, as `highlightTree` takes it. */
export type PortextSyntaxTree = Parameters<typeof highlightTree>[0]

/**
 * A parser that gives a syntax tree for a text, as every `@lezer/*` and `@codemirror/lang-*` parser does.
 * Since v0.3.0.
 */
export interface PortextCodeParser {
  parse: (input: string) => PortextSyntaxTree
}

/**
 * Calls `put` for each range of `tree` (between `from` and `to`, which default to all of it) that
 * has a kind, in document order and without overlap. A range with several kinds lists the outer
 * kind first: the innermost one is the last.
 */
export function highlightRanges(
  tree: PortextSyntaxTree,
  put: (from: number, to: number, kinds: PortextTokenKind[]) => void,
  from?: number,
  to?: number
) {
  highlightTree(
    tree,
    highlighter,
    (start, end, classes) => {
      const kinds = kindsOf(classes)
      if (kinds.length > 0) put(start, end, kinds)
    },
    from,
    to
  )
}

/** Since v0.3.0. */
export interface PortextCodeToken {
  text: string
  /** Empty for text that is not highlighted. */
  kinds: PortextTokenKind[]
}

/** Code longer than this is not parsed: a viewer should not stall on one huge block. */
const maxHighlightLength = 50_000

/**
 * The tokens of `code`, which join back to exactly `code`. With no `parser` (a language nobody has
 * a grammar for yet) or a text over the length limit, the whole text is one plain token.
 * Since v0.3.0.
 */
export function highlightCode(code: string, parser?: PortextCodeParser): PortextCodeToken[] {
  if (!parser || code.length === 0 || code.length > maxHighlightLength) {
    return code === '' ? [] : [{ text: code, kinds: [] }]
  }
  const tokens: PortextCodeToken[] = []
  let position = 0
  const plain = (to: number) => {
    if (to > position) tokens.push({ text: code.slice(position, to), kinds: [] })
  }
  highlightRanges(parser.parse(code), (from, to, kinds) => {
    plain(from)
    tokens.push({ text: code.slice(from, to), kinds })
    position = to
  })
  plain(code.length)
  return tokens
}

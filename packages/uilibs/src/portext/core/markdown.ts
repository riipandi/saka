/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import {
  applyMarkdownEdit as applyEdit,
  markdownToPortableText,
  portableTextToMarkdown,
  type Degradation,
  type SerializeDegradation
} from '@portabletext/markdown'
import type { EditorState } from 'prosemirror-state'
import { docToPt, ptToDoc } from './convert'
import { matchEmbed } from './embed'
import { createKey, type PortextKeyOptions } from './keys'
import { canonicalLanguage } from './languages'
import { portextSchema } from './schema'
import type { PortextValue } from './types'

// Markdown is a view of the Portable Text value: `@portabletext/markdown` converts between
// the two, and `convert.ts` takes PT to ProseMirror, so there is one path for the source view,
// markdown paste, preview, and export. This file only fits that package to our schema:
//
// - Names and field shapes already match its defaults, so the only custom piece is `embed`: a
//   markdown paragraph that is nothing but an allowlisted URL becomes an `embed` block, and an
//   `embed` exports as that bare URL. The package has no matcher for a paragraph, so the paragraph
//   is turned into an `embed` after parsing (`finish`), and for `applyMarkdownEdit` an `embed` of
//   the stored value is turned into such a paragraph first (`embedToParagraph`): without that, the
//   stored value's own serialize-and-parse round trip changes a block's type, the package skips key
//   matching, and every `_key` of the document is lost.
// - `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, and `> [!CAUTION]` are the package's
//   `callout` with `tone` in lower case, as in `portextCalloutTones`. Its content blocks come back
//   with `style: 'blockquote'` (they are the lines of a quote); `finish` sets them to `normal`,
//   the style the exporter writes them with.
// - A `mention` exports as `@label` plain text and reports `mention-to-text`: markdown has no id.
//   Import never makes one, because `@name` text carries no id.
// - A `snippet` is an object the package does not know by name, so it takes the package's own
//   carrier fence, ```json:object, which `markdownToPortableText` reads back into the same object
//   (checked against the installed 2.10.1: fields with backticks, fences, and newlines survive, and
//   `applyMarkdownEdit` keeps its key). No fallback is needed.
//   For `applyMarkdownEdit`, a stored block that holds a mention is first given to the package
//   with each mention written as the text it exports as (`mentionsToText`), for the same reason
//   as the embed: its own serialize-and-parse round trip would otherwise change the block, and
//   the package would drop every `_key` of the document. A block the edit left alone is put back
//   as stored (`restoreMentions`), mentions included.
// - A code block's `language` is a canonical identifier: a fence name is resolved on import
//   (`withCanonicalLanguages`). A stored block keeps the language it has, in whatever spelling,
//   when the fence says the same language, so opening the source view rewrites nothing.
// - Everything the package returns goes through `docToPt(ptToDoc(…))` (`finish`), so a value from
//   markdown is already in the canonical form of `convert.ts`, a `table` included (header rows,
//   alignment, keys on rows and cells).

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const stringOf = (value: unknown) => (typeof value === 'string' ? value : '')

// ── Degradations ─────────────────────────────────────────────────────────────────────────────

/**
 * What a markdown import could not keep; the package's own report, passed through.
 * Since v0.3.0.
 */
export type PortextMarkdownParseDegradation = Degradation

/** What `toMarkdown` could not express. Match on `type`; `message` can change. Since v0.3.0. */
export interface PortextMarkdownDegradation {
  /**
   * - `text-align-dropped`: a block has `textAlign`, which markdown cannot hold.
   * - `decorator-dropped`: a decorator with no markdown form (`sub`, `sup`); the text stays.
   * - `link-target-dropped`: a link has `blank`, which markdown cannot hold.
   * - `image-size-dropped`: an image has `width` or `height`, which markdown cannot hold.
   * - `table-width-dropped`: a table has `columnWidths`, which markdown cannot hold; the cells stay.
   * - `mention-to-text`: a mention is written as `@label` text; its `id` and `kind` are lost.
   * - `code-spans-merged`: two `code` spans that touch are written as one; the text stays.
   * - `annotation-dropped`, `style-fallback`, `list-item-fallback`: the package's own reports; none
   *   occurs with `portextSchema`, but a value from outside could carry such a mark or style.
   *
   * An `embed` is not a degradation: its URL is all it holds, and it comes back as an `embed`.
   */
  type:
    | SerializeDegradation['type']
    | 'text-align-dropped'
    | 'link-target-dropped'
    | 'image-size-dropped'
    | 'table-width-dropped'
    | 'mention-to-text'
  message: string
  /** The text or URL concerned, cut to 40 characters. */
  snippet?: string
  /** The `_key` of the top-level block concerned. */
  key?: string
}

const snippetOf = (text: string) => (text.length > 40 ? `${text.slice(0, 39)}…` : text)

function textOf(block: Json) {
  const children = Array.isArray(block.children) ? block.children : []
  return children.map((child) => (isRecord(child) ? stringOf(child.text) : '')).join('')
}

/** The losses of `value` the package does not report: fields markdown has no syntax for. */
function reportFieldLosses(
  node: unknown,
  key: string | undefined,
  report: (degradation: PortextMarkdownDegradation) => void
) {
  if (Array.isArray(node)) {
    for (const child of node) reportFieldLosses(child, key, report)
    return
  }
  if (!isRecord(node)) return
  const blockKey = key ?? (typeof node._key === 'string' ? node._key : undefined)
  if (node._type === 'block' && typeof node.textAlign === 'string') {
    report({
      type: 'text-align-dropped',
      message: `Dropped \`textAlign: ${node.textAlign}\`, kept the text: markdown has no alignment`,
      snippet: snippetOf(textOf(node)),
      key: blockKey
    })
  }
  if (
    node._type === 'image' &&
    (typeof node.width === 'number' || typeof node.height === 'number')
  ) {
    report({
      type: 'image-size-dropped',
      message: 'Dropped the image width and height: markdown has no image size',
      snippet: snippetOf(stringOf(node.alt) || stringOf(node.src)),
      key: blockKey
    })
  }
  if (node._type === 'table' && Array.isArray(node.columnWidths)) {
    report({
      type: 'table-width-dropped',
      message: 'Dropped the column widths, kept the cells: markdown has no column width',
      key: blockKey
    })
  }
  if (node._type === 'mention') {
    report({
      type: 'mention-to-text',
      message: 'Wrote the mention as plain `@label` text: markdown has no mention id',
      snippet: snippetOf(stringOf(node.label)),
      key: blockKey
    })
  }
  for (const def of Array.isArray(node.markDefs) ? node.markDefs : []) {
    if (isRecord(def) && def._type === 'link' && def.blank === true) {
      report({
        type: 'link-target-dropped',
        message: 'Dropped the link `blank` setting: markdown cannot open a link in a new tab',
        snippet: snippetOf(stringOf(def.href)),
        key: blockKey
      })
    }
  }
  for (const child of Object.values(node)) reportFieldLosses(child, blockKey, report)
}

// ── Serializing ──────────────────────────────────────────────────────────────────────────────

const edgeSpace = /^(\s*)([\s\S]*?)(\s*)$/

/**
 * `spans` where the whitespace at either end of a marked span is its own unmarked span: CommonMark
 * does not close emphasis after a space, so `**Langdon **ran` would read back as literal asterisks.
 */
function spansWithoutEdgeSpace(spans: readonly unknown[]): unknown[] {
  return spans.flatMap((span) => {
    if (!isRecord(span) || span._type !== 'span' || !Array.isArray(span.marks)) return [span]
    if (span.marks.length === 0 || typeof span.text !== 'string') return [span]
    const [, lead = '', body = '', trail = ''] = edgeSpace.exec(span.text) ?? []
    if (!lead && !trail) return [span]
    const plain = (suffix: string, text: string) => ({
      _type: 'span',
      _key: `${stringOf(span._key)}${suffix}`,
      text,
      marks: []
    })
    if (!body) return [plain('w', span.text)]
    return [
      ...(lead ? [plain('l', lead)] : []),
      { ...span, text: body },
      ...(trail ? [plain('t', trail)] : [])
    ]
  })
}

const copyWithoutEdgeSpace = (node: unknown): unknown => {
  if (Array.isArray(node)) return spansWithoutEdgeSpace(node.map(copyWithoutEdgeSpace))
  if (!isRecord(node)) return node
  return Object.fromEntries(
    Object.entries(node).map(([name, field]) => [name, copyWithoutEdgeSpace(field)])
  )
}

/** A deep copy of `node` with `spansWithoutEdgeSpace` applied to every list of children. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the copy keeps the shape of `node`
const unmarkEdgeSpace = <T>(node: T): T => copyWithoutEdgeSpace(node) as T

const keyOfPath = (path: SerializeDegradation['path']) => {
  const first = path[0]
  return typeof first === 'object' ? first._key : undefined
}

// The same options go to `toMarkdown` and `applyMarkdownEdit`: the package aligns an edit against a
// serialization of the stored value, which must be the one that produced the edited markdown.
const serializeOptions = {
  types: {
    // A bare URL, so it reads back as an `embed` (see the header). Without a string `url` the
    // object has nothing to write: it takes the package's carrier fence for any unknown object.
    embed: ({ value }: { value: Json }) =>
      typeof value.url === 'string'
        ? value.url
        : `\`\`\`json:object\n${JSON.stringify(value, null, 2)}\n\`\`\``,
    // Inline, so there is no markup: the label as text (reported by `reportFieldLosses`).
    mention: ({ value }: { value: Json }) => `@${stringOf(value.label)}`
  }
}

// No `keyGenerator` here: `portableTextToMarkdown` has no such option and serializing makes no node.
/** Since v0.3.0. */
export interface ToMarkdownOptions {
  /** Called once per thing markdown cannot hold, in the order the value holds them. */
  onDegradation?: (degradation: PortextMarkdownDegradation) => void
}

/**
 * The markdown of a PT value. Only what markdown can hold is written; the rest is reported.
 * Since v0.3.0.
 */
export function toMarkdown(value: PortextValue, options: ToMarkdownOptions = {}): string {
  const { onDegradation } = options
  const markdown = portableTextToMarkdown(unmarkEdgeSpace(value), {
    schema: portextSchema,
    ...serializeOptions,
    ...(onDegradation && {
      onDegradation: ({ degradations }) => {
        for (const { type, message, snippet, path } of degradations) {
          onDegradation({ type, message, snippet, key: keyOfPath(path) })
        }
      }
    })
  })
  if (onDegradation) reportFieldLosses(value, undefined, onDegradation)
  return markdown
}

/**
 * The markdown of what the selection holds: the selected text with its marks, or the blocks it
 * spans. An empty selection gives an empty string. Since v0.6.0.
 */
export function selectionToMarkdown(state: EditorState): string {
  const { selection, schema } = state
  if (selection.empty) return ''
  const doc = schema.topNodeType.create(null, selection.content().content)
  return toMarkdown(docToPt(doc)).trimEnd()
}

// ── Parsing ──────────────────────────────────────────────────────────────────────────────────

/** Since v0.3.0. */
export interface FromMarkdownOptions extends PortextKeyOptions {
  /** Called once per construct the schema could not keep, in the order the package finds them. */
  onDegradation?: (degradation: PortextMarkdownParseDegradation) => void
}

const parseOptions = ({ onDegradation, keyGenerator }: FromMarkdownOptions) => ({
  keyGenerator: () => createKey({ keyGenerator }),
  ...(onDegradation && {
    onDegradation: ({ degradations }: { degradations: Degradation[] }) => {
      for (const degradation of degradations) onDegradation(degradation)
    }
  })
})

/** The href of a block that is one link whose text is that URL (a bare URL in markdown), else null. */
function loneLinkHref(block: Json): string | null {
  const { style, children, markDefs } = block
  if (block._type !== 'block' || block.listItem !== undefined) return null
  if (style !== undefined && style !== 'normal') return null
  if (!Array.isArray(children) || children.length !== 1 || !Array.isArray(markDefs)) return null
  const [child] = children
  if (!isRecord(child) || !Array.isArray(child.marks) || child.marks.length !== 1) return null
  const [markKey] = child.marks
  const def = markDefs.find((candidate) => isRecord(candidate) && candidate._key === markKey)
  if (!isRecord(def) || def._type !== 'link' || typeof def.href !== 'string') return null
  return def.href === child.text && !def.title ? def.href : null
}

/** A top-level block as the package hands it to us, in the shape the PT value should have. */
function finishBlock(block: unknown): unknown {
  if (!isRecord(block)) return block
  if (block._type === 'callout' && Array.isArray(block.content)) {
    return {
      ...block,
      content: block.content.map((child) =>
        isRecord(child) && child.style === 'blockquote' ? { ...child, style: 'normal' } : child
      )
    }
  }
  const href = loneLinkHref(block)
  const embed = href && matchEmbed(href)
  return embed
    ? { _type: 'embed', _key: block._key, url: embed.url, provider: embed.provider }
    : block
}

/** `blocks` in the canonical form of `convert.ts`. */
const finish = (blocks: readonly unknown[], options: PortextKeyOptions): PortextValue =>
  docToPt(ptToDoc(blocks.map(finishBlock), undefined, options), options)

interface StoredBlock {
  _type: string
  _key: string
  [field: string]: unknown
}

/**
 * A deep copy of `node` where each mention is the plain span it exports as (`@label`), and the
 * spans that touch and carry the same marks are one span, as the parser reads the text back.
 */
function mentionsToText(node: unknown): unknown {
  if (Array.isArray(node)) {
    const items = node.map(mentionsToText)
    if (!node.some((item) => isRecord(item) && item._type === 'mention')) return items
    const joined: unknown[] = []
    for (const item of items) {
      const last = joined.at(-1)
      if (
        isRecord(item) &&
        isRecord(last) &&
        item._type === 'span' &&
        last._type === 'span' &&
        JSON.stringify(item.marks ?? []) === JSON.stringify(last.marks ?? [])
      ) {
        joined[joined.length - 1] = { ...last, text: stringOf(last.text) + stringOf(item.text) }
      } else {
        joined.push(item)
      }
    }
    return joined
  }
  if (!isRecord(node)) return node
  if (node._type === 'mention') {
    return { _type: 'span', _key: node._key, text: `@${stringOf(node.label)}`, marks: [] }
  }
  return Object.fromEntries(
    Object.entries(node).map(([name, field]) => [name, mentionsToText(field)])
  )
}

const sameJson = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((item, i) => sameJson(item, b[i]))
  }
  if (isRecord(a) && isRecord(b)) {
    const names = Object.keys(a)
    return (
      names.length === Object.keys(b).length && names.every((name) => sameJson(a[name], b[name]))
    )
  }
  return a === b
}

/**
 * `edited`, the package's result for a value whose mentions were written as text, with each block
 * the edit left alone (it equals its text form) put back as stored.
 */
function restoreMentions(
  edited: readonly unknown[],
  stored: ReadonlyMap<string, { original: StoredBlock; asText: unknown }>
): unknown[] {
  return edited.map((block) => {
    const before = isRecord(block) ? stored.get(stringOf(block._key)) : undefined
    return before && sameJson(block, before.asText) ? before.original : block
  })
}

/**
 * `blocks` with each fence name resolved to its canonical identifier. `stored` are the blocks the
 * edit started from: one with the same key and the same language in any spelling keeps its own.
 */
function withCanonicalLanguages(
  blocks: readonly unknown[],
  stored: readonly StoredBlock[] = []
): unknown[] {
  return blocks.map((block) => {
    if (!isRecord(block) || block._type !== 'code' || typeof block.language !== 'string') {
      return block
    }
    const { language } = block
    const before = stored.find((candidate) => candidate._key === block._key)
    const own = before?._type === 'code' ? before.language : undefined
    return typeof own === 'string' && canonicalLanguage(own) === canonicalLanguage(language)
      ? { ...block, language: own }
      : { ...block, language: canonicalLanguage(language) }
  })
}

/** The inverse of `finishBlock` for an `embed`: the paragraph that markdown reads as one. */
function embedToParagraph(block: StoredBlock, options: PortextKeyOptions): StoredBlock {
  if (block._type !== 'embed' || typeof block.url !== 'string') return block
  const markKey = createKey(options)
  return {
    _type: 'block',
    _key: block._key,
    style: 'normal',
    markDefs: [{ _type: 'link', _key: markKey, href: block.url }],
    children: [{ _type: 'span', _key: createKey(options), text: block.url, marks: [markKey] }]
  }
}

/**
 * The PT value of a markdown text (GFM), in canonical form, with fresh `_key`s. Whatever the schema
 * cannot keep is reported through `onDegradation` and degrades to text. Since v0.3.0.
 */
export function fromMarkdown(markdown: string, options: FromMarkdownOptions = {}): PortextValue {
  return finish(
    withCanonicalLanguages(
      markdownToPortableText(markdown, { schema: portextSchema, ...parseOptions(options) })
    ),
    options
  )
}

/**
 * The PT value of `editedMarkdown`, where the blocks of `stored` that the edit left alone keep
 * their `_key`s: `editedMarkdown` is the `toMarkdown` of `stored` after the user changed it. A
 * rewritten paragraph keeps its block key, a split keeps it on the first part, and a merge on the
 * first source block. Since v0.3.0.
 */
export function applyMarkdownEdit(
  stored: PortextValue,
  editedMarkdown: string,
  options: FromMarkdownOptions = {}
): PortextValue {
  const blocks: StoredBlock[] = stored.map((block) => embedToParagraph({ ...block }, options))
  const withMentions = new Map<string, { original: StoredBlock; asText: unknown }>()
  const asText = blocks.map((block): StoredBlock => {
    // The text that `toMarkdown` wrote: a block it only reshaped is put back as stored below.
    const text = unmarkEdgeSpace({
      ...block,
      ...Object.fromEntries(
        Object.entries(block).map(([name, field]) => [name, mentionsToText(field)])
      )
    })
    if (!sameJson(text, block)) withMentions.set(block._key, { original: block, asText: text })
    return text
  })
  const edited = applyEdit(asText, editedMarkdown, {
    schema: portextSchema,
    deserialize: parseOptions(options),
    serialize: serializeOptions
  })
  return finish(withCanonicalLanguages(restoreMentions(edited, withMentions), blocks), options)
}

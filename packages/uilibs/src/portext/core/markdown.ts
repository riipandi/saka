/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import {
  applyMarkdownEdit as applyEdit,
  markdownToPortableText,
  portableTextToMarkdown,
  type Degradation,
  type SerializeDegradation
} from '@portabletext/markdown'
import { docToPt, ptToDoc } from './convert'
import { matchEmbed } from './embed'
import { randomKey } from './keys'
import { portextSchema } from './schema'
import type { PortextValue } from './types'

// Markdown is a view of the Portable Text value (D7): `@portabletext/markdown` converts between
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
// - Everything the package returns goes through `docToPt(ptToDoc(…))` (`finish`), so a value from
//   markdown is already in the canonical form of `convert.ts`. A `table` stays a raw object there
//   until phase 5, as the package built it.

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const stringOf = (value: unknown) => (typeof value === 'string' ? value : '')

// ── Degradations ─────────────────────────────────────────────────────────────────────────────

/** What a markdown import could not keep; the package's own report, passed through. */
export type PortextMarkdownParseDegradation = Degradation

/** What `toMarkdown` could not express. Match on `type`; `message` can change. */
export interface PortextMarkdownDegradation {
  /**
   * - `text-align-dropped`: a block has `textAlign`, which markdown cannot hold.
   * - `decorator-dropped`: a decorator with no markdown form (`sub`, `sup`); the text stays.
   * - `link-target-dropped`: a link has `blank`, which markdown cannot hold.
   * - `image-size-dropped`: an image has `width` or `height`, which markdown cannot hold.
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
        : `\`\`\`json:object\n${JSON.stringify(value, null, 2)}\n\`\`\``
  }
}

export interface ToMarkdownOptions {
  /** Called once per thing markdown cannot hold, in the order the value holds them. */
  onDegradation?: (degradation: PortextMarkdownDegradation) => void
}

/** The markdown of a PT value. Only what markdown can hold is written; the rest is reported. */
export function toMarkdown(value: PortextValue, options: ToMarkdownOptions = {}): string {
  const { onDegradation } = options
  const markdown = portableTextToMarkdown(value, {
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

// ── Parsing ──────────────────────────────────────────────────────────────────────────────────

export interface FromMarkdownOptions {
  /** Called once per construct the schema could not keep, in the order the package finds them. */
  onDegradation?: (degradation: PortextMarkdownParseDegradation) => void
}

const parseOptions = ({ onDegradation }: FromMarkdownOptions) => ({
  keyGenerator: () => randomKey(),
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
const finish = (blocks: readonly unknown[]): PortextValue =>
  docToPt(ptToDoc(blocks.map(finishBlock)))

interface StoredBlock {
  _type: string
  _key: string
  [field: string]: unknown
}

/** The inverse of `finishBlock` for an `embed`: the paragraph that markdown reads as one. */
function embedToParagraph(block: StoredBlock): StoredBlock {
  if (block._type !== 'embed' || typeof block.url !== 'string') return block
  const markKey = randomKey()
  return {
    _type: 'block',
    _key: block._key,
    style: 'normal',
    markDefs: [{ _type: 'link', _key: markKey, href: block.url }],
    children: [{ _type: 'span', _key: randomKey(), text: block.url, marks: [markKey] }]
  }
}

/**
 * The PT value of a markdown text (GFM), in canonical form, with fresh `_key`s. Whatever the schema
 * cannot keep is reported through `onDegradation` and degrades to text.
 */
export function fromMarkdown(markdown: string, options: FromMarkdownOptions = {}): PortextValue {
  return finish(
    markdownToPortableText(markdown, { schema: portextSchema, ...parseOptions(options) })
  )
}

/**
 * The PT value of `editedMarkdown`, where the blocks of `stored` that the edit left alone keep
 * their `_key`s: `editedMarkdown` is the `toMarkdown` of `stored` after the user changed it. A
 * rewritten paragraph keeps its block key, a split keeps it on the first part, and a merge on the
 * first source block.
 */
export function applyMarkdownEdit(
  stored: PortextValue,
  editedMarkdown: string,
  options: FromMarkdownOptions = {}
): PortextValue {
  return finish(
    applyEdit(
      stored.map((block) => embedToParagraph({ ...block })),
      editedMarkdown,
      {
        schema: portextSchema,
        deserialize: parseOptions(options),
        serialize: serializeOptions
      }
    )
  )
}

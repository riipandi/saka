/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { htmlToPortableText } from '@portabletext/html'
import { Slice, type Node, type Schema } from 'prosemirror-model'
import { ptToDoc } from './convert'
import { matchEmbed } from './embed'
import { randomKey } from './keys'
import { fromMarkdown } from './markdown'
import { portextPmSchema } from './pm-schema'
import { portextSchema } from './schema'

// Paste: whatever the clipboard holds becomes Portable Text first, then a ProseMirror `Slice`
// through `ptToDoc`, so a paste obeys the same schema, repair, and keys as any other value. This
// file stays free of `prosemirror-view`: the view (phase 4) hands us the clipboard strings and
// inserts the slice.
//
// Which format wins, in order:
// 1. `html`, when it converts to at least one block. Apps that copy rich text put HTML and plain
//    text on the clipboard together, and the HTML is the one with structure.
// 2. `text` that looks like markdown (`looksLikeMarkdown`).
// 3. `text` as plain text: one paragraph per non-empty line.

export interface PortextClipboard {
  /** `text/html` of the clipboard. */
  html?: string | null
  /** `text/plain` of the clipboard. */
  text?: string | null
}

// Markdown or plain text? A text is markdown when a line starts with block syntax, or a line holds
// an inline construct with both its delimiters. The signals are the ones that rarely appear by
// accident: `_x_` and `*x*` are not signals (identifiers and math use them), a single `*` or `#`
// is not one unless a space and text follow at the start of a line, and a bare URL is not one (it
// stays plain text, so pasting a link into a sentence never starts an embed). The cost is a false
// positive on code or log lines that begin with `#`, `-`, `>` or `1.` and have no HTML beside them.
const markdownLineSignals = [
  /^ {0,3}#{1,6}[ \t]+\S/m, // heading
  /^ {0,3}>[ \t]?\S/m, // quote or `> [!NOTE]`
  /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\S/m, // list or task item
  /^ {0,3}(?:`{3,}|~{3,})/m, // code fence
  /^ {0,3}(?:-{3,}|\*{3,}|_{3,})[ \t]*$/m, // divider
  /^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(?:\|[ \t]*:?-{3,}:?[ \t]*)+\|?[ \t]*$/m // table delimiter row
]
const markdownInlineSignals = [
  /\*\*[^*\n]+\*\*/, // bold
  /~~[^~\n]+~~/, // strike
  /`[^`\n]+`/, // inline code
  /!?\[[^\]\n]+\]\([^)\s]+(?:[ \t]+"[^"\n]*")?\)/ // link or image
]

/** Whether `text` reads as markdown rather than plain text (see the rules above). */
export function looksLikeMarkdown(text: string): boolean {
  return [...markdownLineSignals, ...markdownInlineSignals].some((signal) => signal.test(text))
}

// ── Safety ───────────────────────────────────────────────────────────────────────────────────

// The same protocol list as `uriLooksSafe` of `@portabletext/toolkit` (the viewer uses that one,
// phase 7); a relative reference has no protocol and is safe.
const linkProtocols = ['http:', 'https:', 'mailto:', 'tel:']
const imageProtocols = ['http:', 'https:']

function hasSafeProtocol(url: string, protocols: readonly string[]) {
  const trimmed = url.trim()
  // A colon that comes after `/`, `?`, or `#` is part of a path, not a protocol.
  if (!/^[^/?#]*:/.test(trimmed)) return true
  const parsed = URL.parse(trimmed)
  return parsed !== null && protocols.includes(parsed.protocol)
}

const dropped = Symbol('dropped')
const stringOf = (value: unknown) => (typeof value === 'string' ? value : '')

/**
 * A copy of `node` without the links, images, and embeds that could run code or load what the
 * allowlists refuse: a link whose protocol is not `http`, `https`, `mailto`, or `tel`; an image
 * whose `src` is not `http`, `https`, or relative; an embed whose URL is no allowlisted provider's.
 * It walks every object, so a table, a callout, and an unknown block are cleaned too.
 */
function clean(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(clean).filter((item) => item !== dropped)
  if (typeof node !== 'object' || node === null) return node
  const record: Record<string, unknown> = { ...node }
  if (record._type === 'image' && !hasSafeProtocol(stringOf(record.src), imageProtocols)) {
    return dropped
  }
  if (record._type === 'embed' && !matchEmbed(stringOf(record.url))) return dropped
  const cleaned = Object.fromEntries(
    Object.entries(record).map(([key, child]) => [key, clean(child)])
  )
  if (Array.isArray(cleaned.markDefs)) {
    // The marks that name a removed definition fall away in `ptToDoc`.
    cleaned.markDefs = cleaned.markDefs.filter(
      (def) =>
        typeof def !== 'object' ||
        def === null ||
        !('href' in def) ||
        hasSafeProtocol(stringOf(def.href), linkProtocols)
    )
  }
  return cleaned
}

// ── To Portable Text ─────────────────────────────────────────────────────────────────────────

const textBlock = (text: string) => ({
  _type: 'block',
  _key: randomKey(),
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: randomKey(), text, marks: [] }]
})

/** The blocks of the clipboard, by the order in the header; empty when it holds nothing to paste. */
function clipboardToBlocks({ html, text }: PortextClipboard): readonly unknown[] {
  if (html?.trim()) {
    const blocks = htmlToPortableText(html, {
      schema: portextSchema,
      keyGenerator: () => randomKey()
    })
    if (blocks.length > 0) return blocks
  }
  if (!text?.trim()) return []
  if (looksLikeMarkdown(text)) return fromMarkdown(text)
  // Blank lines separate paragraphs; they do not make empty ones.
  return text
    .split(/\r\n?|\n/)
    .filter((line) => line.trim() !== '')
    .map(textBlock)
}

const openDepth = (node: Node | null) => (node?.isTextblock ? 1 : 0)

/**
 * The slice to paste for `clipboard`, or `null` when it holds nothing the schema can keep (the
 * caller then lets the view do its default). A text block at either end of the slice is open, so
 * its text joins the paragraph around the cursor; a block object at an end is not.
 */
export function pasteToSlice(
  clipboard: PortextClipboard,
  schema: Schema = portextPmSchema
): Slice | null {
  const blocks = clean(clipboardToBlocks(clipboard))
  if (!Array.isArray(blocks) || blocks.length === 0) return null
  const { content }: Node = ptToDoc(blocks, schema)
  return new Slice(content, openDepth(content.firstChild), openDepth(content.lastChild))
}

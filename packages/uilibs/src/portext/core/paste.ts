/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { htmlToPortableText, type DeserializerRule } from '@portabletext/html'
import { createTableRule } from '@portabletext/html/rules'
import { Slice, type Node, type Schema } from 'prosemirror-model'
import { ptToDoc } from './convert'
import { matchEmbed } from './embed'
import { createKey, type PortextKeyOptions } from './keys'
import { fromMarkdown } from './markdown'
import { portextPmSchema } from './pm-schema'
import { hasSafeProtocol, imageProtocols, linkProtocols } from './safe-url'
import { portextSchema } from './schema'
import { isTableAlign } from './table-shape'

// Paste: whatever the clipboard holds becomes Portable Text first, then a ProseMirror `Slice`
// through `ptToDoc`, so a paste obeys the same schema, repair, and keys as any other value. This
// file stays free of `prosemirror-view`: the view hands us the clipboard strings and
// inserts the slice.
//
// Which format wins, in order:
// 1. `html`, when it converts to at least one block. Apps that copy rich text put HTML and plain
//    text on the clipboard together, and the HTML is the one with structure.
// 2. `text` that looks like markdown (`looksLikeMarkdown`).
// 3. `text` as plain text: one paragraph per non-empty line.
//
// A table from HTML or markdown becomes a `table`; `fitTables` keeps its cells to text blocks and
// drops any column widths: a width belongs to the table it was set in.
//
// A `<span data-mention-*>` that the editor's own DOM output carries (`pm-schema.ts`) becomes a
// `mention` again; `@name` text and HTML from elsewhere never does, because they carry no id.

/** Since v0.3.0. */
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

/** Whether `text` reads as markdown rather than plain text (see the rules above). Since v0.3.0. */
export function looksLikeMarkdown(text: string): boolean {
  return [...markdownLineSignals, ...markdownInlineSignals].some((signal) => signal.test(text))
}

// ── Safety ───────────────────────────────────────────────────────────────────────────────────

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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const textBlock = (text: string, options: PortextKeyOptions) => ({
  _type: 'block',
  _key: createKey(options),
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: createKey(options), text, marks: [] }]
})

// ── Tables ───────────────────────────────────────────────────────────────────────────────────

const alignOf = (cell: HTMLTableCellElement) => {
  const align = (cell.getAttribute('align') || cell.style.textAlign).toLowerCase()
  return isTableAlign(align) ? align : null
}

/** One entry per column, read off the first row: `align="right"` (GitHub) or `text-align` (Word). */
function htmlAlignment(table: HTMLTableElement) {
  const rows = [...table.rows]
  const width = Math.max(0, ...rows.map((row) => row.cells.length))
  const cells = rows[0]?.cells
  return Array.from({ length: width }, (_, column) => {
    const cell = cells?.[column]
    return cell ? alignOf(cell) : null
  })
}

// The package's rule: header rows from `<thead>` or a row of `<th>`, rows padded to the widest, the
// span of a cell ignored. It reads no alignment, so it is added to the block it creates.
const htmlTableRule = (options: PortextKeyOptions): DeserializerRule => {
  const tableRule = createTableRule({
    schema: portextSchema,
    keyGenerator: () => createKey(options)
  })
  return {
    deserialize: (node, next, createBlock) =>
      tableRule.deserialize(node, next, (props) => {
        const alignment = node instanceof HTMLTableElement ? htmlAlignment(node) : []
        return createBlock(
          alignment.some((align) => align !== null) ? { ...props, alignment } : props
        )
      })
  }
}

/**
 * The text blocks a table cell can hold: a block object (an image, a code block) and an inline
 * object in a cell's text are dropped, and a cell left with nothing gets an empty paragraph.
 */
function fitCell(value: unknown, options: PortextKeyOptions): unknown[] {
  const items: unknown[] = Array.isArray(value) ? value : []
  const blocks = items.filter(isRecord).filter((block) => block._type === 'block')
  const fitted = blocks.map((block) => {
    const children: unknown[] = Array.isArray(block.children) ? block.children : []
    return {
      ...block,
      children: children.filter((child) => isRecord(child) && child._type === 'span')
    }
  })
  return fitted.length > 0 ? fitted : [textBlock('', options)]
}

const fitTables =
  (options: PortextKeyOptions) =>
  (block: unknown): unknown => {
    if (!isRecord(block) || block._type !== 'table' || !Array.isArray(block.rows)) return block
    const table = Object.fromEntries(
      Object.entries(block).filter(([name]) => name !== 'columnWidths')
    )
    return {
      ...table,
      rows: block.rows.map((row) =>
        isRecord(row) && Array.isArray(row.cells)
          ? {
              ...row,
              cells: row.cells.map((cell) =>
                isRecord(cell) ? { ...cell, value: fitCell(cell.value, options) } : cell
              )
            }
          : row
      )
    }
  }

/** The mention the editor's own DOM output holds, as the rule an HTML paste reads it with. */
const mentionRule = (options: PortextKeyOptions): DeserializerRule => ({
  deserialize: (node) => {
    if (!(node instanceof HTMLElement) || !node.hasAttribute('data-mention-id')) return undefined
    const id = node.getAttribute('data-mention-id')
    const label = node.getAttribute('data-mention-label')
    if (!id || !label) return undefined
    const kind = node.getAttribute('data-mention-kind')
    return {
      _type: 'mention',
      _key: createKey(options),
      id,
      label,
      ...(kind ? { kind } : null)
    }
  }
})

/** The blocks of the clipboard, by the order in the header; empty when it holds nothing to paste. */
function clipboardToBlocks(
  { html, text }: PortextClipboard,
  options: PortextKeyOptions
): readonly unknown[] {
  if (html?.trim()) {
    const blocks = htmlToPortableText(html, {
      schema: portextSchema,
      keyGenerator: () => createKey(options),
      rules: [htmlTableRule(options), mentionRule(options)]
    })
    if (blocks.length > 0) return blocks.map(fitTables(options))
  }
  if (!text?.trim()) return []
  if (looksLikeMarkdown(text)) return fromMarkdown(text, options).map(fitTables(options))
  return linesToBlocks(text, options)
}

/** Blank lines separate paragraphs; they do not make empty ones. */
const linesToBlocks = (text: string, options: PortextKeyOptions) =>
  text
    .split(/\r\n?|\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => textBlock(line, options))

const openDepth = (node: Node | null) => (node?.isTextblock ? 1 : 0)

/** The slice of `blocks`; a text block at either end is open, a block object is not. */
function sliceOfBlocks(
  blocks: readonly unknown[],
  schema: Schema,
  options: PortextKeyOptions
): Slice | null {
  const cleaned = clean(blocks)
  if (!Array.isArray(cleaned) || cleaned.length === 0) return null
  const { content }: Node = ptToDoc(cleaned, schema, options)
  return new Slice(content, openDepth(content.firstChild), openDepth(content.lastChild))
}

/**
 * The slice to paste for `clipboard`, or `null` when it holds nothing the schema can keep (the
 * caller then lets the view do its default). A text block at either end of the slice is open, so
 * its text joins the paragraph around the cursor; a block object at an end is not. Since v0.3.0.
 */
export function pasteToSlice(
  clipboard: PortextClipboard,
  schema: Schema = portextPmSchema,
  options: PortextKeyOptions = {}
): Slice | null {
  return sliceOfBlocks(clipboardToBlocks(clipboard, options), schema, options)
}

/**
 * The slice of `text` as the plain text it is: one paragraph per non-empty line, no marks, and
 * markdown syntax kept as typed. `null` for a blank text. Since v0.6.0.
 */
export function plainPasteToSlice(
  text: string,
  schema: Schema = portextPmSchema,
  options: PortextKeyOptions = {}
): Slice | null {
  return sliceOfBlocks(text.trim() ? linesToBlocks(text, options) : [], schema, options)
}

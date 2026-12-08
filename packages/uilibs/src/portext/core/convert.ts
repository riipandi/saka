/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { getStructuralCorrection } from '@portabletext/repair'
import { Mark, type Node, type Schema } from 'prosemirror-model'
import { claimKey, createKey, type PortextKeyOptions } from './keys'
import { decoratorMarkNames, portextPmSchema } from './pm-schema'
import {
  portextCalloutTones,
  portextDecorators,
  portextSchema,
  portextSnippetModes,
  type PortextCalloutTone,
  type PortextDecorator,
  type PortextSnippetMode,
  type PortextTableAlign
} from './schema'
import {
  columnAlignments,
  columnWidths,
  headerRowCount,
  isTableAlign,
  tableWidth
} from './table-shape'
import type {
  PortextBlock,
  PortextLinkMarkDef,
  PortextMention,
  PortextSpan,
  PortextTable,
  PortextTableCell,
  PortextTableRow,
  PortextTextBlock,
  PortextValue
} from './types'

// Canonical form: what `docToPt` returns, and what `docToPt(ptToDoc(x))` returns for any valid `x`.
//
// - Text block: `_type`, `_key`, `style` (`normal` when absent), `listItem`, `level` (only with a
//   `listItem`), `checked`, `textAlign` (each only when set), `markDefs` (always an array), `children`.
// - Mention (an inline object among a block's `children`): `_type`, `_key`, `id`, `label`, and
//   `kind` when set. `id` and `label` are non-empty strings and `kind`, when present, a string;
//   anything else makes the whole block an `unknown` node. A mention carries no marks: one that a
//   command marked is written without them, and it ends the span before it.
// - Span: `_type`, `_key`, `text`, `marks` (always an array): the decorators in schema order, then
//   the annotation keys in `markDefs` order. An empty span is dropped; a block with no text gets
//   one empty span (a PM text node cannot be empty, so its key is not kept: it is the block's key
//   reversed, or a fresh key when the block has none).
// - `markDefs`: one `link` per key in use, in first-use order. Unreferenced definitions, marks that
//   name neither a decorator nor a link, and fields the schema does not list are dropped.
// - Optional fields that are `null` or `undefined` are omitted; `false`, `0`, and `''` stay.
// - Table: `_type`, `_key`, `headerRows` (always a number, `0` for none), `alignment` (only when a
//   column is aligned: one entry per column, `null` for a column that is not), `rows`. Each row is
//   `_type`, `_key`, `cells`; each cell is `_type`, `_key`, `value` (its text blocks). Header
//   cells are the cells of the first `headerRows` rows and nothing else: a PM header cell outside
//   them (a header column) is written as a plain cell. A row shorter than the widest is padded
//   with empty cells.
// - A block the schema does not know, or one with the wrong shape, is an `unknown` node holding
//   the raw object, returned unchanged. For a table, "wrong shape" is one of these, checked
//   after the repair of keys and types (`tableToNode`):
//   - `rows` is empty, or a row has no cells, or the rows do not all have the same number of cells;
//   - a row's `_type` is not `row`, or a cell's is not `cell`;
//   - a cell's `value` is empty, or holds anything but text blocks that convert (a code block, an
//     image, a callout, a span without `text` text);
//   - `headerRows` is set and is not an integer from 0 to the number of rows;
//   - `alignment` is set and is not an array with one entry per column, each `left`, `center`,
//     `right`, or `null`;
//   - `columnWidths` is set and is not an array with one entry per column, each a positive
//     integer or `null`.
//   The `unknown` node holds the table as it was after its own `_key` was repaired and before its
//   rows and cells were (a missing row `_key` stays missing).
// - `[]` is a document of one empty `textblock` with `key: null`, and back.

type PathSegment = string | number
type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isContainer = (value: unknown): value is Record<PathSegment, unknown> =>
  typeof value === 'object' && value !== null
const asString = (value: unknown) => (typeof value === 'string' ? value : undefined)
const asNumber = (value: unknown) => (typeof value === 'number' ? value : undefined)
const asBoolean = (value: unknown) => (typeof value === 'boolean' ? value : undefined)

const decoratorNames = new Set<string>(portextDecorators)
const calloutTones = new Set<string>(portextCalloutTones)
const isDecorator = (name: unknown): name is PortextDecorator =>
  typeof name === 'string' && decoratorNames.has(name)
const isCalloutTone = (name: unknown): name is PortextCalloutTone =>
  typeof name === 'string' && calloutTones.has(name)
const decoratorOfMark = new Map<string, PortextDecorator>(
  portextDecorators.map((decorator) => [decoratorMarkNames[decorator], decorator])
)

// ── Repair ───────────────────────────────────────────────────────────────────────────────────

/** Every `_key` string in `value`, at any depth. */
function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys)
  } else if (isRecord(value)) {
    if (typeof value._key === 'string' && value._key !== '') keys.add(value._key)
    for (const field of Object.values(value)) collectKeys(field, keys)
  }
  return keys
}

/**
 * The repair's context. Its generator is the caller's, and avoids every key the value holds, so a
 * key that is stored is never taken by a block that has none, and the repair never needs a second
 * pass for a duplicate it made itself.
 */
function repairContextOf(value: unknown, options: PortextKeyOptions) {
  const taken = collectKeys(value)
  return {
    schema: portextSchema,
    keyGenerator: () => {
      const key = createKey(options, taken)
      taken.add(key)
      return key
    }
  }
}
type RepairContext = ReturnType<typeof repairContextOf>

/** `@portabletext/repair` only emits `set` patches; the paths are the ones this walk hands it. */
function applySet(root: unknown, path: readonly unknown[], value: unknown) {
  let target = root
  path.forEach((segment, index) => {
    if (typeof segment !== 'string' && typeof segment !== 'number') {
      throw new Error('portext: a repair patch path has a segment this walk did not hand out')
    }
    if (!isContainer(target)) throw new Error('portext: a repair patch path leaves the value')
    if (index === path.length - 1) target[segment] = value
    else target = target[segment]
  })
}

/** Nothing for the duplicate-key check to scan: the repair skips it when it sees at most one sibling. */
const noSiblings: Json[] = []

/**
 * Whether no two of `items` hold the same `_key` (an absent key is not a key). The repair's own
 * duplicate check scans every sibling for every node, which is quadratic over a long document, so
 * a level that is known to be free of duplicates is handed over with no siblings to scan. A level
 * with a duplicate gets the real siblings and the repair's own check.
 */
function isDuplicateFree(items: readonly Json[]) {
  const seen = new Set<unknown>()
  for (const { _key: key } of items) {
    if (key === undefined) continue
    if (seen.has(key)) return false
    seen.add(key)
  }
  return true
}

function repairNode(
  repairContext: RepairContext,
  root: unknown[],
  node: Json,
  path: PathSegment[],
  parent: { node: unknown; path: PathSegment[] },
  siblings: Json[],
  duplicateFree: boolean
) {
  const scanned = duplicateFree ? noSiblings : siblings
  // Each correction fixes one flaw ("apply the patches in order, then ask again"); a run of equal
  // keys takes one pass per extra copy.
  for (let pass = 0; pass <= siblings.length + 5; pass++) {
    const correction = getStructuralCorrection(repairContext, {
      node,
      path,
      parent,
      siblings: () => scanned
    })
    if (!correction) return
    for (const patch of correction.patches) {
      if (patch.type === 'set') applySet(root, patch.path, patch.value)
    }
  }
}

/** `value` when it is an array of objects, else `null` (a table with such a hole is malformed). */
const recordItems = (value: unknown) =>
  Array.isArray(value) && value.every(isRecord) ? value : null

/**
 * The top-level tables as they were before their rows and cells were repaired, for the `unknown`
 * node of a table that turns out malformed to return them unchanged. A table is not nested in any
 * other block, so a top-level object is the only key it needs.
 */
const untouchedTables = new WeakMap<Json, Json>()

/**
 * Repairs the rows, cells, and cell blocks of a table in place. A row's and a cell's `_type` is
 * its position, not a guess: the repair would take a missing one for `block`. An array with a
 * hole in it is left alone; `tableToNode` finds the table malformed.
 */
function repairTable(
  repairContext: RepairContext,
  root: unknown[],
  table: Json,
  path: PathSegment[]
) {
  untouchedTables.set(table, structuredClone(table))
  const rows = recordItems(table.rows)
  if (!rows) return
  const repairAll = (
    items: Json[],
    arrayPath: PathSegment[],
    type: string,
    parent: Json,
    parentPath: PathSegment[]
  ) => {
    // A missing `_type` is filled first, as it is not a key; the keys are read once per level.
    for (const item of items) item._type ??= type
    const duplicateFree = isDuplicateFree(items)
    items.forEach((item, index) => {
      repairNode(
        repairContext,
        root,
        item,
        [...arrayPath, index],
        { node: parent, path: parentPath },
        items,
        duplicateFree
      )
    })
  }
  repairAll(rows, [...path, 'rows'], 'row', table, path)
  rows.forEach((row, rowIndex) => {
    const rowPath = [...path, 'rows', rowIndex]
    const cells = recordItems(row.cells)
    if (!cells) return
    repairAll(cells, [...rowPath, 'cells'], 'cell', row, rowPath)
    cells.forEach((cell, cellIndex) => {
      const cellPath = [...rowPath, 'cells', cellIndex]
      const value = recordItems(cell.value)
      if (value) {
        repairBlocks(repairContext, root, value, [...cellPath, 'value'], {
          node: cell,
          path: cellPath
        })
      }
    })
  })
}

/**
 * Repairs the blocks of a text block's `children`, of a callout's `content`, and of a table's rows
 * and cells in place.
 */
function repairBlocks(
  repairContext: RepairContext,
  root: unknown[],
  blocks: Json[],
  arrayPath: PathSegment[],
  parent: { node: unknown; path: PathSegment[] }
) {
  const duplicateFree = isDuplicateFree(blocks)
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index]!
    const path = [...arrayPath, index]
    repairNode(repairContext, root, block, path, parent, blocks, duplicateFree)
    if (block._type === 'table') {
      repairTable(repairContext, root, block, path)
      continue
    }
    const child =
      block._type === 'block' ? 'children' : block._type === 'callout' ? 'content' : null
    const nested = child ? block[child] : undefined
    if (child && Array.isArray(nested)) {
      const items = nested.filter(isRecord)
      block[child] = items
      repairBlocks(repairContext, root, items, [...path, child], { node: block, path })
    }
  }
}

/** A deep copy of `value` with every missing `_type`, missing or duplicate `_key`, and the like fixed. */
function repair(value: unknown, options: PortextKeyOptions): Json[] {
  const root = (Array.isArray(value) ? structuredClone(value) : []).filter(isRecord)
  repairBlocks(repairContextOf(root, options), root, root, [], { node: root, path: [] })
  return root
}

// ── PT → ProseMirror ─────────────────────────────────────────────────────────────────────────

const unknownNode = (schema: Schema, value: Json) => schema.nodes.unknown!.create({ value })

function linkMarks(schema: Schema, block: Json) {
  const marks = new Map<string, Mark>()
  for (const def of Array.isArray(block.markDefs) ? block.markDefs : []) {
    if (!isRecord(def) || def._type !== 'link') continue
    const key = asString(def._key)
    const href = asString(def.href)
    if (!key || href === undefined || marks.has(key)) continue
    marks.set(
      key,
      schema.marks.link!.create({
        href,
        title: asString(def.title),
        blank: asBoolean(def.blank),
        key
      })
    )
  }
  return marks
}

/** The mention node of `mention`, or null when it is malformed (see the header). */
function mentionToNode(schema: Schema, mention: Json): Node | null {
  const { id, label, kind } = mention
  if (typeof id !== 'string' || id === '' || typeof label !== 'string' || label === '') return null
  if (kind != null && typeof kind !== 'string') return null
  return schema.nodes.mention!.create({ id, label, kind: kind ?? null, key: mention._key })
}

function textBlockToNode(schema: Schema, block: Json): Node | null {
  const { children } = block
  if (block._type !== 'block' || !Array.isArray(children)) return null
  const items = children.filter(isRecord)
  if (items.length !== children.length) return null
  const links = linkMarks(schema, block)
  const content: Node[] = []

  for (const item of items) {
    if (item._type === 'mention') {
      const mention = mentionToNode(schema, item)
      if (!mention) return null
      content.push(mention)
      continue
    }
    if (item._type !== 'span' || typeof item.text !== 'string') return null
    let marks = schema.marks.span!.create({ key: item._key }).addToSet(Mark.none)
    for (const name of Array.isArray(item.marks) ? item.marks : []) {
      const mark = isDecorator(name)
        ? schema.marks[decoratorMarkNames[name]]!.create()
        : links.get(name)
      if (mark) marks = mark.addToSet(marks)
    }
    item.text.split('\n').forEach((line, index) => {
      if (index > 0) content.push(schema.nodes.hard_break!.create(null, null, marks))
      if (line) content.push(schema.text(line, marks))
    })
  }

  return schema.nodes.textblock!.create(
    {
      style: asString(block.style),
      listItem: asString(block.listItem),
      level: asNumber(block.level),
      checked: asBoolean(block.checked),
      textAlign: asString(block.textAlign),
      key: block._key
    },
    content
  )
}

function calloutToNode(schema: Schema, block: Json): Node | null {
  const { tone, content } = block
  if (!isCalloutTone(tone)) return null
  if (!Array.isArray(content) || content.length === 0) return null
  const children = content.map((child) => textBlockToNode(schema, child))
  if (!children.every((child) => child !== null)) return null
  return schema.nodes.callout!.create({ tone, key: block._key }, children)
}

/**
 * The alignment of each column of a table with `width` columns, `null` for a column that is not
 * aligned, or `undefined` when `alignment` is set and is not one entry per column.
 */
function readAlignment(
  alignment: unknown,
  width: number
): Array<PortextTableAlign | null> | undefined {
  if (alignment === undefined || alignment === null)
    return Array.from({ length: width }, () => null)
  if (!Array.isArray(alignment) || alignment.length !== width) return undefined
  const entries = alignment.map((entry) =>
    entry === null ? null : isTableAlign(entry) ? entry : undefined
  )
  return entries.every((entry) => entry !== undefined) ? entries : undefined
}

/**
 * The width of each column of a table with `width` columns, `null` for a column with none, or
 * `undefined` when `columnWidths` is set and is not one positive integer or `null` per column.
 */
function readColumnWidths(widths: unknown, width: number): Array<number | null> | undefined {
  if (widths === undefined || widths === null) return Array.from({ length: width }, () => null)
  if (!Array.isArray(widths) || widths.length !== width) return undefined
  const entries = widths.map((entry) =>
    entry === null
      ? null
      : typeof entry === 'number' && Number.isInteger(entry) && entry >= 1
        ? entry
        : undefined
  )
  return entries.every((entry) => entry !== undefined) ? entries : undefined
}

/** The table node of `table`, or null when it is not well formed (see the header). */
function tableToNode(schema: Schema, table: Json): Node | null {
  const { rows, headerRows } = table
  if (!Array.isArray(rows) || rows.length === 0) return null
  const headerCount = headerRows ?? 0
  if (typeof headerCount !== 'number' || !Number.isInteger(headerCount)) return null
  if (headerCount < 0 || headerCount > rows.length) return null
  const first = recordItems(rows)?.[0]
  const width = Array.isArray(first?.cells) ? first.cells.length : 0
  const alignment = readAlignment(table.alignment, width)
  const widths = readColumnWidths(table.columnWidths, width)
  if (width === 0 || !alignment || !widths) return null

  const {
    table: tableType,
    table_row: rowType,
    table_cell: cellType,
    table_header: headerType
  } = schema.nodes
  const rowNodes: Node[] = []
  for (const [rowIndex, row] of rows.entries()) {
    if (
      !isRecord(row) ||
      row._type !== 'row' ||
      !Array.isArray(row.cells) ||
      row.cells.length !== width
    )
      return null
    const cellNodes: Node[] = []
    for (const [column, cell] of row.cells.entries()) {
      if (
        !isRecord(cell) ||
        cell._type !== 'cell' ||
        !Array.isArray(cell.value) ||
        cell.value.length === 0
      )
        return null
      const blocks = cell.value.map((block) =>
        isRecord(block) ? textBlockToNode(schema, block) : null
      )
      if (!blocks.every((block) => block !== null)) return null
      const type = rowIndex < headerCount ? headerType : cellType
      const colwidth = widths[column] ?? null
      cellNodes.push(
        type!.create(
          { key: cell._key, align: alignment[column], colwidth: colwidth && [colwidth] },
          blocks
        )
      )
    }
    rowNodes.push(rowType!.create({ key: row._key }, cellNodes))
  }
  return tableType!.create({ key: table._key }, rowNodes)
}

const snippetModes = new Set<string>(portextSnippetModes)
const isSnippetMode = (mode: unknown): mode is PortextSnippetMode =>
  typeof mode === 'string' && snippetModes.has(mode)

/** The snippet node of `snippet`, or null when a field has the wrong type (see the header). */
function snippetToNode(schema: Schema, snippet: Json): Node | null {
  const { html, css, js, mode } = snippet
  const code = [html, css, js]
  if (code.some((field) => field != null && typeof field !== 'string')) return null
  if (mode != null && !isSnippetMode(mode)) return null
  return schema.nodes.snippet!.create({
    html: asString(html) ?? '',
    css: asString(css) ?? '',
    js: asString(js) ?? '',
    mode: mode ?? portextSnippetModes[0],
    key: snippet._key
  })
}

function blockToNode(schema: Schema, block: Json): Node {
  const key = block._key
  let node: Node | null = null
  switch (block._type) {
    case 'block':
      node = textBlockToNode(schema, block)
      break
    case 'callout':
      node = calloutToNode(schema, block)
      break
    case 'table':
      node = tableToNode(schema, block)
      // A malformed table is returned as it came in, not as the repair left it.
      return node ?? unknownNode(schema, untouchedTables.get(block) ?? block)
    case 'code':
      if (typeof block.code === 'string') {
        node = schema.nodes.code_block!.create({
          language: asString(block.language),
          code: block.code,
          key
        })
      }
      break
    case 'image':
      if (typeof block.src === 'string') {
        node = schema.nodes.image!.create({
          src: block.src,
          alt: asString(block.alt),
          title: asString(block.title),
          width: asNumber(block.width),
          height: asNumber(block.height),
          key
        })
      }
      break
    case 'horizontal-rule':
      node = schema.nodes.horizontal_rule!.create({ key })
      break
    case 'snippet':
      node = snippetToNode(schema, block)
      break
    case 'embed':
      if (typeof block.url === 'string') {
        node = schema.nodes.embed!.create({
          url: block.url,
          provider: asString(block.provider),
          key
        })
      }
      break
  }
  return node ?? unknownNode(schema, block)
}

/**
 * The ProseMirror document of a PT value, after repairing it; a node without a `_key` gets one.
 * The parameter is `readonly unknown[]` because the repair accepts any shape: the output of
 * `@portabletext/markdown` and `@portabletext/html` goes in as it comes. A key the value holds is
 * never changed except to end a duplicate; the others come from `options.keyGenerator`.
 * Since v0.3.0.
 */
export function ptToDoc(
  value: readonly unknown[],
  schema: Schema = portextPmSchema,
  options: PortextKeyOptions = {}
): Node {
  const blocks = repair(value, options).map((block) => blockToNode(schema, block))
  const content = blocks.length > 0 ? blocks : [schema.nodes.textblock!.create()]
  return schema.topNodeType.create(null, content)
}

// ── ProseMirror → PT ─────────────────────────────────────────────────────────────────────────

/**
 * What one `docToPt` call carries: the generator, and every key the document already holds, which
 * no new key may take (`claimKey`). The keys are read from the whole document, so they are read
 * the first time a key is generated, not before: a document that needs none never walks its nodes.
 */
interface WriteContext {
  options: PortextKeyOptions
  doc: Node
  reserved?: ReadonlySet<string>
  /** How many keys the generator made so far; a block that made none is a pure function of its node. */
  generated: number
}

const isUsableKey = (key: unknown): key is string => typeof key === 'string' && key !== ''

function storedKeys(doc: Node): Set<string> {
  const keys = new Set<string>()
  const add = (key: unknown) => {
    if (isUsableKey(key)) keys.add(key)
  }
  doc.descendants((node) => {
    add(node.attrs.key)
    // An `unknown` node's own key is the raw object's.
    if (node.type.name === 'unknown' && isRecord(node.attrs.value)) add(node.attrs.value._key)
    for (const mark of node.marks) add(mark.attrs.key)
    return true
  })
  return keys
}

const claim = (ctx: WriteContext, taken: Set<string>, key: unknown) => {
  if (isUsableKey(key) && !taken.has(key)) {
    taken.add(key)
    return key
  }
  ctx.reserved ??= storedKeys(ctx.doc)
  ctx.generated++
  return claimKey(taken, key, ctx.options, ctx.reserved)
}

/** `fields` without the `null` and `undefined` ones. */
const present = (fields: object) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value != null))

type ChildGroup =
  | { kind: 'span'; key: unknown; marks: string[]; text: string }
  | { kind: 'mention'; node: Node }

function textBlockToPt(
  ctx: WriteContext,
  node: Node,
  takenBlockKeys: Set<string>
): PortextTextBlock {
  const { style, listItem, level, checked, textAlign, key } = node.attrs
  const takenSpanKeys = new Set<string>()
  const takenDefKeys = new Set<string>()
  const markDefs: PortextLinkMarkDef[] = []
  // A link's identity is its key and attributes; an unkeyed link, or one whose key another link
  // already took, gets a key here, so equal adjacent links share one `markDef` and others do not.
  const defKeyOf = new Map<string, string>()
  const groups: ChildGroup[] = []

  node.forEach((child) => {
    // A mention carries no marks and ends the span before it.
    if (child.type.name === 'mention') {
      groups.push({ kind: 'mention', node: child })
      return
    }
    const decorators = new Set<PortextDecorator>()
    const annotations: string[] = []
    let spanKey: unknown = null
    for (const mark of child.marks) {
      const name = mark.type.name
      if (name === 'span') {
        spanKey = mark.attrs.key
      } else if (name === 'link') {
        const { key: markKey, href, title, blank } = mark.attrs
        const signature = JSON.stringify([markKey, href, title, blank])
        let defKey = defKeyOf.get(signature)
        if (!defKey) {
          defKey = claim(ctx, takenDefKeys, markKey)
          defKeyOf.set(signature, defKey)
          markDefs.push({ _type: 'link', _key: defKey, href, ...present({ title, blank }) })
        }
        annotations.push(defKey)
      } else {
        const decorator = decoratorOfMark.get(name)
        if (decorator) decorators.add(decorator)
      }
    }
    const defOrder = markDefs.map((def) => def._key)
    const marks = [
      ...portextDecorators.filter((decorator) => decorators.has(decorator)),
      ...annotations.toSorted((a, b) => defOrder.indexOf(a) - defOrder.indexOf(b))
    ]
    const text = child.isText ? child.text! : '\n'
    const last = groups.at(-1)
    if (
      last?.kind === 'span' &&
      last.key === spanKey &&
      last.marks.join('\0') === marks.join('\0')
    ) {
      last.text += text
    } else {
      groups.push({ kind: 'span', key: spanKey, marks, text })
    }
  })

  const children: Array<PortextSpan | PortextMention> = groups.map((group) => {
    if (group.kind === 'mention') {
      const { id, label, kind, key: mentionKey } = group.node.attrs
      return {
        _type: 'mention',
        _key: claim(ctx, takenSpanKeys, mentionKey),
        id,
        label,
        ...present({ kind })
      }
    }
    return {
      _type: 'span',
      _key: claim(ctx, takenSpanKeys, group.key),
      text: group.text,
      marks: group.marks
    }
  })
  if (children.length === 0) {
    // No text node can hold the key of an empty span, so it is derived from the block's key: two
    // calls agree, which a fresh key per call would not.
    const derived = isUsableKey(key) ? key.split('').toReversed().join('') : undefined
    children.push({ _type: 'span', _key: claim(ctx, takenSpanKeys, derived), text: '', marks: [] })
  }

  return {
    _type: 'block',
    _key: claim(ctx, takenBlockKeys, key),
    style,
    ...present({ listItem, level: listItem ? level : null, checked, textAlign }),
    markDefs,
    children
  }
}

function tableToPt(ctx: WriteContext, node: Node, takenKeys: Set<string>): PortextTable {
  const _key = claim(ctx, takenKeys, node.attrs.key)
  const width = tableWidth(node)
  const headerRows = headerRowCount(node)
  const alignment = columnAlignments(node)
  const widths = columnWidths(node)
  const takenRowKeys = new Set<string>()
  const rows: PortextTableRow[] = []
  node.forEach((row) => {
    const takenCellKeys = new Set<string>()
    const cells: PortextTableCell[] = []
    row.forEach((cell) => {
      const takenBlockKeys = new Set<string>()
      const value: PortextTextBlock[] = []
      cell.forEach((block) => value.push(textBlockToPt(ctx, block, takenBlockKeys)))
      cells.push({ _type: 'cell', _key: claim(ctx, takenCellKeys, cell.attrs.key), value })
    })
    // A broken table (no `tableEditing` to pad it) must not become a malformed PT value.
    while (cells.length < width) {
      const value = [textBlockToPt(ctx, node.type.schema.nodes.textblock!.create(), new Set())]
      cells.push({ _type: 'cell', _key: claim(ctx, takenCellKeys, null), value })
    }
    rows.push({ _type: 'row', _key: claim(ctx, takenRowKeys, row.attrs.key), cells })
  })
  return {
    _type: 'table',
    _key,
    headerRows,
    ...(alignment.some((align) => align !== null) ? { alignment } : null),
    ...(widths.some((columnWidth) => columnWidth !== null) ? { columnWidths: widths } : null),
    rows
  }
}

/**
 * The PT of a top-level block, by node. ProseMirror nodes are immutable and an edit shares the
 * ones it did not touch, so a block that did not change is read, not converted again. Only a block
 * that kept every key it had is stored: a generated key depends on the generator and on the other
 * keys of the document, which the node alone does not say. The map holds no node, and a node that
 * nothing references takes its entry with it, so it cannot grow past the documents that are alive.
 */
const blockCache = new WeakMap<Node, PortextBlock>()

function blockToPt(ctx: WriteContext, node: Node, takenKeys: Set<string>): PortextBlock {
  const cached = blockCache.get(node)
  // A sibling that took the key since (a pasted copy) makes the cached block a duplicate.
  if (cached && !takenKeys.has(cached._key)) {
    takenKeys.add(cached._key)
    return cached
  }
  const generated = ctx.generated
  const block = convertBlock(ctx, node, takenKeys)
  if (ctx.generated === generated) blockCache.set(node, block)
  return block
}

function convertBlock(ctx: WriteContext, node: Node, takenKeys: Set<string>): PortextBlock {
  const { attrs } = node
  switch (node.type.name) {
    case 'textblock':
      return textBlockToPt(ctx, node, takenKeys)
    case 'table':
      return tableToPt(ctx, node, takenKeys)
    case 'callout': {
      const _key = claim(ctx, takenKeys, attrs.key)
      const takenContentKeys = new Set<string>()
      const content: PortextTextBlock[] = []
      node.forEach((child) => content.push(textBlockToPt(ctx, child, takenContentKeys)))
      return {
        _type: 'callout',
        _key,
        tone: isCalloutTone(attrs.tone) ? attrs.tone : portextCalloutTones[0],
        content
      }
    }
    case 'code_block':
      return {
        _type: 'code',
        _key: claim(ctx, takenKeys, attrs.key),
        ...present({ language: attrs.language }),
        code: attrs.code
      }
    case 'image':
      return {
        _type: 'image',
        _key: claim(ctx, takenKeys, attrs.key),
        src: attrs.src,
        ...present({
          alt: attrs.alt,
          title: attrs.title,
          width: attrs.width,
          height: attrs.height
        })
      }
    case 'horizontal_rule':
      return { _type: 'horizontal-rule', _key: claim(ctx, takenKeys, attrs.key) }
    case 'embed':
      return {
        _type: 'embed',
        _key: claim(ctx, takenKeys, attrs.key),
        url: attrs.url,
        ...present({ provider: attrs.provider })
      }
    case 'snippet':
      return {
        _type: 'snippet',
        _key: claim(ctx, takenKeys, attrs.key),
        html: attrs.html,
        css: attrs.css,
        js: attrs.js,
        mode: isSnippetMode(attrs.mode) ? attrs.mode : portextSnippetModes[0]
      }
    default: {
      // `unknown`: the raw PT object. Its key is claimed like any block's, so a copy of it (a
      // duplicate, an own-slice paste) does not repeat the key.
      const value: PortextBlock = structuredClone(attrs.value)
      value._key = claim(ctx, takenKeys, value._key)
      return value
    }
  }
}

// The key a node holds does not make it content: a cleared editor keeps the key it stamped.
function isEmptyDoc(doc: Node): boolean {
  const block = doc.firstChild
  if (doc.childCount !== 1 || !block || block.type.name !== 'textblock') return false
  if (block.childCount > 0) return false
  const blank = block.type.create()
  return block.type.create({ ...block.attrs, key: null }).eq(blank)
}

/**
 * The PT value of a document, in canonical form. A node whose `key` is `null`, or one that
 * repeats a sibling's (ProseMirror copies attributes when it splits a node), gets a new key from
 * `options.keyGenerator` on every call; a plugin that stamps keys into the document keeps them
 * stable. A key the document holds is never changed except to end a duplicate. A block that did
 * not change since an earlier call, and kept its keys, is the same object that call returned, so
 * the value is read-only: copy it before changing it. Since v0.3.0.
 */
export function docToPt(doc: Node, options: PortextKeyOptions = {}): PortextValue {
  if (isEmptyDoc(doc)) return []
  const ctx: WriteContext = { options, doc, generated: 0 }
  const takenKeys = new Set<string>()
  const value: PortextValue = []
  doc.forEach((block) => value.push(blockToPt(ctx, block, takenKeys)))
  return value
}

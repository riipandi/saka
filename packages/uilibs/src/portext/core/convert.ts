/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { getStructuralCorrection } from '@portabletext/repair'
import { Mark, type Node, type Schema } from 'prosemirror-model'
import { randomKey } from './keys'
import { decoratorMarkNames, portextPmSchema } from './pm-schema'
import {
  portextCalloutTones,
  portextDecorators,
  portextSchema,
  type PortextCalloutTone,
  type PortextDecorator,
  type PortextTableAlign
} from './schema'
import { columnAlignments, headerRowCount, isTableAlign, tableWidth } from './table-shape'
import type {
  PortextBlock,
  PortextLinkMarkDef,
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
//     `right`, or `null`.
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

const repairContext = { schema: portextSchema, keyGenerator: () => randomKey() }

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

function repairNode(
  root: unknown[],
  node: Json,
  path: PathSegment[],
  parent: { node: unknown; path: PathSegment[] },
  siblings: Json[]
) {
  // Each correction fixes one flaw ("apply the patches in order, then ask again"); a run of equal
  // keys takes one pass per extra copy.
  for (let pass = 0; pass <= siblings.length + 5; pass++) {
    const correction = getStructuralCorrection(repairContext, {
      node,
      path,
      parent,
      siblings: () => siblings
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
function repairTable(root: unknown[], table: Json, path: PathSegment[]) {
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
    items.forEach((item, index) => {
      item._type ??= type
      repairNode(root, item, [...arrayPath, index], { node: parent, path: parentPath }, items)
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
      if (value) repairBlocks(root, value, [...cellPath, 'value'], { node: cell, path: cellPath })
    })
  })
}

/**
 * Repairs the blocks of a text block's `children`, of a callout's `content`, and of a table's rows
 * and cells in place.
 */
function repairBlocks(
  root: unknown[],
  blocks: Json[],
  arrayPath: PathSegment[],
  parent: { node: unknown; path: PathSegment[] }
) {
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index]!
    const path = [...arrayPath, index]
    repairNode(root, block, path, parent, blocks)
    if (block._type === 'table') {
      repairTable(root, block, path)
      continue
    }
    const child =
      block._type === 'block' ? 'children' : block._type === 'callout' ? 'content' : null
    const nested = child ? block[child] : undefined
    if (child && Array.isArray(nested)) {
      const items = nested.filter(isRecord)
      block[child] = items
      repairBlocks(root, items, [...path, child], { node: block, path })
    }
  }
}

/** A deep copy of `value` with every missing `_type`, missing or duplicate `_key`, and the like fixed. */
function repair(value: unknown): Json[] {
  const root = (Array.isArray(value) ? structuredClone(value) : []).filter(isRecord)
  repairBlocks(root, root, [], { node: root, path: [] })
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

function textBlockToNode(schema: Schema, block: Json): Node | null {
  const { children } = block
  if (block._type !== 'block' || !Array.isArray(children)) return null
  const spans = children.filter(isRecord)
  if (!spans.every((span) => span._type === 'span' && typeof span.text === 'string')) return null
  if (spans.length !== children.length) return null
  const links = linkMarks(schema, block)
  const content: Node[] = []

  for (const span of spans) {
    let marks = schema.marks.span!.create({ key: span._key }).addToSet(Mark.none)
    for (const name of Array.isArray(span.marks) ? span.marks : []) {
      const mark = isDecorator(name)
        ? schema.marks[decoratorMarkNames[name]]!.create()
        : links.get(name)
      if (mark) marks = mark.addToSet(marks)
    }
    String(span.text)
      .split('\n')
      .forEach((line, index) => {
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
  if (width === 0 || !alignment) return null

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
      cellNodes.push(type!.create({ key: cell._key, align: alignment[column] }, blocks))
    }
    rowNodes.push(rowType!.create({ key: row._key }, cellNodes))
  }
  return tableType!.create({ key: table._key }, rowNodes)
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
 * `@portabletext/markdown` and `@portabletext/html` goes in as it comes.
 */
export function ptToDoc(value: readonly unknown[], schema: Schema = portextPmSchema): Node {
  const blocks = repair(value).map((block) => blockToNode(schema, block))
  const content = blocks.length > 0 ? blocks : [schema.nodes.textblock!.create()]
  return schema.topNodeType.create(null, content)
}

// ── ProseMirror → PT ─────────────────────────────────────────────────────────────────────────

/** `key` when it is usable and not taken, else a fresh one; the result is taken. */
function claimKey(taken: Set<string>, key: unknown) {
  let claimed = typeof key === 'string' && key !== '' ? key : randomKey()
  while (taken.has(claimed)) claimed = randomKey()
  taken.add(claimed)
  return claimed
}

/** `fields` without the `null` and `undefined` ones. */
const present = (fields: object) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value != null))

function textBlockToPt(node: Node, takenBlockKeys: Set<string>): PortextTextBlock {
  const { style, listItem, level, checked, textAlign, key } = node.attrs
  const takenSpanKeys = new Set<string>()
  const takenDefKeys = new Set<string>()
  const markDefs: PortextLinkMarkDef[] = []
  // A link's identity is its key and attributes; an unkeyed link, or one whose key another link
  // already took, gets a key here, so equal adjacent links share one `markDef` and others do not.
  const defKeyOf = new Map<string, string>()
  const groups: Array<{ key: unknown; marks: string[]; text: string }> = []

  node.forEach((child) => {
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
          defKey = claimKey(takenDefKeys, markKey)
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
    if (last && last.key === spanKey && last.marks.join('\0') === marks.join('\0')) {
      last.text += text
    } else {
      groups.push({ key: spanKey, marks, text })
    }
  })

  const children: PortextSpan[] = groups.map(({ key: spanKey, marks, text }) => ({
    _type: 'span',
    _key: claimKey(takenSpanKeys, spanKey),
    text,
    marks
  }))
  if (children.length === 0) {
    // No text node can hold the key of an empty span, so it is derived from the block's key: two
    // calls agree, which a fresh key per call would not.
    const derived =
      typeof key === 'string' && key !== '' ? key.split('').toReversed().join('') : undefined
    children.push({ _type: 'span', _key: claimKey(takenSpanKeys, derived), text: '', marks: [] })
  }

  return {
    _type: 'block',
    _key: claimKey(takenBlockKeys, key),
    style,
    ...present({ listItem, level: listItem ? level : null, checked, textAlign }),
    markDefs,
    children
  }
}

function tableToPt(node: Node, takenKeys: Set<string>): PortextTable {
  const _key = claimKey(takenKeys, node.attrs.key)
  const width = tableWidth(node)
  const headerRows = headerRowCount(node)
  const alignment = columnAlignments(node)
  const takenRowKeys = new Set<string>()
  const rows: PortextTableRow[] = []
  node.forEach((row) => {
    const takenCellKeys = new Set<string>()
    const cells: PortextTableCell[] = []
    row.forEach((cell) => {
      const takenBlockKeys = new Set<string>()
      const value: PortextTextBlock[] = []
      cell.forEach((block) => value.push(textBlockToPt(block, takenBlockKeys)))
      cells.push({ _type: 'cell', _key: claimKey(takenCellKeys, cell.attrs.key), value })
    })
    // A broken table (no `tableEditing` to pad it) must not become a malformed PT value.
    while (cells.length < width) {
      const value = [textBlockToPt(node.type.schema.nodes.textblock!.create(), new Set())]
      cells.push({ _type: 'cell', _key: claimKey(takenCellKeys, null), value })
    }
    rows.push({ _type: 'row', _key: claimKey(takenRowKeys, row.attrs.key), cells })
  })
  return {
    _type: 'table',
    _key,
    headerRows,
    ...(alignment.some((align) => align !== null) ? { alignment } : null),
    rows
  }
}

function blockToPt(node: Node, takenKeys: Set<string>): PortextBlock {
  const { attrs } = node
  switch (node.type.name) {
    case 'textblock':
      return textBlockToPt(node, takenKeys)
    case 'table':
      return tableToPt(node, takenKeys)
    case 'callout': {
      const _key = claimKey(takenKeys, attrs.key)
      const takenContentKeys = new Set<string>()
      const content: PortextTextBlock[] = []
      node.forEach((child) => content.push(textBlockToPt(child, takenContentKeys)))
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
        _key: claimKey(takenKeys, attrs.key),
        ...present({ language: attrs.language }),
        code: attrs.code
      }
    case 'image':
      return {
        _type: 'image',
        _key: claimKey(takenKeys, attrs.key),
        src: attrs.src,
        ...present({
          alt: attrs.alt,
          title: attrs.title,
          width: attrs.width,
          height: attrs.height
        })
      }
    case 'horizontal_rule':
      return { _type: 'horizontal-rule', _key: claimKey(takenKeys, attrs.key) }
    case 'embed':
      return {
        _type: 'embed',
        _key: claimKey(takenKeys, attrs.key),
        url: attrs.url,
        ...present({ provider: attrs.provider })
      }
    default: {
      // `unknown`: the raw PT object, with its own key (a later sibling cannot take it).
      const value: PortextBlock = structuredClone(attrs.value)
      if (typeof value._key === 'string') takenKeys.add(value._key)
      return value
    }
  }
}

/**
 * The PT value of a document, in canonical form. A node whose `key` is `null`, or one that
 * repeats a sibling's (ProseMirror copies attributes when it splits a node), gets a fresh key on
 * every call; a plugin that stamps keys into the document keeps them stable.
 */
export function docToPt(doc: Node): PortextValue {
  const { schema } = doc.type
  if (doc.childCount === 1 && doc.firstChild!.eq(schema.nodes.textblock!.create())) return []
  const takenKeys = new Set<string>()
  const value: PortextValue = []
  doc.forEach((block) => value.push(blockToPt(block, takenKeys)))
  return value
}

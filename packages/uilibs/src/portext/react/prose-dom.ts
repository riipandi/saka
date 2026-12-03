import { GapCursor } from 'prosemirror-gapcursor'
import { DOMSerializer, type Node } from 'prosemirror-model'
import { NodeSelection, Plugin, PluginKey } from 'prosemirror-state'
import { CellSelection, TableView, columnResizingPluginKey } from 'prosemirror-tables'
import {
  Decoration,
  DecorationSet,
  type EditorView,
  type MarkViewConstructor
} from 'prosemirror-view'
import { toggleTaskChecked } from '../core/commands'
import { uploadPlugin } from './node-views/upload-placeholder'
import {
  alignStyles,
  calloutToneStyles,
  cellAlignStyles,
  classOf,
  isAlign,
  isCellAlign,
  isStyle,
  isTone,
  styleRoles,
  styleStyles
} from './prose-maps'
import { prose } from './prose.stylex'

// Where the prose styles meet ProseMirror's DOM (see the note in `prose.stylex.ts`). Each function
// here is one ProseMirror hook that takes a class: a node decoration for blocks, a mark view for
// inline code and links, a widget for the task checkbox and the gap cursor, and the `class` option
// of the drop cursor. The classes are the ones `stylex.props` generates, never written by hand.

/** The class of the drop cursor element, for the `dropCursorClass` option of `portextPlugins`. */
export const proseDropCursorClass = () => classOf('drop-cursor', prose.dropCursor)

interface Position {
  first: boolean
  last: boolean
  /** A list item that is the last of its list: the block after it gets the gap back. */
  endsList: boolean
}

function textblockClass(node: Node, { first, last, endsList }: Position): string {
  const { style: rawStyle, listItem, level, checked, textAlign } = node.attrs
  const style = isStyle(rawStyle) ? rawStyle : 'normal'
  const kind =
    listItem === 'bullet' || listItem === 'number' || listItem === 'task' ? listItem : null
  const glyph = Math.min(typeof level === 'number' ? level : 1, 3)
  const align = isAlign(textAlign) ? textAlign : null
  const key = [
    'block',
    style,
    kind,
    kind === 'bullet' ? glyph : null,
    kind === 'task' && checked === true ? 'done' : null,
    align,
    first ? 'first' : null,
    last ? 'last' : null,
    endsList ? 'end' : null
  ].join('|')
  return classOf(
    key,
    prose.block,
    styleRoles[style],
    styleStyles[style],
    kind && prose.item,
    kind && prose.marker,
    kind === 'bullet' &&
      (glyph === 1 ? prose.bullet1 : glyph === 2 ? prose.bullet2 : prose.bullet3),
    kind === 'number' && prose.number,
    kind === 'task' && checked === true && prose.taskChecked,
    // Core draws the placeholder on a plain paragraph only; the style reads `data-empty`.
    style === 'normal' && !kind && prose.placeholder,
    align && alignStyles[align],
    endsList && prose.listEnd,
    first && prose.first,
    last && prose.last
  )
}

function taskCheckbox(
  view: EditorView,
  getPos: () => number | undefined,
  checked: boolean,
  label: string
) {
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.checked = checked
  input.tabIndex = -1
  input.className = classOf('task-input', prose.taskInput)
  input.setAttribute('aria-label', label)
  input.addEventListener('change', () => {
    const pos = getPos()
    // The widget sits just inside its block; the command wants the block.
    const done =
      pos !== undefined &&
      view.editable &&
      toggleTaskChecked(pos - 1)(view.state, (tr) => view.dispatch(tr))
    // Not editable, or the block is gone: put the box back as the state has it.
    if (!done) input.checked = checked
  })
  // A press beside the 16 px box, inside the 24 px square, toggles it as a press on it does.
  const hit = document.createElement('span')
  hit.className = classOf('task-hit', prose.taskHit)
  hit.addEventListener('click', (event) => {
    if (event.target === hit) input.click()
  })
  hit.append(input)
  return hit
}

interface ProseOptions {
  /** The name of a task checkbox, read when the box is drawn. */
  taskLabel: () => string
  /** The text of the placeholder of an image that is uploading, read when it is drawn. */
  uploadLabel: (name: string) => string
}

function decorateChildren(
  parent: Node,
  start: number,
  decorations: Decoration[],
  options: ProseOptions
) {
  parent.forEach((child, offset, index) => {
    const pos = start + offset
    const end = pos + child.nodeSize
    const position: Position = {
      first: index === 0,
      last: index === parent.childCount - 1,
      endsList: false
    }
    const add = (className: string, from = pos, to = end) =>
      decorations.push(Decoration.node(from, to, { class: className }))
    const edges = `${position.first ? 'first' : ''}|${position.last ? 'last' : ''}`

    switch (child.type.name) {
      case 'textblock': {
        const next = parent.maybeChild(index + 1)
        const isItem = typeof child.attrs.listItem === 'string'
        position.endsList = isItem && !(next && typeof next.attrs.listItem === 'string')
        add(textblockClass(child, position))
        child.forEach((inline, inlineOffset) => {
          if (inline.type.name === 'mention') {
            const from = pos + 1 + inlineOffset
            add(classOf('mention', prose.mention), from, from + inline.nodeSize)
          }
        })
        if (child.attrs.listItem === 'task') {
          const checked = child.attrs.checked === true
          decorations.push(
            Decoration.widget(
              pos + 1,
              (view, getPos) => taskCheckbox(view, getPos, checked, options.taskLabel()),
              { side: -1, key: `task-${checked}`, ignoreSelection: true, stopEvent: () => true }
            )
          )
        }
        break
      }
      case 'callout': {
        const tone = isTone(child.attrs.tone) ? child.attrs.tone : 'note'
        add(
          classOf(
            `callout|${tone}|${edges}`,
            prose.callout,
            calloutToneStyles[tone],
            position.first && prose.first,
            position.last && prose.last
          )
        )
        decorateChildren(child, pos + 1, decorations, options)
        break
      }
      // The blocks a node view draws: only their place in the flow is decorated.
      case 'code_block':
      case 'image':
      case 'embed':
      case 'snippet':
        add(classOf(`node|${edges}`, prose.nodeBlock, position.last && prose.last))
        break
      case 'horizontal_rule':
        add(classOf('divider', prose.divider))
        break
      case 'table':
        // The wrapper and the `<table>` are `ProseTableView`'s; the cells are decorated here.
        child.forEach((row, rowOffset) => {
          const rowPos = pos + 1 + rowOffset
          row.forEach((cell, cellOffset) => {
            const cellPos = rowPos + 1 + cellOffset
            const align = isCellAlign(cell.attrs.align) ? cell.attrs.align : null
            const header = cell.type.name === 'table_header'
            add(
              classOf(
                `cell|${header}|${align}`,
                prose.cell,
                header && prose.headerCell,
                align && cellAlignStyles[align]
              ),
              cellPos,
              cellPos + cell.nodeSize
            )
            decorateChildren(cell, cellPos + 1, decorations, options)
          })
        })
        break
      default:
        // A block the schema does not know: a labelled box.
        if (child.isAtom && child.isBlock) {
          add(classOf(`atom|${edges}`, prose.box, prose.atom, position.last && prose.last))
        }
    }
  })
}

const blocksKey = new PluginKey<DecorationSet>('portextProseBlocks')

/**
 * The prose class of every block, and the task checkboxes. Rebuilt on a document change only, as
 * the list numbering is (`core/plugins/list-numbering.ts`); core decorates the same nodes with
 * `data-number` and `data-placeholder`, and ProseMirror merges the attributes.
 */
function blocksPlugin(options: ProseOptions) {
  const build = (doc: Node) => {
    const decorations: Decoration[] = []
    decorateChildren(doc, 0, decorations, options)
    return DecorationSet.create(doc, decorations)
  }
  return new Plugin<DecorationSet>({
    key: blocksKey,
    state: {
      init: (_config, { doc }) => build(doc),
      apply: (tr, set) => (tr.docChanged ? build(tr.doc) : set)
    },
    props: { decorations: (state) => blocksKey.getState(state) }
  })
}

const gapCursor = () => {
  const dom = document.createElement('div')
  dom.className = classOf('gap', prose.gap)
  const bar = document.createElement('div')
  bar.className = classOf('gap-bar', prose.gapBar)
  dom.append(bar)
  return dom
}

/**
 * What follows the selection: the outline of a selected node, the fill of selected table cells, and
 * the gap cursor. The gap cursor plugin draws a `div` that nothing styles (it has no class option);
 * this draws the visible line beside it.
 */
const focusingTypes = new Set(['code_block', 'snippet'])

function selectionPlugin() {
  return new Plugin({
    props: {
      decorations({ doc, selection }) {
        // A code block or a snippet takes the focus when it is selected, and its frame draws the ring.
        if (selection instanceof NodeSelection && !focusingTypes.has(selection.node.type.name)) {
          return DecorationSet.create(doc, [
            Decoration.node(selection.from, selection.to, {
              class: classOf('selected-node', prose.selectedNode)
            })
          ])
        }
        if (selection instanceof CellSelection) {
          const decorations: Decoration[] = []
          selection.forEachCell((cell, pos) =>
            decorations.push(
              Decoration.node(pos, pos + cell.nodeSize, {
                class: classOf('selected-cell', prose.selectedCell)
              })
            )
          )
          return DecorationSet.create(doc, decorations)
        }
        if (selection instanceof GapCursor) {
          return DecorationSet.create(doc, [
            Decoration.widget(selection.head, gapCursor, { key: 'portext-gap-cursor' })
          ])
        }
        return null
      }
    }
  })
}

/** The plugins that carry the prose classes to ProseMirror's DOM. Add them to the editor's plugins. */
export const prosePlugins = (options: ProseOptions): Plugin[] => [
  blocksPlugin(options),
  selectionPlugin(),
  uploadPlugin((name) => options.uploadLabel(name)),
  resizeStylePlugin(),
  arrowPlugin()
]

function classedMarkView(className: string, onlyTag?: string): MarkViewConstructor {
  return (mark, _view, inline) => {
    const { dom, contentDOM } = DOMSerializer.renderSpec(
      document,
      mark.type.spec.toDOM!(mark, inline)
    )
    // An unsafe link renders as a plain span (`core/pm-schema.ts`) and stays unstyled.
    if (dom instanceof HTMLElement && (!onlyTag || dom.tagName === onlyTag)) {
      dom.className = className
    }
    return { dom, contentDOM }
  }
}

/** Mark views that give inline code and links their class; the other marks use the browser's own tags. */
export const proseMarkViews = () => ({
  code: classedMarkView(classOf('code-mark', prose.inlineCode)),
  link: classedMarkView(classOf('link-mark', prose.link), 'A')
})

// ── Tables ───────────────────────────────────────────────────────────────────────────────────

/**
 * The table of the editor: `prosemirror-tables`' own view (a wrapper that scrolls, a `<table>`, and
 * the `<colgroup>` that holds the widths), with the prose classes on the wrapper and the table.
 * `portextPlugins` hands it to `columnResizing`.
 */
export class ProseTableView extends TableView {
  constructor(node: Node, defaultCellMinWidth: number) {
    super(node, defaultCellMinWidth)
    this.dom.className = classOf('table-wrapper', prose.tableWrapper)
    // The wrapper scrolls a table wider than the column. A cell is editable text, which is not a
    // tab stop, so without this a keyboard has no way to pan a scroll box with no control in it.
    this.dom.tabIndex = 0
    this.table.className = classOf('table', prose.table)
  }
}

/**
 * The two things `columnResizing` draws with a class of its own that a StyleX sheet cannot select:
 * the grip on a column border (a widget the library creates, which this gives the grip's class
 * after each update) and the `col-resize` cursor (`resize-cursor` on the editable, which this
 * replaces with the cursor's class). A class patched onto a widget does not reach ProseMirror's
 * observer: it ignores a widget's attribute changes.
 */
function resizeStylePlugin() {
  const handleClass = classOf('resize-handle', prose.resizeHandle).split(' ')
  const cursorClass = classOf('resize-cursor', prose.resizeCursor)
  const patch = (view: EditorView) => {
    for (const handle of view.dom.querySelectorAll<HTMLElement>(
      '.column-resize-handle:not([data-resize-styled])'
    )) {
      handle.classList.add(...handleClass)
      handle.dataset.resizeStyled = ''
    }
  }
  return new Plugin({
    props: {
      attributes: (state): Record<string, string> =>
        (columnResizingPluginKey.getState(state)?.activeHandle ?? -1) > -1
          ? { class: cursorClass }
          : {}
    },
    view(view) {
      patch(view)
      return { update: patch }
    }
  })
}

// ── Arrow keys ───────────────────────────────────────────────────────────────────────────────

const arrows = new WeakMap<EditorView, 'up' | 'down'>()

/**
 * Which way the last arrow key moved, `'down'` for ArrowDown and ArrowRight. A code block or a
 * snippet that the arrows select takes the focus (`node-views/`) and puts its cursor at the edge
 * the user came in from: the start after a move down, the end after a move up.
 */
export const lastArrow = (view: EditorView) => arrows.get(view) ?? 'down'

/**
 * Records the direction a node view hands the cursor on, for a key that CodeMirror handled and
 * ProseMirror therefore never saw: the block the cursor arrives in reads it with `lastArrow`.
 */
export const rememberArrow = (view: EditorView, direction: 'up' | 'down') =>
  void arrows.set(view, direction)

function arrowPlugin() {
  return new Plugin({
    props: {
      handleDOMEvents: {
        keydown(view, event) {
          if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') arrows.set(view, 'up')
          else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') arrows.set(view, 'down')
          return false
        }
      }
    }
  })
}

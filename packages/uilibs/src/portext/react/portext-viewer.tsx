/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
/**
 * Draws a Portable Text value as read-only content, with the prose styles the editor uses.
 *
 * @see: https://www.portabletext.org
 * @see: https://github.com/portabletext/react-portabletext
 *
 * Anatomy:
 * <PortextViewer>        the root, one element per block as the value lists them
 *   <p> <h1…h6> <blockquote>   text blocks, with decorators and links inside
 *   <ul> <ol> <li>             lists, one list nested in the item of its parent
 *   <pre> <img> <hr>           code, image, divider
 *   <div> <table> <Card>       callout, table, embed link card
 * </PortextViewer>
 */

import {
  PortableText,
  type PortableTextBlock,
  type PortableTextComponentProps,
  type PortableTextComponents,
  type PortableTextMarkComponentProps,
  type PortableTextTypeComponentProps,
  type ReactPortableTextList
} from '@portabletext/react'
import { LIST_NEST_MODE_HTML, nestLists, uriLooksSafe } from '@portabletext/toolkit'
import type { PortableTextListItemBlock } from '@portabletext/types'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import type { PartProps } from '../../styles/types'
import { focusRing } from '../../styles/utils.stylex'
import { highlightCode } from '../core/highlight'
import { findLanguage } from '../core/languages'
import { isSafeImageSrc } from '../core/safe-url'
import type { PortextValue } from '../core/types'
import { LiveStatus, PortextCopyButton, useCopy } from './copy-button'
import { PortextEmbed } from './embed-frame'
import { PortextInlineHtml } from './inline-html'
import { defaultPortextViewerLabels, mergeLabels, type PortextViewerLabels } from './labels'
import { codeStyles, tableStyles } from './node-views/node-views.stylex'
import {
  alignStyles,
  calloutToneStyles,
  cellAlignStyles,
  isAlign,
  isCellAlign,
  isTone,
  styleRoles,
  styleStyles
} from './prose-maps'
import { prose, proseSizes, proseTokens } from './prose.stylex'
import { PortextSnippetFrame } from './snippet-frame'
import { useLanguage } from './use-language'

/** Since v0.3.0. */
export type PortextViewerSize = 'small' | 'medium' | 'large'

/**
 * The viewer's props, and the attributes of a `div` on its root (`id`, `ref`, `aria-*`, `data-*`),
 * which were added in v0.6.0.
 * Since v0.3.0.
 */
export interface PortextViewerProps extends PartProps<React.ComponentProps<'div'>, 'children'> {
  /** The Portable Text to draw. A block of a type the viewer does not know is drawn as a labelled box. */
  value?: PortextValue
  /** The type of the text: the same `size` the editor takes. Default `medium`. */
  size?: PortextViewerSize
  /** Every string the viewer renders or names, in English by default. */
  labels?: Partial<PortextViewerLabels>
  /**
   * Draws a mention. The chip is the default, with no link, because `uilibs` knows no routes: pass
   * this to link it to a profile. Receives the mention's `id`, `label`, and `kind`.
   */
  renderMention?: (mention: { id: string; label: string; kind?: string }) => React.ReactNode
  /**
   * Draws a line number gutter in code blocks, as the editor's `features.codeLineNumbers` does.
   * The numbers are hidden from assistive technology and from a text selection, so copying a block
   * (and its Copy button) gives the code alone. Default `false`. Since v0.7.0.
   */
  codeLineNumbers?: boolean
}

// ── What the blocks read ─────────────────────────────────────────────────────────────────────
// The component map below lives at module level, so its components keep their identity from one
// render to the next. A host that writes `labels` or `renderMention` inline gets new objects each
// render; reading them from this context changes what the blocks show and never what they are, so
// React keeps their elements (an embed keeps its frame) instead of mounting the tree again.

interface ViewerEnv {
  labels: PortextViewerLabels
  renderMention: PortextViewerProps['renderMention']
  codeLineNumbers: boolean
}

const ViewerEnvContext = React.createContext<ViewerEnv>({
  labels: defaultPortextViewerLabels,
  renderMention: undefined,
  codeLineNumbers: false
})

const useViewerLabels = () => React.useContext(ViewerEnvContext).labels

// ── Where a block sits ───────────────────────────────────────────────────────────────────────
// The first block of a container drops its top margin and the last its bottom margin, as the
// editor's decorations do. `@portabletext/react` hands a component its `index` but not the length,
// so each container (the root, a callout, a table cell) tells its blocks how many there are, as
// the library counts them: a list is one entry however many items it holds.

/** The least a column with no stored width gets, in CSS pixels, before the table scrolls instead. */
const unsizedColumnMinWidth = 96

const BlockCount = React.createContext(0)
/** The depth of the list a block is in: 0 outside any list. */
const ListDepth = React.createContext(0)

function useEdges(index: number) {
  const count = React.useContext(BlockCount)
  // A block inside a list item (a heading item) has no siblings to space against.
  const inList = React.useContext(ListDepth) > 0
  return { first: inList || index === 0, last: inList || index === count - 1 }
}

function Blocks({ value }: { value: unknown }) {
  const blocks = Array.isArray(value) ? value : []
  const count = React.useMemo(
    () => nestLists(blocks, LIST_NEST_MODE_HTML).length,
    // `blocks` is `value` itself when it is an array.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [value]
  )
  return (
    <BlockCount.Provider value={count}>
      <ListDepth.Provider value={0}>
        <PortableText value={blocks} components={components} onMissingComponent={false} />
      </ListDepth.Provider>
    </BlockCount.Provider>
  )
}

// ── Text ─────────────────────────────────────────────────────────────────────────────────────

interface BlockValue {
  textAlign?: unknown
  checked?: unknown
  listItem?: unknown
}

const alignOf = (value: BlockValue) =>
  isAlign(value.textAlign) ? alignStyles[value.textAlign] : null

const tags = {
  normal: 'p',
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
  h4: 'h4',
  h5: 'h5',
  h6: 'h6',
  blockquote: 'blockquote'
} as const

function textBlock(style: keyof typeof tags) {
  const Tag = tags[style]
  return function PortextBlock({
    children,
    value,
    index
  }: PortableTextComponentProps<PortableTextBlock>) {
    const { first, last } = useEdges(index)
    return (
      <Tag
        {...stylex.props(
          prose.block,
          styleRoles[style],
          styleStyles[style],
          alignOf(value),
          first && prose.first,
          last && prose.last
        )}
      >
        {children}
      </Tag>
    )
  }
}

// ── Marks ────────────────────────────────────────────────────────────────────────────────────

interface LinkMark {
  _type: string
  href?: unknown
  title?: unknown
  blank?: unknown
}

/** A link is an `<a>` only when its address is one a link may have; otherwise its text stands alone. */
function LinkMarkView({ children, value }: PortableTextMarkComponentProps<LinkMark>) {
  const href = value?.href
  if (typeof href !== 'string' || !uriLooksSafe(href)) return <>{children}</>
  const blank = value?.blank === true
  return (
    <a
      href={href}
      title={typeof value?.title === 'string' ? value.title : undefined}
      target={blank ? '_blank' : undefined}
      rel={blank ? 'noopener noreferrer' : undefined}
      {...stylex.props(prose.link)}
    >
      {children}
    </a>
  )
}

// `@portabletext/react` 8 no longer gives the map literals a contextual parameter type, so each
// entry names its props.
const marks: NonNullable<PortableTextComponents['marks']> = {
  // The default underline writes an inline `style`.
  underline: ({ children }: PortableTextMarkComponentProps) => <u>{children}</u>,
  code: ({ children }: PortableTextMarkComponentProps) => (
    <code {...stylex.props(prose.inlineCode)}>{children}</code>
  ),
  sub: ({ children }: PortableTextMarkComponentProps) => <sub>{children}</sub>,
  sup: ({ children }: PortableTextMarkComponentProps) => <sup>{children}</sup>,
  link: LinkMarkView,
  // The default draws a `span` with a class of its own; the text of a mark nobody knows stays.
  unknownMark: ({ children }: PortableTextMarkComponentProps) => <>{children}</>
}

// ── Lists ────────────────────────────────────────────────────────────────────────────────────

function listOf(Tag: 'ul' | 'ol') {
  return function PortextList({
    children,
    index
  }: PortableTextComponentProps<ReactPortableTextList>) {
    const depth = React.useContext(ListDepth)
    const { last } = useEdges(index)
    return (
      <Tag
        {...stylex.props(
          depth === 0 ? prose.viewerList : prose.viewerListNested,
          depth === 0 && last && prose.last
        )}
      >
        <ListDepth.Provider value={depth + 1}>{children}</ListDepth.Provider>
      </Tag>
    )
  }
}

/** The glyph of a bullet by how deep its list is nested: three, then the third again. */
const bullets = [prose.bullet1, prose.bullet2, prose.bullet3] as const

function ListItemView({
  children,
  value,
  index
}: PortableTextComponentProps<PortableTextListItemBlock>) {
  const labels = useViewerLabels()
  // `ListDepth` is one more than the list this item is in, which is one for a first-level item.
  const depth = React.useContext(ListDepth)
  const kind = value.listItem
  const checked = (value as BlockValue).checked === true
  return (
    <li
      data-number={kind === 'number' ? index + 1 : undefined}
      {...stylex.props(
        prose.viewerItem,
        index === 0 && prose.viewerItemFirst,
        prose.marker,
        kind === 'bullet' && bullets[Math.min(depth, 3) - 1],
        kind === 'number' && prose.number,
        kind === 'task' && checked && prose.taskChecked,
        alignOf(value)
      )}
    >
      {kind === 'task' ? (
        <input
          type='checkbox'
          checked={checked}
          readOnly
          tabIndex={-1}
          aria-label={checked ? labels.taskDone : labels.taskTodo}
          // A box that only shows state: a press leaves it as it is.
          onClick={(event) => event.preventDefault()}
          {...stylex.props(prose.taskBox)}
        />
      ) : null}
      {children}
    </li>
  )
}

// ── Objects ──────────────────────────────────────────────────────────────────────────────────

function CodeBlockView({
  value,
  index
}: PortableTextTypeComponentProps<{ code?: unknown; language?: unknown }>) {
  const { labels, codeLineNumbers } = React.useContext(ViewerEnvContext)
  const { first, last } = useEdges(index)
  const code = typeof value.code === 'string' ? value.code : ''
  const language =
    typeof value.language === 'string' && value.language !== '' ? value.language : undefined
  // The grammar loads on demand (`@codemirror/language-data`): the code is plain until it arrives.
  const support = useLanguage(language)
  const tokens = React.useMemo(() => highlightCode(code, support?.language.parser), [code, support])
  const copy = useCopy({ copied: labels.copied, failed: labels.copyFailed })
  const name = language ? (findLanguage(language)?.name ?? language) : labels.plainText
  return (
    <div
      {...stylex.props(codeStyles.frame, prose.nodeBlock, first && prose.first, last && prose.last)}
    >
      <div {...stylex.props(codeStyles.strip)}>
        <span {...stylex.props(codeStyles.label)}>{name}</span>
        <PortextCopyButton
          label={labels.copyCode}
          variant='faded'
          copied={copy.copied}
          onCopy={() => void copy.copy(code)}
        />
        <LiveStatus status={copy.status} />
      </div>
      <pre
        // A long line scrolls inside the block, so the block takes the keyboard to be read.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        data-language={language}
        {...stylex.props(
          prose.codeBlock,
          codeStyles.viewerPre,
          codeLineNumbers && codeStyles.viewerPreNumbered
        )}
      >
        {codeLineNumbers ? (
          <span aria-hidden data-portext='line-numbers' {...stylex.props(codeStyles.viewerNumbers)}>
            {Array.from({ length: code.split('\n').length }, (_, line) => line + 1).join('\n')}
          </span>
        ) : null}
        <code {...stylex.props(codeStyles.viewerCode)}>
          {tokens.map((token, position) =>
            token.kinds.length === 0 ? (
              token.text
            ) : (
              <span
                key={position}
                {...stylex.props(...token.kinds.map((kind) => proseTokens[kind]))}
              >
                {token.text}
              </span>
            )
          )}
        </code>
      </pre>
    </div>
  )
}

function ImageView({
  value,
  index
}: PortableTextTypeComponentProps<{
  src?: unknown
  alt?: unknown
  title?: unknown
  width?: unknown
  height?: unknown
}>) {
  const { last } = useEdges(index)
  // An unsafe or missing source draws nothing: there is no image to name.
  if (typeof value.src !== 'string' || !isSafeImageSrc(value.src)) return null
  return (
    <img
      src={value.src}
      alt={typeof value.alt === 'string' ? value.alt : ''}
      title={typeof value.title === 'string' ? value.title : undefined}
      width={typeof value.width === 'number' ? value.width : undefined}
      height={typeof value.height === 'number' ? value.height : undefined}
      loading='lazy'
      referrerPolicy='no-referrer'
      {...stylex.props(prose.block, prose.image, last && prose.last)}
    />
  )
}

function MentionView({
  value
}: PortableTextTypeComponentProps<{ id?: unknown; label?: unknown; kind?: unknown }>) {
  const { renderMention: render } = React.useContext(ViewerEnvContext)
  const id = typeof value.id === 'string' ? value.id : ''
  const label = typeof value.label === 'string' ? value.label : ''
  if (label === '') return null
  if (render) {
    const kind = typeof value.kind === 'string' ? value.kind : undefined
    return <>{render({ id, label, ...(kind ? { kind } : null) })}</>
  }
  return (
    <span data-mention-id={id} {...stylex.props(prose.mention)}>
      @{label}
    </span>
  )
}

function DividerView({ index }: PortableTextTypeComponentProps<unknown>) {
  const { last } = useEdges(index)
  return <hr {...stylex.props(prose.divider, last && prose.last)} />
}

function EmbedView({ value, index }: PortableTextTypeComponentProps<{ url?: unknown }>) {
  const labels = useViewerLabels()
  const { last } = useEdges(index)
  const url = typeof value.url === 'string' ? value.url : ''
  return (
    <div {...stylex.props(prose.nodeBlock, last && prose.last)}>
      <PortextEmbed url={url} labels={labels} />
    </div>
  )
}

function SnippetView({
  value,
  index
}: PortableTextTypeComponentProps<{
  html?: unknown
  css?: unknown
  js?: unknown
  mode?: unknown
}>) {
  const labels = useViewerLabels()
  const { last } = useEdges(index)
  const html = typeof value.html === 'string' ? value.html : ''
  const css = typeof value.css === 'string' ? value.css : ''
  const js = typeof value.js === 'string' ? value.js : ''
  return (
    <div {...stylex.props(prose.nodeBlock, last && prose.last)}>
      {value.mode === 'inline' ? (
        <PortextInlineHtml html={html} labels={labels} />
      ) : (
        <PortextSnippetFrame
          html={html}
          css={css}
          js={js}
          title={labels.snippetFrame}
          empty={labels.snippetEmpty}
        />
      )}
    </div>
  )
}

function CalloutView({
  value,
  index
}: PortableTextTypeComponentProps<{ tone?: unknown; content?: unknown }>) {
  const labels = useViewerLabels()
  const { first, last } = useEdges(index)
  const tone = isTone(value.tone) ? value.tone : 'note'
  return (
    <div
      role='note'
      {...stylex.props(
        prose.callout,
        calloutToneStyles[tone],
        first && prose.first,
        last && prose.last
      )}
    >
      <div {...stylex.props(prose.calloutTitle)}>{labels.calloutTone(tone)}</div>
      <Blocks value={value.content} />
    </div>
  )
}

interface TableRowValue {
  _key?: string
  cells?: TableCellValue[]
}

interface TableCellValue {
  _key?: string
  value?: unknown
}

interface TableValue {
  headerRows?: unknown
  alignment?: unknown
  columnWidths?: unknown
  rows?: unknown
}

function TableView({ value, index }: PortableTextTypeComponentProps<TableValue>) {
  const labels = useViewerLabels()
  const { last } = useEdges(index)
  const rows: TableRowValue[] = Array.isArray(value.rows) ? value.rows : []
  const headerRows = typeof value.headerRows === 'number' ? value.headerRows : 0
  const alignment = Array.isArray(value.alignment) ? (value.alignment as unknown[]) : []
  const widths: unknown[] = Array.isArray(value.columnWidths) ? value.columnWidths : []
  const numbers = widths.filter((width): width is number => typeof width === 'number')
  // With every column's width stored the table is exactly that wide. A partial set leaves the
  // table full width, the columns without a width share the rest (`table-layout: fixed`), and the
  // table is never narrower than the stored widths plus `unsizedColumnMinWidth` for each of those:
  // on a narrow page the box scrolls instead of squeezing a column to a word's half.
  const sized = widths.length > 0 && numbers.length === widths.length
  const total = numbers.reduce((sum, width) => sum + width, 0)
  const floor = total + (widths.length - numbers.length) * unsizedColumnMinWidth

  const renderRow = (row: (typeof rows)[number], header: boolean) => (
    <tr key={row._key}>
      {(row.cells ?? []).map((cell, column) => {
        const align = isCellAlign(alignment[column]) ? cellAlignStyles[alignment[column]] : null
        const Cell = header ? 'th' : 'td'
        return (
          <Cell
            key={cell._key ?? column}
            scope={header ? 'col' : undefined}
            {...stylex.props(prose.cell, header && prose.headerCell, align)}
          >
            <Blocks value={cell.value} />
          </Cell>
        )
      })}
    </tr>
  )

  return (
    // The box scrolls when the table is wider than the page; the table never overflows the page.
    <div
      role='region'
      aria-label={labels.tableRegion}
      // A box that scrolls takes focus, or a keyboard cannot reach the part off screen.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      {...stylex.props(focusRing.root, prose.viewerTableBox, last && prose.last)}
    >
      <table
        {...stylex.props(
          prose.table,
          sized ? tableStyles.fixed(total) : numbers.length > 0 && tableStyles.floor(floor)
        )}
      >
        {widths.length > 0 ? (
          <colgroup>
            {widths.map((width, column) => (
              <col
                key={column}
                {...stylex.props(typeof width === 'number' ? tableStyles.col(width) : null)}
              />
            ))}
          </colgroup>
        ) : null}
        {headerRows > 0 ? (
          <thead>{rows.slice(0, headerRows).map((row) => renderRow(row, true))}</thead>
        ) : null}
        <tbody>{rows.slice(headerRows).map((row) => renderRow(row, false))}</tbody>
      </table>
    </div>
  )
}

function UnknownBlock({ value, index, isInline }: PortableTextComponentProps<{ _type: string }>) {
  const labels = useViewerLabels()
  const { last } = useEdges(index)
  const text = labels.unsupportedBlock(value._type)
  if (isInline) return <span {...stylex.props(prose.empty)}>{text}</span>
  return (
    <div role='note' {...stylex.props(prose.box, last && prose.last)}>
      {text}
    </div>
  )
}

// ── The component map ────────────────────────────────────────────────────────────────────────

// The objects that hold blocks (a callout, a table cell) draw them with this same map.
const components: PortableTextComponents = {
  block: {
    normal: textBlock('normal'),
    h1: textBlock('h1'),
    h2: textBlock('h2'),
    h3: textBlock('h3'),
    h4: textBlock('h4'),
    h5: textBlock('h5'),
    h6: textBlock('h6'),
    blockquote: textBlock('blockquote')
  },
  // A style this viewer does not know is a paragraph, the library's own fallback.
  unknownBlockStyle: textBlock('normal'),
  list: { bullet: listOf('ul'), number: listOf('ol'), task: listOf('ul') },
  unknownList: listOf('ul'),
  listItem: ListItemView,
  unknownListItem: ListItemView,
  marks,
  unknownType: UnknownBlock,
  types: {
    code: CodeBlockView,
    mention: MentionView,
    snippet: SnippetView,
    image: ImageView,
    'horizontal-rule': DividerView,
    embed: EmbedView,
    callout: CalloutView,
    table: TableView
  }
}

/**
 * Renders as a `div` and takes its attributes (`id`, `role`, `aria-*`, `data-*`, `ref`, handlers)
 * except `className`, `style`, and `children`. A block with a type this viewer does not know is
 * drawn as a box that names the type, and a link or image with an address that is not safe is
 * drawn without the address. Since v0.3.0.
 */
export function PortextViewer({
  value = [],
  size = 'medium',
  labels: labelOverrides,
  renderMention,
  codeLineNumbers = false,
  style,
  ...rest
}: PortextViewerProps) {
  const labels = React.useMemo(
    () => mergeLabels(defaultPortextViewerLabels, labelOverrides),
    [labelOverrides]
  )
  const env = React.useMemo(
    () => ({ labels, renderMention, codeLineNumbers }),
    [labels, renderMention, codeLineNumbers]
  )
  return (
    <div {...rest} {...stylex.props(prose.viewer, proseSizes[size], style)}>
      <ViewerEnvContext value={env}>
        <Blocks value={value} />
      </ViewerEnvContext>
    </div>
  )
}

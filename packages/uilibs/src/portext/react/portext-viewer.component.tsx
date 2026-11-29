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
import { Card, CardContent } from '../../extra/card'
import { Link } from '../../extra/link'
import { Text } from '../../extra/text'
import type { StyleProp } from '../../styles/types'
import { focusRing } from '../../styles/utils.stylex'
import { matchEmbed } from '../core/embed'
import { highlightCode } from '../core/highlight'
import { isHttpUrl, isSafeImageSrc } from '../core/safe-url'
import type { PortextValue } from '../core/types'
import { codeParserFor } from './code-parsers'
import { defaultPortextViewerLabels, type PortextViewerLabels } from './labels'
import {
  alignStyles,
  calloutToneStyles,
  cellAlignStyles,
  isAlign,
  isCellAlign,
  isTone,
  styleStyles
} from './prose-maps'
import { prose, proseSizes, proseTokens } from './prose.stylex'

export type PortextViewerSize = 'small' | 'medium' | 'large'

export interface PortextViewerProps extends StyleProp {
  /** The Portable Text to draw. A block of a type the viewer does not know is drawn as a labelled box. */
  value?: PortextValue
  /** The type of the text: the same `size` the editor takes. Default `medium`. */
  size?: PortextViewerSize
  /** Every string the viewer renders or names, in English by default. */
  labels?: Partial<PortextViewerLabels>
}

// ── Where a block sits ───────────────────────────────────────────────────────────────────────
// The first block of a container drops its top margin and the last its bottom margin, as the
// editor's decorations do. `@portabletext/react` hands a component its `index` but not the length,
// so each container (the root, a callout, a table cell) tells its blocks how many there are, as
// the library counts them: a list is one entry however many items it holds.

const BlockCount = React.createContext(0)
/** The depth of the list a block is in: 0 outside any list. */
const ListDepth = React.createContext(0)

function useEdges(index: number) {
  const count = React.useContext(BlockCount)
  // A block inside a list item (a heading item) has no siblings to space against.
  const inList = React.useContext(ListDepth) > 0
  return { first: inList || index === 0, last: inList || index === count - 1 }
}

function Blocks({ value, components }: { value: unknown; components: PortableTextComponents }) {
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

const marks: NonNullable<PortableTextComponents['marks']> = {
  // The default underline writes an inline `style`.
  underline: ({ children }) => <u>{children}</u>,
  code: ({ children }) => <code {...stylex.props(prose.inlineCode)}>{children}</code>,
  sub: ({ children }) => <sub>{children}</sub>,
  sup: ({ children }) => <sup>{children}</sup>,
  link: LinkMarkView,
  // The default draws a `span` with a class of its own; the text of a mark nobody knows stays.
  unknownMark: ({ children }) => <>{children}</>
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
  index,
  labels
}: PortableTextComponentProps<PortableTextListItemBlock> & { labels: PortextViewerLabels }) {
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
  const { first, last } = useEdges(index)
  const code = typeof value.code === 'string' ? value.code : ''
  const language = typeof value.language === 'string' ? value.language : undefined
  const tokens = React.useMemo(() => highlightCode(code, codeParserFor(language)), [code, language])
  return (
    <pre
      // A long line scrolls inside the block, so the block takes the keyboard to be read.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      data-language={language}
      {...stylex.props(focusRing.root, prose.codeBlock, first && prose.first, last && prose.last)}
    >
      <code>
        {tokens.map((token, position) =>
          token.kinds.length === 0 ? (
            token.text
          ) : (
            <span key={position} {...stylex.props(...token.kinds.map((kind) => proseTokens[kind]))}>
              {token.text}
            </span>
          )
        )}
      </code>
    </pre>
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
      {...stylex.props(prose.block, prose.image, last && prose.last)}
    />
  )
}

function DividerView({ index }: PortableTextTypeComponentProps<unknown>) {
  const { last } = useEdges(index)
  return <hr {...stylex.props(prose.divider, last && prose.last)} />
}

function EmbedView({
  value,
  index,
  labels
}: PortableTextTypeComponentProps<{ url?: unknown }> & { labels: PortextViewerLabels }) {
  const { last } = useEdges(index)
  const url = typeof value.url === 'string' ? value.url.trim() : ''
  // Iframes come with phase 9; until then every embed is a link, and only an `http(s)` one.
  if (!isHttpUrl(url)) return null
  const provider = matchEmbed(url)?.provider
  return (
    <Card size='small' style={[prose.block, last && prose.last]}>
      <CardContent>
        {provider ? (
          <Text variant='caption-1' color='neutral-faded'>
            {labels.embedProvider(provider)}
          </Text>
        ) : null}
        <Link href={url} target='_blank' rel='noopener noreferrer' style={prose.embedLink}>
          {url}
        </Link>
      </CardContent>
    </Card>
  )
}

function CalloutView({
  value,
  index,
  labels,
  components
}: PortableTextTypeComponentProps<{ tone?: unknown; content?: unknown }> & {
  labels: PortextViewerLabels
  components: PortableTextComponents
}) {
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
      <Blocks value={value.content} components={components} />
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
  rows?: unknown
}

function TableView({
  value,
  index,
  components
}: PortableTextTypeComponentProps<TableValue> & { components: PortableTextComponents }) {
  const { last } = useEdges(index)
  const rows: TableRowValue[] = Array.isArray(value.rows) ? value.rows : []
  const headerRows = typeof value.headerRows === 'number' ? value.headerRows : 0
  const alignment = Array.isArray(value.alignment) ? (value.alignment as unknown[]) : []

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
            <Blocks value={cell.value} components={components} />
          </Cell>
        )
      })}
    </tr>
  )

  return (
    <table {...stylex.props(prose.table, last && prose.last)}>
      {headerRows > 0 ? (
        <thead>{rows.slice(0, headerRows).map((row) => renderRow(row, true))}</thead>
      ) : null}
      <tbody>{rows.slice(headerRows).map((row) => renderRow(row, false))}</tbody>
    </table>
  )
}

function UnknownBlock({
  value,
  index,
  isInline,
  labels
}: PortableTextComponentProps<{ _type: string }> & { labels: PortextViewerLabels }) {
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

function createComponents(labels: PortextViewerLabels): PortableTextComponents {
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
    listItem: (props) => <ListItemView {...props} labels={labels} />,
    unknownListItem: (props) => <ListItemView {...props} labels={labels} />,
    marks,
    unknownType: (props) => <UnknownBlock {...props} labels={labels} />,
    types: {
      code: CodeBlockView,
      image: ImageView,
      'horizontal-rule': DividerView,
      embed: (props) => <EmbedView {...props} labels={labels} />,
      callout: (props) => <CalloutView {...props} labels={labels} components={components} />,
      table: (props) => <TableView {...props} components={components} />
    }
  }
  return components
}

/**
 * Renders as a `div`. A block with a type this viewer does not know is drawn as a box that names
 * the type, and a link or image with an address that is not safe is drawn without the address.
 */
export function PortextViewer({
  value = [],
  size = 'medium',
  labels: labelOverrides,
  style
}: PortextViewerProps) {
  const labels = React.useMemo(
    () => ({ ...defaultPortextViewerLabels, ...labelOverrides }),
    [labelOverrides]
  )
  const components = React.useMemo(() => createComponents(labels), [labels])
  return (
    <div {...stylex.props(prose.viewer, proseSizes[size], style)}>
      <Blocks value={value} components={components} />
    </div>
  )
}

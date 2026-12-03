import type {
  PortableTextBlock,
  PortableTextMarkDefinition,
  PortableTextSpan
} from '@portabletext/types'
import type {
  PortextCalloutTone,
  PortextList,
  PortextSnippetMode,
  PortextStyle,
  PortextTextAlign
} from './schema'

/** Since v0.3.0. */
export interface PortextLinkMarkDef extends PortableTextMarkDefinition {
  _type: 'link'
  href: string
  title?: string
  blank?: boolean
}

/** Since v0.3.0. */
export interface PortextSpan extends PortableTextSpan {
  _key: string
}

/**
 * An inline object: one atomic `@name` token that keeps its `id` when the label changes.
 * Since v0.3.0.
 */
export interface PortextMention {
  _type: 'mention'
  _key: string
  id: string
  label: string
  kind?: string
}

/** What the mention menu offers; choosing it inserts a `PortextMention`. Since v0.3.0. */
export interface PortextMentionItem {
  id: string
  label: string
  kind?: string
  /** The line under the label in the menu; never stored. */
  description?: string
}

/** Since v0.3.0. */
export interface PortextTextBlock extends PortableTextBlock<
  PortextLinkMarkDef,
  PortextSpan | PortextMention,
  PortextStyle,
  PortextList
> {
  _type: 'block'
  _key: string
  checked?: boolean
  textAlign?: PortextTextAlign
}

/** Since v0.3.0. */
export interface PortextCodeBlock {
  _type: 'code'
  _key: string
  language?: string
  code: string
}

/** Since v0.3.0. */
export interface PortextImage {
  _type: 'image'
  _key: string
  src: string
  alt?: string
  title?: string
  width?: number
  height?: number
}

/** Since v0.3.0. */
export interface PortextHorizontalRule {
  _type: 'horizontal-rule'
  _key: string
}

/** Since v0.3.0. */
export interface PortextCallout {
  _type: 'callout'
  _key: string
  tone: PortextCalloutTone
  content: PortextTextBlock[]
}

/** Since v0.3.0. */
export interface PortextTableCell {
  _type: 'cell'
  _key: string
  value: PortextTextBlock[]
}

/** Since v0.3.0. */
export interface PortextTableRow {
  _type: 'row'
  _key: string
  cells: PortextTableCell[]
}

/** Since v0.3.0. */
export interface PortextTable {
  _type: 'table'
  _key: string
  headerRows?: number
  alignment?: Array<'left' | 'center' | 'right' | null>
  /** One entry per column: CSS pixels, or `null` for a column that takes its share. Absent when none is set. */
  columnWidths?: Array<number | null>
  rows: PortextTableRow[]
}

/** Since v0.3.0. */
export interface PortextEmbed {
  _type: 'embed'
  _key: string
  url: string
  provider?: string
}

/** Since v0.3.0. */
export interface PortextSnippet {
  _type: 'snippet'
  _key: string
  html: string
  css: string
  js: string
  mode: PortextSnippetMode
}

/** Since v0.3.0. */
export type PortextBlock =
  | PortextTextBlock
  | PortextCodeBlock
  | PortextImage
  | PortextHorizontalRule
  | PortextCallout
  | PortextTable
  | PortextEmbed
  | PortextSnippet

/** Since v0.3.0. */
export type PortextValue = PortextBlock[]

import type {
  PortableTextBlock,
  PortableTextMarkDefinition,
  PortableTextSpan
} from '@portabletext/types'
import type { PortextCalloutTone, PortextList, PortextStyle, PortextTextAlign } from './schema'

export interface PortextLinkMarkDef extends PortableTextMarkDefinition {
  _type: 'link'
  href: string
  title?: string
  blank?: boolean
}

export interface PortextSpan extends PortableTextSpan {
  _key: string
}

export interface PortextTextBlock extends PortableTextBlock<
  PortextLinkMarkDef,
  PortextSpan,
  PortextStyle,
  PortextList
> {
  _type: 'block'
  _key: string
  checked?: boolean
  textAlign?: PortextTextAlign
}

export interface PortextCodeBlock {
  _type: 'code'
  _key: string
  language?: string
  code: string
}

export interface PortextImage {
  _type: 'image'
  _key: string
  src: string
  alt?: string
  title?: string
  width?: number
  height?: number
}

export interface PortextHorizontalRule {
  _type: 'horizontal-rule'
  _key: string
}

export interface PortextCallout {
  _type: 'callout'
  _key: string
  tone: PortextCalloutTone
  content: PortextTextBlock[]
}

export interface PortextTableCell {
  _type: 'cell'
  _key: string
  value: PortextTextBlock[]
}

export interface PortextTableRow {
  _type: 'row'
  _key: string
  cells: PortextTableCell[]
}

export interface PortextTable {
  _type: 'table'
  _key: string
  headerRows?: number
  alignment?: Array<'left' | 'center' | 'right' | null>
  rows: PortextTableRow[]
}

export interface PortextEmbed {
  _type: 'embed'
  _key: string
  url: string
  provider?: string
}

export type PortextBlock =
  | PortextTextBlock
  | PortextCodeBlock
  | PortextImage
  | PortextHorizontalRule
  | PortextCallout
  | PortextTable
  | PortextEmbed

export type PortextValue = PortextBlock[]

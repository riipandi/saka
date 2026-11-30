import {
  CodeXml,
  Heading1,
  Heading2,
  Heading3,
  Image,
  Info,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Table,
  Terminal,
  Type,
  Video
} from '@keyline-icons/react'
import type { Glyph } from '../../../styles/types'
import type { PortextSlashItemId } from '../../core/slash-items'

// Keyline has no subscript, superscript, or "Aa" glyph, so they are drawn here with strokes, like
// the Keyline ones, and follow the text color. They hold no text: a button named by its label has
// no visible text that could differ from that name.
const strokes = {
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  strokeWidth: 2
} as const

const drawing = (paths: readonly string[]): Glyph =>
  function PortextGlyph({ size = 16, ...props }) {
    return (
      <svg width={size} height={size} viewBox='0 0 24 24' aria-hidden={props['aria-hidden']}>
        {paths.map((path) => (
          <path key={path} d={path} {...strokes} />
        ))}
      </svg>
    )
  }

// An x, and a 2 in one of its corners.
const x = (top: number) => `M3 ${top} l8 8 M11 ${top} l-8 8`
const two = (top: number) =>
  `M15.2 ${top + 1.8} c.3-.8 1-1.3 1.9-1.3 1.1 0 1.9.7 1.9 1.7 0 1.9-3.8 2.7-3.8 4.8 h4.1`

export const SubscriptGlyph = drawing([x(4), two(14.5)])
export const SuperscriptGlyph = drawing([x(11), two(2)])
/** The Aa of the compact preset's formatting toggle: a capital and a small letter. */
export const FormattingGlyph = drawing([
  'M2.5 19 L7.25 6 L12 19 M4.2 14.5 H10.3',
  'M20 12.5 V19 M20 15.5 a3 3 0 1 1 -6 0 a3 3 0 0 1 6 0'
])

/** The icon of each block of the slash menu, and of the insert menu of the full toolbar. */
export const slashIcons = {
  paragraph: Type,
  h1: Heading1,
  h2: Heading2,
  h3: Heading3,
  bullet: List,
  number: ListOrdered,
  task: ListChecks,
  quote: Quote,
  code: Terminal,
  divider: Minus,
  image: Image,
  embed: Video,
  table: Table,
  callout: Info,
  snippet: CodeXml
} as const satisfies Record<PortextSlashItemId, Glyph>

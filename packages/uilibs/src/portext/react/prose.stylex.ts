import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import {
  fontFamily,
  fontLineHeight,
  fontSize,
  fontWeight,
  motionLoop,
  radius,
  stroke,
  unit
} from '../../styles/tokens.stylex'
import { editableMarker } from './portext-marker.stylex'

// Prose styles from tokens, for the editor now and the viewer later (plan-00016, phase 7).
//
// How they reach the DOM. A StyleX style cannot select a tag or a class it did not generate, and the
// content of an editor is DOM that ProseMirror renders, so there is no `p` or `h2` rule to write.
// `prose-dom.ts` hands the class that `stylex.props` generates to ProseMirror's own hooks instead
// (a node decoration, a mark view, a widget, the `class` option of the drop cursor), the way
// `Calendar` hands its classes to DayPicker's `classNames`. Every value below is a token; the one
// raw custom property, `--portext-level`, is the indent that core writes on a list item.
//
// `reset.css` zeroes the margin of headings, paragraphs, quotes, and `pre`, so the vertical rhythm
// is set here: a block ends with `unit.x3`, a heading also starts with `unit.x4`, and the first and
// last block of a container drop the outer margin (`first`, `last`, chosen by the decorations).

/** The indent of a list item at its level; level 1 is one step. */
const indent = `calc(var(--portext-level, 1) * ${unit.x6})`
/** Where the marker of a list item sits: the start of its own step. */
const markerStart = `calc((var(--portext-level, 1) - 1) * ${unit.x6})`

const caretBlink = stylex.keyframes({ to: { visibility: 'hidden' } })

export const prose = stylex.create({
  // ── Container ────────────────────────────────────────────────────────────────────────────
  root: {
    fontFamily: fontFamily.body,
    fontVariantLigatures: 'none',
    overflowWrap: 'break-word',
    position: 'relative',
    // ProseMirror warns when `white-space` leaves spaces collapsible.
    whiteSpace: 'break-spaces'
  },

  // ── Text blocks ──────────────────────────────────────────────────────────────────────────
  block: { marginBlockEnd: unit.x3, position: 'relative' },
  normal: {},
  h1: {
    fontSize: fontSize.featured3,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.featured3,
    marginBlockEnd: unit.x2,
    marginBlockStart: unit.x4
  },
  h2: {
    fontSize: fontSize.featured4,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.featured4,
    marginBlockEnd: unit.x2,
    marginBlockStart: unit.x4
  },
  h3: {
    fontSize: fontSize.featured5,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.featured5,
    marginBlockEnd: unit.x2,
    marginBlockStart: unit.x4
  },
  h4: {
    fontSize: fontSize.featured6,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.featured6,
    marginBlockEnd: unit.x2,
    marginBlockStart: unit.x4
  },
  h5: {
    fontSize: fontSize.body1,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.body1,
    marginBlockEnd: unit.x2,
    marginBlockStart: unit.x4
  },
  h6: {
    color: colors.foregroundNeutralFaded,
    fontSize: fontSize.body2,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.body2,
    marginBlockEnd: unit.x2,
    marginBlockStart: unit.x4
  },
  blockquote: {
    borderInlineStartColor: colors.borderNeutral,
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: stroke.ring3,
    color: colors.foregroundNeutralFaded,
    paddingInlineStart: unit.x4
  },
  first: { marginBlockStart: 0 },
  last: { marginBlockEnd: 0 },
  alignStart: { textAlign: 'start' },
  alignCenter: { textAlign: 'center' },
  alignEnd: { textAlign: 'end' },
  alignJustify: { textAlign: 'justify' },

  // ── Lists ────────────────────────────────────────────────────────────────────────────────
  // A flat list (plan-00016, D5): every item is a block with its level, so the indent and the
  // marker come from the level alone. Items sit close; the block after the list gets the gap back.
  item: { marginBlockEnd: unit.x1, paddingInlineStart: indent },
  listEnd: { marginBlockEnd: unit.x3 },
  marker: {
    '::before': {
      color: colors.foregroundNeutralFaded,
      fontVariantNumeric: 'tabular-nums',
      insetBlockStart: 0,
      insetInlineStart: markerStart,
      paddingInlineEnd: unit.x2,
      position: 'absolute',
      textAlign: 'end',
      width: unit.x6
    }
  },
  bullet1: { '::before': { content: '"•"' } },
  bullet2: { '::before': { content: '"◦"' } },
  bullet3: { '::before': { content: '"▪"' } },
  number: { '::before': { content: 'attr(data-number) "."' } },
  // The checkbox is a widget (a real input), not a glyph: the block only leaves its room.
  taskChecked: {
    color: colors.foregroundNeutralFaded,
    textDecorationLine: 'line-through'
  },
  taskBox: {
    accentColor: colors.backgroundPrimary,
    cursor: 'pointer',
    height: unit.x4,
    insetBlockStart: unit.x1,
    insetInlineStart: `calc(${markerStart} + ${unit.x1})`,
    margin: 0,
    position: 'absolute',
    width: unit.x4
  },

  // ── Placeholder ──────────────────────────────────────────────────────────────────────────
  // Core marks the one empty block with `data-empty` and `data-placeholder`; the text is drawn here.
  placeholder: {
    '::before': {
      color: colors.foregroundNeutralFaded,
      content: { default: null, '[data-empty]': 'attr(data-placeholder)' },
      float: 'inline-start',
      height: 0,
      pointerEvents: 'none'
    }
  },

  // ── Inline marks ─────────────────────────────────────────────────────────────────────────
  inlineCode: {
    backgroundColor: colors.backgroundNeutral,
    borderRadius: radius.small,
    fontFamily: fontFamily.monospace,
    // Relative to the text around it: a heading can hold code too.
    fontSize: '0.875em',
    paddingBlock: unit.x0_5,
    paddingInline: unit.x1
  },
  link: {
    color: { default: colors.foregroundPrimary, '@media (forced-colors: active)': 'LinkText' },
    textDecorationLine: 'underline',
    textUnderlineOffset: '0.25em'
  },

  // ── Blocks that are not text ─────────────────────────────────────────────────────────────
  codeBlock: {
    backgroundColor: colors.backgroundNeutral,
    borderRadius: radius.medium,
    fontFamily: fontFamily.monospace,
    fontSize: fontSize.body2,
    lineHeight: fontLineHeight.body2,
    marginBlockEnd: unit.x3,
    overflowX: 'auto',
    padding: unit.x3,
    whiteSpace: 'pre'
  },
  divider: {
    borderBlockStartColor: colors.borderNeutral,
    borderBlockStartWidth: stroke.ring1,
    marginBlockEnd: unit.x4,
    marginBlockStart: unit.x4
  },
  // An image, an embed, or a type the schema does not know, until phase 9 draws it: a labelled box.
  atom: {
    borderColor: colors.borderNeutral,
    borderRadius: radius.medium,
    borderStyle: 'dashed',
    borderWidth: stroke.ring1,
    color: colors.foregroundNeutralFaded,
    marginBlockEnd: unit.x3,
    padding: unit.x3,
    '::before': { content: 'attr(data-portext)' }
  },
  callout: {
    backgroundColor: colors.backgroundNeutralFaded,
    borderInlineStartColor: colors.borderNeutral,
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: stroke.ring3,
    borderRadius: radius.medium,
    marginBlockEnd: unit.x3,
    padding: unit.x3
  },

  // ── Table ────────────────────────────────────────────────────────────────────────────────
  // Columns share the width equally (PT stores no widths).
  table: {
    borderCollapse: 'collapse',
    marginBlockEnd: unit.x3,
    tableLayout: 'fixed',
    width: '100%'
  },
  cell: {
    borderColor: colors.borderNeutral,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    paddingBlock: unit.x2,
    paddingInline: unit.x3,
    verticalAlign: 'top'
  },
  headerCell: {
    backgroundColor: colors.backgroundNeutral,
    fontWeight: fontWeight.semibold,
    textAlign: 'start'
  },
  cellStart: { textAlign: 'start' },
  cellCenter: { textAlign: 'center' },
  cellEnd: { textAlign: 'end' },
  selectedCell: { backgroundColor: colors.backgroundPrimaryFaded },

  // ── Selection ────────────────────────────────────────────────────────────────────────────
  selectedNode: {
    outlineColor: colors.foregroundPrimary,
    outlineOffset: stroke.ring2,
    outlineStyle: 'solid',
    outlineWidth: stroke.ring2
  },

  // ── Cursors ──────────────────────────────────────────────────────────────────────────────
  // The drop cursor is the element the view appends beside the editor (`position` is set by the
  // library; the line is ours).
  dropCursor: { backgroundColor: colors.foregroundPrimary, pointerEvents: 'none' },
  // The gap cursor: a short caret-colored line where a block can be typed before or after. It
  // shows only while the editor has focus.
  gap: { pointerEvents: 'none', position: 'absolute' },
  gapBar: {
    // A blink of about a second; there is no token for a caret, so the loop token is the nearest.
    animationDuration: motionLoop.spin,
    animationIterationCount: 'infinite',
    animationName: { default: caretBlink, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationTimingFunction: 'steps(2, start)',
    borderBlockStartColor: colors.foregroundNeutral,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: stroke.ring1,
    marginBlockStart: `calc(-1 * ${unit.x0_5})`,
    opacity: { default: 0, [stylex.when.ancestor(':focus-within', editableMarker)]: 1 },
    width: unit.x5
  }
})

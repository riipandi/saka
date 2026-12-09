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
  unit,
  zIndex
} from '../../styles/tokens.stylex'
import { editableMarker } from './portext-marker.stylex'

// Prose styles from tokens, shared by the editor and the viewer.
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
//
// The viewer draws real elements (`ul`, `li`, `table`), so it composes the same styles on them and
// adds the few that only it needs (`viewer*`, `image`, `embed`). `PortextViewer` and `PortextEditor`
// both read `proseSizes` for the type, which is why a preview looks like the text it came from.

/** The indent of a list item at its level; level 1 is one step. */
const indent = `calc(var(--portext-level, 1) * ${unit.x6})`
/** Where the marker of a list item sits: the start of its own step. */
const markerStart = `calc((var(--portext-level, 1) - 1) * ${unit.x6})`

const caretBlink = stylex.keyframes({ to: { visibility: 'hidden' } })

/**
 * The type of the prose at each `size`; the editor adds its padding apart (`portext-editor.stylex.ts`).
 * Under a coarse pointer the two smaller sizes are 16 px: iOS zooms the page when a text field
 * under 16 px takes the focus, and the zoom stays after the focus leaves. The viewer reads the same
 * sizes, so a preview still looks like the text it came from.
 */
export const proseSizes = stylex.create({
  small: {
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 }
  },
  medium: {
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 }
  },
  large: { fontSize: fontSize.body1, lineHeight: fontLineHeight.body1 }
})

// The look of each kind of token (`core/highlight.ts`). A token can have several kinds, outer
// first, and they are composed in one `stylex.props` call so the innermost wins a shared property
// (a `meta` mark inside a `link`). Colors are the role colors, so a theme moves them.
export const proseTokens = stylex.create({
  keyword: { color: colors.foregroundPrimary },
  string: { color: colors.foregroundPositive },
  constant: { color: colors.foregroundWarning },
  comment: { color: colors.foregroundNeutralFaded, fontStyle: 'italic' },
  type: { fontWeight: fontWeight.semibold },
  operator: { color: colors.foregroundNeutralFaded },
  punctuation: { color: colors.foregroundNeutralFaded },
  meta: { color: colors.foregroundNeutralFaded },
  heading: { fontWeight: fontWeight.semibold },
  emphasis: { fontStyle: 'italic' },
  strong: { fontWeight: fontWeight.semibold },
  strikethrough: { textDecorationLine: 'line-through' },
  link: { color: colors.foregroundPrimary },
  quote: { color: colors.foregroundNeutralFaded },
  monospace: {},
  invalid: { color: colors.foregroundCritical, textDecorationLine: 'underline' }
})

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
  // The box of a block a node view draws (code, image, embed, snippet): only its place in the flow.
  nodeBlock: { marginBlockEnd: unit.x3, position: 'relative' },
  normal: {},
  // The size, line height, family, and tracking of a heading come from the typography role of its
  // level (`headingRoles` in `prose-maps.ts`), composed before these: a theme that retunes a role
  // retunes the headings. What is left here is the rhythm and the weight of the two body-sized levels.
  h1: { marginBlockEnd: unit.x2, marginBlockStart: unit.x4 },
  h2: { marginBlockEnd: unit.x2, marginBlockStart: unit.x4 },
  h3: { marginBlockEnd: unit.x2, marginBlockStart: unit.x4 },
  h4: { marginBlockEnd: unit.x2, marginBlockStart: unit.x4 },
  h5: { fontWeight: fontWeight.semibold, marginBlockEnd: unit.x2, marginBlockStart: unit.x4 },
  h6: {
    color: colors.foregroundNeutralFaded,
    fontWeight: fontWeight.semibold,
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
  // A flat list: every item is a block with its level, so the indent and the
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
  // The editor's box sits in a 24 px square (`taskHit`) that takes the press, so the target meets
  // the minimum while the glyph stays 16 px; the viewer's box is a bare input (`taskBox`).
  taskHit: {
    cursor: 'pointer',
    height: unit.x6,
    insetBlockStart: 0,
    insetInlineStart: markerStart,
    position: 'absolute',
    width: unit.x6
  },
  taskInput: {
    accentColor: colors.backgroundPrimary,
    cursor: 'pointer',
    display: 'block',
    height: unit.x4,
    margin: unit.x1,
    width: unit.x4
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
    // Code reads left to right on a right to left page.
    direction: 'ltr',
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
  // A labelled box: what the editor draws for an image, an embed, or a type the schema does not
  // know, and what the viewer draws for a type it has no component for.
  box: {
    borderColor: colors.borderNeutral,
    borderRadius: radius.medium,
    borderStyle: 'dashed',
    borderWidth: stroke.ring1,
    color: colors.foregroundNeutralFaded,
    marginBlockEnd: unit.x3,
    padding: unit.x3
  },
  // The editor's box has no text of its own: the label comes from `data-portext`.
  atom: { '::before': { content: 'attr(data-portext)' } },
  callout: {
    backgroundColor: colors.backgroundNeutralFaded,
    borderInlineStartColor: colors.borderNeutral,
    borderInlineStartStyle: 'solid',
    borderInlineStartWidth: stroke.ring3,
    borderRadius: radius.medium,
    marginBlockEnd: unit.x3,
    padding: unit.x3
  },
  // The tone of a callout: its edge and its fill. `note` keeps the neutral callout.
  calloutNote: {},
  calloutTip: {
    backgroundColor: colors.backgroundPositiveFaded,
    borderInlineStartColor: colors.borderPositive
  },
  calloutImportant: {
    backgroundColor: colors.backgroundPrimaryFaded,
    borderInlineStartColor: colors.borderPrimary
  },
  calloutWarning: {
    backgroundColor: colors.backgroundWarningFaded,
    borderInlineStartColor: colors.borderWarning
  },
  calloutCaution: {
    backgroundColor: colors.backgroundCriticalFaded,
    borderInlineStartColor: colors.borderCritical
  },

  // ── Table ────────────────────────────────────────────────────────────────────────────────
  // Columns share the width equally until one is dragged. `prosemirror-tables` draws a wrapper
  // (the box that scrolls) around the `<table>` (`ProseTableView` in `prose-dom.ts` hands each its
  // class) and writes the widths into a `<colgroup>`.
  // A table wider than the column scrolls inside its own box, as the viewer's does, so the text
  // around it stays put while a thumb pans the table.
  tableWrapper: { marginBlockEnd: unit.x3, overflowX: 'auto' },
  table: { borderCollapse: 'collapse', tableLayout: 'fixed', width: '100%' },
  cell: {
    borderColor: colors.borderNeutral,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    boxSizing: 'border-box',
    paddingBlock: unit.x2,
    paddingInline: unit.x3,
    position: 'relative',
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
  // Forced colors drop the fill, so the selected cell is outlined in the system highlight.
  selectedCell: {
    backgroundColor: colors.backgroundPrimaryFaded,
    outline: {
      default: 'none',
      '@media (forced-colors: active)': `${stroke.ring2} solid Highlight`
    },
    outlineOffset: { default: 0, '@media (forced-colors: active)': `calc(-1 * ${stroke.ring2})` }
  },
  // The grip `columnResizing` draws on the border of a column while the pointer is on it or drags
  // it; the cell it sits in is `position: relative`.
  resizeHandle: {
    backgroundColor: {
      default: colors.foregroundPrimary,
      '@media (forced-colors: active)': 'Highlight'
    },
    insetBlock: 0,
    insetInlineEnd: `calc(-1 * ${unit.x0_5})`,
    pointerEvents: 'none',
    position: 'absolute',
    width: unit.x1,
    zIndex: zIndex.raised
  },
  resizeCursor: { cursor: 'col-resize' },

  // ── Mentions ─────────────────────────────────────────────────────────────────────────────
  // One atomic `@name` token, in the editor and in the viewer.
  mention: {
    backgroundColor: colors.backgroundPrimaryFaded,
    borderRadius: radius.small,
    color: colors.foregroundNeutral,
    fontWeight: fontWeight.medium,
    paddingInline: unit.x1,
    whiteSpace: 'nowrap'
  },

  // ── Viewer only ──────────────────────────────────────────────────────────────────────────
  // The viewer draws real elements. Its root has no `white-space` rule of the editor's: markup,
  // not a contenteditable, so spaces collapse as in any text.
  viewer: {
    color: colors.foregroundNeutral,
    fontFamily: fontFamily.body,
    fontVariantLigatures: 'none',
    overflowWrap: 'break-word'
  },
  // Lists are real `ul` and `ol`, a nested one inside the `li` of its parent: an item is one step
  // in from its list, and the level is the nesting, so `--portext-level` stays unset and the
  // marker of `prose.marker` sits at the start of the item's own step. The items sit close and the
  // list takes the gap after it; a nested list takes none.
  viewerList: { marginBlockEnd: unit.x3 },
  viewerListNested: { marginBlockEnd: 0, marginBlockStart: unit.x1 },
  viewerItem: {
    marginBlockStart: unit.x1,
    paddingInlineStart: unit.x6,
    position: 'relative'
  },
  viewerItemFirst: { marginBlockStart: 0 },
  image: { borderRadius: radius.medium, display: 'block', height: 'auto', maxWidth: '100%' },
  calloutTitle: { fontWeight: fontWeight.semibold, marginBlockEnd: unit.x1 },
  embedLink: { overflowWrap: 'anywhere' },
  // The viewer's table sits in its own scrolling box; its `<table>` is `prose.table`.
  viewerTableBox: { marginBlockEnd: unit.x3, maxWidth: '100%', overflowX: 'auto' },
  // What an empty viewer holds in the Preview tab.
  empty: { color: colors.foregroundNeutralFaded },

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
  dropCursor: {
    backgroundColor: {
      default: colors.foregroundPrimary,
      '@media (forced-colors: active)': 'Highlight'
    },
    pointerEvents: 'none'
  },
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

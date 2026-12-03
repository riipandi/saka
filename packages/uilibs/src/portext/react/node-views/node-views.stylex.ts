import * as stylex from '@stylexjs/stylex'
import { colors, fixedColors } from '../../../styles/colors.stylex'
import {
  container,
  duration,
  fontFamily,
  fontLineHeight,
  fontSize,
  fontWeight,
  motionLoop,
  radius,
  stroke,
  unit
} from '../../../styles/tokens.stylex'

// The styles of the node views: the code block, image, embed, callout, and snippet, and the Output
// view. A node view is a React tree inside a ProseMirror node, so its pieces draw their own
// boxes; the box of the node itself (its margin, and the outline of a selected node) is the prose
// decoration of `prose-dom.ts`.

const slide = stylex.keyframes({
  from: { insetInlineStart: '-40%' },
  to: { insetInlineStart: '100%' }
})

// ── Code ─────────────────────────────────────────────────────────────────────────────────────

export const codeStyles = stylex.create({
  // The frame of a code block, of the viewer's code block, and of the Output view: a neutral box
  // with a strip on top and the code under it. The strip reserves its own height, so the controls
  // never cover the first line.
  frame: {
    backgroundColor: colors.backgroundNeutral,
    borderRadius: radius.medium,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    outline: {
      default: 'none',
      ':focus-within': `${stroke.ring2} solid ${colors.foregroundPrimary}`
    },
    outlineOffset: stroke.ring1,
    overflow: 'hidden',
    position: 'relative'
  },
  // The label sits at the start and the copy button at the end. The text of the label and the code
  // start on one edge: the code is set in `unit.x3`, the label has `unit.x2` of its own padding, so
  // the strip adds the `unit.x1` that is left.
  strip: {
    alignItems: 'center',
    display: 'flex',
    flexShrink: 0,
    gap: unit.x1,
    justifyContent: 'space-between',
    minHeight: unit.x8,
    paddingInline: unit.x1
  },
  // The text at the start of a strip where nothing can be chosen: the language of a read only
  // block and of the viewer's, and what the Output view shows.
  label: {
    color: colors.foregroundNeutralFaded,
    fontSize: fontSize.caption1,
    fontWeight: fontWeight.medium,
    lineHeight: fontLineHeight.caption1,
    paddingInline: unit.x2
  },
  // CodeMirror's host: the code, set in from the frame's edge, with a little room under the strip.
  host: {
    minWidth: 0,
    paddingBlockEnd: unit.x3,
    paddingBlockStart: unit.x1,
    paddingInline: unit.x3
  },
  // The classes CodeMirror's own elements take (`useCodeMirror`'s `contentClass` and `editorClass`).
  content: {
    color: colors.foregroundNeutral,
    fontFamily: fontFamily.monospace,
    // 16 px under a coarse pointer, as the prose: iOS zooms on a smaller field.
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    fontVariantLigatures: 'none',
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 }
  },
  editor: { fontFamily: fontFamily.monospace, minWidth: 0 },
  // The viewer's `<pre>` sits in the frame, which owns the fill, the corners, the spacing, and the
  // focus ring: the `<pre>` takes the focus to scroll a long line, and the frame shows it.
  viewerPre: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    marginBlockEnd: 0,
    outline: 'none',
    paddingBlockStart: unit.x1
  },
  // The reset sets `code` in the system monospace stack, which would win over the `<pre>`'s own
  // font: the viewer's code takes the token's, as the editor's does.
  viewerCode: { fontFamily: fontFamily.monospace },
  // With numbers the `<pre>` is a row of the gutter and the code, both on the block's line height.
  // The gutter is not selectable, so a drag over the block copies the code alone; it scrolls with
  // the code.
  viewerPreNumbered: { display: 'flex' },
  viewerNumbers: {
    color: colors.foregroundNeutralFaded,
    flexShrink: 0,
    paddingInlineEnd: unit.x4,
    textAlign: 'end',
    userSelect: 'none'
  },
  // The Output view's editor is as tall as its text up to a cap, then it scrolls.
  outputEditor: { maxHeight: `calc(${unit.x20} * 6)` }
})

export const pickerStyles = stylex.create({
  // The trigger: the name of the language and a chevron.
  trigger: { maxWidth: container.xsmall, minWidth: 0 },
  name: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  item: { gap: unit.x2, justifyContent: 'space-between' },
  check: { flexShrink: 0 }
})

// ── Image ────────────────────────────────────────────────────────────────────────────────────

export const imageStyles = stylex.create({
  // The picture, and the box that stands in for one that cannot be shown.
  figure: { display: 'block', margin: 0, position: 'relative' },
  missing: {
    alignItems: 'center',
    borderColor: colors.borderNeutral,
    borderRadius: radius.medium,
    borderStyle: 'dashed',
    borderWidth: stroke.ring1,
    color: colors.foregroundNeutralFaded,
    display: 'flex',
    gap: unit.x2,
    padding: unit.x3
  },
  // The placeholder drawn where an upload will land: a dashed box, a bar that moves, and the name.
  pending: {
    alignItems: 'center',
    borderColor: colors.borderNeutral,
    borderRadius: radius.medium,
    borderStyle: 'dashed',
    borderWidth: stroke.ring1,
    color: colors.foregroundNeutralFaded,
    display: 'flex',
    flexDirection: 'column',
    gap: unit.x2,
    justifyContent: 'center',
    marginBlockEnd: unit.x3,
    minHeight: `calc(${unit.x20} * 2)`,
    padding: unit.x3
  },
  pendingBar: {
    backgroundColor: colors.backgroundTrack,
    borderRadius: radius.full,
    height: unit.x1,
    overflow: 'hidden',
    position: 'relative',
    width: container.xsmall,
    maxWidth: '100%'
  },
  pendingFill: {
    animationDuration: motionLoop.shimmer,
    animationIterationCount: 'infinite',
    animationName: { default: slide, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationTimingFunction: 'linear',
    backgroundColor: colors.backgroundPrimary,
    borderRadius: radius.full,
    height: '100%',
    insetBlockStart: 0,
    position: 'absolute',
    width: '40%'
  },
  // The dialog's drop area names the file chosen.
  chosen: { color: colors.foregroundNeutralFaded, overflowWrap: 'anywhere' }
})

// ── Embed ────────────────────────────────────────────────────────────────────────────────────

export const embedStyles = stylex.create({
  // A provider page in a frame of its own ratio.
  frame: {
    aspectRatio: '16 / 9',
    backgroundColor: colors.backgroundNeutral,
    borderRadius: radius.medium,
    overflow: 'hidden',
    position: 'relative',
    width: '100%'
  },
  iframe: { borderWidth: 0, height: '100%', width: '100%' },
  // A frame takes the pointer events of the page under it, so a click to select the block
  // would land inside the provider's page; it plays only once the block is selected.
  iframeInert: { pointerEvents: 'none' }
})

// ── Callout ──────────────────────────────────────────────────────────────────────────────────

export const calloutStyles = stylex.create({
  header: { alignItems: 'center', display: 'flex', marginBlockEnd: unit.x1 },
  tone: { fontWeight: fontWeight.semibold },
  body: { minWidth: 0 }
})

// ── Snippet ──────────────────────────────────────────────────────────────────────────────────

export const snippetStyles = stylex.create({
  frame: {
    borderColor: colors.borderNeutral,
    borderRadius: radius.medium,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
    minWidth: 0,
    overflow: 'hidden'
  },
  header: {
    alignItems: 'center',
    backgroundColor: colors.backgroundNeutralFaded,
    borderBlockEndColor: colors.borderNeutral,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: stroke.ring1,
    display: 'flex',
    gap: unit.x2,
    justifyContent: 'space-between',
    minWidth: 0,
    paddingInline: unit.x2
  },
  // The tab list scrolls sideways when it does not fit (390 px), so no label is cut.
  tabs: {
    flexShrink: 1,
    minWidth: 0,
    overflowX: 'auto',
    scrollbarWidth: 'none'
  },
  tab: { flexShrink: 0, whiteSpace: 'nowrap' },
  actions: { alignItems: 'center', display: 'flex', flexShrink: 0 },
  panel: { minWidth: 0, outline: 'none' },
  code: { paddingBlock: unit.x3, paddingInline: unit.x3 },
  codeEditor: { minHeight: unit.x16 },
  preview: { backgroundColor: colors.backgroundPage, minHeight: unit.x16, padding: unit.x3 },
  note: {
    color: colors.foregroundNeutralFaded,
    fontSize: fontSize.caption1,
    lineHeight: fontLineHeight.caption1,
    marginBlockEnd: unit.x2
  },
  empty: { color: colors.foregroundNeutralFaded },
  // The frame's height is what the frame asked for, clamped; until it asks it is one line.
  iframe: (height: number) => ({
    // The author's HTML names no colors, and the frame cannot read this page's theme: a light
    // canvas keeps its default black text readable on a dark page.
    backgroundColor: fixedColors.white,
    borderWidth: 0,
    colorScheme: 'light',
    display: 'block',
    height: `${height}px`,
    width: '100%'
  })
})

// ── Output ───────────────────────────────────────────────────────────────────────────────────

export const outputStyles = stylex.create({
  // The panel the Output view fills edge to edge: it rounds the corners the frame inside has not.
  panel: {
    borderEndEndRadius: `calc(${radius.medium} - ${stroke.ring1})`,
    borderEndStartRadius: `calc(${radius.medium} - ${stroke.ring1})`,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden'
  },
  // The frame has no corners of its own here: the editor's frame draws the corners. A press in the
  // text draws no ring, because the caret and the selection already say where the focus is; a key
  // draws one inside the panel in a neutral edge color, not the primary ring of an editable block,
  // so a large read only panel is not outlined in the accent (`data-input` is set by the view).
  frame: {
    borderRadius: 0,
    flexGrow: 1,
    outline: {
      default: 'none',
      '[data-input="keyboard"]:focus-within': `${stroke.ring2} solid ${colors.borderControl}`
    },
    outlineOffset: `calc(-1 * ${stroke.ring2})`
  },
  surface: { boxSizing: 'border-box', overflow: 'auto' }
})

// ── Dialogs ──────────────────────────────────────────────────────────────────────────────────

export const dialogStyles = stylex.create({
  form: { display: 'flex', flexDirection: 'column', gap: unit.x4 },
  footer: { display: 'flex', gap: unit.x2, justifyContent: 'flex-end' }
})

// ── Tables ───────────────────────────────────────────────────────────────────────────────────

export const tableMenuStyles = stylex.create({
  bar: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: unit.x1 }
})

// The size grid: one `role='grid'` of rows of cells, 10 by 10 (6 by 6 under the `medium` breakpoint,
// which the component reads with `useMediaQuery`, so a cell that is not shown is not in the page).
export const gridStyles = stylex.create({
  title: { fontSize: fontSize.body2, fontWeight: fontWeight.medium, marginBlockEnd: unit.x2 },
  grid: { display: 'flex', flexDirection: 'column', gap: unit.x0_5 },
  row: { display: 'flex', gap: unit.x0_5 },
  cell: {
    backgroundColor: {
      default: 'transparent',
      '[data-active]': colors.backgroundPrimaryFaded
    },
    borderColor: {
      default: colors.borderControl,
      '[data-active]': colors.borderPrimary
    },
    borderRadius: radius.xsmall,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    boxSizing: 'border-box',
    cursor: 'pointer',
    flexShrink: 0,
    height: unit.x6,
    outline: {
      default: 'none',
      '[data-active]': {
        default: 'none',
        '@media (forced-colors: active)': `${stroke.ring2} solid Highlight`
      },
      ':focus-visible': `${stroke.ring2} solid ${colors.foregroundPrimary}`
    },
    outlineOffset: stroke.ring1,
    transitionDuration: {
      default: duration.fast,
      '@media (prefers-reduced-motion: reduce)': '0s'
    },
    transitionProperty: 'background-color, border-color',
    width: unit.x6
  },
  footer: { alignItems: 'center', display: 'flex', gap: unit.x2, marginBlockStart: unit.x3 }
})

// The viewer's table: the widths a table stores, as a `<colgroup>`.
export const tableStyles = stylex.create({
  fixed: (total: number) => ({ minWidth: `${total}px`, width: `${total}px` }),
  floor: (width: number) => ({ minWidth: `${width}px` }),
  col: (width: number) => ({ width: `${width}px` })
})

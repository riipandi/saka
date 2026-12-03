import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import {
  container,
  duration,
  fontFamily,
  fontLineHeight,
  fontSize,
  fontWeight,
  radius,
  stroke,
  unit,
  zIndex
} from '../../styles/tokens.stylex'
import { editableMarker } from './portext-marker.stylex'

// The narrow column: 44rem, about 70 characters at the body1 size. The wide one is 64rem.
const narrowMeasure = `calc(${container.xxlarge} * 1.375)`
const wideMeasure = `calc(${container.xxlarge} * 2)`

// The editor's own width, at the same 660 px step as `breakpoints.medium`: the layout follows the
// box the editor is in, not the window, so an editor in a card or a sidebar of a wide window gets
// the phone layout. Needs the frame's `containerType`.
export const containers = stylex.defineConsts({ medium: '@container (min-width: 660px)' })

// The room between two toolbar groups: the gap, the separator's hairline, and the gap again, set
// as the toolbar's column gap. A separator is drawn in this room (`toolbarSeparator`) instead of
// holding room of its own, so a group that starts a wrapped line is flush with the toolbar.
const groupGap = `calc(${unit.x4} + ${stroke.ring1})`

// The frame is a text-entry box (`controlBase.root` gives it the surface, the edge, the radius, and
// the invalid and disabled states from the Field). The focus ring follows the writing area, not a
// toolbar button, so `borderColor` and `outline` are restated with the marker; the two state
// selectors repeat `controlBase`, and disabled still wins over invalid.
export const portextEditorStyles = stylex.create({
  frame: {
    borderColor: {
      default: colors.borderControl,
      [stylex.when.descendant(':focus-visible', editableMarker)]: colors.foregroundPrimary,
      '[data-invalid]:not([data-disabled])': colors.borderCritical,
      '[data-disabled]': colors.borderDisabled
    },
    containerType: 'inline-size',
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    outline: {
      default: 'none',
      [stylex.when.descendant(':focus-visible', editableMarker)]:
        `${stroke.ring2} solid ${colors.foregroundPrimary}`
    },
    width: '100%'
  },
  // In an editor under 660 px the toolbar is one row that scrolls sideways, so it never wraps and
  // never leaves a separator at the end of a row; from 660 px up it wraps by whole group (a group
  // is one flex item, so a wrap never lands inside it).
  toolbar: {
    borderBlockEndWidth: stroke.ring1,
    borderRadius: 0,
    borderWidth: 0,
    boxSizing: 'border-box',
    columnGap: groupGap,
    flexWrap: { default: 'nowrap', [containers.medium]: 'wrap' },
    minWidth: 0,
    overflowX: { default: 'auto', [containers.medium]: 'visible' },
    scrollbarWidth: 'thin',
    width: '100%'
  },
  // A group keeps its width in a row that scrolls, and is the box its separator is placed against.
  toolbarGroup: { flexShrink: 0, position: 'relative' },
  // The More actions button stands where there is no right click and no Shift+F10: a screen with
  // no hover. The group goes with it, so a desktop toolbar has no empty item and no extra gap.
  moreActions: { display: { default: 'none', '@media (hover: none)': 'flex' } },
  // The separator is the first child of the group it precedes, out of the flow, centered in the
  // room between the two groups. The toolbar's own gap holds that room.
  toolbarSeparator: {
    alignSelf: 'auto',
    insetBlock: unit.x1,
    insetInlineStart: `calc((${groupGap} + ${stroke.ring1}) / -2)`,
    marginBlock: 0,
    marginInline: 0,
    position: 'absolute'
  },
  // A separator of a group that starts a wrapped line is not drawn (`useSeparatorEdges`): it would
  // hang outside the toolbar. It takes no room, so hiding it moves nothing.
  toolbarSeparatorEdge: { opacity: 0 },
  // The style picker's list sizes to its longest item and never wraps, and is never narrower than
  // its trigger (`--anchor-width`). Its cap is the viewport: the popup scrolls past it.
  stylePopup: {
    maxWidth: 'var(--available-width)',
    minWidth: 'var(--anchor-width)',
    width: 'max-content'
  },
  styleItem: { whiteSpace: 'nowrap' },
  // A trigger with a glyph and a chevron and no text (the style menu, Insert). `Button` squares a
  // button that has no children, which left the two glyphs flush against its edges; it takes the
  // padding of a button with text instead, so its glyphs sit the same distance from the box as a
  // single glyph does in its neighbours, and its height stays the toolbar's 28 px.
  chevronTrigger: {
    gap: unit.x0_5,
    height: { default: unit.x7, '@media (pointer: coarse)': unit.x9 },
    paddingInline: unit.x2,
    width: 'auto'
  },
  // A finger needs more than 28 px: under a coarse pointer the dense controls step up to 36 px.
  // Each shape has its own entry: a square icon button, a toggle (a minimum width), and a button
  // with text (the height only).
  touchSquare: {
    height: { default: unit.x7, '@media (pointer: coarse)': unit.x9 },
    width: { default: unit.x7, '@media (pointer: coarse)': unit.x9 }
  },
  touchToggle: {
    height: { default: unit.x7, '@media (pointer: coarse)': unit.x9 },
    minWidth: { default: unit.x7, '@media (pointer: coarse)': unit.x9 }
  },
  touchRow: { height: { default: unit.x7, '@media (pointer: coarse)': unit.x9 } },
  touchTab: { height: { default: unit.x8, '@media (pointer: coarse)': unit.x9 } },
  // A tooltip with a shortcut: the name, then the caps, centered on one line. A flex row sets the
  // gap itself, where a space character would leave one that follows the font. The caps are
  // smaller than the 12 px name (`tipKey`) so they read as a hint, not as a second label.
  tip: { alignItems: 'center', display: 'flex', gap: unit.x2 },
  tipKeys: { gap: unit.x0_5 },
  tipKey: {
    borderRadius: radius.xsmall,
    fontSize: fontSize.caption2,
    height: unit.x4,
    minWidth: unit.x4,
    paddingInline: unit.x1
  },
  // The toolbar is one dense row; the style picker matches the 28 px toggles beside it.
  styleSelect: {
    fontSize: fontSize.body2,
    height: { default: unit.x7, '@media (pointer: coarse)': unit.x9 },
    lineHeight: fontLineHeight.body2,
    paddingInline: unit.x2
  },
  // The writing area scrolls inside the frame. The minimal preset is resizable, like a textarea:
  // the grip moves the bottom edge and the content area follows.
  surface: { flexGrow: 1, minHeight: 0, overflowY: 'auto', position: 'relative' },
  resizable: { resize: 'vertical' },
  // The box the drag handle is placed in: the writing area and what is drawn over its gutter.
  writeArea: { position: 'relative' },
  // The editable element (the one with `role='textbox'`) fills the surface so a click below the
  // last line still lands in it.
  editable: { boxSizing: 'border-box', minHeight: '100%', outline: 'none' },
  // The toolbar's own `Field`, so the style picker is not the control of a surrounding `Field`:
  // it would take that field's invalid state and its label. It adds no box of its own.
  pickerField: { display: 'contents' },
  // The row above the content: the view tabs on the inline start, the plain text button on the end.
  // The tabs sit on its bottom edge so the active bar meets the rule.
  header: {
    alignItems: 'flex-end',
    borderBlockEndColor: colors.borderNeutralFaded,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: stroke.ring1,
    display: 'flex',
    // The tabs and the plain text button share one row at every width: in a narrow editor the
    // button is only its icon and the tab list scrolls.
    flexWrap: 'nowrap',
    gap: unit.x2,
    justifyContent: 'space-between',
    minWidth: 0,
    paddingBlockStart: unit.x1,
    paddingInline: unit.x2
  },
  headerEnd: { justifyContent: 'flex-end', paddingBlockEnd: unit.x1 },
  // The button never shrinks: the tab list does. Its label shows from 660 px; under it the button
  // is a square with only the icon (the name stays on the `aria-label`).
  headerAction: {
    flexShrink: 0,
    height: { default: unit.x7, '@media (pointer: coarse)': unit.x9 },
    marginBlockEnd: unit.x1,
    paddingInline: { default: 0, [containers.medium]: unit.x2 },
    width: {
      default: unit.x7,
      '@media (pointer: coarse)': unit.x9,
      [containers.medium]: 'auto'
    }
  },
  headerActionLabel: { display: { default: 'none', [containers.medium]: 'inline' } },
  // The view tabs scroll sideways when they do not fit, so the last one is reached and none is cut.
  tabList: { minWidth: 0, overflowX: 'auto', scrollbarWidth: 'thin' },
  previewSurface: { boxSizing: 'border-box', overflowY: 'auto' },
  // `Tabs` is a column with a gap; the frame has no gap between its header and its content.
  tabsRoot: { gap: 0, minWidth: 0 },
  // A panel is a tab stop of `Tabs`; the editor's own controls are the stops here, so it has no ring.
  panel: { outline: 'none' },
  // A view that stays mounted while another shows (the rich text editor keeps its undo history).
  offscreen: { display: 'none' },
  // The source text: a monospace column over the same surface as the rich text.
  sourceSurface: { cursor: 'text' },
  sourceContent: {
    color: colors.foregroundNeutral,
    fontFamily: fontFamily.monospace,
    fontVariantLigatures: 'none'
  },
  sourceEditor: { minHeight: '100%' },
  // The notice above the source text, set in from the frame's edge like the tabs.
  notice: { flexShrink: 0, padding: unit.x2 },
  // ── Full page ──────────────────────────────────────────────────────────────────────────────
  // The editor restyled in place: the frame covers the viewport (a popup is above it, at
  // `zIndex.popover`), its panels and the writing area stack so only the surface scrolls, and the
  // text is a centered column about 70 characters wide at the body1 size.
  fullPageFrame: {
    borderRadius: 0,
    borderWidth: 0,
    boxSizing: 'border-box',
    // The two properties are the visual viewport's (`useVisualViewport`): above the on-screen
    // keyboard, not under it. Without them the frame fills the layout viewport.
    height: 'var(--portext-viewport-height, 100%)',
    insetBlockEnd: 'auto',
    insetBlockStart: 'var(--portext-viewport-top, 0)',
    insetInline: 0,
    outline: 'none',
    position: 'fixed',
    zIndex: zIndex.modal
  },
  // The panel in front; the Write panel is kept mounted behind another view, so it takes this only
  // while it shows, or it would draw over the view in front.
  fullPagePanel: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minHeight: 0
  },
  fullPageWrite: { display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 },
  fullPageSurface: { maxHeight: 'none', minHeight: 0, resize: 'none' },
  fullPageFill: { flexGrow: 1, minHeight: 0, overflowY: 'auto' },
  fullPageColumn: {
    boxSizing: 'border-box',
    paddingBlock: unit.x12,
    paddingInline: unit.x6,
    width: '100%'
  },
  // From 660 px the bar is as wide as the page with its contents centered, so on a desktop window
  // the toolbar is one row and it wraps only when the window is narrower. The sides reserve room
  // for the zen and exit buttons, which stand at the end of the bar and never wrap under the
  // rest; the two paddings are longhands because `toolbarHasEnd` sets the end one and a shorthand
  // would lose to it. Under 660 px it is the inline toolbar's one scrolling row, with the end
  // buttons sticky: four wrapped rows would leave a phone little room to write.
  fullPageBar: {
    flexShrink: 0,
    justifyContent: { default: 'flex-start', [containers.medium]: 'center' },
    paddingInlineEnd: { default: 0, [containers.medium]: unit.x16 },
    paddingInlineStart: { default: unit.x1, [containers.medium]: unit.x16 },
    position: 'relative'
  },
  // From 660 px the end group floats over the reserved corner; under it, it is the sticky group of
  // `toolbarEnd`, so each value restates what `toolbarEnd` has for the narrow case.
  fullPageEnd: {
    insetBlockStart: { default: 'auto', [containers.medium]: unit.x1 },
    insetInlineEnd: { default: 0, [containers.medium]: unit.x1 },
    marginInlineStart: { default: 'auto', [containers.medium]: 0 },
    paddingInlineEnd: { default: unit.x1, [containers.medium]: 0 },
    position: { default: 'sticky', [containers.medium]: 'absolute' }
  },
  // The button that enters and leaves full page stays in view when the toolbar scrolls sideways.
  // A sticky child stays inside the toolbar's content box, so the padding past it would show the
  // scrolled icons: the toolbar gives that padding to the button instead.
  toolbarHasEnd: { paddingInlineEnd: 0 },
  // A row that scrolls with nothing at its end: its last button fades out at the edge instead of
  // being cut by it, and the row's end padding leaves that button whole and clear of the fade when
  // scrolled all the way. Wrapped, nothing scrolls and both go. The mask has two layers: the fade
  // over everything but the bottom border's strip, and a solid strip over the border, so the
  // row's divider stays whole to its end (a mask covers the border box).
  toolbarFade: {
    maskImage: {
      default: `linear-gradient(to right, black calc(100% - ${unit.x4}), transparent), linear-gradient(black, black)`,
      ':dir(rtl)': `linear-gradient(to left, black calc(100% - ${unit.x4}), transparent), linear-gradient(black, black)`,
      [containers.medium]: 'none'
    },
    maskPosition: 'top, bottom',
    maskRepeat: 'no-repeat',
    maskSize: `100% calc(100% - ${stroke.ring1}), 100% ${stroke.ring1}`,
    paddingInlineEnd: { default: unit.x4, [containers.medium]: unit.x1 }
  },
  // In a narrow editor the end group is an opaque fill with a short gap on its start that fades in
  // from the row, so a button it covers disappears under it and is never sliced by a line; wrapped,
  // it ends the last line and has no fill.
  toolbarEnd: {
    backgroundImage: {
      default: `linear-gradient(to right, transparent, ${colors.backgroundPage} ${unit.x4})`,
      ':dir(rtl)': `linear-gradient(to left, transparent, ${colors.backgroundPage} ${unit.x4})`,
      [containers.medium]: 'none'
    },
    flexShrink: 0,
    insetInlineEnd: 0,
    marginInlineStart: 'auto',
    paddingInlineEnd: unit.x1,
    paddingInlineStart: { default: unit.x4, [containers.medium]: 0 },
    position: 'sticky'
  },
  // Zen mode: the tabs are not drawn (a hidden header is out of the tab order and the tree).
  zenHidden: { display: 'none' },
  // The exit button stands over the text at the inline end of the top edge. It is faded out and
  // shows while the pointer is near the top (`zenExitShown`), while it has the focus, and
  // always where there is no hover to find it with, so a touch screen can still leave.
  zenExit: {
    insetBlockStart: unit.x3,
    insetInlineEnd: unit.x3,
    opacity: {
      default: 0,
      ':focus': 1,
      '@media (hover: none)': 1
    },
    position: 'absolute',
    transitionDuration: {
      default: duration.medium,
      '@media (prefers-reduced-motion: reduce)': '0s'
    },
    transitionProperty: 'opacity, background-color, color',
    zIndex: 1
  },
  zenExitShown: { opacity: 1 },
  linkForm: { display: 'flex', flexDirection: 'column', gap: unit.x3 },
  linkActions: {
    display: 'flex',
    gap: unit.x2,
    justifyContent: 'flex-end',
    marginBlockStart: unit.x3
  }
})

/**
 * The column the Write and Preview text sit in, centered in the frame; a box wider than the cap
 * leaves the rest as margin, which still takes a click (it lands on the surface, which focuses the
 * text). The cap includes the padding, so `narrow` is 44rem of box, not of text.
 */
export const portextContentWidths = stylex.create({
  narrow: { boxSizing: 'border-box', marginInline: 'auto', maxWidth: narrowMeasure },
  wide: { boxSizing: 'border-box', marginInline: 'auto', maxWidth: wideMeasure },
  full: { boxSizing: 'border-box', maxWidth: 'none' }
})

/** The padding of the writing area at each size; the type is `proseSizes`, shared with the viewer. */
export const portextEditorSizes = stylex.create({
  small: { paddingBlock: unit.x2, paddingInline: unit.x3 },
  medium: { paddingBlock: unit.x3, paddingInline: unit.x3 },
  large: { paddingBlock: unit.x3, paddingInline: unit.x4 }
})

/**
 * The room the drag handle stands in, on the inline start of the writing area. Where there is no
 * hover the handle is not drawn, so the gutter is the size's own padding again (`portextEditorSizes`).
 */
export const portextGutters = stylex.create({
  small: { paddingInlineStart: { default: unit.x8, '@media (hover: none)': unit.x3 } },
  medium: { paddingInlineStart: { default: unit.x8, '@media (hover: none)': unit.x3 } },
  large: { paddingInlineStart: { default: unit.x8, '@media (hover: none)': unit.x4 } }
})

/** The least height of the surface, so an empty editor is a box and not a line. */
export const portextSurfaceSizes = stylex.create({
  small: { minHeight: unit.x20 },
  medium: { minHeight: `calc(${unit.x20} * 2)` },
  large: { minHeight: `calc(${unit.x20} * 3)` }
})

/**
 * Each style in the picker is drawn as it will look: the weight, color, and style of the prose
 * (`prose.stylex.ts`), at a smaller scale. The headings step down from the heading size of the
 * editor to the picker's own text, so the list stays compact.
 */
export const stylePreviews = stylex.create({
  normal: {},
  h1: {
    fontSize: fontSize.featured6,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.featured6
  },
  h2: {
    fontSize: fontSize.body1,
    fontWeight: fontWeight.semibold,
    lineHeight: fontLineHeight.body1
  },
  h3: { fontSize: fontSize.body2, fontWeight: fontWeight.semibold },
  h4: { fontSize: fontSize.body2, fontWeight: fontWeight.semibold },
  h5: { fontSize: fontSize.body2, fontWeight: fontWeight.semibold },
  h6: {
    color: colors.foregroundNeutralFaded,
    fontSize: fontSize.body2,
    fontWeight: fontWeight.semibold
  },
  blockquote: { color: colors.foregroundNeutralFaded }
})

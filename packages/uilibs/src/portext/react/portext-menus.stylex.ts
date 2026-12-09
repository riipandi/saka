import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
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
} from '../../styles/tokens.stylex'

// On for the first half of the loop, off for the second; `step-end` holds each value.
const caretBlink = stylex.keyframes({
  '0%, 49.9%': { opacity: 1 },
  '50%, 100%': { opacity: 0 }
})

// The parts around the writing area that are not the toolbar: the slash menu, the link bubble, the
// drag handle, the footer, and the compact action bar.
export const portextMenuStyles = stylex.create({
  // ── Slash menu ───────────────────────────────────────────────────────────────────────────
  // The popup supplies the edge and the fill, so the palette inside draws neither. Its sizes are
  // `slashSizes` below: they follow the editor's `size`.
  slashPopup: {
    display: 'flex',
    flexDirection: 'column',
    // Never wider than the room the popup has beside the viewport's edge, and a height cap: the
    // list scrolls inside it.
    maxHeight: `min(var(--available-height), ${container.large})`,
    maxWidth: 'var(--available-width)',
    overflow: 'hidden'
  },
  slashCommand: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    flex: '1 1 auto',
    height: 'auto',
    minHeight: 0
  },
  // The header is the search field of a command dialog without the input: the text is typed in
  // the writing area, and this shows it. It is a row, not a control. The language picker's real
  // input takes `searchHeaderSizes` too, so the three search fields are one composition.
  searchHeader: {
    alignItems: 'center',
    color: colors.foregroundNeutral,
    display: 'flex',
    flexShrink: 0
  },
  searchHeaderIcon: { color: colors.foregroundNeutralFaded, flexShrink: 0 },
  // The query and the caret share a row: the text can ellipsize without clipping the caret.
  searchQueryRow: { alignItems: 'center', display: 'flex', minWidth: 0 },
  searchQuery: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  searchPlaceholder: {
    color: colors.foregroundNeutralFaded,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  // Where the typing goes: a bar the height of the text's line, after the query. It blinks like
  // the gap cursor's bar and stays solid under reduced motion.
  searchCaret: {
    animationDuration: motionLoop.spin,
    animationIterationCount: 'infinite',
    animationName: { default: caretBlink, '@media (prefers-reduced-motion: reduce)': 'none' },
    animationTimingFunction: 'step-end',
    backgroundColor: {
      default: colors.foregroundNeutral,
      '@media (forced-colors: active)': 'Highlight'
    },
    flexShrink: 0,
    height: '1.25em',
    width: stroke.ring2
  },
  // A row is a grid of three columns: an icon in a fixed square, the text, and the markdown hint.
  // Its height is fixed per size, so every row is the same and nothing in it moves with its
  // content. The accent bar of `highlightedItem` is off (the row sets `data-plain-highlight`): the
  // highlight is the row's own fill, which sits inside the list's padding.
  slashItem: {
    alignItems: 'center',
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto'
  },
  slashIcon: { alignItems: 'center', display: 'flex', flexShrink: 0, justifyContent: 'center' },
  slashText: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  slashTitle: {
    fontWeight: fontWeight.medium,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  slashDescription: {
    color: colors.foregroundNeutralFaded,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  // A muted monospace hint, right-aligned and centered on the row; no margin of its own.
  slashShortcut: {
    color: colors.foregroundNeutralFaded,
    fontFamily: fontFamily.monospace,
    fontVariantLigatures: 'none',
    letterSpacing: 0,
    lineHeight: 1,
    marginInlineStart: 0,
    textAlign: 'end',
    whiteSpace: 'nowrap'
  },

  // What a source that answers later says in place of the list: a line, set in like a row.
  suggestStatus: {
    color: colors.foregroundNeutralFaded,
    paddingBlock: unit.x3,
    paddingInline: unit.x3
  },

  // ── Context menu ─────────────────────────────────────────────────────────────────────────
  // The popup is as wide as its longest item and never wider than the room beside the viewport edge.
  contextPopup: {
    maxWidth: 'var(--available-width)',
    minWidth: container.xsmall,
    width: 'max-content'
  },
  // The trigger is the writing area: its text must stay selectable (the trigger part sets `none`).
  contextTrigger: { userSelect: 'text' },
  // The glyph of a submenu trigger or a checkbox item, drawn as an item's own `icon` is.
  menuIcon: { flexShrink: 0 },
  // A key hint keeps a gap from the longest label beside it. Where there is no hover there is
  // usually no keyboard, and the hints would only crowd the labels.
  menuShortcut: {
    display: { default: null, '@media (hover: none)': 'none' },
    paddingInlineStart: unit.x4
  },

  // ── Shared popups ────────────────────────────────────────────────────────────────────────
  // Each is never wider than the room beside the viewport's edge. `fitPopup` is as wide as its
  // content (the link bubble, the table bar, the size grid), `menuPopup` as wide as its longest
  // item, and `formPopup` a form's width (the link form, the language picker).
  fitPopup: { maxWidth: 'var(--available-width)', width: 'fit-content' },
  menuPopup: { minWidth: container.xsmall, width: 'max-content' },
  formPopup: { maxWidth: 'var(--available-width)', width: container.small },

  // ── Floating toolbar ─────────────────────────────────────────────────────────────────────
  // The popup supplies the edge and the padding, so the toolbar inside draws neither. It never
  // wraps or scrolls (a scroll box would clip the focus ring of its buttons): its seven buttons fit
  // the narrowest viewport.
  floatingBar: { borderRadius: 0, borderWidth: 0, flexWrap: 'nowrap', padding: 0 },
  floatingGroup: { flexShrink: 0 },

  // ── Link bubble ──────────────────────────────────────────────────────────────────────────
  bubble: { alignItems: 'center', display: 'flex', gap: unit.x1, minWidth: 0 },
  bubbleHref: {
    maxWidth: container.xsmall,
    minWidth: 0,
    overflow: 'hidden',
    paddingInline: unit.x1,
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },

  // ── Drag handle ──────────────────────────────────────────────────────────────────────────
  handle: {
    alignItems: 'center',
    backgroundColor: { default: 'transparent', ':hover': colors.backgroundNeutral },
    borderRadius: radius.small,
    color: { default: colors.foregroundNeutralFaded, ':hover': colors.foregroundNeutral },
    cursor: 'grab',
    // Nothing drags it where there is no hover; the gutter it stood in is gone too.
    display: { default: 'flex', '@media (hover: none)': 'none' },
    height: unit.x6,
    insetInlineStart: unit.x1,
    justifyContent: 'center',
    position: 'absolute',
    transitionDuration: {
      default: duration.fast,
      '@media (prefers-reduced-motion: reduce)': '0s'
    },
    transitionProperty: 'background-color, color',
    width: unit.x6
  },
  handleHidden: { visibility: 'hidden' },
  // The block the pointer is over sets where the grip sits, and the text column's start sets how
  // far in from the area's edge.
  handleAt: (top: number, inline: number) => ({
    insetBlockStart: `${top}px`,
    marginInlineStart: `${inline}px`
  }),

  // ── Footer and action bar ────────────────────────────────────────────────────────────────
  footer: {
    alignItems: 'center',
    borderBlockStartColor: colors.borderNeutralFaded,
    borderBlockStartStyle: 'solid',
    borderBlockStartWidth: stroke.ring1,
    display: 'flex',
    flexWrap: 'wrap',
    gap: unit.x2,
    paddingBlock: unit.x2,
    paddingInline: unit.x3
  },
  actionBar: {
    alignItems: 'center',
    // The toolbar's own edge is the rule above the row; the frame draws the rest.
    borderBlockEndWidth: 0,
    borderInlineWidth: 0,
    borderRadius: 0,
    display: 'flex',
    gap: unit.x1,
    paddingBlock: unit.x1,
    paddingInline: unit.x2,
    width: '100%'
  },
  actionGroup: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: unit.x1 },
  actionSpacer: { flexGrow: 1 }
})

/** A compact editor starts as a line and grows to a limit; past it the writing area scrolls. */
export const portextCompactSizes = stylex.create({
  small: { maxHeight: `calc(${unit.x20} * 2)`, minHeight: unit.x10 },
  medium: { maxHeight: `calc(${unit.x20} * 2)`, minHeight: unit.x10 },
  large: { maxHeight: `calc(${unit.x20} * 3)`, minHeight: unit.x12 }
})

/**
 * The sizes of the slash menu, by the editor's `size`: the header is a control row (`controlSizes`
 * height and type, see `searchHeaderSizes`), the title of a block sits one step under the editor's text and its
 * description one step under the title (14, 14, 16 px text: 12, 12, 14 and 10, 10, 12), and the
 * icon, the item padding, and the width grow with the size.
 */
export const slashSizes = stylex.create({
  small: {
    columnGap: unit.x2,
    height: unit.x9,
    minHeight: unit.x9,
    paddingBlock: 0,
    paddingInline: unit.x2
  },
  medium: {
    columnGap: unit.x3,
    height: unit.x10,
    minHeight: unit.x10,
    paddingBlock: 0,
    paddingInline: unit.x3
  },
  large: {
    columnGap: unit.x3,
    height: unit.x12,
    minHeight: unit.x12,
    paddingBlock: 0,
    paddingInline: unit.x4
  }
})

export const slashPopupSizes = stylex.create({
  small: { width: container.small },
  medium: { width: container.medium },
  large: { width: container.large }
})

/**
 * The search header at each size (16 px type under a coarse pointer, since the language picker's
 * field is a real input): a control row (`controlSizes` height and type, 32, 36, 40 px) and
 * the 16 px search glyph set in by the list's padding, a row's own padding, and the centring of its
 * icon slot, so the glyph sits over the icons of the rows below (20 px at `medium`, as `Command`'s
 * own field has it).
 */
export const searchHeaderSizes = stylex.create({
  small: {
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    gap: unit.x2,
    height: unit.x8,
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 },
    paddingInline: `calc(${unit.x1_5} + ${unit.x2} + ${unit.x0_5})`
  },
  medium: {
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    gap: unit.x3,
    height: unit.x9,
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 },
    paddingInline: `calc(${unit.x1_5} + ${unit.x3} + ${unit.x0_5})`
  },
  large: {
    fontSize: fontSize.body1,
    gap: unit.x3,
    height: unit.x10,
    lineHeight: fontLineHeight.body1,
    paddingInline: `calc(${unit.x1_5} + ${unit.x4} + ${unit.x1})`
  }
})

export const slashTitleSizes = stylex.create({
  small: { fontSize: fontSize.caption1, lineHeight: fontLineHeight.caption1 },
  medium: { fontSize: fontSize.caption1, lineHeight: fontLineHeight.caption1 },
  large: { fontSize: fontSize.body2, lineHeight: fontLineHeight.body2 }
})

export const slashDescriptionSizes = stylex.create({
  small: { fontSize: fontSize.caption2, lineHeight: fontLineHeight.caption2 },
  medium: { fontSize: fontSize.caption2, lineHeight: fontLineHeight.caption2 },
  large: { fontSize: fontSize.caption1, lineHeight: fontLineHeight.caption1 }
})

/** The icon sits in a fixed square, as wide as it is tall, so the titles line up. */
export const slashIconSizes = stylex.create({
  small: { height: unit.x5, width: unit.x5 },
  medium: { height: unit.x5, width: unit.x5 },
  large: { height: unit.x6, width: unit.x6 }
})

/** The markdown hint is one step under the description. */
export const slashShortcutSizes = stylex.create({
  small: { fontSize: fontSize.caption2 },
  medium: { fontSize: fontSize.caption2 },
  large: { fontSize: fontSize.caption1 }
})

/**
 * The label of a group sits 12 px in (`CommandGroup`'s own inset); this moves it to the inset of the
 * rows at this size, so it lines up with their icons.
 */
export const slashGroupSizes = stylex.create({
  small: { display: 'block', marginInlineStart: `calc(${unit.x2} - ${unit.x3})` },
  medium: { display: 'block' },
  large: { display: 'block', marginInlineStart: `calc(${unit.x4} - ${unit.x3})` }
})

/**
 * The items of the context menu, by the editor's `size`: text one step under the editor's own
 * (12, 12, 14 px), and a row height, padding, and gap that grow with the size.
 */
export const contextItemSizes = stylex.create({
  small: {
    fontSize: fontSize.caption1,
    gap: unit.x2,
    lineHeight: fontLineHeight.caption1,
    minHeight: unit.x7,
    paddingBlock: unit.x1,
    paddingInline: unit.x2
  },
  medium: {
    fontSize: fontSize.caption1,
    gap: unit.x2,
    lineHeight: fontLineHeight.caption1,
    minHeight: unit.x8,
    paddingBlock: unit.x1_5,
    paddingInline: unit.x2
  },
  large: {
    fontSize: fontSize.body2,
    gap: unit.x3,
    lineHeight: fontLineHeight.body2,
    minHeight: unit.x10,
    paddingBlock: unit.x2,
    paddingInline: unit.x3
  }
})

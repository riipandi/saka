import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import { container, stroke } from '../../styles/tokens.stylex'
import { unit, radius, zIndex } from '../../styles/tokens.stylex'
import { fontFamily, fontSize, fontLineHeight } from '../../styles/tokens.stylex'

export const selectStyles = stylex.create({
  // The box, state model, and size come from `controlBase` and `controlSizes`.
  trigger: {
    alignItems: 'center',
    cursor: { default: 'pointer', ':disabled': 'not-allowed', '[data-disabled]': 'not-allowed' },
    display: 'flex',
    gap: unit.x2,
    justifyContent: 'space-between',
    userSelect: 'none',
    whiteSpace: 'nowrap',
    width: '100%'
  },
  icon: {
    color: colors.foregroundNeutralFaded,
    display: 'flex'
  },
  // With a leading glyph the glyph and the value sit together, so the chevron alone is pushed to
  // the far edge.
  lead: {
    alignItems: 'center',
    display: 'flex',
    gap: unit.x2,
    minWidth: 0
  },
  glyph: {
    color: colors.foregroundNeutralFaded,
    flexShrink: 0
  },
  // Shared frames (positioner/shift/fade/pose) live in `popupFx`. The base
  // popup only fades out; the closed pose applies in anchored mode below.
  popup: {
    backgroundColor: colors.backgroundElevationOverlay,
    borderRadius: radius.medium,
    color: colors.foregroundNeutral,
    fontFamily: fontFamily.body,
    lineHeight: fontLineHeight.body2,
    maxHeight: 'var(--available-height)',
    // A trigger as wide as the page would otherwise push its list past the collision padding.
    maxWidth: 'var(--available-width)',
    width: 'var(--anchor-width)',
    overflowX: 'hidden',
    overflowY: 'auto',
    position: 'relative'
  },
  // Closed pose (anchored mode only): the shrink + nudge rides `popupFx.pose`
  // and the `--popup-shift-*` custom properties from `popupFx.shift`.
  popupAnchored: {
    maxHeight: `min(${container.small}, var(--available-height))`
  },
  // Aligned mode only fades out: the list sits over its trigger, so there is no closed pose to enter from.
  popupAligned: {
    opacity: { default: 1, '[data-ending-style]': 0 }
  },
  // The list scrolls instead of the popup, so the filter bar stays in view.
  popupFilterable: {
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'hidden'
  },
  list: {
    paddingBlock: unit.x1
  },
  listFilterable: {
    minHeight: 0,
    outline: 'none',
    overflowY: 'auto',
    scrollPaddingBlock: unit.x1
  },
  filter: {
    alignItems: 'center',
    borderBottomColor: colors.borderNeutralFaded,
    borderBottomStyle: 'solid',
    borderBottomWidth: stroke.ring1,
    boxSizing: 'border-box',
    display: 'flex',
    flexShrink: 0,
    gap: unit.x2,
    height: unit.x10,
    paddingInline: unit.x3
  },
  filterInput: {
    backgroundColor: 'transparent',
    borderStyle: 'none',
    color: colors.foregroundNeutral,
    flex: 1,
    fontFamily: fontFamily.body,
    // 16 px under a coarse pointer: iOS zooms the page on a smaller field.
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    height: '100%',
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 },
    minWidth: 0,
    outline: 'none',
    padding: 0,
    '::placeholder': { color: colors.foregroundNeutralFaded }
  },
  filterClear: {
    alignItems: 'center',
    backgroundColor: { default: 'transparent', ':hover': colors.backgroundNeutral },
    borderRadius: radius.small,
    borderStyle: 'none',
    color: { default: colors.foregroundNeutralFaded, ':hover': colors.foregroundNeutral },
    cursor: 'pointer',
    display: 'flex',
    flexShrink: 0,
    height: unit.x6,
    justifyContent: 'center',
    marginInlineEnd: `calc(-1 * ${unit.x1})`,
    padding: 0,
    width: unit.x6
  },
  scrollArrow: {
    alignItems: 'center',
    backgroundColor: colors.backgroundElevationOverlay,
    color: colors.foregroundNeutralFaded,
    cursor: 'default',
    display: 'flex',
    height: unit.x4,
    justifyContent: 'center',
    position: 'sticky',
    width: '100%',
    zIndex: zIndex.sticky
  },
  scrollArrowUp: {
    top: 0
  },
  scrollArrowDown: {
    bottom: 0
  },
  item: {
    alignItems: 'center',
    borderRadius: radius.small,
    color: {
      default: null,
      '[data-highlighted]': colors.foregroundNeutral,
      '[data-disabled]': colors.foregroundDisabled
    },
    cursor: 'default',
    display: 'grid',
    fontSize: fontSize.body2,
    gap: unit.x2,
    gridTemplateColumns: `1fr ${unit.x4}`,
    marginInline: unit.x1,
    outline: 'none',
    paddingBlock: unit.x1_5,
    paddingInline: unit.x2,
    userSelect: 'none'
  },
  itemIndicator: {
    alignItems: 'center',
    display: 'flex',
    gridColumnStart: 2,
    justifyContent: 'center'
  },
  itemText: {
    gridColumnStart: 1
  }
})

import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import { unit, radius, stroke } from '../../styles/tokens.stylex'
import { fontFamily, fontWeight, fontSize, fontLineHeight } from '../../styles/tokens.stylex'
import { duration, easing } from '../../styles/tokens.stylex'

// Progress and Meter share this stylesheet: they draw the same label, track, and fill, and differ
// only in role (`progressbar`, `meter`) and in the Base UI parts they wrap.

export const progressStyles = stylex.create({
  root: {
    display: 'flex',
    flexWrap: 'wrap',
    fontFamily: fontFamily.body,
    gap: unit.x3,
    width: '100%'
  },
  track: {
    alignItems: 'center',
    backgroundColor: colors.backgroundTrack,
    borderRadius: radius.full,
    display: 'flex',
    // The track fill alone is 1.2:1 against the page: a `borderControl` hairline marks where the bar
    // ends (WCAG 1.4.11). Forced colors drop backgrounds: the edge turns system text and the fill a system color.
    outline: {
      default: `${stroke.ring1} solid ${colors.borderControl}`,
      '@media (forced-colors: active)': '1px solid CanvasText'
    },
    overflowX: 'hidden',
    position: 'relative',
    width: '100%'
  },
  indicator: {
    height: '100%',
    transitionDuration: duration.fast,
    transitionProperty: { default: 'width', '@media (prefers-reduced-motion: reduce)': 'none' },
    transitionTimingFunction: easing.decelerate
  },
  label: {
    fontSize: fontSize.body2,
    fontWeight: fontWeight.medium,
    lineHeight: fontLineHeight.body2
  },
  value: {
    color: colors.foregroundNeutralFaded,
    fontSize: fontSize.body2,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: fontLineHeight.body2,
    marginInlineStart: 'auto'
  }
})

// The fill by role; forced colors give every role the system highlight.
const fill = (color: string) => ({
  backgroundColor: { default: color, '@media (forced-colors: active)': 'Highlight' }
})

export const progressColors = stylex.create({
  neutral: fill(colors.foregroundNeutralFaded),
  primary: fill(colors.backgroundPrimary),
  positive: fill(colors.backgroundPositive),
  warning: fill(colors.backgroundWarning),
  critical: fill(colors.backgroundCritical)
})

// `medium` is the bar as it was before sizes existed.
export const progressSizes = stylex.create({
  small: { height: unit.x0_5 },
  medium: { height: unit.x1 }
})

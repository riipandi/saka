import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import { stroke, container } from '../../styles/tokens.stylex'
import { unit, radius } from '../../styles/tokens.stylex'
import { duration } from '../../styles/tokens.stylex'

export const sliderHaloShadow = `0 0 0 ${stroke.ring3} color-mix(in srgb, ${colors.foregroundPrimary} 50%, transparent)`

export const sliderStyles = stylex.create({
  control: {
    alignItems: 'center',
    display: 'flex',
    position: 'relative',
    touchAction: 'none',
    userSelect: 'none'
  },
  track: {
    backgroundColor: colors.backgroundTrack,
    borderRadius: radius.full,
    flexGrow: 1,
    // The track fill alone is 1.2:1 against the page: a `borderControl` hairline marks where the range
    // ends (WCAG 1.4.11). Forced colors drop backgrounds: the edge turns system text and the range a system color.
    outline: {
      default: `${stroke.ring1} solid ${colors.borderControl}`,
      '@media (forced-colors: active)': '1px solid CanvasText'
    },
    overflow: 'hidden',
    position: 'relative',
    userSelect: 'none'
  },
  range: {
    // A forced-colors rule beside `[data-disabled]` would lose to it, so the disabled range would be
    // repainted to the page and vanish: the media query holds its own disabled branch.
    backgroundColor: {
      default: colors.backgroundPrimary,
      '[data-disabled]': colors.foregroundDisabled,
      '@media (forced-colors: active)': { default: 'Highlight', '[data-disabled]': 'GrayText' }
    },
    userSelect: 'none'
  },
  thumb: {
    backgroundColor: colors.backgroundPage,
    borderColor: {
      default: colors.foregroundPrimary,
      '[data-disabled]': colors.foregroundDisabled
    },
    borderRadius: radius.full,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    boxShadow: {
      default: 'none',
      ':hover': sliderHaloShadow,
      // Base UI focuses a visually hidden input inside the thumb, never the thumb itself.
      ':has(:focus-visible)': sliderHaloShadow,
      ':active': sliderHaloShadow
    },
    flexShrink: 0,
    // The halo is a box-shadow, which forced colors remove: the focus ring is an outline there.
    outline: {
      default: 'none',
      '@media (forced-colors: active)': {
        default: 'none',
        ':has(:focus-visible)': `${stroke.ring2} solid Highlight`
      }
    },
    outlineOffset: stroke.ring2,
    position: 'relative',
    transitionDuration: duration.fast,
    transitionProperty: 'box-shadow',
    userSelect: 'none',
    // The pointer target is centered on the thumb; its size is set per size (WCAG 2.5.8).
    '::after': {
      content: '""',
      position: 'absolute'
    }
  }
})

const thumbSize = {
  small: `calc(${unit.x1_5} + ${unit.x1})`,
  medium: unit.x3,
  large: unit.x4
}

// The pointer target is 24px or the thumb when that is larger, so a small thumb stays WCAG 2.5.8 sized.
// It is placed by insets, which stay centered when the target outgrows the thumb (an auto margin would not).
const thumbBox = (size: string) => ({
  height: size,
  width: size,
  '::after': { inset: `calc((100% - max(${unit.x6}, ${size})) / 2)` }
})

// `medium` is the slider as it was before sizes existed.
export const sliderThumbSizes = stylex.create({
  small: thumbBox(thumbSize.small),
  medium: thumbBox(thumbSize.medium),
  large: thumbBox(thumbSize.large)
})

// The thickness is a height when horizontal and a width when vertical.
export const sliderTrackSizes = {
  horizontal: stylex.create({
    small: { height: unit.x0_5 },
    medium: { height: unit.x1 },
    large: { height: unit.x1_5 }
  }),
  vertical: stylex.create({
    small: { width: unit.x0_5 },
    medium: { width: unit.x1 },
    large: { width: unit.x1_5 }
  })
}

export const sliderRootOrientations = stylex.create({
  horizontal: {
    width: '100%'
  },
  vertical: {
    height: '100%',
    minHeight: container.xxsmall
  }
})

export const sliderControlOrientations = stylex.create({
  horizontal: {
    width: '100%'
  },
  vertical: {
    flexDirection: 'column',
    height: '100%',
    minHeight: container.xxsmall
  }
})

export const sliderTrackOrientations = stylex.create({
  horizontal: {
    width: '100%'
  },
  vertical: {
    height: '100%'
  }
})

export const sliderRangeOrientations = stylex.create({
  horizontal: {
    height: '100%'
  },
  vertical: {
    width: '100%'
  }
})

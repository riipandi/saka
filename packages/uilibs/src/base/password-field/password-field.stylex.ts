import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import { duration, fontFamily, radius, stroke, unit } from '../../styles/tokens.stylex'

/** The text starts where it does in an Input of the same size: `controlSizes` has the same padding. */
export const passwordFieldInputSizes = stylex.create({
  small: { paddingInline: unit.x3 },
  medium: { paddingInline: unit.x3 },
  large: { paddingInline: unit.x4 }
})

export const passwordFieldStyles = stylex.create({
  // The box, state model, and size come from `controlBase` (root and within) and `controlSizes`;
  // the padding is the input's, so a press anywhere beside the toggle lands in the input.
  group: {
    alignItems: 'center',
    display: 'flex',
    minWidth: 0,
    paddingInline: 0,
    width: '100%'
  },
  input: {
    backgroundColor: 'transparent',
    borderRadius: `calc(${radius.medium} - ${stroke.ring1})`,
    borderStyle: 'none',
    color: 'inherit',
    cursor: { default: null, ':disabled': 'not-allowed', '[readonly]:not(:disabled)': 'default' },
    flex: 1,
    fontFamily: fontFamily.body,
    fontSize: 'inherit',
    height: '100%',
    lineHeight: 'inherit',
    minWidth: 0,
    outline: 'none',
    paddingBlock: 0,
    '::placeholder': { color: colors.foregroundNeutralFaded }
  },
  toggle: {
    alignItems: 'center',
    backgroundColor: {
      default: 'transparent',
      ':hover:not(:disabled)': colors.backgroundNeutral
    },
    borderRadius: radius.small,
    borderStyle: 'none',
    color: {
      default: colors.foregroundNeutralFaded,
      ':hover:not(:disabled)': colors.foregroundNeutral,
      ':disabled': colors.foregroundDisabled
    },
    cursor: { default: 'pointer', ':disabled': 'not-allowed' },
    display: 'grid',
    flexShrink: 0,
    height: unit.x6,
    justifyItems: 'center',
    marginInlineEnd: unit.x2,
    padding: 0,
    transitionDuration: duration.fast,
    transitionProperty: 'background-color, color',
    width: unit.x6
  },
  // Both glyphs share one cell, so the one leaving and the one entering cross-fade in place.
  indicator: {
    display: 'flex',
    gridArea: '1 / 1',
    opacity: { default: 1, '[data-starting-style]': 0, '[data-ending-style]': 0 },
    transitionDuration: duration.fast,
    transitionProperty: 'opacity'
  }
})

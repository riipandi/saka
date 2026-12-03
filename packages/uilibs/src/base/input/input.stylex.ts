import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import { fontFamily, fontLineHeight, fontSize, fontWeight, unit } from '../../styles/tokens.stylex'

// The box, state model, and size come from `controlBase` and `controlSizes`.
export const inputStyles = stylex.create({
  root: {
    width: '100%',
    '::placeholder': { color: colors.foregroundNeutralFaded },
    // type="file": render the browser's picker button as quiet inline text,
    // vertically centered inside the fixed-height control.
    '::file-selector-button': {
      backgroundColor: 'transparent',
      borderStyle: 'none',
      color: colors.foregroundNeutral,
      fontFamily: fontFamily.body,
      fontSize: 'inherit',
      fontWeight: fontWeight.medium,
      height: '100%',
      marginInlineEnd: unit.x3,
      padding: 0
    }
  }
})

// A text field under 16 px makes iOS zoom the page when it takes the focus, and the zoom stays after
// the focus leaves. Under a coarse pointer the two smaller sizes step up to the `large` type; the
// height is the size's own. Composed after `controlSizes`.
export const inputSizes = stylex.create({
  small: {
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 }
  },
  medium: {
    fontSize: { default: fontSize.body2, '@media (pointer: coarse)': fontSize.body1 },
    lineHeight: { default: fontLineHeight.body2, '@media (pointer: coarse)': fontLineHeight.body1 }
  },
  large: {}
})

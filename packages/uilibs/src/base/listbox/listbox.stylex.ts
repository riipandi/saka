import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import {
  fontFamily,
  fontLineHeight,
  fontSize,
  radius,
  stroke,
  unit
} from '../../styles/tokens.stylex'

export const listboxStyles = stylex.create({
  label: {
    color: colors.foregroundNeutral,
    marginBlockEnd: unit.x1_5
  },
  list: {
    borderColor: colors.borderNeutralFaded,
    borderRadius: radius.medium,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    color: colors.foregroundNeutral,
    display: 'flex',
    flexDirection: { default: 'column', '[data-orientation="horizontal"]': 'row' },
    fontFamily: fontFamily.body,
    // A caller that caps the height gets a list that scrolls.
    overflow: 'auto',
    padding: unit.x1,
    scrollPadding: unit.x1
  },
  // `highlightedItem` draws the focused option; the option under the pointer is only tinted, so the
  // two never look alike.
  item: {
    alignItems: 'center',
    backgroundColor: {
      default: 'transparent',
      ':hover:not([data-highlighted]):not([data-disabled])': colors.backgroundNeutralFaded,
      '[data-highlighted]': colors.backgroundNeutral
    },
    borderRadius: radius.small,
    color: { default: null, '[data-disabled]': colors.foregroundDisabled },
    cursor: { default: 'default', '[data-disabled]': 'not-allowed' },
    display: 'grid',
    flexShrink: 0,
    fontSize: fontSize.body2,
    gap: unit.x2,
    gridTemplateColumns: `1fr ${unit.x4}`,
    lineHeight: fontLineHeight.body2,
    outline: 'none',
    paddingBlock: unit.x1_5,
    paddingInline: unit.x2,
    userSelect: 'none'
  },
  // The list pads its options itself, so the heading starts where their text does.
  groupLabel: {
    paddingInline: unit.x2
  },
  itemText: {
    minWidth: 0
  },
  itemIndicator: {
    alignItems: 'center',
    display: 'flex',
    gridColumnStart: 2,
    justifyContent: 'center'
  }
})

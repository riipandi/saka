import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import {
  unit,
  radius,
  duration,
  easing,
  stroke,
  fontSize,
  fontFamily
} from '../../styles/tokens.stylex'

/**
 * Port of the Reshaped FileUpload: a form field for handling file
 * attachments, including drag-and-drop interaction.
 *
 * Layout notes:
 * - The focus ring is the layer's 2px outline on `:has(:focus-visible)`: the hidden input is the
 *   tab stop, so the ring is read from it and keyboard focus draws it, a click does not.
 * - The root element only exists to receive drag events, so the actual
 *   clickable surface is a native `<label>` wrapping the (visually hidden)
 *   file input. Clicking anywhere on the layer opens the file picker and the
 *   input stays reachable by keyboard.
 * - `FileUploadTrigger` is `display: contents`, letting a nested link or
 *   button participate in text flow without breaking the label click.
 */
export const fileUploadStyles = stylex.create({
  height: (value: string | number) => ({ height: value }),
  root: {
    display: 'block',
    borderRadius: radius.large
  },
  inline: {
    display: 'inline-block',
    verticalAlign: 'top',
    borderRadius: radius.medium
  },
  layer: {
    alignItems: 'center',
    borderRadius: radius.large,
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: unit.x2,
    height: '100%',
    justifyContent: 'center',
    outline: {
      default: 'none',
      ':has(:focus-visible)': `${stroke.ring2} solid ${colors.foregroundPrimary}`
    },
    outlineOffset: `calc(-1 * ${stroke.ring1})`,
    padding: unit.x6,
    textAlign: 'center',
    transitionDuration: duration.fast,
    transitionProperty: 'background-color, border-color',
    transitionTimingFunction: easing.standard,
    width: '100%'
  },
  layerCompact: {
    borderRadius: radius.medium
  },
  outline: {
    backgroundColor: { default: 'transparent', ':hover': colors.backgroundNeutralHighlightedFaded },
    borderColor: {
      default: colors.borderControl,
      ':has([data-invalid])': colors.borderCritical
    },
    borderStyle: 'dashed',
    borderWidth: stroke.ring1,
    cursor: 'pointer'
  },
  highlighted: {
    backgroundColor: colors.backgroundPrimaryHighlightedFaded,
    borderColor: colors.borderPrimary
  },
  // The drag-over tint and edge colour are repainted by forced colors, so the layer also draws an
  // outline there. Composed on the layer only: the root is not the part that is drawn.
  dragOver: {
    outline: {
      default: 'none',
      ':has(:focus-visible)': `${stroke.ring2} solid ${colors.foregroundPrimary}`,
      '@media (forced-colors: active)': `${stroke.ring2} solid Highlight`
    }
  },
  headless: {
    cursor: 'default'
  },
  disabled: {
    backgroundColor: 'transparent',
    borderColor: colors.borderDisabled,
    color: colors.foregroundDisabled,
    cursor: 'not-allowed'
  },
  trigger: {
    display: 'contents'
  },
  content: {
    alignItems: 'center',
    color: colors.foregroundNeutral,
    display: 'flex',
    flexWrap: 'wrap',
    fontFamily: fontFamily.body,
    fontSize: fontSize.body2,
    gap: unit.x2,
    justifyContent: 'center'
  },
  input: {
    // Visually hidden, still focusable and readable by screen readers.
    border: 0,
    clipPath: 'inset(50%)',
    height: 1,
    overflow: 'hidden',
    padding: 0,
    position: 'absolute',
    whiteSpace: 'nowrap',
    width: 1
  }
})

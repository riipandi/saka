import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import { container, fontLineHeight, fontSize, stroke, unit } from '../../styles/tokens.stylex'
import { editableMarker } from './portext-marker.stylex'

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
  toolbar: {
    borderBlockEndWidth: stroke.ring1,
    borderRadius: 0,
    borderWidth: 0,
    flexWrap: 'wrap',
    width: '100%'
  },
  // The toolbar is one dense row; the style picker matches the 28 px toggles beside it.
  styleSelect: {
    fontSize: fontSize.body2,
    height: unit.x7,
    lineHeight: fontLineHeight.body2,
    paddingInline: unit.x2
  },
  // The writing area scrolls inside the frame. The minimal preset is resizable, like a textarea:
  // the grip moves the bottom edge and the content area follows.
  surface: { flexGrow: 1, minHeight: 0, overflowY: 'auto', position: 'relative' },
  resizable: { resize: 'vertical' },
  // The editable element (the one with `role='textbox'`) fills the surface so a click below the
  // last line still lands in it.
  editable: { boxSizing: 'border-box', minHeight: '100%', outline: 'none' },
  // The toolbar's own `Field`, so the style picker is not the control of a surrounding `Field`:
  // it would take that field's invalid state and its label. It adds no box of its own.
  pickerField: { display: 'contents' },
  linkForm: { display: 'flex', flexDirection: 'column', gap: unit.x3 },
  linkPopup: { maxWidth: '100%', width: container.small },
  linkActions: {
    display: 'flex',
    gap: unit.x2,
    justifyContent: 'flex-end',
    marginBlockStart: unit.x3
  }
})

/** Height and type of the writing area; the single-line scale of `controlSizes` does not apply. */
export const portextEditorSizes = stylex.create({
  small: {
    fontSize: fontSize.body2,
    lineHeight: fontLineHeight.body2,
    paddingBlock: unit.x2,
    paddingInline: unit.x3
  },
  medium: {
    fontSize: fontSize.body2,
    lineHeight: fontLineHeight.body2,
    paddingBlock: unit.x3,
    paddingInline: unit.x3
  },
  large: {
    fontSize: fontSize.body1,
    lineHeight: fontLineHeight.body1,
    paddingBlock: unit.x3,
    paddingInline: unit.x4
  }
})

/** The least height of the surface, so an empty editor is a box and not a line. */
export const portextSurfaceSizes = stylex.create({
  small: { minHeight: unit.x20 },
  medium: { minHeight: `calc(${unit.x20} * 2)` },
  large: { minHeight: `calc(${unit.x20} * 3)` }
})

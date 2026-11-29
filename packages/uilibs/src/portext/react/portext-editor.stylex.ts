import * as stylex from '@stylexjs/stylex'
import { colors } from '../../styles/colors.stylex'
import {
  container,
  fontFamily,
  fontLineHeight,
  fontSize,
  stroke,
  unit
} from '../../styles/tokens.stylex'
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
  // The row above the content: the view tabs on the inline start, the plain text button on the end.
  // The tabs sit on its bottom edge so the active bar meets the rule.
  header: {
    alignItems: 'flex-end',
    borderBlockEndColor: colors.borderNeutralFaded,
    borderBlockEndStyle: 'solid',
    borderBlockEndWidth: stroke.ring1,
    display: 'flex',
    flexWrap: 'wrap',
    gap: unit.x2,
    justifyContent: 'space-between',
    paddingBlockStart: unit.x1,
    paddingInline: unit.x2
  },
  headerEnd: { justifyContent: 'flex-end', paddingBlockEnd: unit.x1 },
  headerAction: { marginBlockEnd: unit.x1 },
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
  linkForm: { display: 'flex', flexDirection: 'column', gap: unit.x3 },
  linkPopup: { maxWidth: '100%', width: container.small },
  linkActions: {
    display: 'flex',
    gap: unit.x2,
    justifyContent: 'flex-end',
    marginBlockStart: unit.x3
  }
})

/** The padding of the writing area at each size; the type is `proseSizes`, shared with the viewer. */
export const portextEditorSizes = stylex.create({
  small: { paddingBlock: unit.x2, paddingInline: unit.x3 },
  medium: { paddingBlock: unit.x3, paddingInline: unit.x3 },
  large: { paddingBlock: unit.x3, paddingInline: unit.x4 }
})

/** The least height of the surface, so an empty editor is a box and not a line. */
export const portextSurfaceSizes = stylex.create({
  small: { minHeight: unit.x20 },
  medium: { minHeight: `calc(${unit.x20} * 2)` },
  large: { minHeight: `calc(${unit.x20} * 3)` }
})

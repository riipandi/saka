import type { PortextStyle } from '../core/schema'

/**
 * Every string the editor renders or names (`uilibs` imports no i18n): pass the ones to change as
 * `labels`. A name that depends on its item is a function.
 */
export interface PortextEditorLabels {
  /** The name of the formatting toolbar. */
  toolbar: string
  /** The name of the text style picker. */
  styleSelect: string
  /** The name of a text style in the picker. */
  styleName: (style: PortextStyle) => string
  bold: string
  italic: string
  strike: string
  code: string
  link: string
  bulletList: string
  numberList: string
  taskList: string
  quote: string
  codeBlock: string
  /** The name of the link popover. */
  linkTitle: string
  /** The label of the address field of the link popover. */
  linkAddress: string
  linkApply: string
  linkRemove: string
  /** The error shown when the address is not one a link may have. */
  linkInvalid: string
  /** The hint shown when nothing is selected to link. */
  linkNeedsText: string
  /** The name of the checkbox of a task item. */
  taskCheckbox: string
}

const styleNames = {
  normal: 'Paragraph',
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  h4: 'Heading 4',
  h5: 'Heading 5',
  h6: 'Heading 6',
  blockquote: 'Quote'
} as const satisfies Record<PortextStyle, string>

export const defaultPortextEditorLabels: PortextEditorLabels = {
  toolbar: 'Formatting',
  styleSelect: 'Text style',
  styleName: (style) => styleNames[style],
  bold: 'Bold',
  italic: 'Italic',
  strike: 'Strikethrough',
  code: 'Inline code',
  link: 'Link',
  bulletList: 'Bulleted list',
  numberList: 'Numbered list',
  taskList: 'Task list',
  quote: 'Quote',
  codeBlock: 'Code block',
  linkTitle: 'Edit link',
  linkAddress: 'Link address',
  linkApply: 'Apply',
  linkRemove: 'Remove link',
  linkInvalid: 'Use an https, http, mailto, or tel address.',
  linkNeedsText: 'Select some text to turn it into a link.',
  taskCheckbox: 'Task done'
}

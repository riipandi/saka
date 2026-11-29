import type { PortextEmbedProvider } from '../core/embed'
import type { PortextMarkdownDegradation } from '../core/markdown'
import type { PortextCalloutTone, PortextStyle } from '../core/schema'

/**
 * Every string `PortextViewer` renders or names (`uilibs` imports no i18n): pass the ones to
 * change as `labels`. A name that depends on its item is a function.
 */
export interface PortextViewerLabels {
  /** The name of the checkbox of a task item that is done. */
  taskDone: string
  /** The name of the checkbox of a task item that is not done yet. */
  taskTodo: string
  /** The title of a callout, by its tone. */
  calloutTone: (tone: PortextCalloutTone) => string
  /** The name of a provider shown on the link card of an embed. */
  embedProvider: (provider: PortextEmbedProvider) => string
  /** The text of the box drawn for a block whose type the viewer does not know. */
  unsupportedBlock: (type: string) => string
}

const toneNames = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution'
} as const satisfies Record<PortextCalloutTone, string>

const providerNames = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  twitter: 'X (Twitter)',
  codepen: 'CodePen',
  figma: 'Figma'
} as const satisfies Record<PortextEmbedProvider, string>

export const defaultPortextViewerLabels: PortextViewerLabels = {
  taskDone: 'Done',
  taskTodo: 'Not done',
  calloutTone: (tone) => toneNames[tone],
  embedProvider: (provider) => providerNames[provider],
  unsupportedBlock: (type) => `Unsupported block: ${type}`
}

/** What markdown could not hold, by the `type` of a degradation, as a phrase for a sentence. */
export type PortextDegradationType = PortextMarkdownDegradation['type']

/**
 * Every string the editor renders or names (`uilibs` imports no i18n): pass the ones to change as
 * `labels`. A name that depends on its item is a function. The labels of `PortextViewer` are here
 * too, because the Preview tab draws one.
 */
export interface PortextEditorLabels extends PortextViewerLabels {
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
  /** The name of the list of views (the Write, Preview, and Source tabs). */
  views: string
  /** The Write tab: the rich text editor. */
  write: string
  /** The Preview tab: the content as `PortextViewer` shows it. */
  preview: string
  /** The Source tab: the markdown text. */
  source: string
  /** The button that opens the markdown text from the rich text editor. */
  switchToSource: string
  /** The button that goes back to the rich text editor from the markdown text. */
  switchToRich: string
  /** What the Preview tab shows when there is nothing to preview. */
  previewEmpty: string
  /** What markdown cannot hold, as a phrase: "text alignment". */
  degradationName: (type: PortextDegradationType) => string
  /** The notice above the markdown text; `names` are the `degradationName` of what is left out. */
  degradationNotice: (names: string[]) => string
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

const degradationNames: Record<PortextDegradationType, string> = {
  'text-align-dropped': 'text alignment',
  'decorator-dropped': 'subscript and superscript',
  'link-target-dropped': 'links that open in a new tab',
  'image-size-dropped': 'image sizes',
  'annotation-dropped': 'some formatting',
  'style-fallback': 'some formatting',
  'list-item-fallback': 'some formatting'
}

const list = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })

export const defaultPortextEditorLabels: PortextEditorLabels = {
  ...defaultPortextViewerLabels,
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
  taskCheckbox: 'Task done',
  views: 'Editor view',
  write: 'Write',
  preview: 'Preview',
  source: 'Source',
  switchToSource: 'Switch to plain text editing',
  switchToRich: 'Switch to rich text editing',
  previewEmpty: 'Nothing to preview.',
  degradationName: (type) => degradationNames[type],
  degradationNotice: (names) =>
    `Markdown cannot hold ${list.format(names)}, so it is left out of this text.`
}

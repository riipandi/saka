import type { PortextEmbedProvider } from '../core/embed'
import type { PortextMarkdownDegradation } from '../core/markdown'
import type { PortextCalloutTone, PortextStyle, PortextTextAlign } from '../core/schema'
import type { PortextSlashCategory, PortextSlashItemId } from '../core/slash-items'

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
  underline: string
  strike: string
  code: string
  subscript: string
  superscript: string
  link: string
  bulletList: string
  numberList: string
  taskList: string
  quote: string
  codeBlock: string
  divider: string
  /** The name of an alignment button. */
  align: (align: PortextTextAlign) => string
  undo: string
  redo: string
  /** The name of the menu that inserts a block (table, callout, code block, divider). */
  insert: string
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
  /** The name of the slash menu, a popup that offers blocks to insert. */
  slashMenu: string
  /** The name of the list of blocks in the slash menu. */
  slashList: string
  /** The header of the slash menu while nothing is typed after the `/`. */
  slashSearch: string
  /** What the slash menu says when the query matches no block. */
  slashEmpty: string
  /** The heading of a group of blocks in the slash menu. */
  slashCategory: (category: PortextSlashCategory) => string
  /** The name of a block in the slash menu and in the insert menu. */
  slashTitle: (id: PortextSlashItemId) => string
  /** The line under the name of a block in the slash menu. */
  slashDescription: (id: PortextSlashItemId) => string
  /** The name of the popup that shows while the cursor is in a link. */
  linkBubble: string
  /** The name of the link that opens the address in a new tab. */
  linkOpen: (href: string) => string
  linkEdit: string
  /** The name of the grip that drags a block. */
  dragHandle: string
  /** The footer: the characters of the text, spaces included. */
  statsCharacters: (count: number) => string
  /** The footer: the words of the text. */
  statsWords: (count: number) => string
  /** The footer: the minutes to read the text; 0 when there is no text. */
  statsReadingTime: (minutes: number) => string
  /** The name of the button that shows and hides the formatting toolbar (compact preset). */
  formatting: string
  /** The name of the row of actions under the writing area (compact preset). */
  actions: string
  /** The button under the writing area that types a `/` and opens the slash menu (compact preset). */
  slashButton: string
  /** The button that sends the message (compact preset). */
  send: string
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

const alignNames = {
  start: 'Align left',
  center: 'Align center',
  end: 'Align right',
  justify: 'Justify'
} as const satisfies Record<PortextTextAlign, string>

const slashCategoryNames = {
  basic: 'Basic blocks',
  media: 'Media',
  advanced: 'Advanced'
} as const satisfies Record<PortextSlashCategory, string>

const slashTitles = {
  paragraph: 'Text',
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  bullet: 'Bulleted list',
  number: 'Numbered list',
  task: 'Task list',
  quote: 'Quote',
  code: 'Code block',
  divider: 'Divider',
  table: 'Table',
  callout: 'Callout',
  snippet: 'HTML'
} as const satisfies Record<PortextSlashItemId, string>

const slashDescriptions = {
  paragraph: 'Plain text',
  h1: 'The biggest heading',
  h2: 'A section heading',
  h3: 'A subsection heading',
  bullet: 'A list with bullets',
  number: 'A list with numbers',
  task: 'A list with checkboxes',
  quote: 'Set a passage apart',
  code: 'A block of code',
  divider: 'A line between sections',
  table: 'Rows and columns',
  callout: 'Make a note stand out',
  snippet: 'HTML, CSS, and JavaScript'
} as const satisfies Record<PortextSlashItemId, string>

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString('en')} ${count === 1 ? one : many}`

const degradationNames: Record<PortextDegradationType, string> = {
  'text-align-dropped': 'text alignment',
  'decorator-dropped': 'subscript and superscript',
  'link-target-dropped': 'links that open in a new tab',
  'image-size-dropped': 'image sizes',
  'table-width-dropped': 'table column widths',
  'mention-to-text': 'mentions, which become plain text',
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
  underline: 'Underline',
  strike: 'Strikethrough',
  code: 'Inline code',
  subscript: 'Subscript',
  superscript: 'Superscript',
  link: 'Link',
  bulletList: 'Bulleted list',
  numberList: 'Numbered list',
  taskList: 'Task list',
  quote: 'Quote',
  codeBlock: 'Code block',
  divider: 'Divider',
  align: (align) => alignNames[align],
  undo: 'Undo',
  redo: 'Redo',
  insert: 'Insert',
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
  slashMenu: 'Insert a block',
  slashList: 'Blocks',
  slashSearch: 'Type to search',
  slashEmpty: 'No block matches.',
  slashCategory: (category) => slashCategoryNames[category],
  slashTitle: (id) => slashTitles[id],
  slashDescription: (id) => slashDescriptions[id],
  linkBubble: 'Link',
  linkOpen: (href) => href,
  linkEdit: 'Edit link',
  dragHandle: 'Drag to move the block',
  statsCharacters: (count) => plural(count, 'character', 'characters'),
  statsWords: (count) => plural(count, 'word', 'words'),
  statsReadingTime: (minutes) => (minutes === 0 ? '0 min read' : `${minutes} min read`),
  formatting: 'Formatting options',
  actions: 'Message actions',
  slashButton: 'Insert a block',
  send: 'Send',
  degradationName: (type) => degradationNames[type],
  degradationNotice: (names) =>
    `Markdown cannot hold ${list.format(names)}, so it is left out of this text.`
}

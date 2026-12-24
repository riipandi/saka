import type { PortextEmbedProvider } from '../core/embed'
import type { PortextMarkdownDegradation } from '../core/markdown'
import type { PortextCalloutTone, PortextStyle, PortextTextAlign } from '../core/schema'
import type { PortextSlashCategory, PortextSlashItemId } from '../core/slash-items'

/**
 * Every string `PortextViewer` renders or names (`uilibs` imports no i18n): pass the ones to
 * change as `labels`. A name that depends on its item is a function. Since v0.3.0.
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
  /** The label of a code block that has no language, in the corner and in the language picker. */
  plainText: string
  /** The name of the button that copies a code block. */
  copyCode: string
  /** Said, politely, after a copy worked. */
  copied: string
  /** Said, politely, after a copy failed. */
  copyFailed: string
  /** The name of the frame of an embed, by its provider. */
  embedTitle: (provider: PortextEmbedProvider) => string
  /** The name of the frame that runs a snippet. */
  snippetFrame: string
  /** What a snippet shows when it has no code to run. */
  snippetEmpty: string
  /** The name of the box that scrolls a table wider than the page. */
  tableRegion: string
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
  unsupportedBlock: (type) => `Unsupported block: ${type}`,
  plainText: 'Plain text',
  copyCode: 'Copy code',
  copied: 'Copied',
  copyFailed: 'Could not copy',
  embedTitle: (provider) => `${providerNames[provider]} embed`,
  snippetFrame: 'HTML preview',
  snippetEmpty: 'Nothing to preview yet.',
  tableRegion: 'Table'
}

/**
 * The defaults with the labels the host passed laid over them. A label the host set to
 * `undefined` keeps its default, so `labels={{ bold: maybeUndefined }}` never erases a name.
 */
export function mergeLabels<T extends object>(defaults: T, overrides: Partial<T> | undefined): T {
  const merged: T = { ...defaults }
  for (const [name, value] of Object.entries(overrides ?? {})) {
    if (value !== undefined) Object.assign(merged, { [name]: value })
  }
  return merged
}

/** What markdown could not hold, by the `type` of a degradation, as a phrase for a sentence. */
export type PortextDegradationType = PortextMarkdownDegradation['type']

/**
 * Every string the editor renders or names (`uilibs` imports no i18n): pass the ones to change as
 * `labels`. A name that depends on its item is a function. The labels of `PortextViewer` are here
 * too, because the Preview tab draws one. Since v0.3.0.
 */
export interface PortextEditorLabels extends PortextViewerLabels {
  /** The name of the formatting toolbar. */
  toolbar: string
  /** The name of the small toolbar that floats above a text selection. Since v0.6.0. */
  floatingToolbar: string
  /** The name of the button that makes the editor cover the page. Since v0.6.0. */
  fullPageEnter: string
  /** The name of the button that leaves full page mode. Since v0.6.0. */
  fullPageExit: string
  /** The name of the region the editor is while it covers the page. Since v0.6.0. */
  fullPageRegion: string
  /** The name of the button that enters zen mode. Since v0.7.0. */
  zenEnter: string
  /** The name of the button that leaves zen mode. Since v0.7.0. */
  zenExit: string
  /** The name of the region the editor is while zen mode is on. Since v0.7.0. */
  zenRegion: string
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
  /** The name of the menu that inserts a block (callout, code block, divider, image, embed). */
  insert: string
  /** The tooltip and name of the toolbar button that inserts an HTML snippet. */
  insertHtml: string
  /** The name of the link popover. */
  linkTitle: string
  /** The label of the address field of the link popover. */
  linkAddress: string
  /** The example address shown in the empty field of the link popover. Since v0.12.0. */
  linkPlaceholder: string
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
  /**
   * Said, politely, after a keyboard move of a block: the direction and the place the block
   * now holds, `position` of `total`. Since v0.6.0.
   */
  blockMoved: (direction: 'up' | 'down', position: number, total: number) => string
  /** Said, politely, when the slash menu opens or its query narrows it: how many blocks it offers. Since v0.6.0. */
  slashResults: (count: number) => string
  /** Said, politely, when the mention menu has an answer for what was typed after the `@`. Since v0.6.0. */
  mentionResults: (count: number) => string
  /** Said, politely, when an arrow moves the highlight in the slash or mention menu. Since v0.6.0. */
  menuOption: (name: string, position: number, total: number) => string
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

  // ── Code blocks ──
  /** The name of the language picker's popup. */
  language: string
  /** The name of the button that opens it, by the language shown on it. */
  languageButton: (name: string) => string
  /** The placeholder of the picker's search field. */
  searchLanguage: string
  /** What the picker says when the search matches no language. */
  noLanguage: string
  /** The name of the code editor inside a code block, by its language. */
  codeEditor: (name: string) => string

  // ── Dialogs ──
  cancel: string
  /** The name of the button that closes the notice above the writing area. */
  dismiss: string

  // ── Images ──
  imageDialogTitle: string
  imageDialogDescription: string
  /** The field for the address of an image. */
  imageUrl: string
  /** The example address shown in the empty field for the address of an image. Since v0.12.0. */
  imageUrlPlaceholder: string
  /** The field for an image file, and the drop area. */
  imageFile: string
  /** The line in the drop area. */
  imageDrop: string
  /** The line that names the file chosen. */
  imageChosen: (name: string) => string
  /** The label of the alt text field. */
  imageAlt: string
  /** The example in the empty alt text field. Since v0.6.0. */
  imageAltPlaceholder: string
  imageAltHelp: string
  imageAltRequired: string
  imageSourceRequired: string
  imageUrlInvalid: string
  imageNotAnImage: string
  imageInsert: string
  /** The name of the placeholder shown while a file uploads. */
  imageUploading: (name: string) => string
  /** The notice shown when `onUploadImage` rejected a file. */
  imageUploadFailed: (name: string) => string

  // ── Embeds ──
  embedDialogTitle: string
  embedDialogDescription: string
  embedUrl: string
  embedUrlInvalid: string
  embedInsert: string

  // ── Callouts ──
  /** The name of the callout's tone picker. */
  calloutToneSelect: string

  // ── Snippets ──
  /** The name of the snippet's tab list. */
  snippetTabs: string
  snippetHtml: string
  snippetCss: string
  snippetJs: string
  snippetPreview: string
  /** The name of the snippet's ⋮ menu. */
  snippetMenu: string
  snippetOnThisPage: string
  snippetIsolated: string
  snippetInline: string
  snippetInlineNote: string
  snippetDelete: string
  /** The placeholder of the HTML, CSS, and JavaScript editors. */
  snippetPlaceholder: (tab: 'html' | 'css' | 'js') => string
  /** The name of the code editor of a snippet tab. */
  snippetEditor: (tab: 'html' | 'css' | 'js') => string

  // ── Tables ──
  /** The name of the table's floating menu. */
  tableMenu: string
  tableRow: string
  tableColumn: string
  rowAbove: string
  rowBelow: string
  deleteRow: string
  columnBefore: string
  columnAfter: string
  deleteColumn: string
  headerRow: string
  resetColumnWidths: string
  deleteTable: string
  /** The name of the toolbar button that opens the size grid. */
  tableInsert: string
  /** The title of the size grid: "Table 4 × 3". */
  tableSize: (rows: number, columns: number) => string
  /** The name of the size grid. */
  tableGrid: string
  /** The name of one cell of the size grid. */
  tableGridCell: (rows: number, columns: number) => string
  tableHeaderSwitch: string

  // ── Mentions ──
  mentionMenu: string
  mentionList: string
  mentionSearch: string
  mentionLoading: string
  mentionEmpty: string
  mentionFailed: string

  // ── The context menu ──
  contextMenu: string
  cut: string
  copy: string
  paste: string
  /** The context menu item that pastes the clipboard's text with no formatting. Since v0.6.0. */
  pastePlain: string
  /** The context menu item that copies the selection as markdown text. Since v0.6.0. */
  copyMarkdown: string
  format: string
  clearFormatting: string
  linkAdd: string
  linkOpenItem: string
  turnInto: string
  duplicate: string
  moveUp: string
  moveDown: string
  deleteBlock: string
  /** The notice shown when the browser refuses to let a menu read the clipboard. */
  pasteDenied: string
  /** The button that opens the context menu at the caret where there is no right click. Since v0.10.0. */
  moreActions: string

  // ── The Output view ──
  output: string
  /** The name of the read-only JSON of the Output view. */
  outputName: string
  /** What the strip above the Output view says it shows, at its start. Since v0.6.0. */
  outputTitle: string
  /** The name of the button that copies the JSON of the Output view. */
  copyOutput: string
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
  image: 'Image',
  embed: 'Embed',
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
  image: 'Upload or link a picture',
  embed: 'A video or a link card',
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
  'list-item-fallback': 'some formatting',
  'code-spans-merged': 'the break between two code spans that touch'
}

const snippetNames = { html: 'HTML', css: 'CSS', js: 'JavaScript' } as const

const snippetPlaceholders = {
  html: '<p>Write HTML here…</p>',
  css: '/* Write CSS here… */',
  js: '// Write JavaScript here…'
} as const

/** The paste chord of this platform, for the notice that says the menu could not read the clipboard. */
const pasteKeys =
  typeof navigator !== 'undefined' && /Mac|iP(hone|[oa]d)/.test(navigator.platform)
    ? '⌘V'
    : 'Ctrl+V'

const list = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })

export const defaultPortextEditorLabels: PortextEditorLabels = {
  ...defaultPortextViewerLabels,
  toolbar: 'Formatting',
  floatingToolbar: 'Format selection',
  fullPageEnter: 'Full page',
  fullPageExit: 'Exit full page',
  fullPageRegion: 'Full page writing',
  zenEnter: 'Zen mode',
  zenExit: 'Exit zen mode',
  zenRegion: 'Zen writing',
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
  insertHtml: 'Insert HTML',
  linkTitle: 'Edit link',
  linkAddress: 'Link address',
  linkPlaceholder: 'https://example.com',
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
  blockMoved: (direction, position, total) => `Moved ${direction}, ${position} of ${total}`,
  slashResults: (count) =>
    count === 0 ? 'No block matches.' : `${count} ${count === 1 ? 'block' : 'blocks'} available`,
  mentionResults: (count) =>
    count === 0 ? 'No one matches.' : `${count} ${count === 1 ? 'person' : 'people'} available`,
  menuOption: (name, position, total) => `${name}, ${position} of ${total}`,
  statsCharacters: (count) => plural(count, 'character', 'characters'),
  statsWords: (count) => plural(count, 'word', 'words'),
  statsReadingTime: (minutes) => (minutes === 0 ? '0 min read' : `${minutes} min read`),
  formatting: 'Formatting options',
  actions: 'Message actions',
  slashButton: 'Insert a block',
  send: 'Send',
  degradationName: (type) => degradationNames[type],
  degradationNotice: (names) =>
    `Markdown cannot hold ${list.format(names)}, so it is left out of this text.`,

  language: 'Language',
  languageButton: (name) => `Language: ${name}`,
  searchLanguage: 'Search languages…',
  noLanguage: 'No language matches.',
  codeEditor: (name) => `Code, ${name}`,

  cancel: 'Cancel',
  dismiss: 'Dismiss',

  imageDialogTitle: 'Insert image',
  imageDialogDescription:
    'Link a picture or upload one, and describe it for people who cannot see it.',
  imageUrl: 'Image address',
  imageUrlPlaceholder: 'https://example.com/owl.png',
  imageFile: 'Image file',
  imageDrop: 'Choose a file or drop it here',
  imageChosen: (name) => `Chosen: ${name}`,
  imageAlt: 'Alt text',
  imageAltPlaceholder: 'Robert Langdon in the Louvre',
  imageAltHelp: 'Say what the picture shows, as you would to someone on the phone.',
  imageAltRequired: 'Alt text is required.',
  imageSourceRequired: 'Choose a file or give an address.',
  imageUrlInvalid: 'Use an https or http address.',
  imageNotAnImage: 'That file is not an image.',
  imageInsert: 'Insert',
  imageUploading: (name) => `Uploading ${name}…`,
  imageUploadFailed: (name) => `Could not upload ${name}. No image was added.`,

  embedDialogTitle: 'Embed',
  embedDialogDescription:
    'Paste the address of a video or a page. A video shows as a player; any other page as a link card.',
  embedUrl: 'Address',
  embedUrlInvalid: 'Use an https or http address.',
  embedInsert: 'Embed',

  calloutToneSelect: 'Callout type',

  snippetTabs: 'Snippet',
  snippetHtml: 'HTML',
  snippetCss: 'CSS',
  snippetJs: 'JS',
  snippetPreview: 'Preview',
  snippetMenu: 'Snippet options',
  snippetOnThisPage: 'On this page',
  snippetIsolated: 'Isolated frame',
  snippetInline: 'Inline',
  snippetInlineNote:
    'Inline blocks use the page’s styles. Scripts, style tags, style attributes, and iframes other than YouTube and Vimeo are removed.',
  snippetDelete: 'Delete block',
  snippetPlaceholder: (tab) => snippetPlaceholders[tab],
  snippetEditor: (tab) => `${snippetNames[tab]} code`,

  tableMenu: 'Table options',
  tableRow: 'Row',
  tableColumn: 'Column',
  rowAbove: 'Insert row above',
  rowBelow: 'Insert row below',
  deleteRow: 'Delete row',
  columnBefore: 'Insert column before',
  columnAfter: 'Insert column after',
  deleteColumn: 'Delete column',
  headerRow: 'Header row',
  resetColumnWidths: 'Reset column widths',
  deleteTable: 'Delete table',
  tableInsert: 'Insert table',
  tableSize: (rows, columns) => `Table ${rows} × ${columns}`,
  tableGrid: 'Table size',
  tableGridCell: (rows, columns) => `${rows} rows by ${columns} columns`,
  tableHeaderSwitch: 'Header row',

  mentionMenu: 'Mention someone',
  mentionList: 'People',
  mentionSearch: 'Type to search',
  mentionLoading: 'Searching…',
  mentionEmpty: 'No one matches.',
  mentionFailed: 'Could not search.',

  contextMenu: 'Editor actions',
  cut: 'Cut',
  copy: 'Copy',
  paste: 'Paste',
  pastePlain: 'Paste as plain text',
  copyMarkdown: 'Copy as Markdown',
  format: 'Format',
  clearFormatting: 'Clear formatting',
  linkAdd: 'Add link…',
  linkOpenItem: 'Open link',
  turnInto: 'Turn into',
  duplicate: 'Duplicate',
  moveUp: 'Move up',
  moveDown: 'Move down',
  deleteBlock: 'Delete',
  moreActions: 'More actions',
  pasteDenied: `Your browser did not let the menu read the clipboard. Press ${pasteKeys} instead.`,

  output: 'Output',
  outputName: 'Portable Text output',
  outputTitle: 'Portable Text',
  copyOutput: 'Copy output'
}

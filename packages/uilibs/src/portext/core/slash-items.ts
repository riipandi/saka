import { closeHistory } from 'prosemirror-history'
import { Selection, type Command, type Transaction } from 'prosemirror-state'
import { noListAttrs, setStyle, setTextblockAttrs } from './commands/blocks'
import {
  insertCallout,
  insertCodeBlock,
  insertDivider,
  insertEmbed,
  insertImage,
  insertSnippet
} from './commands/insert'
import { toggleList } from './commands/lists'
import { insertTable } from './commands/table'
import type { PortextKeyOptions } from './keys'
import { slashKey } from './plugins/slash'
import type { PortextFeatures } from './presets'

// The blocks the slash menu offers. Core owns what a block is: its place in the
// menu, the words that find it, the markdown that makes the same block, the feature that must be
// on, and the command that makes it. The words people read (the title and description) and the
// icon belong to the React layer and its `labels`, so a translation needs nothing from here.

/** Since v0.3.0. */
export const portextSlashCategories = ['basic', 'media', 'advanced'] as const
/** Since v0.3.0. */
export type PortextSlashCategory = (typeof portextSlashCategories)[number]

/** Since v0.3.0. */
export type PortextSlashItemId =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'number'
  | 'task'
  | 'quote'
  | 'code'
  | 'divider'
  | 'image'
  | 'embed'
  | 'table'
  | 'callout'
  | 'snippet'

/** Since v0.3.0. */
export interface PortextSlashItem {
  id: PortextSlashItemId
  category: PortextSlashCategory
  /** Keywords the query is matched against, besides the title. Lower case, no spaces. */
  aliases: readonly string[]
  /** What typed at the start of a line makes the same block, or null. */
  shortcut: string | null
  /** The feature that has to be on for the item to be offered, or null for always. */
  feature: keyof PortextFeatures | null
  /**
   * An item that needs more than a click (an image needs a source and its alt text, an embed a
   * URL) names the dialog the host opens. Choosing it only clears the `/` and its query, and its
   * `command` is a dry run that says whether the block fits at the cursor; the dialog inserts it.
   */
  opens?: 'image' | 'embed'
  command: Command
}

// `setStyle('normal')` would leave a list item a list item; the paragraph item clears it too.
const makeParagraph = setTextblockAttrs(() => ({ style: 'normal', ...noListAttrs }))

/** `command` as a dry run: it says whether the block fits and never inserts it, even when dispatched. */
const fits =
  (command: Command): Command =>
  (state) =>
    command(state)

// The commands that create nodes take the key options, so the list is built per editor.
const createSlashItems = (options: PortextKeyOptions): PortextSlashItem[] => [
  {
    id: 'paragraph',
    category: 'basic',
    aliases: ['text', 'paragraph', 'plain'],
    shortcut: null,
    feature: null,
    command: makeParagraph
  },
  {
    id: 'h1',
    category: 'basic',
    aliases: ['h1', 'heading1', 'heading', 'title'],
    shortcut: '#',
    feature: null,
    command: setStyle('h1')
  },
  {
    id: 'h2',
    category: 'basic',
    aliases: ['h2', 'heading2', 'heading', 'subtitle'],
    shortcut: '##',
    feature: null,
    command: setStyle('h2')
  },
  {
    id: 'h3',
    category: 'basic',
    aliases: ['h3', 'heading3', 'heading'],
    shortcut: '###',
    feature: null,
    command: setStyle('h3')
  },
  {
    id: 'bullet',
    category: 'basic',
    aliases: ['bullet', 'bulleted', 'list', 'ul'],
    shortcut: '-',
    feature: null,
    command: toggleList('bullet')
  },
  {
    id: 'number',
    category: 'basic',
    aliases: ['number', 'numbered', 'list', 'ol'],
    shortcut: '1.',
    feature: null,
    command: toggleList('number')
  },
  {
    id: 'task',
    category: 'basic',
    aliases: ['task', 'todo', 'checkbox', 'checklist'],
    shortcut: '[ ]',
    feature: 'taskLists',
    command: toggleList('task')
  },
  {
    id: 'quote',
    category: 'basic',
    aliases: ['quote', 'blockquote', 'citation'],
    shortcut: '>',
    feature: null,
    command: setStyle('blockquote')
  },
  {
    id: 'code',
    category: 'basic',
    aliases: ['code', 'codeblock', 'snippet'],
    shortcut: '```',
    feature: 'codeBlocks',
    command: insertCodeBlock({}, options)
  },
  {
    id: 'divider',
    category: 'basic',
    aliases: ['divider', 'rule', 'hr', 'line'],
    shortcut: '---',
    feature: null,
    command: insertDivider(options)
  },
  {
    id: 'image',
    category: 'media',
    aliases: ['image', 'picture', 'photo', 'img', 'upload'],
    shortcut: null,
    feature: 'images',
    opens: 'image',
    // Only asks whether an image fits here: the source is not known yet.
    command: fits(insertImage({ src: '/' }, options))
  },
  {
    id: 'embed',
    category: 'media',
    aliases: ['embed', 'video', 'youtube', 'vimeo', 'link', 'url'],
    shortcut: null,
    feature: 'embeds',
    opens: 'embed',
    command: fits(insertEmbed('https://example.com', options))
  },
  {
    id: 'table',
    category: 'advanced',
    aliases: ['table', 'grid'],
    shortcut: null,
    feature: 'tables',
    command: insertTable(options)
  },
  {
    id: 'callout',
    category: 'advanced',
    aliases: ['callout', 'note', 'alert', 'admonition'],
    shortcut: '> [!NOTE]',
    feature: 'callouts',
    command: insertCallout('note', options)
  },
  {
    id: 'snippet',
    category: 'advanced',
    aliases: ['html', 'css', 'javascript', 'widget', 'embedcode'],
    shortcut: null,
    feature: 'snippets',
    command: insertSnippet({}, options)
  }
]

/** Every item, with the default key generator. Since v0.3.0. */
export const portextSlashItems: readonly PortextSlashItem[] = createSlashItems({})

/**
 * The items `features` allow, in menu order. `options.keyGenerator` makes the keys of the nodes
 * the items insert; without it the default generator does. Since v0.3.0.
 */
export const slashItemsFor = (
  features: PortextFeatures,
  options?: PortextKeyOptions
): PortextSlashItem[] =>
  (options ? createSlashItems(options) : portextSlashItems).filter(
    ({ feature }) => feature === null || features[feature]
  )

/** What the user reads of an item: the words a query is matched against. */
export interface PortextSlashText {
  title: string
  description: string
}

/** Lower case, with accents taken off: "Éclair" and "eclair" are the same word. */
const fold = (text: string) => text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()
const words = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '')

/** How well a folded query matches an item, 0 best; null for no match. */
function rankOf(
  needle: string,
  { title, description }: PortextSlashText,
  aliases: readonly string[]
) {
  const names = [fold(title), ...aliases.map(fold)]
  const about = fold(description)
  if (names.includes(needle)) return 0
  // A prefix of the title, an alias, or a word of the description.
  if (
    names.some((name) => name.startsWith(needle)) ||
    words(about).some((w) => w.startsWith(needle))
  ) {
    return 1
  }
  if (names.some((name) => name.includes(needle))) return 2
  return about.includes(needle) ? 3 : null
}

/**
 * The items a query finds, best first. The query is matched, ignoring case and accents, against
 * the title, the aliases, and the description: an exact title or alias first, then a prefix of
 * the title, an alias, or a word of the description, then a part of the title or an alias, and
 * last a part of the description. The order of the menu breaks a tie. An empty query finds
 * everything. `textOf` is the title and description the user reads. Since v0.3.0.
 */
export function filterSlashItems(
  items: readonly PortextSlashItem[],
  query: string,
  textOf: (item: PortextSlashItem) => PortextSlashText
): PortextSlashItem[] {
  const needle = fold(query.trim())
  if (needle === '') return [...items]
  const ranked: Array<{ item: PortextSlashItem; rank: number; order: number }> = []
  items.forEach((item, order) => {
    const rank = rankOf(needle, textOf(item), item.aliases)
    if (rank !== null) ranked.push({ item, rank, order })
  })
  return ranked.toSorted((a, b) => a.rank - b.rank || a.order - b.order).map(({ item }) => item)
}

/**
 * Chooses `chosen` in the open slash menu: the `/` and its query are deleted and the block is made
 * as one history step, so one undo brings back the text that was typed. False when no menu is
 * open or the block cannot be made here; a dry run changes nothing. Since v0.3.0.
 */
export const runSlashItem =
  (chosen: PortextSlashItem): Command =>
  (state, dispatch) => {
    const slash = slashKey.getState(state)
    if (!slash?.active) return false
    // The block is made against the document without the `/`: the command reads the selection
    // and the empty line it leaves, and its steps are replayed after the delete.
    const clearing = state.tr.delete(slash.from, slash.to)
    const { state: cleared, transactions } = state.applyTransaction(clearing)
    const made: { tr?: Transaction } = {}
    const applies = chosen.command(
      cleared,
      dispatch
        ? (tr) => {
            made.tr = tr
          }
        : undefined
    )
    if (!applies) return false
    if (dispatch) {
      const tr = closeHistory(state.tr)
      for (const applied of transactions) for (const step of applied.steps) tr.step(step)
      if (made.tr) {
        for (const step of made.tr.steps) tr.step(step)
        tr.setSelection(Selection.fromJSON(tr.doc, made.tr.selection.toJSON()))
        if (made.tr.scrolledIntoView) tr.scrollIntoView()
      }
      dispatch(tr)
    }
    return true
  }

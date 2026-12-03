import { expect, screen, spyOn, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../../.storybook/preview'
import { untilGone } from '../../../contracts/overlay'
import type { PortextLinkMarkDef, PortextValue } from '../../core/types'
import { PortextEditor } from '../portext-editor.component'
import { block, cryptex, findPeople, mention, people, resizedTable, span } from './_fixtures'
import {
  blockTexts,
  chord,
  editorIn,
  openContextMenu,
  placeCursor,
  placeCursorInEmpty,
  selectContents,
  typeText
} from './_helpers'

// The menus around the writing area and the Output view: the context menu,
// the mention menu, and the generated Portable Text.
const meta = preview.meta({ title: 'Rich Editor/Menus and output' })

const letter: PortextValue = [
  block('Harry Potter and Ron Weasley waited on platform nine and three-quarters.'),
  resizedTable,
  block('Hermione Granger was already on the train.')
]

// ── Output ────────────────────────────────────────────────────────────────────────────────────

/**
 * The Output tab: the Portable Text the editor emits, as read only JSON with line numbers, folding,
 * and a copy button. It follows the edits made in the Write tab.
 */
export const Output = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  features={{ outputView: true }}
  defaultValue={value}
/>`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      features={{ outputView: true }}
      defaultValue={[block('Robert Langdon opened the cryptex.'), cryptex]}
    />
  ),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    typeText(editor, '!')
    await userEvent.click(canvas.getByRole('tab', { name: 'Output' }))
    const output = await canvas.findByRole('textbox', { name: 'Portable Text output' })
    await waitFor(() => expect(output).toHaveTextContent('Robert Langdon opened the cryptex.'))
    await expect(output).toHaveTextContent('"_type": "code"')
    await expect(output).toHaveAttribute('aria-readonly', 'true')
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Copy output' })).toBeVisible())
  }
})

// ── Context menu ──────────────────────────────────────────────────────────────────────────────

const owlLink: PortextLinkMarkDef = {
  _type: 'link',
  _key: 'owlpost',
  href: 'https://www.wizardingworld.com'
}

// A bold word, a link, and an empty line to insert into.
const richLetter: PortextValue = [
  block(
    [
      span('Robert '),
      span('Langdon', ['strong']),
      span(' read the '),
      span('letter', ['owlpost']),
      span('.')
    ],
    {},
    [owlLink]
  ),
  block('')
]

const richEditor = () => (
  <PortextEditor aria-label='Chapter' preset='full' defaultValue={richLetter} />
)

const contextEditor = () => (
  <PortextEditor aria-label='Chapter' preset='full' defaultValue={letter} />
)

/**
 * A right click on text opens the menu of the writing area: the clipboard group (cut, copy, paste,
 * paste as plain text, copy as Markdown), turn into, insert, and the block actions. Every row has an
 * icon; a row shows a shortcut only where a key is bound.
 */
export const ContextMenuOpen = meta.story({
  render: () => contextEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const paragraph = editor.querySelector('p')!
    placeCursor(editor, paragraph, 6)
    await userEvent.pointer({ keys: '[MouseRight]', target: paragraph })
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    const names = [
      'Cut',
      'Copy',
      'Paste',
      'Paste as plain text',
      'Copy as Markdown',
      'Turn into',
      'Insert',
      'Duplicate',
      'Move up',
      'Move down',
      'Delete'
    ]
    const rows = within(menu).getAllByRole('menuitem')
    await expect(rows).toHaveLength(names.length)
    rows.forEach((row, at) => expect(row.textContent).toMatch(new RegExp(`^${names[at]}`)))
    // Every row carries an icon, and Format waits for a text selection.
    for (const row of rows) await expect(row.querySelector('svg')).not.toBeNull()
    await expect(within(menu).queryByRole('menuitem', { name: 'Format' })).toBeNull()
    await expect(within(menu).queryByRole('menuitem', { name: 'Table' })).toBeNull()
    // A key is bound for Paste as plain text and not for Copy as Markdown.
    await expect(
      within(menu).getByRole('menuitem', { name: /^Paste as plain text/ })
    ).toHaveTextContent(/V$/)
    await expect(
      within(menu).getByRole('menuitem', { name: 'Copy as Markdown' })
    ).toHaveTextContent(/^Copy as Markdown$/)
  }
})

/** Inside a table cell the menu gains a Table submenu: row and column actions, header row, and reset widths. */
export const ContextMenuTable = meta.story({
  render: () => contextEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const cellParagraph = editor.querySelector('td p')!
    placeCursor(editor, cellParagraph, 1)
    // The menu is built from the editor's state, which follows the DOM selection a tick later in
    // Firefox: the floating table menu shows once the caret is known to be in the table.
    await screen.findByRole('dialog', { name: 'Table options' })
    await userEvent.pointer({ keys: '[MouseRight]', target: cellParagraph })
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Table' }))
    const sub = await screen.findByRole('menuitem', { name: 'Insert row above' })
    await waitFor(() => expect(sub).toBeVisible())
    for (const name of [
      'Insert row below',
      'Insert column before',
      'Reset column widths',
      'Delete table'
    ]) {
      await expect(screen.getByRole('menuitem', { name })).toBeVisible()
    }
    await expect(screen.getByRole('menuitemcheckbox', { name: 'Header row' })).toBeVisible()
  }
})

/**
 * Shift+F10 and the ContextMenu key open the same menu at the caret. Escape closes it and puts the
 * focus back in the editor.
 */
export const ContextMenuKeyboard = meta.story({
  render: () => contextEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelector('p')!, 6)
    await userEvent.keyboard('{Shift>}{F10}{/Shift}')
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
    await waitFor(() => expect(editor).toHaveFocus())

    await userEvent.keyboard('{ContextMenu}')
    const again = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(again).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
  }
})

/** Duplicate runs its command on the block under the caret. */
export const ContextMenuDuplicate = meta.story({
  render: () => contextEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const paragraph = editor.querySelector('p')!
    placeCursor(editor, paragraph, 6)
    await userEvent.pointer({ keys: '[MouseRight]', target: paragraph })
    await userEvent.click(await screen.findByRole('menuitem', { name: /^Duplicate/ }))
    await waitFor(() => expect(blockTexts(editor)).toHaveLength(4))
    const [first, copy] = blockTexts(editor)
    await expect(copy).toBe(first)
  }
})

/** With text selected the menu gains Format: the marks with their icons and keys, then Clear formatting. */
export const ContextMenuFormat = meta.story({
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const word = editor.querySelector('a')!
    selectContents(editor, word)
    await waitFor(() => expect(window.getSelection()?.toString()).toBe('letter'))
    openContextMenu(word)
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await userEvent.click(await within(menu).findByRole('menuitem', { name: 'Format' }))
    const bold = await screen.findByRole('menuitemcheckbox', { name: /^Bold/ })
    await waitFor(() => expect(bold).toBeVisible())
    await expect(bold.querySelector('svg')).not.toBeNull()
    await expect(bold).toHaveTextContent(/B$/)
    for (const name of [
      'Italic',
      'Underline',
      'Strikethrough',
      'Inline code',
      'Subscript',
      'Superscript'
    ]) {
      await expect(
        screen.getByRole('menuitemcheckbox', { name: new RegExp(`^${name}`) })
      ).toBeVisible()
    }
    await expect(screen.getByRole('menuitem', { name: 'Clear formatting' })).toBeVisible()
    await userEvent.click(bold)
    await waitFor(() =>
      expect([...editor.querySelectorAll('strong')].map((node) => node.textContent)).toContain(
        'letter'
      )
    )
  }
})

/** Inside a link the menu leads with the link actions in place of Add link. */
export const ContextMenuLink = meta.story({
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const anchor = editor.querySelector('a')!
    placeCursor(editor, anchor, 2)
    await userEvent.pointer({ keys: '[MouseRight]', target: anchor })
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    await expect(within(menu).getByRole('menuitem', { name: 'Open link' })).toBeVisible()
    await expect(within(menu).getByRole('menuitem', { name: 'Edit link' })).toBeVisible()
    await expect(within(menu).getByRole('menuitem', { name: 'Remove link' })).toBeVisible()
    await expect(within(menu).queryByRole('menuitem', { name: /^Add link/ })).toBeNull()
    // The link bubble steps aside while the menu is open.
    await expect(screen.queryByRole('dialog', { name: 'Link' })).toBeNull()
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Remove link' }))
    await waitFor(() => expect(editor.querySelector('a')).toBeNull())
  }
})

/** Insert offers the blocks the slash menu inserts that are not a turn into: a table and a divider here. */
export const ContextMenuInsert = meta.story({
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const empty = editor.querySelectorAll('p')[1]!
    placeCursorInEmpty(editor, empty)
    await userEvent.pointer({ keys: '[MouseRight]', target: empty })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Insert' }))
    const table = await screen.findByRole('menuitem', { name: 'Table' })
    await waitFor(() => expect(table).toBeVisible())
    await expect(table.querySelector('svg')).not.toBeNull()
    await userEvent.click(table)
    await waitFor(() => expect(editor.querySelector('table')).not.toBeNull())
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))

    // Undo takes the table (and its empty header cells) away, so the divider lands in the line.
    await userEvent.keyboard(chord('z'))
    await waitFor(() => expect(editor.querySelector('table')).toBeNull())
    const rest = editor.querySelectorAll('p')[1]!
    placeCursorInEmpty(editor, rest)
    await userEvent.pointer({ keys: '[MouseRight]', target: rest })
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Insert' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Divider' }))
    await waitFor(() => expect(editor.querySelector('hr')).not.toBeNull())
  }
})

/** Copy as Markdown writes the markdown of the selection to the clipboard: `**Langdon**` for a bold word. */
export const ContextMenuCopyMarkdown = meta.story({
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const strong = editor.querySelector('strong')!
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    try {
      selectContents(editor, strong)
      await waitFor(() => expect(window.getSelection()?.toString()).toBe('Langdon'))
      openContextMenu(strong)
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Copy as Markdown' }))
      await waitFor(() => expect(write).toHaveBeenCalledWith('**Langdon**'))
    } finally {
      write.mockRestore()
    }
  }
})

/** Paste as plain text inserts the text of the clipboard with the markdown syntax kept as typed. */
export const ContextMenuPastePlain = meta.story({
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const empty = editor.querySelectorAll('p')[1]!
    const read = spyOn(navigator.clipboard, 'readText').mockResolvedValue('**Sophie** Neveu')
    try {
      placeCursorInEmpty(editor, empty)
      await userEvent.pointer({ keys: '[MouseRight]', target: empty })
      await userEvent.click(await screen.findByRole('menuitem', { name: /^Paste as plain text/ }))
      await waitFor(() =>
        expect(editor.querySelectorAll('p')[1]).toHaveTextContent('**Sophie** Neveu')
      )
      await expect(editor.querySelectorAll('p')[1]!.querySelector('strong')).toBeNull()
    } finally {
      read.mockRestore()
    }
  }
})

// ── Mentions ──────────────────────────────────────────────────────────────────────────────────

// A search that never answers: the loading state stays on screen.
const pending = () => new Promise<typeof people>(() => {})

const mentions = (search = findPeople) => (
  <PortextEditor
    aria-label='Chapter'
    preset='full'
    features={{ mentions: true }}
    onMentionSearch={search}
    defaultValue={[
      block([span('Dear '), mention('hp', 'Harry Potter'), span(', the owl is here.')]),
      block('Owl post for ')
    ]}
  />
)

/**
 * Typing `@` opens the slash menu's popup over the people `onMentionSearch` finds. Enter inserts a
 * chip, which is one atom: it is deleted whole and read as one name.
 */
export const Mentions = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  features={{ mentions: true }}
  onMentionSearch={(query) => findPeople(query)}
/>`
      }
    }
  },
  render: () => mentions(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    await expect(editor.querySelector('[data-mention-id="hp"]')).toHaveTextContent('Harry Potter')
    placeCursor(editor, editor.querySelectorAll('p')[1]!, 'Owl post for '.length)
    typeText(editor, '@her')
    const list = await screen.findByRole('listbox', { name: 'People' })
    await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(1))
    const option = within(list).getByRole('option', { name: /Hermione Granger/ })
    await waitFor(() => expect(option).toBeVisible())
    await userEvent.keyboard('{Enter}')
    await waitFor(() =>
      expect(editor.querySelector('[data-mention-id="hg"]')).toHaveTextContent('Hermione Granger')
    )
    await untilGone(() => screen.queryByRole('listbox', { name: 'People' }))
  }
})

/** The menu is open on `@`: every person the search found, the first highlighted. */
export const MentionsOpen = meta.story({
  render: () => mentions(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelectorAll('p')[1]!, 'Owl post for '.length)
    typeText(editor, '@')
    const list = await screen.findByRole('listbox', { name: 'People' })
    await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(people.length))
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Mention someone' })).toBeVisible()
    )
  }
})

/** While the search is pending the menu says so; a search that finds no one says that. */
export const MentionsStates = meta.story({
  render: () => mentions(pending),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelectorAll('p')[1]!, 'Owl post for '.length)
    typeText(editor, '@pot')
    const status = await screen.findByText('Searching…')
    await waitFor(() => expect(status).toBeVisible())
  }
})

/** A query nobody matches shows the empty state, and Escape closes the menu. */
export const MentionsEmpty = meta.story({
  render: () => mentions(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelectorAll('p')[1]!, 'Owl post for '.length)
    typeText(editor, '@zzz')
    const empty = await screen.findByText('No one matches.')
    await waitFor(() => expect(empty).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByText('No one matches.'))
  }
})

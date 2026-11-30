import type { Meta, StoryObj } from '@storybook/tanstack-react'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import { untilGone } from '../../../contracts/overlay'
import type { PortextValue } from '../../core/types'
import { PortextEditor } from '../portext-editor.component'
import { block, cryptex, findPeople, mention, people, resizedTable, span } from './_fixtures'
import { blockTexts, editorIn, placeCursor, typeText } from './_helpers'

// The menus around the writing area and the Output view (plan-00016, phase 9b): the context menu,
// the mention menu, and the generated Portable Text.
const meta = { title: 'Rich Editor/Menus and output' } satisfies Meta

type Story = StoryObj

export default meta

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
export const Output: Story = {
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
}

// ── Context menu ──────────────────────────────────────────────────────────────────────────────

const contextEditor = () => (
  <PortextEditor aria-label='Chapter' preset='full' defaultValue={letter} />
)

/**
 * A right click on text opens the menu of the writing area: cut, copy, and paste, format, link,
 * turn into, and the block actions. A caret in a table cell adds row and column items.
 */
export const ContextMenuOpen: Story = {
  render: () => contextEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const paragraph = editor.querySelector('p')!
    placeCursor(editor, paragraph, 6)
    await userEvent.pointer({ keys: '[MouseRight]', target: paragraph })
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    for (const name of ['Cut', 'Copy', 'Paste', 'Duplicate', 'Delete']) {
      await expect(
        within(menu).getByRole('menuitem', { name: new RegExp(`^${name}`) })
      ).toBeVisible()
    }
    await expect(within(menu).queryByRole('menuitem', { name: 'Row' })).toBeNull()
  }
}

/** Inside a table cell the menu has the row and column submenus and resets the column widths. */
export const ContextMenuTable: Story = {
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
    await expect(within(menu).getByRole('menuitem', { name: 'Row' })).toBeVisible()
    await expect(within(menu).getByRole('menuitem', { name: 'Column' })).toBeVisible()
    await expect(within(menu).getByRole('menuitem', { name: 'Reset column widths' })).toBeVisible()
  }
}

/**
 * Shift+F10 and the ContextMenu key open the same menu at the caret. Escape closes it and puts the
 * focus back in the editor.
 */
export const ContextMenuKeyboard: Story = {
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
}

/** Duplicate runs its command on the block under the caret. */
export const ContextMenuDuplicate: Story = {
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
}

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
export const Mentions: Story = {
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
}

/** The menu is open on `@`: every person the search found, the first highlighted. */
export const MentionsOpen: Story = {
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
}

/** While the search is pending the menu says so; a search that finds no one says that. */
export const MentionsStates: Story = {
  render: () => mentions(pending),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelectorAll('p')[1]!, 'Owl post for '.length)
    typeText(editor, '@pot')
    const status = await screen.findByText('Searching…')
    await waitFor(() => expect(status).toBeVisible())
  }
}

/** A query nobody matches shows the empty state, and Escape closes the menu. */
export const MentionsEmpty: Story = {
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
}

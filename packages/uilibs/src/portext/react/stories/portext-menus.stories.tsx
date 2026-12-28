import { expect, screen, spyOn, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../../.storybook/preview'
import { expectMediaValue } from '../../../contracts/media-values'
import { untilGone } from '../../../contracts/overlay'
import { colors } from '../../../styles/colors.stylex'
import type { PortextLinkMarkDef, PortextValue } from '../../core/types'
import { PortextEditor } from '../portext-editor'
import { block, cryptex, findPeople, mention, people, resizedTable, span } from './_fixtures'
import {
  blockTexts,
  chord,
  editorIn,
  mediumSearchHeader,
  openContextMenu,
  placeCursor,
  placeCursorInEmpty,
  searchHeaderOf,
  selectContents,
  typeText
} from './_helpers'

// The menus around the writing area and the Output view: the context menu,
// the mention menu, and the generated Portable Text.
const meta = preview.meta({ title: 'Rich Text Editor/Menus and output' })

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

/**
 * The Output text is read only, so a click in it shows a caret and a selection and draws no ring
 * around the panel. A key does: a two pixel ring inside the panel, in a neutral edge color whose
 * contrast on the panel is at least 3:1 in both themes. Tabbing back into the text shows it again.
 */
export const OutputFocus = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' features={{ outputView: true }} defaultValue={value} />`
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
    await editorIn(canvasElement, 'Chapter')
    const outputTab = canvas.getByRole('tab', { name: 'Output' })
    await userEvent.click(outputTab)
    const output = await canvas.findByRole('textbox', { name: 'Portable Text output' })
    const frame = canvasElement.querySelector<HTMLElement>('[data-portext="output"]')!
    await waitFor(() => expect(output).toHaveTextContent('Robert Langdon opened the cryptex.'))

    // The color of the neutral edge token, as the browser resolves it.
    const edge = document.createElement('span')
    edge.style.color = colors.borderControl
    frame.append(edge)
    const edgeColor = getComputedStyle(edge).color
    edge.remove()

    // A click in the text: the caret is the mark, so the frame draws no outline.
    await userEvent.click(output)
    await expect(output).toHaveFocus()
    await expect(frame).toHaveAttribute('data-input', 'pointer')
    await expect(getComputedStyle(frame).outlineStyle).toBe('none')

    // A key after the click draws the inset ring, in the neutral color.
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(frame).toHaveAttribute('data-input', 'keyboard'))
    const ring = getComputedStyle(frame)
    await expect(ring.outlineStyle).toBe('solid')
    await expect(ring.outlineWidth).toBe('2px')
    await expect(ring.outlineColor).toBe(edgeColor)
    await expect(Number.parseFloat(ring.outlineOffset)).toBeLessThan(0)

    // Leaving and coming back by the keyboard shows it again, and a click then hides it.
    outputTab.focus()
    await waitFor(() => expect(frame.contains(document.activeElement)).toBe(false))
    await userEvent.tab()
    await userEvent.tab()
    await expect(output).toHaveFocus()
    await expect(getComputedStyle(frame).outlineStyle).toBe('solid')
    await userEvent.click(output)
    await waitFor(() => expect(getComputedStyle(frame).outlineStyle).toBe('none'))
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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
    for (const [at, row] of rows.entries())
      await expect(row.textContent).toMatch(new RegExp(`^${names[at]}`))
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
    // Where there is no keyboard the hints go: they would only crowd the labels.
    const hint = within(menu).getByRole('menuitem', { name: /^Cut/ }).lastElementChild!
    await expectMediaValue(hint, '(hover: none)', 'display', 'none')
  }
})

/** Inside a table cell the menu gains a Table submenu: row and column actions, header row, and reset widths. */
export const ContextMenuTable = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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
    await closeSubmenu(() => screen.queryByRole('menuitem', { name: 'Insert row above' }))
  }
})

/**
 * Shift+F10 and the ContextMenu key open the same menu at the caret. Escape closes it and puts the
 * focus back in the editor.
 */
export const ContextMenuKeyboard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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
    await closeSubmenu(() => screen.queryByRole('menuitemcheckbox', { name: /^Bold/ }))
  }
})

/** Inside a link the menu leads with the link actions in place of Add link. */
export const ContextMenuLink = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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

/** The top toolbar's Bold follows the selection, so it says the editor has read it. */
const selectionRead = (canvas: ReturnType<typeof within>) =>
  waitFor(() =>
    expect(canvas.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
  )

/** Copy as Markdown writes the markdown of the selection to the clipboard: `**Langdon**` for a bold word. */
export const ContextMenuCopyMarkdown = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const strong = editor.querySelector('strong')!
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    try {
      selectContents(editor, strong)
      // The item is disabled, and ignores the click, until the editor has read the selection.
      await selectionRead(canvas)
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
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

// ── Floating toolbar ──────────────────────────────────────────────────────────────────────────

const floatingBar = () => screen.findByRole('toolbar', { name: 'Format selection' })
/** The focused element when it is an HTML element, else null (which a containment check fails). */
const activeElement = () =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null
/**
 * Closes the open submenu with Escape. The accessibility check runs once the story's play ends: an
 * open submenu fails it in WebKit, where Base UI's focus guards inside the popup are `role=button`
 * spans under a `role=menu` (aria-required-children); the root menu does not.
 */
const closeSubmenu = async (item: () => HTMLElement | null) => {
  await userEvent.keyboard('{Escape}')
  await untilGone(item)
}
const noFloatingBar = () => screen.queryByRole('toolbar', { name: 'Format selection' })

/**
 * A text selection shows a small format bar above it, and the editor keeps the focus: typing over
 * the selection still types. A caret hides the bar.
 */
export const FloatingToolbar = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    selectContents(editor, editor.querySelector('strong')!)
    const bar = await floatingBar()
    await waitFor(() => expect(bar).toBeVisible())
    await expect(editor).toHaveFocus()
    for (const name of [
      'Text style',
      'Bold',
      'Italic',
      'Underline',
      'Strikethrough',
      'Inline code',
      'Link'
    ]) {
      await expect(within(bar).getByRole('button', { name })).toBeVisible()
    }
    await expect(within(bar).getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    placeCursor(editor, editor.querySelector('p')!, 2)
    await untilGone(noFloatingBar)
  }
})

/** The box of a glyph, which is what the eye measures a button's padding by. */
const glyphBox = (element: Element, end: 'first' | 'last' = 'first') =>
  [...element.querySelectorAll('svg')].at(end === 'first' ? 0 : -1)!.getBoundingClientRect()

/**
 * The bar's padding is the same on every side, its glyphs are the same distance from either end,
 * each separator sits the same distance from the glyphs on its two sides, and the text style
 * trigger is as tall as an icon button with both of its glyphs inside its box.
 */
export const FloatingToolbarSpacing = meta.story({
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    selectContents(editor, editor.querySelector('strong')!)
    const bar = await floatingBar()
    await waitFor(() => expect(bar).toBeVisible())
    const popup = bar.parentElement!
    const pad = getComputedStyle(popup)
    for (const side of ['Right', 'Bottom', 'Left'] as const) {
      await expect(pad[`padding${side}`]).toBe(pad.paddingTop)
    }
    const buttons = [...bar.querySelectorAll<HTMLElement>('button')]
    const first = buttons[0]!.getBoundingClientRect()
    const last = buttons.at(-1)!.getBoundingClientRect()
    const box = popup.getBoundingClientRect()
    // The box padding: the buttons sit the same distance from all four edges.
    await expect(first.left - box.left).toBeCloseTo(box.right - last.right, 0)
    await expect(first.top - box.top).toBeCloseTo(box.bottom - first.bottom, 0)
    await expect(first.left - box.left).toBeCloseTo(first.top - box.top, 0)
    // The glyphs: as far from the left end as from the right.
    await expect(glyphBox(buttons[0]!).left - box.left).toBeCloseTo(
      box.right - glyphBox(buttons.at(-1)!, 'last').right,
      0
    )
    const separators = [...bar.querySelectorAll<HTMLElement>('[role="separator"]')]
    await expect(separators).toHaveLength(2)
    for (const separator of separators) {
      const line = separator.getBoundingClientRect()
      const before = [...separator.previousElementSibling!.querySelectorAll('button')].at(-1)!
      const after = separator.nextElementSibling!.querySelector('button')!
      await expect(line.left - glyphBox(before, 'last').right).toBeCloseTo(
        glyphBox(after).left - line.right,
        0
      )
    }
    const trigger = within(bar).getByRole('button', { name: 'Text style' })
    const triggerBox = trigger.getBoundingClientRect()
    await expect(triggerBox.height).toBeCloseTo(
      within(bar).getByRole('button', { name: 'Bold' }).getBoundingClientRect().height,
      0
    )
    for (const glyph of trigger.querySelectorAll('svg')) {
      const inside = glyph.getBoundingClientRect()
      await expect(inside.left).toBeGreaterThan(triggerBox.left)
      await expect(inside.right).toBeLessThan(triggerBox.right)
    }
  }
})

/** Bold in the bar toggles the mark on the selection, as the top toolbar's Bold does. */
export const FloatingToolbarBold = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const link = editor.querySelector('a')!
    selectContents(editor, link)
    const bar = await floatingBar()
    const bold = within(bar).getByRole('button', { name: 'Bold' })
    await expect(bold).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(bold)
    await waitFor(() =>
      expect([...editor.querySelectorAll('strong')].map((node) => node.textContent)).toContain(
        'letter'
      )
    )
    await waitFor(() => expect(bold).toHaveAttribute('aria-pressed', 'true'))
    await expect(editor).toHaveFocus()
  }
})

/** The text style menu turns the block into a heading. */
export const FloatingToolbarStyle = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    selectContents(editor, editor.querySelector('strong')!)
    const bar = await floatingBar()
    await userEvent.click(within(bar).getByRole('button', { name: 'Text style' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Heading 1' }))
    await waitFor(() => expect(editor.querySelector('h1')).not.toBeNull())
  }
})

/** The bar stays away while the pointer is still dragging the selection, and shows when it is released. */
export const FloatingToolbarDrag = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    editor.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    selectContents(editor, editor.querySelector('strong')!)
    await selectionRead(canvas)
    await expect(noFloatingBar()).toBeNull()
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }))
    await floatingBar()
  }
})

/** The bar steps aside for the context menu, and comes back when the menu closes. */
export const FloatingToolbarMenu = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const strong = editor.querySelector('strong')!
    selectContents(editor, strong)
    await floatingBar()
    openContextMenu(strong)
    await screen.findByRole('menu', { name: 'Editor actions' })
    await untilGone(noFloatingBar)
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
    await floatingBar()
  }
})

/** In a code editor the selection belongs to the code, so no bar shows. */
export const FloatingToolbarCode = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={[block('Robert Langdon opened the cryptex.'), cryptex]}
    />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const code = await within(editor).findByRole('textbox', { name: /^Code/ })
    selectContents(editor, editor.querySelector('p')!)
    await floatingBar()
    // The code editor takes the focus and the document selects the block: the bar goes.
    code.focus()
    await untilGone(noFloatingBar)
    await userEvent.keyboard(chord('a'))
    await waitFor(() => expect(code).toHaveFocus())
    await expect(noFloatingBar()).toBeNull()
  }
})

/** The presets without the feature draw no bar over a selection. */
export const FloatingToolbarOff = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' defaultValue={value} />`
      }
    }
  },
  render: () => <PortextEditor aria-label='Chapter' defaultValue={richLetter} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    selectContents(editor, editor.querySelector('strong')!)
    await selectionRead(canvas)
    await expect(noFloatingBar()).toBeNull()
  }
})

/**
 * Alt+F10 moves the focus into the bar; the arrows move along it; Escape gives the focus back to
 * the text and leaves the bar showing. With nothing selected Alt+F10 goes to the top toolbar. A
 * second Escape in the text puts the bar away for that selection.
 */
export const FloatingToolbarKeyboard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelector('p')!, 2)
    await userEvent.keyboard('{Alt>}{F10}{/Alt}')
    const top = canvas.getByRole('toolbar', { name: 'Formatting' })
    await waitFor(() => expect(top).toContainElement(activeElement()))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(editor).toHaveFocus())

    selectContents(editor, editor.querySelector('strong')!)
    const bar = await floatingBar()
    await expect(editor).toHaveFocus()
    await userEvent.keyboard('{Alt>}{F10}{/Alt}')
    await waitFor(() => expect(bar).toContainElement(activeElement()))
    const first = document.activeElement
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(document.activeElement).not.toBe(first))
    await expect(bar).toContainElement(activeElement())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(editor).toHaveFocus())
    await expect(bar).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await untilGone(noFloatingBar)
  }
})

/**
 * The bar's Link button opens the link form on the selection. A caret inside a link keeps the link
 * bubble, and no format bar.
 */
export const FloatingToolbarLink = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => richEditor(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const anchor = editor.querySelector('a')!
    placeCursor(editor, anchor, 2)
    const bubble = await screen.findByRole('dialog', { name: 'Link' })
    await waitFor(() => expect(bubble).toBeVisible())
    await expect(noFloatingBar()).toBeNull()

    selectContents(editor, editor.querySelector('strong')!)
    const bar = await floatingBar()
    await userEvent.click(within(bar).getByRole('button', { name: 'Link' }))
    const address = await screen.findByRole('textbox', { name: 'Link address' })
    await waitFor(() => expect(address).toHaveFocus())
    await untilGone(noFloatingBar)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(editor).toHaveFocus())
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  features={{ mentions: true }}
  onMentionSearch={findPeople}
  defaultValue={value}
/>`
      }
    }
  },
  render: () => mentions(),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelectorAll('p')[1]!, 'Owl post for '.length)
    typeText(editor, '@')
    const list = await screen.findByRole('listbox', { name: 'People' })
    await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(people.length))
    const popup = screen.getByRole('dialog', { name: 'Mention someone' })
    await waitFor(() => expect(popup).toBeVisible())
    // The header is the same row the slash menu and the language picker have.
    await expect(
      searchHeaderOf(popup.querySelector<HTMLElement>('[data-portext="slash-query"]')!)
    ).toEqual(mediumSearchHeader)
  }
})

/** While the search is pending the menu says so; a search that finds no one says that. */
export const MentionsStates = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  features={{ mentions: true }}
  onMentionSearch={findPeople}
  defaultValue={value}
/>`
      }
    }
  },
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
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  features={{ mentions: true }}
  onMentionSearch={findPeople}
  defaultValue={value}
/>`
      }
    }
  },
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

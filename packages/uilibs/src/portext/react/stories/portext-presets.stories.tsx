import { At, Paperclip } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../../.storybook/preview'
import { Button } from '../../../base/button'
import { cellOf } from '../../../contracts/control-sizes'
import { pressUntil } from '../../../contracts/keyboard'
import { expectForcedColors, mediaRules } from '../../../contracts/motion'
import { untilGone } from '../../../contracts/overlay'
import { Axis } from '../../../contracts/story-axes'
import { colors } from '../../../styles/colors.stylex'
import { fontFamily, fontLineHeight, fontSize, unit } from '../../../styles/tokens.stylex'
import type { PortextValue } from '../../core/types'
import { PortextEditor } from '../portext-editor'
import { PortextViewer } from '../portext-viewer'
import {
  camerlengoMessage,
  diagramNote,
  emptyValue,
  findPeople,
  manuscript,
  stonePage,
  vaticanBlocks
} from './_fixtures'
import {
  blockTexts,
  chord,
  editorIn,
  expectActiveOption,
  mediumSearchHeader,
  mod,
  moveKey,
  placeCursor,
  searchHeaderOf,
  slashList,
  slashOptions,
  typeText
} from './_helpers'

// The full and compact presets: the slash menu, the link bubble, the footer, the drag handle, and
// the composer. The editor's own axes (`Playground`, `Variants`, `Sizes`, `States`) are in
// `portext-editor.stories.tsx`.
const meta = preview.meta({ title: 'Rich Text Editor/Presets' })

const styles = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: unit.x3, width: '100%' },
  sent: {
    color: colors.foregroundNeutral,
    display: 'flex',
    flexDirection: 'column',
    fontFamily: fontFamily.body,
    fontSize: fontSize.body2,
    gap: unit.x2,
    lineHeight: fontLineHeight.body2,
    listStyleType: 'none',
    margin: 0,
    padding: 0
  },
  message: {
    backgroundColor: colors.backgroundNeutralFaded,
    borderRadius: unit.x2,
    paddingBlock: unit.x2,
    paddingInline: unit.x3
  }
})

const desktop = { viewport: { value: 'desktop', isRotated: false } } as const

// ── Compact: a composer ───────────────────────────────────────────────────────────────────────

/** A composer and the messages it has sent: what `onSubmit` receives is drawn by `PortextViewer`. */
function Composer({ initial, formatting }: { initial: PortextValue; formatting?: boolean }) {
  const [value, setValue] = React.useState<PortextValue>(initial)
  const [sent, setSent] = React.useState<PortextValue[]>([])
  return (
    <div {...stylex.props(styles.column)}>
      <ol aria-label='Sent messages' {...stylex.props(styles.sent)}>
        {sent.map((message, position) => (
          // The list only grows, and a message has no id of its own.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={position} {...stylex.props(styles.message)}>
            <PortextViewer value={message} />
          </li>
        ))}
      </ol>
      <PortextEditor
        aria-label='Message'
        preset='compact'
        placeholder='Message the Camerlengo'
        value={value}
        onChange={setValue}
        defaultFormattingVisible={formatting}
        onSubmit={(message) => {
          setSent((messages) => [...messages, message])
          setValue([])
        }}
        actions={
          <>
            <Button variant='ghost' size='xsmall' icon={Paperclip} aria-label='Attach a file' />
            <Button variant='ghost' size='xsmall' icon={At} aria-label='Mention someone' />
          </>
        }
      />
    </div>
  )
}

const sentMessages = (root: HTMLElement) =>
  within(root).getByRole('list', { name: 'Sent messages' })

/**
 * The compact preset, the way Slack's composer works: the formatting toolbar on top, the writing
 * area, and a row of actions under it: Aa, your own buttons, the slash button, and Send. Enter
 * sends; the editor does not clear itself, so the parent sets `value` to `[]`.
 */
export const Compact = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Message'
  preset='compact'
  placeholder='Message the Camerlengo'
  value={value}
  onChange={setValue}
  onSubmit={(message) => {
    send(message)
    setValue([])
  }}
  actions={<Button variant='ghost' size='xsmall' icon={Paperclip} aria-label='Attach a file' />}
/>`
      }
    }
  },
  render: () => <Composer initial={camerlengoMessage} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Message')
    await expect(editor.querySelector('em')).toHaveTextContent('preferiti')
    await expect(canvas.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()
    await expect(canvas.getByRole('toolbar', { name: 'Message actions' })).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Formatting options' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    // The consumer's buttons sit in the bar; the editor adds the slash button and Send.
    await expect(canvas.getByRole('button', { name: 'Attach a file' })).toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: 'Insert a block' })).toBeInTheDocument()

    // The Send button sends what is written, and the parent clears the editor.
    await userEvent.click(canvas.getByRole('button', { name: 'Send' }))
    const list = sentMessages(canvasElement)
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1))
    await expect(list).toHaveTextContent('Langdon, the four preferiti are missing')
    await expect(within(list).getByText('Sistine Chapel').tagName).toBe('STRONG')
    await waitFor(() => expect(editor).toHaveTextContent(''))
    await expect(canvas.getByRole('button', { name: 'Send' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
  }
})

const formatting = ['shown', 'hidden'] as const

/**
 * The Aa button shows and hides the formatting toolbar. It keeps one name and says the state with
 * `aria-pressed`, and a pointer press leaves the focus in the writing area.
 */
export const Formatting = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Message' preset='compact' defaultFormattingVisible />

<PortextEditor aria-label='Message' preset='compact' defaultFormattingVisible={false} />

<PortextEditor
  aria-label='Message'
  preset='compact'
  formattingVisible={visible}
  onFormattingVisibleChange={setVisible}
/>`
      }
    }
  },
  render: () => (
    <Axis axis='formatting' rows={formatting} wide>
      {(row) => (
        <PortextEditor
          aria-label={`Message ${row}`}
          preset='compact'
          placeholder='Message the Camerlengo'
          defaultFormattingVisible={row === 'shown'}
          defaultValue={camerlengoMessage}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const shown = within(cellOf(canvasElement, 'formatting', 'shown'))
    const hidden = within(cellOf(canvasElement, 'formatting', 'hidden'))
    const toggle = (cell: typeof shown) => cell.getByRole('button', { name: 'Formatting options' })

    await shown.findByRole('textbox', { name: 'Message shown' })
    await expect(shown.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()
    await expect(toggle(shown)).toHaveAttribute('aria-pressed', 'true')
    await expect(hidden.queryByRole('toolbar', { name: 'Formatting' })).toBeNull()
    await expect(toggle(hidden)).toHaveAttribute('aria-pressed', 'false')

    // Hide it from the focused editor: the toolbar goes, the pressed state follows, the focus stays.
    const editor = await shown.findByRole('textbox', { name: 'Message shown' })
    editor.focus()
    await userEvent.click(toggle(shown))
    await waitFor(() => expect(shown.queryByRole('toolbar', { name: 'Formatting' })).toBeNull())
    await expect(toggle(shown)).toHaveAttribute('aria-pressed', 'false')
    await expect(editor).toHaveFocus()

    // And show it again in the other cell.
    await userEvent.click(toggle(hidden))
    await expect(await hidden.findByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()
    await expect(toggle(hidden)).toHaveAttribute('aria-pressed', 'true')
  }
})

/** Enter sends, Shift+Enter is a new line, and Enter with nothing written does nothing. */
export const CompactKeyboard = meta.story({
  render: () => <Composer initial={emptyValue} formatting={false} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Message')
    const list = () => within(sentMessages(canvasElement))

    // Nothing written: Enter sends nothing and adds no line.
    editor.focus()
    await userEvent.keyboard('{Enter}')
    await expect(list().queryAllByRole('listitem')).toHaveLength(0)
    await expect(editor.querySelectorAll('p')).toHaveLength(1)

    // Shift+Enter is a new line in the same message.
    typeText(editor, 'Camerlengo')
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}')
    typeText(editor, 'Ventresca')
    await expect(editor.querySelector('br')).not.toBeNull()
    await expect(list().queryAllByRole('listitem')).toHaveLength(0)

    // Enter sends the two lines as one message and the parent clears the editor.
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(list().getAllByRole('listitem')).toHaveLength(1))
    await expect(list().getByRole('listitem')).toHaveTextContent('Camerlengo')
    await expect(list().getByRole('listitem')).toHaveTextContent('Ventresca')
    await waitFor(() => expect(editor).toHaveTextContent(''))
    await expect(canvas.getByRole('button', { name: 'Send' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )

    // In a list item Enter is a new item; Mod+Enter sends from there.
    editor.focus()
    await userEvent.keyboard(`{${mod}>}{Shift>}8{/Shift}{/${mod}}`)
    await waitFor(() =>
      expect(editor.querySelectorAll('[data-list-item="bullet"]')).toHaveLength(1)
    )
    typeText(editor, 'Four cardinals')
    await userEvent.keyboard('{Enter}')
    await expect(list().getAllByRole('listitem')).toHaveLength(1)
    typeText(editor, 'One Camerlengo')
    await expect(editor.querySelectorAll('[data-list-item]')).toHaveLength(2)
    await userEvent.keyboard(chord('{Enter}'))
    // A second message: the list is one message of two items, so count the messages, not the `li`s.
    await waitFor(() => expect(sentMessages(canvasElement).children).toHaveLength(2))
    await expect(sentMessages(canvasElement).children[1]).toHaveTextContent(
      'Four cardinalsOne Camerlengo'
    )
  }
})

// ── Full: toolbar, footer, handle ─────────────────────────────────────────────────────────────

/**
 * The full preset, with a chapter of *The Da Vinci Code* and Harry Potter in it: the whole toolbar
 * (alignment, subscript and superscript, tasks, an insert menu, undo and redo), the Write,
 * Preview, Source, and Output tabs, the slash menu, the link bubble, the footer, and the block
 * drag handle; and every node view: code, callout, table, embeds, snippets, and mentions.
 */
export const Full = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Letter body'
  preset='full'
  features={{ mentions: true, snippets: true, outputView: true }}
  onMentionSearch={findPeople}
  defaultValue={manuscript}
/>`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Letter body'
      preset='full'
      features={{ mentions: true, snippets: true, outputView: true }}
      onMentionSearch={findPeople}
      defaultValue={manuscript}
    />
  ),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter body')
    await expect(canvas.getByRole('tab', { name: 'Output' })).toBeVisible()
    await expect(editor.querySelector('[data-mention-id="sn"]')).toHaveTextContent('Sophie Neveu')
    const toolbar = within(canvas.getByRole('toolbar', { name: 'Formatting' }))
    for (const name of ['Underline', 'Subscript', 'Superscript', 'Align left', 'Undo', 'Insert']) {
      await expect(toolbar.getByRole('button', { name })).toBeInTheDocument()
    }
    await expect(canvasElement.querySelector('[data-portext="stats"]')).toHaveTextContent(
      /^[\d,]+ characters · [\d,]+ words · \d+ min read$/
    )

    // Align center on the cursor's block, then undo it.
    placeCursor(editor, editor.querySelector('p')!, 3)
    const center = toolbar.getByRole('button', { name: 'Align center' })
    await waitFor(() => expect(center).toBeEnabled())
    await userEvent.click(center)
    await waitFor(() => expect(center).toHaveAttribute('aria-pressed', 'true'))
    await expect(getComputedStyle(editor.querySelector('p')!).textAlign).toBe('center')
    await userEvent.click(toolbar.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(center).toHaveAttribute('aria-pressed', 'false'))
    await expect(getComputedStyle(editor.querySelector('p')!).textAlign).not.toBe('center')
    await expect(editor).toHaveFocus()

    // The insert menu puts a divider after the block.
    await userEvent.click(toolbar.getByRole('button', { name: 'Insert' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Divider' }))
    await waitFor(() => expect(editor.querySelector('hr')).not.toBeNull())
    await untilGone(() => screen.queryByRole('menu'))
    await waitFor(() => expect(editor).toHaveFocus())
  }
})

/** Characters, words, and reading time, from the stats plugin, updated as you type. */
export const Statistics = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Title page' preset='full' defaultValue={page} />`
      }
    }
  },
  render: () => <PortextEditor aria-label='Title page' preset='full' defaultValue={stonePage} />,
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Title page')
    const footer = () => canvasElement.querySelector('[data-portext="stats"]')
    await expect(footer()).toHaveTextContent('40 characters · 6 words · 1 min read')
    editor.focus()
    window.getSelection()?.selectAllChildren(editor.querySelector('p')!)
    window.getSelection()?.collapseToEnd()
    typeText(editor, ' II')
    await waitFor(() => expect(footer()).toHaveTextContent('43 characters · 7 words · 1 min read'))
  }
})

/**
 * A grip beside the block under the pointer drags the block with ProseMirror's own drag and drop;
 * Alt+Shift+ArrowUp and ArrowDown move the block with the keyboard. The grip is for the pointer
 * and is hidden from assistive technology.
 */
export const Handle = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Archive notes' preset='full' defaultValue={notes} />`
      }
    }
  },
  render: () => (
    <PortextEditor aria-label='Archive notes' preset='full' defaultValue={vaticanBlocks} />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Archive notes')
    const handle = canvasElement.querySelector<HTMLElement>('[data-portext-handle]')!
    await expect(getComputedStyle(handle).visibility).toBe('hidden')
    await expect(handle).toHaveAttribute('aria-hidden', 'true')
    // A tooltip on a hidden element names nothing to anyone: the grip carries no title.
    await expect(handle).not.toHaveAttribute('title')
    // Reduced motion drops the hover fade.
    await expect(
      mediaRules(handle, 'prefers-reduced-motion').map((rule) => rule.style.transitionDuration)
    ).toContain('0s')

    // It follows the pointer to the block under it.
    const block = editor.children[1]!
    await userEvent.hover(block)
    await waitFor(() => expect(getComputedStyle(handle).visibility).toBe('visible'))
    const grip = handle.getBoundingClientRect()
    const box = block.getBoundingClientRect()
    await expect(grip.top).toBeGreaterThanOrEqual(box.top - 12)
    await expect(grip.bottom).toBeLessThanOrEqual(box.bottom + 12)
    // It stands in the gutter, not over the text.
    await expect(grip.right).toBeLessThanOrEqual(box.left + 1)

    // A drag selects the block and carries it in the clipboard formats.
    const data = new DataTransfer()
    handle.dispatchEvent(
      new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: data })
    )
    await expect(data.getData('text/plain')).toBe('Vittoria Vetra studied the canister.')
    await expect(data.getData('text/html')).toContain('Vittoria Vetra')
    await waitFor(() => expect(block).toHaveClass('ProseMirror-selectednode'))
    handle.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: data }))
  }
})

/** Alt+Shift+ArrowDown and ArrowUp move the block that holds the cursor. */
export const BlockKeyboard = meta.story({
  render: () => (
    <PortextEditor aria-label='Archive notes' preset='full' defaultValue={vaticanBlocks} />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Archive notes')
    const original = [
      'The Vatican Archives',
      'Vittoria Vetra studied the canister.',
      'Antimatter does not forgive.'
    ]
    placeCursor(editor, editor.children[1]!, 3)
    await expect(blockTexts(editor)).toEqual(original)

    // Down: the second block swaps with the third, and the cursor goes with it.
    await pressUntil(
      moveKey('ArrowDown'),
      () => expect(blockTexts(editor)).toEqual([original[0], original[2], original[1]]),
      { when: () => blockTexts(editor)[1] === original[1] }
    )
    await expect(editor).toHaveFocus()
    await expect(editor.children[2]!.contains(window.getSelection()?.anchorNode ?? null)).toBe(true)
    // A screen reader hears where the block went.
    const status = canvasElement.querySelector('[data-portext="announce-move"]')!
    await expect(status).toHaveAttribute('aria-live', 'polite')
    await waitFor(() => expect(status).toHaveTextContent('Moved down, 3 of 3'))

    // Down at the end of the document does nothing.
    await userEvent.keyboard(moveKey('ArrowDown'))
    await expect(blockTexts(editor)).toEqual([original[0], original[2], original[1]])

    // Up twice: to the top.
    await pressUntil(
      moveKey('ArrowUp'),
      () => expect(blockTexts(editor)).toEqual([original[0], original[1], original[2]]),
      { when: () => blockTexts(editor)[2] === original[1] }
    )
    await pressUntil(
      moveKey('ArrowUp'),
      () => expect(blockTexts(editor)).toEqual([original[1], original[0], original[2]]),
      { when: () => blockTexts(editor)[0] === original[0] }
    )
    await waitFor(() => expect(status).toHaveTextContent('Moved up, 1 of 3'))
  }
})

// ── Slash menu ────────────────────────────────────────────────────────────────────────────────

const slash = (preset: 'compact' | 'full', name = 'Letter') => (
  <PortextEditor
    aria-label={name}
    preset={preset}
    placeholder='Type / for blocks'
    defaultValue={emptyValue}
  />
)

/** A `/` at the start of a block opens the menu: blocks in groups, each with an icon, a description, and the markdown that makes it. */
export const SlashOpen = meta.story({
  render: () => slash('full'),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Letter')
    typeText(editor, '/')
    const list = await slashList()
    await expect(within(list).getAllByRole('option')).toHaveLength(14)
    // The popup fades in: it is read once it is opaque.
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Insert a block' })).toBeVisible()
    )
    await expect(within(list).getByRole('option', { name: /^Heading 2/ })).toBeVisible()
    // The header is the row the mention menu and the language picker have.
    await expect(
      searchHeaderOf(document.querySelector<HTMLElement>('[data-portext="slash-query"]')!)
    ).toEqual(mediumSearchHeader)
    for (const heading of ['Basic blocks', 'Advanced']) {
      await expect(within(list).getByText(heading)).toBeVisible()
    }
    // The first block is highlighted and named on the editor, which keeps the focus.
    await expectActiveOption(editor, /^Text/)
    await expect(editor).toHaveFocus()
    await expect(editor).toHaveAttribute('aria-controls', list.id)
    // The row's own fill is its highlight, so the bar is off; in forced colors the fill is
    // repainted to the page, and the bar comes back as the only cue.
    const row = document.getElementById(editor.getAttribute('aria-activedescendant')!)!
    await expect(getComputedStyle(row, '::before').display).toBe('none')
    await expectForcedColors(row, ['background-color'], '::before')
    await expect(
      mediaRules(row, 'forced-colors', '::before').some(
        (rule) => rule.style.getPropertyValue('display') === 'block'
      )
    ).toBe(true)
  }
})

/**
 * The header mirrors what is typed after the `/` and shows a caret after it, so it reads as where
 * the typing goes: the hint shows only while the query is empty, and the caret is hidden from
 * assistive technology (the writing area is the textbox and owns the query). The caret blinks, and
 * under reduced motion it stays solid.
 */
export const SlashCaret = meta.story({
  render: () => slash('full'),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Letter')
    typeText(editor, '/')
    await slashList()
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Insert a block' })).toBeVisible()
    )
    const caret = () => slashHeader()!.querySelector<HTMLElement>('span[aria-hidden="true"]')!
    await expect(slashHeader()).toHaveTextContent('Type to search')
    await expect(caret()).toBeInTheDocument()
    await expect(caret().getBoundingClientRect().width).toBeGreaterThan(0)
    // Before the hint, as a caret is before the placeholder of an input.
    const hint = screen.getByText('Type to search')
    await expect(caret().getBoundingClientRect().right).toBeLessThanOrEqual(
      hint.getBoundingClientRect().left + 1
    )
    await expect(slashHeader()!.querySelector('input')).toBeNull()
    await expect(editor).toHaveFocus()
    // It blinks, and the shipped reduced motion rule stops it.
    await expect(getComputedStyle(caret()).animationName).not.toBe('none')
    await expect(
      mediaRules(caret(), 'prefers-reduced-motion').map((rule) => rule.style.animationName)
    ).toContain('none')

    typeText(editor, 'hea')
    await waitFor(() => expect(slashHeader()).toHaveTextContent('hea'))
    await expect(slashHeader()).not.toHaveTextContent('Type to search')
    const typed = screen.getByText('hea')
    await expect(caret()).toBeInTheDocument()
    await expect(caret().getBoundingClientRect().left).toBeGreaterThanOrEqual(
      typed.getBoundingClientRect().right - 1
    )
  }
})

/**
 * The textbox keeps the focus, so the menu is announced through a polite live region: how many
 * blocks the menu offers when it opens and when the query narrows it, then the highlighted option
 * with its place in the list when an arrow moves it.
 */
export const SlashAnnounced = meta.story({
  render: () => slash('full'),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Letter')
    const status = canvasElement.querySelector('[data-portext="announce-menu"]')!
    await expect(status).toHaveAttribute('aria-live', 'polite')
    await expect(status).toBeEmptyDOMElement()

    typeText(editor, '/')
    await slashList()
    await waitFor(() =>
      expect(status).toHaveTextContent(`${slashOptions().length} blocks available`)
    )
    await expect(slashOptions()).toHaveLength(14)

    // Narrowing the query says the new count.
    typeText(editor, 'head')
    await waitFor(() => expect(slashOptions()).toHaveLength(3))
    await waitFor(() => expect(status).toHaveTextContent('3 blocks available'))

    // An arrow says the option it lands on and where it stands.
    await pressUntil('{ArrowDown}', () => expect(status).toHaveTextContent(/^Heading 2, 2 of 3$/), {
      when: () => !/Heading 2/.test(status.textContent ?? '')
    })
    await expectActiveOption(editor, /^Heading 2/)

    // Closing the menu empties the region, so the next opening is announced again.
    await pressUntil('{Escape}', () => expect(screen.queryByRole('listbox')).toBeNull())
    await waitFor(() => expect(status).toBeEmptyDOMElement())
  }
})

/** The menu opens under the `/`, at the start of its line. */
export const SlashPlacement = meta.story({
  globals: desktop,
  render: () => slash('full'),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Letter')
    typeText(editor, '/')
    await slashList()
    const popup = screen.getByRole('dialog', { name: 'Insert a block' })
    await waitFor(() => expect(popup).toBeVisible())
    const line = editor.querySelector('p')!.getBoundingClientRect()
    await waitFor(async () => {
      const box = popup.getBoundingClientRect()
      // Below the line, close to it, and starting at its inline start.
      await expect(box.top).toBeGreaterThanOrEqual(line.bottom - 1)
      await expect(box.top - line.bottom).toBeLessThan(24)
      await expect(Math.abs(box.left - line.left)).toBeLessThan(24)
    })
  }
})

/** The vertical middle of a box. */
const middleOf = (box: DOMRect) => (box.top + box.bottom) / 2

/** The text of the menu's header: the query, or the hint while there is none. */
const slashHeader = () => document.querySelector('[data-portext="slash-query"]')

/** The titles of the open menu's options, in order. */
const slashTitles = () =>
  screen
    .queryAllByRole('option')
    .map((option) => option.textContent?.split(/(?<=[a-z0-9])(?=[A-Z])/)[0] ?? '')

/**
 * The menu searches like a command dialog while the focus stays in the writing area: what follows
 * the `/` is the query, shown in the header (a hint while it is empty). `/h2` and Enter make a
 * heading 2 and remove the typed text; `/hea` keeps the headings, first in the menu's order; an
 * alias finds a block by a word its title does not have. The arrows move the highlight and wrap,
 * Tab chooses like Enter, a query with no match shows the empty state, and a space after it
 * closes the menu. Escape closes the menu and leaves the text.
 */
export const SlashKeyboard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' placeholder='Type / for blocks' />`
      }
    }
  },
  render: () => slash('full'),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Letter')

    // The hint while nothing is typed; every block is offered.
    typeText(editor, '/')
    await slashList()
    await expect(slashHeader()).toHaveTextContent('Type to search')
    await expect(screen.getAllByRole('option')).toHaveLength(14)

    // /h2, Enter.
    typeText(editor, 'h2')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    await expect(slashHeader()).toHaveTextContent('h2')
    await expectActiveOption(editor, /^Heading 2/)
    await pressUntil('{Enter}', () => expect(editor.querySelector('h2')).not.toBeNull(), {
      when: () => editor.querySelector('h2') === null
    })
    await expect(editor.querySelector('h2')).toHaveTextContent('')
    await untilGone(() => screen.queryByRole('listbox'))
    await expect(editor).toHaveFocus()
    typeText(editor, 'The Vatican Archives')
    await expect(editor.querySelector('h2')).toHaveTextContent('The Vatican Archives')

    // /hea keeps the three headings, in the menu's order; a word of the description finds them too.
    await userEvent.keyboard('{Enter}')
    typeText(editor, '/hea')
    await slashList()
    await waitFor(() => expect(slashTitles()).toEqual(['Heading 1', 'Heading 2', 'Heading 3']))
    await expect(slashHeader()).toHaveTextContent('hea')
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await expectActiveOption(editor, /^Heading 3/)
    await userEvent.keyboard('{ArrowDown}')
    await expectActiveOption(editor, /^Heading 1/)
    await userEvent.keyboard('{ArrowUp}')
    await expectActiveOption(editor, /^Heading 3/)
    await pressUntil('{Enter}', () => expect(editor.querySelector('h3')).not.toBeNull(), {
      when: () => editor.querySelector('h3') === null
    })
    await untilGone(() => screen.queryByRole('listbox'))
    typeText(editor, 'The Priory')

    // An alias: "todo" is not in the title or the description of the task list.
    await userEvent.keyboard('{Enter}')
    typeText(editor, '/todo')
    await slashList()
    await waitFor(() => expect(slashTitles()).toEqual(['Task list']))
    await pressUntil(
      '{Enter}',
      () => expect(editor.querySelector('[data-list-item="task"]')).not.toBeNull(),
      {
        when: () => editor.querySelector('[data-list-item="task"]') === null
      }
    )
    await untilGone(() => screen.queryByRole('listbox'))
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{Enter}')

    // /li: the arrows move the highlight and wrap, Tab chooses.
    typeText(editor, '/li')
    await slashList()
    // `li` starts a word in six blocks: the two lists and the task list ("list"), the divider
    // ("line"), the image and the embed (both mention a link).
    await waitFor(() =>
      expect(slashTitles()).toEqual([
        'Bulleted list',
        'Numbered list',
        'Task list',
        'Divider',
        'Image',
        'Embed'
      ])
    )
    await expectActiveOption(editor, /^Bulleted list/)
    await userEvent.keyboard('{ArrowDown}')
    await expectActiveOption(editor, /^Numbered list/)
    await userEvent.keyboard('{ArrowUp}{ArrowUp}')
    await expectActiveOption(editor, /^Embed/)
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await expectActiveOption(editor, /^Numbered list/)
    await pressUntil(
      '{Tab}',
      () => expect(editor.querySelector('[data-list-item="number"]')).not.toBeNull(),
      {
        when: () => editor.querySelector('[data-list-item="number"]') === null
      }
    )
    await untilGone(() => screen.queryByRole('listbox'))
    await expect(blockTexts(editor)).toEqual(['The Vatican Archives', 'The Priory', '', ''])
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard('{Enter}')

    // No match: the empty state, then a space closes the menu and leaves the text.
    typeText(editor, '/zzz')
    await expect(await screen.findByText('No block matches.')).toBeVisible()
    await expect(slashHeader()).toHaveTextContent('zzz')
    await expect(screen.queryAllByRole('option')).toHaveLength(0)
    typeText(editor, ' ')
    await untilGone(() => screen.queryByRole('dialog'))
    await expect(editor).toHaveTextContent('/zzz')

    // Escape closes the menu with the text kept, and the same `/` stays closed while typing on.
    await userEvent.keyboard('{Enter}')
    typeText(editor, '/he')
    await slashList()
    await pressUntil('{Escape}', () => expect(screen.queryByRole('dialog')).toBeNull())
    await expect(editor).toHaveTextContent('/he')
    await expect(editor).toHaveFocus()
    typeText(editor, 'l')
    await expect(screen.queryByRole('dialog')).toBeNull()
  }
})

const slashSizes = ['small', 'medium', 'large'] as const

/** What the menu measures at each editor size: the editor's text, one step under it, and one more. */
const expected = {
  small: { editor: 14, title: 12, description: 10, icon: 14, width: 288 },
  medium: { editor: 14, title: 12, description: 10, icon: 14, width: 320 },
  large: { editor: 16, title: 14, description: 12, icon: 16, width: 384 }
} as const

/**
 * The slash menu follows the editor's `size`: its title is one step under the editor's text and its
 * description one under that, and the rows, the icon, the header, and the width grow with it.
 */
export const SlashSizes = meta.story({
  globals: desktop,
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' size='small' />

<PortextEditor aria-label='Letter' preset='full' size='medium' />

<PortextEditor aria-label='Letter' preset='full' size='large' />`
      }
    }
  },
  render: () => (
    <Axis axis='size' rows={slashSizes} wide>
      {(size) => (
        <PortextEditor
          aria-label={`Letter ${size}`}
          preset='full'
          size={size}
          placeholder='Type / for blocks'
          defaultValue={emptyValue}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const heights: number[] = []
    for (const size of slashSizes) {
      const editor = await editorIn(cellOf(canvasElement, 'size', size), `Letter ${size}`)
      const want = expected[size]
      await expect(getComputedStyle(editor).fontSize).toBe(`${want.editor}px`)
      typeText(editor, '/h2')
      const option = await screen.findByRole('option', { name: /^Heading 2/ })
      const popup = screen.getByRole('dialog', { name: 'Insert a block' })
      await waitFor(() => expect(popup).toBeVisible())
      const title = within(option).getByText('Heading 2')
      const description = within(option).getByText('A section heading')
      await expect(getComputedStyle(title).fontSize).toBe(`${want.title}px`)
      await expect(getComputedStyle(description).fontSize).toBe(`${want.description}px`)
      await expect(Math.round(option.querySelector('svg')!.getBoundingClientRect().width)).toBe(
        want.icon
      )
      // The computed width, not the box: the popup scales a little while it opens.
      await expect(getComputedStyle(popup).width).toBe(`${want.width}px`)
      heights.push(Math.round(option.getBoundingClientRect().height))
      // The menu is in proportion: smaller than the text it edits.
      await expect(want.title).toBeLessThan(want.editor)
      await expect(want.description).toBeLessThan(want.title)
      // Close it and clear the line for the next editor.
      await pressUntil('{Escape}', () => expect(screen.queryByRole('dialog')).toBeNull())
      await untilGone(() => screen.queryByRole('dialog'))
    }
    // The rows grow with the size.
    await expect(heights[0]!).toBeLessThan(heights[1]!)
    await expect(heights[1]!).toBeLessThan(heights[2]!)
  }
})

/** The compact preset has the menu without tables, tasks, or callouts, and its slash button types the `/`. */
export const SlashCompact = meta.story({
  render: () => slash('compact', 'Message'),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Message')
    await userEvent.click(canvas.getByRole('button', { name: 'Insert a block' }))
    const list = await slashList()
    await waitFor(() => expect(list).toBeVisible())
    await expect(editor).toHaveTextContent('/')
    await expect(within(list).getAllByRole('option')).toHaveLength(9)
    for (const name of [/^Table/, /^Callout/, /^Task list/]) {
      await expect(within(list).queryByRole('option', { name })).toBeNull()
    }
    // The pointer chooses too: the highlight follows it, and a click runs the block.
    await userEvent.click(within(list).getByRole('option', { name: /^Quote/ }))
    await waitFor(() => expect(editor.querySelector('blockquote')).not.toBeNull())
    await untilGone(() => screen.queryByRole('listbox'))
    await expect(editor).toHaveFocus()
    await expect(editor).toHaveTextContent('')
  }
})

// ── Link bubble ───────────────────────────────────────────────────────────────────────────────

const inDiagram = (editor: HTMLElement) => placeCursor(editor, editor.querySelector('a')!, 4)

/** A popover over the link the cursor is in: its address, Edit, and Remove. */
export const BubbleOpen = meta.story({
  render: () => <PortextEditor aria-label='Note' preset='full' defaultValue={diagramNote} />,
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Note')
    await expect(screen.queryByRole('dialog')).toBeNull()
    inDiagram(editor)
    const bubble = await screen.findByRole('dialog', { name: 'Link' })
    await waitFor(() => expect(bubble).toBeVisible())
    const address = within(bubble).getByRole('link', { name: 'https://www.vatican.va' })
    await expect(address).toHaveAttribute('href', 'https://www.vatican.va')
    await expect(address).toHaveAttribute('target', '_blank')
    await expect(address.getAttribute('rel')).toContain('noopener')
    await expect(within(bubble).getByRole('button', { name: 'Edit link' })).toBeVisible()
    await expect(within(bubble).getByRole('button', { name: 'Remove link' })).toBeVisible()
    // It takes no focus from the text.
    await expect(editor).toHaveFocus()
  }
})

/** Edit changes the address in the bubble; Remove takes the link off the text. */
export const Bubble = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Note' preset='full' defaultValue={note} />`
      }
    }
  },
  render: () => <PortextEditor aria-label='Note' preset='full' defaultValue={diagramNote} />,
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Note')
    inDiagram(editor)
    let bubble = await screen.findByRole('dialog', { name: 'Link' })
    await userEvent.click(within(bubble).getByRole('button', { name: 'Edit link' }))

    // The same form the toolbar's link button opens, with the address in it.
    const form = await screen.findByRole('dialog', { name: 'Edit link' })
    const field = within(form).getByRole('textbox', { name: 'Link address' })
    await expect(field).toHaveValue('https://www.vatican.va')
    await waitFor(() => expect(field).toHaveFocus())
    await userEvent.clear(field)
    // The example address is a label with a reserved host, not a real domain.
    await expect(field).toHaveAttribute('placeholder', 'https://example.com')
    await userEvent.type(field, 'https://www.hogwarts.edu')
    await userEvent.click(within(form).getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(editor.querySelector('a')).toHaveAttribute('href', 'https://www.hogwarts.edu')
    )
    await waitFor(() => expect(editor).toHaveFocus())

    // The bubble shows the new address, and Remove unlinks the text.
    bubble = await screen.findByRole('dialog', { name: 'Link' })
    await waitFor(async () =>
      expect(
        await within(bubble).findByRole('link', { name: 'https://www.hogwarts.edu' })
      ).toBeVisible()
    )
    await userEvent.click(within(bubble).getByRole('button', { name: 'Remove link' }))
    await waitFor(() => expect(editor.querySelector('a')).toBeNull())
    await untilGone(() => screen.queryByRole('dialog'))
    await expect(editor).toHaveTextContent('Read the Illuminati diagram before midnight.')
  }
})

// ── Style picker and tooltips ─────────────────────────────────────────────────────────────────

/**
 * The text style picker, open. Its list is as wide as its longest item, never narrower than the
 * picker, and no item wraps: "Heading 1" stays on one line.
 */
export const StylePickerOpen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' defaultValue={letter} />`
      }
    }
  },
  render: () => <PortextEditor aria-label='Letter' preset='full' defaultValue={vaticanBlocks} />,
  play: async ({ canvasElement, canvas }) => {
    await editorIn(canvasElement, 'Letter')
    const picker = canvas.getByRole('combobox', { name: 'Text style' })
    await userEvent.click(picker)
    const list = await screen.findByRole('listbox')
    await waitFor(() => expect(list).toBeVisible())
    const options = within(list).getAllByRole('option')
    await expect(options).toHaveLength(8)
    const popup = list.parentElement!
    await expect(popup.getBoundingClientRect().width).toBeGreaterThanOrEqual(
      picker.getBoundingClientRect().width - 1
    )
    // Never wraps, whatever the text size: a wider font (browser zoom) makes the popup wider.
    await expect(getComputedStyle(popup).width).not.toBe(getComputedStyle(picker).width)
    await expect(getComputedStyle(options[0]!).whiteSpace).toBe('nowrap')
    for (const option of options) {
      const line = option.querySelector('span')!
      const lineHeight = Number.parseFloat(getComputedStyle(line).lineHeight)
      // One line: the text is not taller than a line (a wrapped "Heading 1" would be two).
      await expect(line.getBoundingClientRect().height).toBeLessThan(lineHeight * 1.5)
      // And it fits its row.
      await expect(line.scrollWidth).toBeLessThanOrEqual(option.clientWidth)
    }
    await expect(within(list).getByRole('option', { name: 'Heading 1' })).toBeVisible()

    // A preview shows what the block will look like: the weight, color, and style of the prose,
    // at a smaller scale. The paragraph is the baseline.
    const previewOf = (name: string) =>
      getComputedStyle(within(within(list).getByRole('option', { name })).getByText(name))
    const paragraph = previewOf('Paragraph')
    await expect(previewOf('Heading 4').fontWeight).toBe('600')
    await expect(previewOf('Heading 5').fontWeight).toBe('600')
    await expect(previewOf('Heading 5').color).toBe(paragraph.color)
    await expect(previewOf('Heading 6').fontSize).toBe(paragraph.fontSize)
    await expect(previewOf('Heading 6').color).not.toBe(paragraph.color)
    await expect(previewOf('Quote').fontStyle).toBe('normal')
  }
})

/** The popup of the Italic tooltip. */
const italicPopup = () => screen.getByText('Italic').closest('[data-side]')

/**
 * Tooltips open after 700 ms, so a pointer that crosses the toolbar opens none; once one is open
 * its neighbor opens at once. `tooltips={false}` draws none and every button keeps its name.
 */
export const Tooltips = meta.story({
  globals: desktop,
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' tooltipDelay={700} />

<PortextEditor aria-label='Plain' preset='full' tooltips={false} />`
      }
    }
  },
  render: () => (
    <div {...stylex.props(styles.column)}>
      <PortextEditor aria-label='Letter' preset='full' defaultValue={vaticanBlocks} />
      <PortextEditor
        aria-label='Plain'
        preset='full'
        tooltips={false}
        tooltipDelay={0}
        defaultValue={vaticanBlocks}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const frame = (await editorIn(canvasElement, 'Letter')).closest<HTMLElement>(
      '[data-portext="editor"]'
    )!
    const bold = within(frame).getByRole('button', { name: 'Bold' })
    const italic = within(frame).getByRole('button', { name: 'Italic' })
    // Crossing quickly: hover and leave opens nothing.
    await userEvent.hover(bold)
    await userEvent.unhover(bold)
    await expect(screen.queryByText('Bold')).toBeNull()
    // Resting on it opens it after the delay.
    await userEvent.hover(bold)
    const first = await screen.findByText('Bold')
    await waitFor(() => expect(first).toBeVisible())
    // Its neighbor opens without the delay: Base UI marks a tooltip that skipped it `data-instant`,
    // which the first one, opened after the delay, does not carry.
    await expect(first.closest('[data-side]')).not.toHaveAttribute('data-instant')
    await userEvent.hover(italic)
    await waitFor(() => expect(italicPopup()).toHaveAttribute('data-instant', 'delay'))
    await waitFor(() => expect(screen.getByText('Italic')).toBeVisible())
    await userEvent.unhover(italic)
    await untilGone(() => screen.queryByText('Italic'))

    // `tooltips={false}` with no delay at all: the button keeps its name and nothing opens.
    const plain = (await editorIn(canvasElement, 'Plain')).closest<HTMLElement>(
      '[data-portext="editor"]'
    )!
    const plainBold = within(plain).getByRole('button', { name: 'Bold' })
    await expect(plainBold).toHaveAttribute('aria-label', 'Bold')
    await userEvent.hover(plainBold)
    // Frames are the clock: a tooltip with no delay would be open after a few of them.
    for (let frames = 0; frames < 5; frames += 1) {
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
    }
    await expect(screen.queryByText('Bold')).toBeNull()
  }
})

/**
 * A tooltip with a shortcut sets the name and the key caps on one line, centered: the caps are
 * smaller than the name, no taller than its line, and evenly spaced.
 */
export const TooltipShortcut = meta.story({
  globals: desktop,
  render: () => (
    <PortextEditor
      aria-label='Letter'
      preset='full'
      tooltipDelay={0}
      defaultValue={vaticanBlocks}
    />
  ),
  play: async ({ canvasElement }) => {
    const frame = (await editorIn(canvasElement, 'Letter')).closest<HTMLElement>(
      '[data-portext="editor"]'
    )!
    await userEvent.hover(within(frame).getByRole('button', { name: 'Strikethrough' }))
    const label = await screen.findByText('Strikethrough')
    await waitFor(() => expect(label).toBeVisible())
    const group = label.querySelector('kbd')!
    const caps = [...group.querySelectorAll('kbd')]
    await expect(caps).toHaveLength(3)
    const name = getComputedStyle(label)
    for (const cap of caps) {
      const style = getComputedStyle(cap)
      await expect(Number.parseFloat(style.fontSize)).toBeLessThan(Number.parseFloat(name.fontSize))
      await expect(cap.getBoundingClientRect().height).toBeLessThanOrEqual(
        Number.parseFloat(name.lineHeight)
      )
    }
    // The caps share the name's middle line. The line box is the reference: the glyph box of the
    // text (a `Range` rect) sits off the line's middle by the font's ascent and descent, which
    // differs by engine and by fallback font.
    for (const cap of caps) {
      await expect(middleOf(cap.getBoundingClientRect())).toBeCloseTo(
        middleOf(label.getBoundingClientRect()),
        0
      )
    }
    // Even gaps between the caps.
    const boxes = caps.map((cap) => cap.getBoundingClientRect())
    await expect(boxes[1]!.left - boxes[0]!.right).toBeCloseTo(boxes[2]!.left - boxes[1]!.right, 0)
  }
})

/**
 * The Insert button has a glyph and a chevron and no text: its box is as tall as the buttons beside
 * it, and its glyphs sit the same distance from either side, so its hover fill is symmetric.
 */
export const InsertButtonBox = meta.story({
  globals: desktop,
  render: () => <PortextEditor aria-label='Letter' preset='full' defaultValue={vaticanBlocks} />,
  play: async ({ canvasElement }) => {
    const frame = (await editorIn(canvasElement, 'Letter')).closest<HTMLElement>(
      '[data-portext="editor"]'
    )!
    const insert = within(frame).getByRole('button', { name: 'Insert' })
    const box = insert.getBoundingClientRect()
    for (const name of ['Bold', 'Undo']) {
      await expect(box.height).toBeCloseTo(
        within(frame).getByRole('button', { name }).getBoundingClientRect().height,
        0
      )
    }
    const [plus, chevron] = [...insert.querySelectorAll('svg')].map((svg) =>
      svg.getBoundingClientRect()
    )
    await expect(plus!.left - box.left).toBeCloseTo(box.right - chevron!.right, 0)
    await expect(plus!.left - box.left).toBeGreaterThanOrEqual(8)
  }
})

import { EditorView } from '@codemirror/view'
import type { Meta, StoryObj } from '@storybook/tanstack-react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '../../../base/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '../../../base/field'
import { cellOf, controlSizeNames, expectDisabledLook } from '../../../contracts/control-sizes'
import { pressUntil } from '../../../contracts/keyboard'
import { untilGone } from '../../../contracts/overlay'
import { Axis } from '../../../contracts/story-axes'
import { colors } from '../../../styles/colors.stylex'
import { fontFamily, fontSize, fontLineHeight, unit } from '../../../styles/tokens.stylex'
import type { PortextValue } from '../../core/types'
import { PortextEditor, type PortextEditorProps } from '../portext-editor.component'
import {
  acceptanceLetter,
  alignedValue,
  emptyValue,
  keyboardLetter,
  priorySource,
  secondLetter,
  shortLetter
} from './_fixtures'

// No `component`: the editor needs a name by type, so a story has no default args to infer from.
const meta = { title: 'Portext/Editor' } satisfies Meta

type Story = StoryObj

export default meta

const styles = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: unit.x3, width: '100%' },
  row: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: unit.x3 },
  output: {
    color: colors.foregroundNeutralFaded,
    fontFamily: fontFamily.body,
    fontSize: fontSize.caption1,
    lineHeight: fontLineHeight.caption1
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────────────────────

/** The key `Mod` is on this platform, as user-event names it. */
const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'
const chord = (key: string) => `{${mod}>}${key}{/${mod}}`

const editorIn = (root: HTMLElement, name: string) => within(root).findByRole('textbox', { name })

/** Focuses the editor and selects everything inside `element`, the way a drag with the mouse would. */
function selectContents(editor: HTMLElement, element: Element) {
  editor.focus()
  window.getSelection()?.selectAllChildren(element)
}

/** The first text node under `element`. */
function firstTextNode(element: Element): Text {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()
  if (!(node instanceof Text)) throw new Error('No text in the element')
  return node
}

/** The frame around the writing area. */
const frameOf = (editor: HTMLElement) => editor.closest<HTMLElement>('[data-portext="editor"]')!

const listItems = (editor: HTMLElement) => [...editor.querySelectorAll('[data-list-item]')]

// ── Playground ────────────────────────────────────────────────────────────────────────────────

type PlaygroundArgs = Pick<
  PortextEditorProps,
  'placeholder' | 'readOnly' | 'disabled' | 'size' | 'preset' | 'defaultView'
> & { 'aria-label': string }

export const Playground: StoryObj<PlaygroundArgs> = {
  parameters: {
    controls: {
      disable: false,
      include: [
        'aria-label',
        'placeholder',
        'preset',
        'defaultView',
        'size',
        'readOnly',
        'disabled'
      ]
    },
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Letter body'
  placeholder='Write to Hogwarts…'
  defaultValue={acceptanceLetter}
/>`
      }
    }
  },
  argTypes: {
    'aria-label': { control: 'text' },
    placeholder: { control: 'text' },
    preset: { control: 'radio', options: ['minimal', 'compact', 'full'] },
    defaultView: { control: 'radio', options: ['rich', 'preview', 'source'] },
    size: { control: 'radio', options: [...controlSizeNames] },
    readOnly: { control: 'boolean' },
    disabled: { control: 'boolean' }
  },
  args: {
    'aria-label': 'Letter body',
    placeholder: 'Write to Hogwarts…',
    preset: 'minimal',
    defaultView: 'rich',
    size: 'medium',
    readOnly: false,
    disabled: false
  },
  // `defaultView` is read once, so a new one remounts the editor.
  render: (args) => (
    <PortextEditor key={args.defaultView} {...args} defaultValue={acceptanceLetter} />
  ),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter body')
    // The textbox is the ProseMirror element itself, named and multiline.
    await expect(editor).toHaveAttribute('contenteditable', 'true')
    await expect(editor).toHaveAttribute('aria-multiline', 'true')
    await expect(editor.querySelector('h2')).toHaveTextContent('Acceptance letter')
    await expect(canvas.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()
    // The link keeps its address, and the bold span is a `strong`.
    await expect(editor.querySelector('a')).toHaveAttribute(
      'href',
      'https://www.wizardingworld.com'
    )
    await expect(editor.querySelector('strong')).toHaveTextContent('Hogwarts School')
  }
}

// ── Variants ──────────────────────────────────────────────────────────────────────────────────

const variants = ['minimal', 'trimmed'] as const

/** `minimal` is the preset as it ships; `trimmed` switches two of its features off with `features`. */
export const Variants: Story = {
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Minimal' defaultValue={letter} />

<PortextEditor
  aria-label='Trimmed'
  features={{ taskLists: false, codeBlocks: false }}
  defaultValue={letter}
/>`
      }
    }
  },
  render: () => (
    <Axis axis='preset' rows={variants} wide>
      {(preset) => (
        <PortextEditor
          aria-label={`Letter ${preset}`}
          features={preset === 'trimmed' ? { taskLists: false, codeBlocks: false } : undefined}
          defaultValue={shortLetter}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const minimal = within(cellOf(canvasElement, 'preset', 'minimal'))
    const trimmed = within(cellOf(canvasElement, 'preset', 'trimmed'))
    await minimal.findByRole('textbox', { name: 'Letter minimal' })
    await expect(minimal.getByRole('button', { name: 'Task list' })).toBeInTheDocument()
    await expect(minimal.getByRole('button', { name: 'Code block' })).toBeInTheDocument()
    await expect(trimmed.queryByRole('button', { name: 'Task list' })).toBeNull()
    await expect(trimmed.queryByRole('button', { name: 'Code block' })).toBeNull()
    // The rest of the toolbar is the same.
    await expect(trimmed.getByRole('button', { name: 'Bold' })).toBeInTheDocument()
  }
}

// ── Sizes ─────────────────────────────────────────────────────────────────────────────────────

const writing = { small: [14, 8], medium: [14, 12], large: [16, 12] } as const

/** The type and padding of the writing area; the toolbar is the same dense row at every size. */
export const Sizes: Story = {
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor size='small' aria-label='Small' defaultValue={letter} />
<PortextEditor size='medium' aria-label='Medium' defaultValue={letter} />
<PortextEditor size='large' aria-label='Large' defaultValue={letter} />`
      }
    }
  },
  render: () => (
    <Axis axis='size' rows={controlSizeNames} wide>
      {(size) => (
        <PortextEditor size={size} aria-label={`Letter ${size}`} defaultValue={shortLetter} />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const size of controlSizeNames) {
      const editor = await editorIn(cellOf(canvasElement, 'size', size), `Letter ${size}`)
      const style = getComputedStyle(editor)
      const [fontSizePx, paddingPx] = writing[size]
      await expect(style.fontSize).toBe(`${fontSizePx}px`)
      await expect(style.paddingTop).toBe(`${paddingPx}px`)
    }
    // The toolbar buttons are 28 px at every size.
    for (const size of controlSizeNames) {
      const bold = within(cellOf(canvasElement, 'size', size)).getByRole('button', { name: 'Bold' })
      await expect(bold.getBoundingClientRect().height).toBe(28)
    }
  }
}

// ── States ────────────────────────────────────────────────────────────────────────────────────

const states = ['placeholder', 'readOnly', 'disabled', 'invalid'] as const

/** Empty with a placeholder, read only (no toolbar), disabled, and invalid through a `Field`. */
export const States: Story = {
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Empty' placeholder='Write to Hogwarts…' />

<PortextEditor aria-label='Read only' readOnly defaultValue={letter} />

<PortextEditor aria-label='Disabled' disabled defaultValue={letter} />

<Field invalid>
  <FieldLabel>Letter</FieldLabel>
  <PortextEditor aria-label='Letter' defaultValue={letter} />
  <FieldError errors={[{ message: 'The owl cannot find that address.' }]} />
</Field>`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={states} wide>
      {(state) =>
        state === 'invalid' ? (
          <Field invalid>
            <FieldLabel>Letter to the Ministry</FieldLabel>
            <PortextEditor aria-label='Letter invalid' defaultValue={shortLetter} />
            <FieldDescription>Owls reply within two days.</FieldDescription>
            <FieldError errors={[{ message: 'The owl cannot find that address.' }]} />
          </Field>
        ) : (
          <PortextEditor
            aria-label={`Letter ${state}`}
            placeholder={state === 'placeholder' ? 'Write to Hogwarts…' : undefined}
            readOnly={state === 'readOnly'}
            disabled={state === 'disabled'}
            defaultValue={state === 'placeholder' ? emptyValue : shortLetter}
          />
        )
      }
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const cell = (state: string) => within(cellOf(canvasElement, 'state', state))

    // The placeholder is the empty block's `data-placeholder`, drawn by the stylesheet.
    const placeholder = await cell('placeholder').findByRole('textbox', {
      name: 'Letter placeholder'
    })
    const empty = placeholder.querySelector('[data-placeholder]')!
    await expect(getComputedStyle(empty, '::before').content).toBe('"Write to Hogwarts…"')

    // Read only: no toolbar, still a tab stop, not editable.
    const readOnly = await cell('readOnly').findByRole('textbox', { name: 'Letter readOnly' })
    await expect(readOnly).toHaveAttribute('aria-readonly', 'true')
    await expect(readOnly).toHaveAttribute('contenteditable', 'false')
    await expect(readOnly).toHaveAttribute('tabindex', '0')
    await expect(cell('readOnly').queryByRole('toolbar')).toBeNull()

    // Disabled: the disabled tokens, no tab stop, a disabled toolbar.
    const disabled = await cell('disabled').findByRole('textbox', { name: 'Letter disabled' })
    await expect(disabled).toHaveAttribute('aria-disabled', 'true')
    await expect(disabled).not.toHaveAttribute('tabindex')
    await expectDisabledLook(frameOf(disabled), { text: true, edge: true })
    // A toolbar button keeps its place in the arrow-key order, so it is `aria-disabled`, not `disabled`.
    await expect(cell('disabled').getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )

    // Invalid: the Field names the textbox, describes it, and marks it and the frame.
    const invalid = await cell('invalid').findByRole('textbox', {
      name: 'Letter to the Ministry'
    })
    await expect(invalid).toHaveAttribute('aria-invalid', 'true')
    await expect(frameOf(invalid)).toHaveAttribute('data-invalid')
    await expect(invalid).toHaveAccessibleDescription(/The owl cannot find that address\./)
    await expect(cell('invalid').getByRole('alert')).toHaveTextContent(
      'The owl cannot find that address.'
    )
    // The style picker is not the control of that Field: it is named by its own label and is not invalid.
    const picker = cell('invalid').getByRole('combobox', { name: 'Text style' })
    await expect(picker).not.toHaveAttribute('data-invalid')
    await expect(getComputedStyle(frameOf(invalid)).borderTopColor).not.toBe(
      getComputedStyle(frameOf(placeholder)).borderTopColor
    )
  }
}

// ── Keyboard ──────────────────────────────────────────────────────────────────────────────────

/** Mod-B bolds the selection, Tab indents a list item, Mod-K opens the link popover, Escape closes it. */
export const Keyboard: Story = {
  render: () => <PortextEditor aria-label='Letter keyboard' defaultValue={keyboardLetter} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter keyboard')
    const [first] = listItems(editor)
    selectContents(editor, first!)
    // The toolbar follows the selection: the item the selection is in is a bullet.
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Bulleted list' })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
    )

    // Mod-B.
    await pressUntil(chord('b'), () => expect(editor.querySelector('strong')).not.toBeNull(), {
      when: () => editor.querySelector('strong') === null
    })
    await expect(editor.querySelector('strong')).toHaveTextContent('Robert Langdon')
    await expect(canvas.getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    // Tab in a list.
    const level = () => listItems(editor)[0]!.getAttribute('data-level')
    await expect(level()).toBe('1')
    await pressUntil('{Tab}', () => expect(level()).toBe('2'), { when: () => level() === '1' })
    await expect(editor).toHaveFocus()

    // Mod-K opens the link popover on the selection; Escape closes it and returns to the editor.
    await pressUntil(
      chord('k'),
      async () => expect(await screen.findByRole('dialog', { name: 'Edit link' })).toBeVisible(),
      { when: () => screen.queryByRole('dialog') === null }
    )
    await expect(screen.getByRole('textbox', { name: 'Link address' })).toBeVisible()
    await pressUntil('{Escape}', () => expect(screen.queryByRole('dialog')).toBeNull())
    await untilGone(() => screen.queryByRole('dialog'))
    await waitFor(() => expect(editor).toHaveFocus())
  }
}

// ── Open ──────────────────────────────────────────────────────────────────────────────────────

/** The link popover, open on a selection: the story the a11y gate reads the popup through. */
export const Open: Story = {
  render: () => <PortextEditor aria-label='Letter link' defaultValue={shortLetter} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter link')
    selectContents(editor, editor.querySelector('p')!)
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Link' })).toBeEnabled())
    await userEvent.click(canvas.getByRole('button', { name: 'Link' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit link' })
    // The popup fades in: wait until it is opaque, which is when the gate reads it.
    await waitFor(() => expect(dialog).toBeVisible())
    await expect(within(dialog).getByRole('textbox', { name: 'Link address' })).toBeVisible()
    await expect(within(dialog).getByRole('button', { name: 'Apply' })).toBeVisible()
  }
}

// ── Controlled ────────────────────────────────────────────────────────────────────────────────

function ControlledLetter() {
  const [value, setValue] = React.useState<PortextValue>(shortLetter)
  const [changes, setChanges] = React.useState(0)
  return (
    <div {...stylex.props(styles.column)}>
      <PortextEditor
        aria-label='Controlled letter'
        value={value}
        onChange={(next) => {
          setValue(next)
          setChanges((count) => count + 1)
        }}
      />
      <div {...stylex.props(styles.row)}>
        <Button variant='outline' size='small' onClick={() => setValue(secondLetter)}>
          Replace with the second letter
        </Button>
        <output {...stylex.props(styles.output)}>
          {value.length} block(s), {changes} change(s)
        </output>
      </div>
    </div>
  )
}

/**
 * The parent owns the value. What the editor emits comes straight back as `value` and is ignored,
 * so typing never moves the cursor; a value the editor did not emit replaces the document.
 */
export const Controlled: Story = {
  parameters: {
    docs: {
      source: {
        code: `const [value, setValue] = useState(letter)

<PortextEditor aria-label='Letter' value={value} onChange={setValue} />
<Button onClick={() => setValue(secondLetter)}>Replace with the second letter</Button>`
      }
    }
  },
  render: () => <ControlledLetter />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Controlled letter')
    editor.focus()
    // The cursor goes after "The", then two edits: if each one moved it, the letters would come
    // out in the wrong order.
    window.getSelection()?.collapse(firstTextNode(editor.querySelector('p')!), 3)
    document.execCommand('insertText', false, 'X')
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('1 change(s)'))
    document.execCommand('insertText', false, 'Y')
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('2 change(s)'))
    await expect(editor.querySelector('p')).toHaveTextContent(/^TheXY Louvre, midnight\./)

    // A value the parent sets replaces the document.
    await userEvent.click(canvas.getByRole('button', { name: 'Replace with the second letter' }))
    await waitFor(() =>
      expect(editor.querySelector('h2')).toHaveTextContent('Message from the Priory')
    )
    await expect(canvas.getByRole('status')).toHaveTextContent('2 block(s)')
  }
}

// ── Views ─────────────────────────────────────────────────────────────────────────────────────

const viewPresets = ['minimal', 'full'] as const

/** The text of the source view of the editor named `name`: the CodeMirror document. */
const sourceOf = (root: HTMLElement, name: string) => {
  const content = within(root).getByRole('textbox', { name })
  return { content, view: EditorView.findFromDOM(content.closest<HTMLElement>('.cm-editor')!)! }
}

/** Types `text` at the end of the CodeMirror document, as the keyboard would. */
function typeAtEnd(view: EditorView, text: string) {
  view.focus()
  view.dispatch({ selection: { anchor: view.state.doc.length } })
  document.execCommand('insertText', false, text)
}

/**
 * The same content in three views. `minimal` has Write and Preview tabs and a button that swaps
 * the writing area for the markdown; `full` has a Write, Preview, and Source tab. An edit made in
 * the source reaches the rich text when you come back, and the paragraphs it left alone are the
 * same blocks as before.
 */
export const Views: Story = {
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' defaultValue={chapter} />

<PortextEditor aria-label='Chapter' preset='full' defaultValue={chapter} />

<PortextEditor aria-label='Chapter' defaultView='source' defaultValue={chapter} />`
      }
    }
  },
  render: () => (
    <Axis axis='preset' rows={viewPresets} wide>
      {(preset) => (
        <PortextEditor
          aria-label={`Chapter ${preset}`}
          preset={preset}
          defaultValue={priorySource}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const minimal = within(cellOf(canvasElement, 'preset', 'minimal'))
    const full = within(cellOf(canvasElement, 'preset', 'full'))

    // Minimal: the rich text, then the preview, then the markdown text.
    await minimal.findByRole('textbox', { name: 'Chapter minimal' })
    await expect(minimal.queryByRole('tab', { name: 'Source' })).toBeNull()
    await userEvent.click(minimal.getByRole('tab', { name: 'Preview' }))
    const preview = await minimal.findByRole('tabpanel', { name: 'Preview' })
    await expect(within(preview).getByRole('heading', { level: 2 })).toHaveTextContent(
      'The Priory of Sion'
    )
    await expect(within(preview).getAllByRole('listitem')).toHaveLength(2)
    await userEvent.click(minimal.getByRole('tab', { name: 'Write' }))

    await userEvent.click(minimal.getByRole('button', { name: 'Switch to plain text editing' }))
    const { content, view } = await waitFor(() =>
      sourceOf(cellOf(canvasElement, 'preset', 'minimal'), 'Chapter minimal')
    )
    await expect(view.state.doc.toString()).toBe(
      '## The Priory of Sion\n\n**Sophie Neveu** followed the cryptex to the Temple Church.\n\n- Robert Langdon\n- Sophie Neveu'
    )
    await expect(content).toHaveAccessibleName('Chapter minimal')
    typeAtEnd(view, '\n\nThe Teacher waits in the Temple.')
    await userEvent.click(minimal.getByRole('button', { name: 'Switch to rich text editing' }))

    // Back in the rich text: the new paragraph is there, and the heading is still a heading.
    const rich = await minimal.findByRole('textbox', { name: 'Chapter minimal' })
    await waitFor(() => expect(rich).toHaveTextContent('The Teacher waits in the Temple.'))
    await expect(rich.querySelector('h2')).toHaveTextContent('The Priory of Sion')
    await expect(listItems(rich)).toHaveLength(2)
    await waitFor(() => expect(rich).toHaveFocus())

    // Full: the tabs are the views.
    await full.findByRole('textbox', { name: 'Chapter full' })
    await userEvent.click(full.getByRole('tab', { name: 'Source' }))
    const fullSource = await waitFor(() =>
      sourceOf(cellOf(canvasElement, 'preset', 'full'), 'Chapter full')
    )
    await expect(fullSource.view.state.doc.toString()).toContain('## The Priory of Sion')
    await expect(full.queryByRole('button', { name: /plain text editing/ })).toBeNull()
    await userEvent.click(full.getByRole('tab', { name: 'Preview' }))
    await expect(await full.findByRole('tabpanel', { name: 'Preview' })).toHaveTextContent(
      'The Priory of Sion'
    )
  }
}

/** The source view on content markdown cannot hold in full: a notice says what is left out. */
export const Source: Story = {
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  defaultView='source'
  defaultValue={centeredChapter}
  onDegradation={(found) => console.log(found.map(({ type }) => type))}
/>`
      }
    }
  },
  render: () => (
    <PortextEditor aria-label='Chapter source' defaultView='source' defaultValue={alignedValue} />
  ),
  play: async ({ canvasElement, canvas }) => {
    await canvas.findByRole('textbox', { name: 'Chapter source' })
    await expect(await canvas.findByRole('status')).toHaveTextContent(
      'Markdown cannot hold text alignment, so it is left out of this text.'
    )
    const { view } = sourceOf(canvasElement, 'Chapter source')
    await expect(view.state.doc.toString()).toBe(
      'The Louvre, midnight.\n\nRobert Langdon found the curator on the floor of the Grand Gallery.'
    )
    // The source is a textbox named as the editor is, and the frame is not read-only.
    await expect(canvas.getByRole('textbox', { name: 'Chapter source' })).toHaveAttribute(
      'aria-multiline',
      'true'
    )
  }
}

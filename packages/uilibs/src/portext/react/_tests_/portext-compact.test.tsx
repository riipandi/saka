/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortextEditor, type PortextEditorProps } from '../portext-editor.component'
import { block } from '../stories/_fixtures'

// The compact preset and the slash menu through the React layer: what `onSubmit` receives, what
// the Aa toggle does, and what Enter does in an open slash menu.

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(props: Partial<PortextEditorProps> = {}) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  flushSync(() => root.render(<PortextEditor aria-label='Message' preset='compact' {...props} />))
  return host
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    flushSync(() => root.unmount())
    host.remove()
  }
})

const editorOf = async (host: HTMLElement) => {
  await vi.waitFor(() => expect(host.querySelector('[role=textbox]')).not.toBeNull())
  return host.querySelector<HTMLElement>('[role=textbox]')!
}

const key = (editor: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init
  })
  editor.dispatchEvent(event)
  return event.defaultPrevented
}

const type = (editor: HTMLElement, text: string) => {
  editor.focus()
  document.execCommand('insertText', false, text)
}

const header = () => document.querySelector('[data-portext="slash-query"]')
const toolbarOf = (host: HTMLElement) => host.querySelector('[role=toolbar][aria-label=Formatting]')
const aa = (host: HTMLElement) =>
  host.querySelector<HTMLElement>('button[aria-label="Formatting options"]')!

describe('compact onSubmit', () => {
  it('Enter with text calls onSubmit once with the Portable Text of the document', async () => {
    const onSubmit = vi.fn()
    const host = mount({ onSubmit })
    const editor = await editorOf(host)
    type(editor, 'Lumos')
    expect(key(editor, 'Enter')).toBe(true)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    const [value] = onSubmit.mock.calls[0]!
    expect(value).toHaveLength(1)
    expect(value[0]).toMatchObject({ _type: 'block', style: 'normal' })
    expect(value[0].children.map((span: { text: string }) => span.text)).toEqual(['Lumos'])
    expect(value[0]._key).toMatch(/^[0-9a-f]{12}$/)
    // The editor does not clear itself, and Enter added no line.
    expect(editor.querySelectorAll('p')).toHaveLength(1)
    expect(editor).toHaveTextContent('Lumos')
  })

  it('Enter with nothing written does not call onSubmit', async () => {
    const onSubmit = vi.fn()
    const host = mount({ onSubmit })
    const editor = await editorOf(host)
    editor.focus()
    expect(key(editor, 'Enter')).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(editor.querySelectorAll('p')).toHaveLength(1)
  })

  it('Send is disabled while empty and sends what is written', async () => {
    const onSubmit = vi.fn()
    const host = mount({ onSubmit, defaultValue: [] })
    const editor = await editorOf(host)
    const send = () => host.querySelector<HTMLElement>('button[aria-label=Send]')!
    expect(send()).toHaveAttribute('aria-disabled', 'true')
    type(editor, 'Nox')
    await vi.waitFor(() => expect(send()).toHaveAttribute('aria-disabled', 'false'))
    send().click()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]![0][0].children[0].text).toBe('Nox')
  })

  it('is only the compact preset: a minimal editor ignores onSubmit', async () => {
    const onSubmit = vi.fn()
    const host = mount({ onSubmit, preset: 'minimal', defaultValue: [block('Nox')] })
    const editor = await editorOf(host)
    editor.focus()
    key(editor, 'Enter')
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

describe('compact Aa toggle', () => {
  it('shows the toolbar, says so with aria-pressed, and hides it when pressed', async () => {
    const host = mount()
    await editorOf(host)
    expect(toolbarOf(host)).not.toBeNull()
    expect(aa(host)).toHaveAttribute('aria-pressed', 'true')
    aa(host).click()
    await vi.waitFor(() => expect(toolbarOf(host)).toBeNull())
    expect(aa(host)).toHaveAttribute('aria-pressed', 'false')
    aa(host).click()
    await vi.waitFor(() => expect(toolbarOf(host)).not.toBeNull())
    expect(aa(host)).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts hidden with defaultFormattingVisible={false}', async () => {
    const host = mount({ defaultFormattingVisible: false })
    await editorOf(host)
    expect(toolbarOf(host)).toBeNull()
    expect(aa(host)).toHaveAttribute('aria-pressed', 'false')
  })

  it('follows formattingVisible when the parent owns it, and reports the press', async () => {
    const onFormattingVisibleChange = vi.fn()
    const host = mount({ formattingVisible: true, onFormattingVisibleChange })
    await editorOf(host)
    aa(host).click()
    expect(onFormattingVisibleChange).toHaveBeenCalledWith(false)
    // The parent did not change the prop: the toolbar stays.
    expect(toolbarOf(host)).not.toBeNull()
    expect(aa(host)).toHaveAttribute('aria-pressed', 'true')
  })

  it('keeps the focus in the writing area when it is pressed with a pointer', async () => {
    const host = mount()
    const editor = await editorOf(host)
    editor.focus()
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    aa(host).dispatchEvent(press)
    expect(press.defaultPrevented).toBe(true)
    expect(editor).toHaveFocus()
  })
})

describe('slash menu through the editor', () => {
  it('/h2 then Enter makes a heading 2 and removes the text', async () => {
    const onChange = vi.fn()
    const host = mount({ preset: 'full', onChange })
    const editor = await editorOf(host)
    type(editor, '/h2')
    await vi.waitFor(() => expect(document.querySelector('[role=listbox]')).not.toBeNull())
    const options = [...document.querySelectorAll('[role=option]')]
    expect(options).toHaveLength(1)
    expect(options[0]!.textContent).toMatch(/^Heading 2/)
    expect(editor.getAttribute('aria-activedescendant')).toBe(options[0]!.id)

    expect(key(editor, 'Enter')).toBe(true)
    await vi.waitFor(() => expect(editor.querySelector('h2')).not.toBeNull())
    expect(editor.querySelector('h2')).toHaveTextContent('')
    const last = onChange.mock.calls.at(-1)![0]
    expect(last[0]).toMatchObject({ _type: 'block', style: 'h2' })
    expect(last[0].children.map((span: { text: string }) => span.text).join('')).toBe('')
    await vi.waitFor(() => expect(document.querySelector('[role=listbox]')).toBeNull())
  })

  it('shows the hint while the query is empty and the query as it is typed', async () => {
    const host = mount({ preset: 'full' })
    const editor = await editorOf(host)
    type(editor, '/')
    await vi.waitFor(() => expect(header()).not.toBeNull())
    expect(header()!.textContent).toBe('Type to search')
    type(editor, 'hea')
    await vi.waitFor(() => expect(header()!.textContent).toBe('hea'))
    expect([...document.querySelectorAll('[role=option]')].map((o) => o.textContent)).toHaveLength(
      3
    )
  })

  it('Escape closes the menu, and Enter after it is the plain Enter', async () => {
    const host = mount({ preset: 'full' })
    const editor = await editorOf(host)
    type(editor, '/h')
    await vi.waitFor(() => expect(document.querySelector('[role=listbox]')).not.toBeNull())
    expect(key(editor, 'Escape')).toBe(true)
    await vi.waitFor(() => expect(document.querySelector('[role=listbox]')).toBeNull())
    expect(editor).toHaveTextContent('/h')
    key(editor, 'Enter')
    expect(editor.querySelector('h1, h2, h3')).toBeNull()
  })

  it('is not there in the minimal preset', async () => {
    const host = mount({ preset: 'minimal' })
    const editor = await editorOf(host)
    type(editor, '/')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(document.querySelector('[role=listbox]')).toBeNull()
  })
})

import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PortextValue } from '../../core/types'
import { PortextEditor } from '../portext-editor.component'
import { block } from '../stories/_fixtures'

// React's StrictMode mounts, unmounts, and mounts every effect again in development. The view must
// come out of that as one editor, and an edit must reach `onChange` once.

/** The first text node of the first paragraph: a span mark wraps it, so it is not the paragraph's child. */
function textOfFirstParagraph(editor: HTMLElement) {
  const text = document
    .createTreeWalker(editor.querySelector('p')!, NodeFilter.SHOW_TEXT)
    .nextNode()
  if (!text) throw new Error('No text in the first paragraph')
  return text
}

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(<React.StrictMode>{element}</React.StrictMode>))
  return host
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
})

describe('usePortextView', () => {
  it('renders one editor under StrictMode and reports an edit once', async () => {
    const onChange = vi.fn()
    const host = mount(
      <PortextEditor
        aria-label='Letter'
        defaultValue={[block('Harry Potter')]}
        onChange={onChange}
      />
    )
    await vi.waitFor(() => expect(host.querySelectorAll('[role=textbox]')).toHaveLength(1))
    const editor = host.querySelector<HTMLElement>('[role=textbox]')!
    expect(editor).toHaveTextContent('Harry Potter')

    editor.focus()
    window.getSelection()?.collapse(textOfFirstParagraph(editor), 5)
    document.execCommand('insertText', false, '!')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(editor).toHaveTextContent('Harry! Potter')
    expect(onChange.mock.calls[0]![0][0].children[0].text).toBe('Harry! Potter')
  })

  it('does not replace the document when the parent passes back what it was given', async () => {
    let latest: unknown
    function Parent() {
      const [value, setValue] = React.useState<PortextValue>([block('Robert Langdon')])
      latest = value
      return <PortextEditor aria-label='Letter' value={value} onChange={setValue} />
    }
    const host = mount(<Parent />)
    await vi.waitFor(() => expect(host.querySelector('[role=textbox]')).not.toBeNull())
    const editor = host.querySelector<HTMLElement>('[role=textbox]')!
    editor.focus()
    window.getSelection()?.collapse(textOfFirstParagraph(editor), 6)
    document.execCommand('insertText', false, 'A')
    document.execCommand('insertText', false, 'B')
    await vi.waitFor(() => expect(editor).toHaveTextContent('RobertAB Langdon'))
    // Two edits at one cursor in order: the first did not move the caret back.
    await vi.waitFor(() => expect(JSON.stringify(latest)).toContain('RobertAB Langdon'))
  })
})

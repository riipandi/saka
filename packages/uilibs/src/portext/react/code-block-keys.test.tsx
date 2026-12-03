/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { EditorView as CodeView } from '@codemirror/view'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import type { PortextBlock, PortextValue } from '../core/types'
import { PortextEditor, type PortextEditorProps } from './portext-editor.component'
import { block } from './stories/_fixtures'

// The keys and the focus of a CodeMirror editor inside a code block, driven with real keys and
// real clicks. The same node view serves the snippet tabs, which share these keymaps.

vi.setConfig({ testTimeout: 30_000 })

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement, width?: number) {
  const host = document.createElement('div')
  if (width) host.style.width = `${width}px`
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(element))
  return host
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
})

const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'

const editor = (props: Partial<PortextEditorProps> = {}) => (
  <PortextEditor aria-label='Chapter' preset='full' {...props} />
)

const code = (text: string, key = 'codekey00001'): PortextBlock => ({
  _type: 'code',
  _key: key,
  language: 'javascript',
  code: text
})

const codeViewsIn = async (host: HTMLElement, count: number) => {
  await vi.waitFor(() => expect(host.querySelectorAll('.cm-editor')).toHaveLength(count))
  return [...host.querySelectorAll<HTMLElement>('.cm-editor')].map((element) =>
    CodeView.findFromDOM(element)!
  )
}

/** Focuses the editor with the cursor at `at` ('start' or 'end'), the way a click and an arrow would. */
const focusCode = (cm: CodeView, at: 'start' | 'end') => {
  cm.focus()
  cm.dispatch({ selection: { anchor: at === 'start' ? 0 : cm.state.doc.length } })
}

const proseMirrorOf = (host: HTMLElement) => host.querySelector<HTMLElement>('.ProseMirror')!

describe('code block keys in a read only editor', () => {
  it('Backspace in an empty code block does not remove it', async () => {
    const onChange = vi.fn()
    const host = mount(
      editor({ readOnly: true, onChange, defaultValue: [block('Sophie Neveu'), code('')] })
    )
    const [cm] = await codeViewsIn(host, 1)
    focusCode(cm!, 'start')
    await userEvent.keyboard('{Backspace}')
    await userEvent.keyboard('{Delete}')
    expect(host.querySelectorAll('.cm-editor')).toHaveLength(1)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('Mod+Enter does not add a paragraph after the code block', async () => {
    const onChange = vi.fn()
    const host = mount(editor({ readOnly: true, onChange, defaultValue: [code('let a = 1')] }))
    const [cm] = await codeViewsIn(host, 1)
    focusCode(cm!, 'end')
    await userEvent.keyboard(`{${mod}>}{Enter}{/${mod}}`)
    expect(proseMirrorOf(host).querySelectorAll('p')).toHaveLength(0)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('an editable editor still removes an empty code block on Backspace', async () => {
    const onChange = vi.fn()
    const host = mount(editor({ onChange, defaultValue: [block('Sophie Neveu'), code('')] }))
    const [cm] = await codeViewsIn(host, 1)
    focusCode(cm!, 'start')
    await userEvent.keyboard('{Backspace}')
    await vi.waitFor(() => expect(host.querySelectorAll('.cm-editor')).toHaveLength(0))
  })
})

describe('code block arrows', () => {
  it('ArrowDown on the last line of a code block lands in the next code block', async () => {
    const host = mount(
      editor({
        defaultValue: [code('let a = 1', 'codekey00001'), code('let b = 2', 'codekey00002')]
      })
    )
    const [first, second] = await codeViewsIn(host, 2)
    focusCode(first!, 'end')
    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() => expect(document.activeElement).toBe(second!.contentDOM))
    // It arrived from above: the cursor is at the start.
    expect(second!.state.selection.main.head).toBe(0)
  })

  it('ArrowUp on the first line of a code block lands in the code block above', async () => {
    const host = mount(
      editor({
        defaultValue: [code('let a = 1', 'codekey00001'), code('let b = 2', 'codekey00002')]
      })
    )
    const [first, second] = await codeViewsIn(host, 2)
    focusCode(second!, 'start')
    await userEvent.keyboard('{ArrowUp}')
    await vi.waitFor(() => expect(document.activeElement).toBe(first!.contentDOM))
    expect(first!.state.selection.main.head).toBe(first!.state.doc.length)
  })

  it('ArrowDown on a wrapped first line moves to the next row and leaves from the last row', async () => {
    const words = 'Hermione Granger read every book in the library. '.repeat(8)
    const host = mount(editor({ defaultValue: [code(words), block('Robert Langdon')] }), 240)
    const [cm] = await codeViewsIn(host, 1)
    // The line is one logical line in several rows.
    await vi.waitFor(() =>
      expect(cm!.contentDOM.getBoundingClientRect().height).toBeGreaterThan(60)
    )
    expect(cm!.state.doc.lines).toBe(1)

    focusCode(cm!, 'start')
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(cm!.contentDOM)
    expect(cm!.state.selection.main.head).toBeGreaterThan(0)

    // At the end of the text the cursor is on the last row, and the key leaves.
    focusCode(cm!, 'end')
    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() => expect(document.activeElement).toBe(proseMirrorOf(host)))
    expect(window.getSelection()?.anchorNode?.textContent).toBe('Robert Langdon')
  })
})

describe('focusing a code block', () => {
  const boldTitle: PortextValue = [
    {
      _type: 'block',
      _key: 'titlekey0001',
      style: 'h1',
      markDefs: [],
      children: [{ _type: 'span', _key: 'spankey00001', text: 'Title', marks: ['strong'] }]
    },
    code('let a = 1')
  ]

  it('moves the toolbar to the code block and leaves the focus in CodeMirror', async () => {
    const host = mount(editor({ defaultValue: boldTitle }))
    const pm = proseMirrorOf(host)
    const bold = () => host.querySelector<HTMLElement>('button[aria-label=Bold]')!
    await vi.waitFor(() => expect(pm.querySelector('h1')).not.toBeNull())
    const heading = pm.querySelector('h1')!
    pm.focus()
    const text = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT).nextNode()!
    window.getSelection()?.collapse(text, 2)
    await vi.waitFor(() => expect(bold()).toHaveAttribute('aria-pressed', 'true'))

    const [cm] = await codeViewsIn(host, 1)
    await userEvent.click(cm!.contentDOM)

    await vi.waitFor(() => expect(bold()).toHaveAttribute('aria-pressed', 'false'))
    expect(document.activeElement).toBe(cm!.contentDOM)
  })
})

describe('focusing a code block in a read only editor', () => {
  it('keeps the focus and the cursor where the click put them', async () => {
    const host = mount(
      editor({
        readOnly: true,
        defaultValue: [block('Sophie Neveu'), code('let a = 1\nlet b = 2')]
      })
    )
    const [cm] = await codeViewsIn(host, 1)
    await userEvent.click(cm!.contentDOM)
    expect(document.activeElement).toBe(cm!.contentDOM)
    await userEvent.keyboard('{ArrowDown}')
    expect(document.activeElement).toBe(cm!.contentDOM)
  })
})

describe('Mod+Enter in a code block', () => {
  it('exits to the paragraph after it in a compact editor without onSubmit', async () => {
    const host = mount(editor({ preset: 'compact', defaultValue: [code('let a = 1')] }))
    const [cm] = await codeViewsIn(host, 1)
    focusCode(cm!, 'end')
    await userEvent.keyboard(`{${mod}>}{Enter}{/${mod}}`)
    await vi.waitFor(() => expect(document.activeElement).toBe(proseMirrorOf(host)))
    expect(proseMirrorOf(host).querySelectorAll('p')).toHaveLength(1)
  })

  it('exits in the full preset even with onSubmit', async () => {
    const onSubmit = vi.fn()
    const host = mount(editor({ onSubmit, defaultValue: [code('let a = 1')] }))
    const [cm] = await codeViewsIn(host, 1)
    focusCode(cm!, 'end')
    await userEvent.keyboard(`{${mod}>}{Enter}{/${mod}}`)
    await vi.waitFor(() => expect(document.activeElement).toBe(proseMirrorOf(host)))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('sends the message in a compact editor with onSubmit', async () => {
    const onSubmit = vi.fn<(value: PortextValue) => void>()
    const host = mount(
      editor({
        preset: 'compact',
        onSubmit,
        defaultValue: [block('Open the cryptex'), code('let a = 1')]
      })
    )
    const [cm] = await codeViewsIn(host, 1)
    focusCode(cm!, 'end')
    await userEvent.keyboard(`{${mod}>}{Enter}{/${mod}}`)
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    const [sent] = onSubmit.mock.calls[0]!
    expect(sent.map((item) => item._type)).toEqual(['block', 'code'])
    // It stayed in the code block: no paragraph was added.
    expect(proseMirrorOf(host).querySelectorAll('p')).toHaveLength(1)
  })
})

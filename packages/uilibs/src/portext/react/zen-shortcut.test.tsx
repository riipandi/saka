/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { EditorView as CodeView } from '@codemirror/view'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { PortextEditor, type PortextEditorProps } from './portext-editor.component'
import { block } from './stories/_fixtures'

// The zen key is handled on the editor frame, so it works from the text and from inside a code
// block's CodeMirror editor, which keeps its own keys.

vi.setConfig({ testTimeout: 30_000 })

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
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
  document.body.style.overflow = ''
})

const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'

const editor = (props: Partial<PortextEditorProps> = {}) => (
  <PortextEditor
    aria-label='Chapter'
    preset='full'
    defaultValue={[
      block('Robert Langdon opened the cryptex.'),
      { _type: 'code', _key: 'codekey00001', language: 'javascript', code: 'let a = 1' }
    ]}
    {...props}
  />
)

const proseMirror = async (host: HTMLElement) => {
  await vi.waitFor(() => expect(host.querySelector('.ProseMirror')).not.toBeNull())
  return host.querySelector<HTMLElement>('.ProseMirror')!
}

const zenOn = (host: HTMLElement) => host.querySelector('[role="region"]') !== null

const press = (keys: string) => userEvent.keyboard(keys)
const chord = (...keys: string[]) => `{${mod}>}{Shift>}{${keys.join('}{')}}{/Shift}{/${mod}}`

describe('zen shortcut', () => {
  it('toggles zen from the text with the default key', async () => {
    const onZenChange = vi.fn()
    const host = mount(editor({ onZenChange }))
    const pm = await proseMirror(host)
    pm.focus()
    await press(chord('Enter'))
    await vi.waitFor(() => expect(zenOn(host)).toBe(true))
    expect(onZenChange).toHaveBeenLastCalledWith(true)
    await press(chord('Enter'))
    await vi.waitFor(() => expect(zenOn(host)).toBe(false))
    expect(onZenChange).toHaveBeenLastCalledWith(false)
    expect(pm.querySelector('p')!.textContent).toBe('Robert Langdon opened the cryptex.')
  })

  it('works from inside a code block', async () => {
    const host = mount(editor())
    await vi.waitFor(() => expect(host.querySelector('.cm-content')).not.toBeNull())
    CodeView.findFromDOM(host.querySelector<HTMLElement>('.cm-editor')!)!.focus()
    expect(document.activeElement).toBe(host.querySelector('.cm-content'))
    await press(chord('Enter'))
    await vi.waitFor(() => expect(zenOn(host)).toBe(true))
    expect(host.querySelector('.cm-content')!.textContent).toBe('let a = 1')
  })

  it('follows a custom key and leaves the default alone', async () => {
    const host = mount(editor({ zenShortcut: 'Mod-Shift-j' }))
    const pm = await proseMirror(host)
    pm.focus()
    await press(chord('Enter'))
    expect(zenOn(host)).toBe(false)
    await press(chord('j'))
    await vi.waitFor(() => expect(zenOn(host)).toBe(true))
  })

  it('does nothing when the key is false', async () => {
    const host = mount(editor({ zenShortcut: false }))
    const pm = await proseMirror(host)
    pm.focus()
    await press(chord('Enter'))
    expect(zenOn(host)).toBe(false)
  })

  it('does nothing without the zen feature or while disabled', async () => {
    const minimal = mount(editor({ preset: 'minimal' }))
    const pm = await proseMirror(minimal)
    pm.focus()
    await press(chord('Enter'))
    expect(zenOn(minimal)).toBe(false)

    const disabled = mount(editor({ disabled: true }))
    await proseMirror(disabled)
    disabled.querySelector<HTMLElement>('.ProseMirror')!.focus()
    await press(chord('Enter'))
    expect(zenOn(disabled)).toBe(false)
  })

  it('does not toggle on Mod+Enter or Shift+Enter alone', async () => {
    const host = mount(editor())
    const pm = await proseMirror(host)
    pm.focus()
    await press(`{${mod}>}{Enter}{/${mod}}`)
    await press('{Shift>}{Enter}{/Shift}')
    expect(zenOn(host)).toBe(false)
  })
})

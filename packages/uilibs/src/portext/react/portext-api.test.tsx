import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortextImageDialog } from './dialogs/image-dialog'
import { defaultPortextEditorLabels, defaultPortextViewerLabels, mergeLabels } from './labels'
import { PortextEditor } from './portext-editor.component'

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
})

describe('label merge', () => {
  it('keeps the default of a label set to undefined', () => {
    const labels = mergeLabels(defaultPortextViewerLabels, { copied: undefined, copyCode: 'Copy' })
    expect(labels.copied).toBe(defaultPortextViewerLabels.copied)
    expect(labels.copyCode).toBe('Copy')
  })

  it('does not change the defaults', () => {
    mergeLabels(defaultPortextEditorLabels, { bold: 'Gras' })
    expect(defaultPortextEditorLabels.bold).toBe('Bold')
  })
})

describe('default labels', () => {
  it('names the paste key of this platform and no other', () => {
    const apple = /Mac|iP(hone|[oa]d)/.test(navigator.platform)
    const { pasteDenied } = defaultPortextEditorLabels
    expect(pasteDenied).toContain(apple ? '⌘V' : 'Ctrl+V')
    expect(pasteDenied).not.toContain(apple ? 'Ctrl+V' : '⌘V')
  })
})

describe('image dialog', () => {
  it('draws the alt placeholder from the labels', async () => {
    mount(
      <PortextImageDialog
        open
        onOpenChange={() => undefined}
        labels={{
          ...defaultPortextEditorLabels,
          imageAltPlaceholder: 'Sophie Neveu at the Louvre'
        }}
        canUpload={false}
        file={null}
        onChoose={() => undefined}
        restoreFocus={() => null}
      />
    )
    await vi.waitFor(() =>
      expect(
        document.querySelector('input[placeholder="Sophie Neveu at the Louvre"]')
      ).not.toBeNull()
    )
  })
})

describe('paste as plain text key', () => {
  const clipboard = () => {
    const data = new DataTransfer()
    data.setData('text/html', '<p><strong>Langdon</strong> and <em>Neveu</em></p>')
    data.setData('text/plain', 'Langdon and Neveu')
    return data
  }
  const press = (target: HTMLElement, type: 'keydown' | 'keyup', shift: boolean) =>
    target.dispatchEvent(
      new KeyboardEvent(type, {
        key: 'V',
        bubbles: true,
        cancelable: true,
        shiftKey: shift,
        ctrlKey: true
      })
    )
  const paste = (target: HTMLElement) =>
    React.act(() => {
      const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: clipboard() })
      target.dispatchEvent(event)
    })
  const mountEditor = async () => {
    const host = mount(<PortextEditor aria-label='Chapter' preset='full' />)
    await vi.waitFor(() => expect(host.querySelector('.ProseMirror')).not.toBeNull())
    const pm = host.querySelector<HTMLElement>('.ProseMirror')!
    pm.focus()
    return pm
  }

  it('Mod+V keeps the marks of the HTML', async () => {
    const pm = await mountEditor()
    press(pm, 'keydown', false)
    paste(pm)
    press(pm, 'keyup', false)
    await vi.waitFor(() => expect(pm.querySelector('strong')).toHaveTextContent('Langdon'))
  })

  it('Mod+Shift+V pastes the text with no marks, and the next paste is rich again', async () => {
    const pm = await mountEditor()
    press(pm, 'keydown', true)
    paste(pm)
    press(pm, 'keyup', true)
    await vi.waitFor(() => expect(pm).toHaveTextContent('Langdon and Neveu'))
    expect(pm.querySelector('strong, em')).toBeNull()
    paste(pm)
    await vi.waitFor(() => expect(pm.querySelector('strong')).toHaveTextContent('Langdon'))
  })
})

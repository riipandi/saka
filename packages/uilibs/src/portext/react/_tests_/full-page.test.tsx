import { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { userEvent } from 'vitest/browser'
import { PortextEditor, type PortextEditorProps } from '../portext-editor'
import { block } from '../stories/_fixtures'

// Full page mode: the page scroll lock and its cleanup, and that switching restyles the editor in
// place. A ProseMirror view is the one thing the switch must never rebuild: it holds the
// selection, the history, and the node views.

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(element))
  return { host, root }
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
  document.body.style.overflow = ''
})

const editor = (props: Partial<PortextEditorProps> = {}) => (
  <PortextEditor
    aria-label='Chapter'
    preset='full'
    defaultValue={[block('Robert Langdon opened the cryptex.')]}
    {...props}
  />
)

const proseMirror = async (host: HTMLElement) => {
  await vi.waitFor(() => expect(host.querySelector('.ProseMirror')).not.toBeNull())
  return host.querySelector<HTMLElement>('.ProseMirror')!
}

/**
 * What stands for the ProseMirror view: its DOM node, and the view description it keeps on that
 * node (the library replaces it when it redraws the document, which a rebuilt view would do).
 */
const viewOf = (pm: HTMLElement) => Reflect.get(pm, 'pmViewDesc')

/**
 * Types `!` at the end of the first paragraph. The caret is placed through the DOM selection, which
 * ProseMirror reads back; the End key does not do it: on macOS, Firefox and WebKit leave the caret
 * where it is on End (the platform scrolls instead), and only Chromium moves it.
 */
const typeAtEnd = async (pm: HTMLElement) => {
  pm.focus()
  const range = document.createRange()
  range.selectNodeContents(pm.querySelector('p')!)
  range.collapse(false)
  window.getSelection()!.removeAllRanges()
  window.getSelection()!.addRange(range)
  await userEvent.keyboard('!')
  await vi.waitFor(() => expect(pm.textContent).toContain('cryptex.!'))
}

const locked = () => document.body.style.overflow === 'hidden'

describe('full page scroll lock', () => {
  it('locks the page while the editor covers it and gives it back', async () => {
    const { host, root } = mount(editor({ fullPage: false }))
    await proseMirror(host)
    expect(locked()).toBe(false)
    React.act(() => root.render(editor({ fullPage: true })))
    await vi.waitFor(() => expect(locked()).toBe(true))
    React.act(() => root.render(editor({ fullPage: false })))
    await vi.waitFor(() => expect(locked()).toBe(false))
  })

  it('restores the overflow the page had before', async () => {
    document.body.style.overflow = 'scroll'
    const { host, root } = mount(editor({ fullPage: true }))
    await proseMirror(host)
    expect(locked()).toBe(true)
    React.act(() => root.render(editor({ fullPage: false })))
    await vi.waitFor(() => expect(document.body.style.overflow).toBe('scroll'))
  })

  it('gives the page back when the editor unmounts while it covers it', async () => {
    const { host, root } = mount(editor({ defaultFullPage: true }))
    await proseMirror(host)
    expect(locked()).toBe(true)
    React.act(() => root.unmount())
    expect(locked()).toBe(false)
    host.remove()
    roots.pop()
  })

  it('keeps the lock until the last editor over the page leaves', async () => {
    const first = mount(editor({ defaultFullPage: true }))
    const second = mount(editor({ defaultFullPage: true }))
    await proseMirror(first.host)
    await proseMirror(second.host)
    React.act(() => first.root.unmount())
    expect(locked()).toBe(true)
    React.act(() => second.root.unmount())
    expect(locked()).toBe(false)
    for (const { host } of roots.splice(0)) host.remove()
  })

  it('does nothing without the feature, whatever the prop says', async () => {
    const { host } = mount(editor({ preset: 'minimal', fullPage: true }))
    await proseMirror(host)
    expect(locked()).toBe(false)
    expect(host.querySelector('[role="region"]')).toBeNull()
  })
})

describe('full page switch', () => {
  it('keeps the same editor view, text, and focus across the switch', async () => {
    const { host, root } = mount(editor({ fullPage: false }))
    const pm = await proseMirror(host)
    const view = viewOf(pm)
    await typeAtEnd(pm)
    const caret = window.getSelection()!
    const anchor = { node: caret.anchorNode, offset: caret.anchorOffset }

    React.act(() => root.render(editor({ fullPage: true })))
    await vi.waitFor(() => expect(host.querySelector('[role="region"]')).not.toBeNull())
    expect(host.querySelector('.ProseMirror')).toBe(pm)
    expect(viewOf(pm)).toBe(view)
    expect(document.activeElement).toBe(pm)
    expect(window.getSelection()!.anchorNode).toBe(anchor.node)
    expect(window.getSelection()!.anchorOffset).toBe(anchor.offset)

    React.act(() => root.render(editor({ fullPage: false })))
    await vi.waitFor(() => expect(host.querySelector('[role="region"]')).toBeNull())
    expect(host.querySelector('.ProseMirror')).toBe(pm)
    expect(viewOf(pm)).toBe(view)
    expect(pm.textContent).toContain('cryptex.!')
  })

  it('undo after the switch takes back what was typed before it', async () => {
    const { host, root } = mount(editor({ fullPage: false }))
    const pm = await proseMirror(host)
    await typeAtEnd(pm)
    React.act(() => root.render(editor({ fullPage: true })))
    await vi.waitFor(() => expect(host.querySelector('[role="region"]')).not.toBeNull())
    const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'
    await userEvent.keyboard(`{${mod}>}z{/${mod}}`)
    await vi.waitFor(() => expect(pm.textContent).not.toContain('cryptex.!'))
  })
})

const scrollsIntoView = (dispatch: MockInstance<EditorView['dispatch']>) =>
  dispatch.mock.calls.filter(([tr]) => tr.scrolledIntoView).length

// With the on-screen keyboard up the visual viewport is shorter than the layout viewport. The frame
// follows it, but the line being typed can still sit below the new bottom edge, so the editor asks
// ProseMirror to scroll the selection into view.
describe('full page keyboard', () => {
  class FakeViewport extends EventTarget {
    height = 800
    offsetTop = 0
  }
  const descriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')
  const useViewport = (viewport: FakeViewport) =>
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  afterEach(() => {
    vi.restoreAllMocks()
    if (descriptor) Object.defineProperty(window, 'visualViewport', descriptor)
    else Reflect.deleteProperty(window, 'visualViewport')
  })

  const resize = (viewport: FakeViewport, height: number) => {
    viewport.height = height
    React.act(() => void viewport.dispatchEvent(new Event('resize')))
  }

  const focusedEditor = async (viewport: FakeViewport) => {
    useViewport(viewport)
    // The view binds `dispatch` to itself when it is built, so the spy goes on before the editor.
    const dispatch = vi.spyOn(EditorView.prototype, 'dispatch')
    const { host } = mount(editor({ fullPage: true }))
    const pm = await proseMirror(host)
    pm.focus()
    await vi.waitFor(() => expect(document.activeElement).toBe(pm))
    dispatch.mockClear()
    return { pm, dispatch }
  }

  it('scrolls the selection into view when the keyboard shrinks the viewport', async () => {
    const viewport = new FakeViewport()
    const { dispatch } = await focusedEditor(viewport)
    resize(viewport, 400)
    expect(scrollsIntoView(dispatch)).toBe(1)
  })

  it('leaves the scroll alone when the viewport grows', async () => {
    const viewport = new FakeViewport()
    viewport.height = 400
    const { dispatch } = await focusedEditor(viewport)

    resize(viewport, 800)
    expect(scrollsIntoView(dispatch)).toBe(0)
  })

  it('leaves the scroll alone when the editor has no focus', async () => {
    const viewport = new FakeViewport()
    const { pm, dispatch } = await focusedEditor(viewport)
    pm.blur()

    resize(viewport, 400)
    expect(scrollsIntoView(dispatch)).toBe(0)
  })
})

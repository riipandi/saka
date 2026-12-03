import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortextEditor, type PortextEditorProps } from './portext-editor.component'
import { block } from './stories/_fixtures'

// Zen mode: it takes the page scroll lock full page takes, gives it back on every way out
// (leaving, unmounting), shares the count with other editors, and is the same ProseMirror view in
// both states. It never writes the full page state, so leaving lands where the editor came from.

vi.setConfig({ testTimeout: 30_000 })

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

const locked = () => document.body.style.overflow === 'hidden'
const region = (host: HTMLElement, name: string) =>
  host.querySelector(`[role="region"][aria-label="${name}"]`)

describe('zen mode scroll lock', () => {
  it('locks the page while zen is on and gives it back', async () => {
    const { host, root } = mount(editor({ zen: false }))
    await proseMirror(host)
    expect(locked()).toBe(false)
    React.act(() => root.render(editor({ zen: true })))
    await vi.waitFor(() => expect(locked()).toBe(true))
    React.act(() => root.render(editor({ zen: false })))
    await vi.waitFor(() => expect(locked()).toBe(false))
  })

  it('restores the overflow the page had before', async () => {
    document.body.style.overflow = 'scroll'
    const { host, root } = mount(editor({ zen: true }))
    await proseMirror(host)
    expect(locked()).toBe(true)
    React.act(() => root.render(editor({ zen: false })))
    await vi.waitFor(() => expect(document.body.style.overflow).toBe('scroll'))
  })

  it('gives the page back when the editor unmounts while zen is on', async () => {
    const { host, root } = mount(editor({ defaultZen: true }))
    await proseMirror(host)
    expect(locked()).toBe(true)
    React.act(() => root.unmount())
    expect(locked()).toBe(false)
    host.remove()
    roots.pop()
  })

  it('shares the lock with a full page editor: it holds until both are gone', async () => {
    const zen = mount(editor({ defaultZen: true }))
    const page = mount(editor({ defaultFullPage: true }))
    await proseMirror(zen.host)
    await proseMirror(page.host)
    React.act(() => zen.root.unmount())
    expect(locked()).toBe(true)
    React.act(() => page.root.unmount())
    expect(locked()).toBe(false)
    for (const { host } of roots.splice(0)) host.remove()
  })

  it('does nothing without the feature or while disabled, whatever the prop says', async () => {
    const minimal = mount(editor({ preset: 'minimal', zen: true }))
    await proseMirror(minimal.host)
    expect(locked()).toBe(false)
    expect(region(minimal.host, 'Zen writing')).toBeNull()
    const disabled = mount(editor({ disabled: true, zen: true }))
    await proseMirror(disabled.host)
    expect(locked()).toBe(false)
    expect(region(disabled.host, 'Zen writing')).toBeNull()
  })
})

describe('zen mode switch', () => {
  it('keeps the same editor view across the switch', async () => {
    const { host, root } = mount(editor({ zen: false }))
    const pm = await proseMirror(host)
    const view = Reflect.get(pm, 'pmViewDesc')
    React.act(() => root.render(editor({ zen: true })))
    await vi.waitFor(() => expect(region(host, 'Zen writing')).not.toBeNull())
    expect(host.querySelector('.ProseMirror')).toBe(pm)
    expect(Reflect.get(pm, 'pmViewDesc')).toBe(view)
    React.act(() => root.render(editor({ zen: false })))
    await vi.waitFor(() => expect(region(host, 'Zen writing')).toBeNull())
    expect(host.querySelector('.ProseMirror')).toBe(pm)
    expect(Reflect.get(pm, 'pmViewDesc')).toBe(view)
  })

  it('leaves for the full page state it was entered from, and writes none of its own', async () => {
    const { host, root } = mount(editor({ fullPage: true, zen: false }))
    await proseMirror(host)
    expect(region(host, 'Full page writing')).not.toBeNull()
    React.act(() => root.render(editor({ fullPage: true, zen: true })))
    await vi.waitFor(() => expect(region(host, 'Zen writing')).not.toBeNull())
    expect(region(host, 'Full page writing')).toBeNull()
    React.act(() => root.render(editor({ fullPage: true, zen: false })))
    await vi.waitFor(() => expect(region(host, 'Full page writing')).not.toBeNull())
    expect(locked()).toBe(true)
  })

  it('shows the writing view in zen and the view it was in afterwards', async () => {
    const { host, root } = mount(editor({ defaultView: 'preview' }))
    await proseMirror(host)
    await vi.waitFor(() =>
      expect(host.querySelector('[role="tab"][aria-selected="true"]')).not.toBeNull()
    )
    expect(host.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe('Preview')
    React.act(() => root.render(editor({ defaultView: 'preview', zen: true })))
    await vi.waitFor(() => expect(region(host, 'Zen writing')).not.toBeNull())
    expect(host.querySelector('.ProseMirror')?.checkVisibility()).toBe(true)
    React.act(() => root.render(editor({ defaultView: 'preview', zen: false })))
    await vi.waitFor(() =>
      expect(host.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toBe('Preview')
    )
  })
})

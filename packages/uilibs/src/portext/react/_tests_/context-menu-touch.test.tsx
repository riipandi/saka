import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortextEditor } from '../portext-editor.component'
import { block } from '../stories/_fixtures'

// The writing area's long press belongs to the platform: Base UI's own 500 ms touch timer is off
// there, so the native selection callout and the menu never open together; the browser's
// `contextmenu` event (a right click, Android's long press) still opens the menu.

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  flushSync(() =>
    root.render(
      <PortextEditor
        aria-label='Letter'
        preset='full'
        defaultValue={[block('Hermione Granger opened the book.')]}
      />
    )
  )
  return host
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    flushSync(() => root.unmount())
    host.remove()
  }
})

// A touch event with one finger down, built without the `Touch` constructor that two engines lack.
function touchStart(target: Element) {
  const { left, top } = target.getBoundingClientRect()
  const event = new Event('touchstart', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', {
    value: [{ identifier: 1, target, clientX: left + 4, clientY: top + 4 }]
  })
  target.dispatchEvent(event)
}

const menu = () => document.querySelector('[role="menu"]')

describe('the context menu on a touch screen', () => {
  it('a finger held on the text does not open the menu, and contextmenu still does', async () => {
    const host = mount()
    await vi.waitFor(() => expect(host.querySelector('[role="textbox"]')).not.toBeNull())
    const paragraph = host.querySelector('[role="textbox"] p')!
    touchStart(paragraph)
    // Base UI's long press opens at 500 ms.
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(menu()).toBeNull()

    const { left, top } = paragraph.getBoundingClientRect()
    paragraph.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        button: 2,
        clientX: left + 4,
        clientY: top + 4
      })
    )
    await vi.waitFor(() => expect(menu()).not.toBeNull())
  })
})

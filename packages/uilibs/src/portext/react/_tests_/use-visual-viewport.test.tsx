import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { useVisualViewport } from '../use-visual-viewport'

// Full page sizes to the part of the page the screen shows: with the on-screen keyboard up, the
// visual viewport is shorter than the layout viewport and may be scrolled down inside it.

const roots: Array<{ root: Root; host: HTMLElement }> = []
const descriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')

function Probe({ active }: { active: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null)
  useVisualViewport(ref, active)
  return <div ref={ref} data-probe />
}

function mount(active: boolean) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(<Probe active={active} />))
  return { root, probe: host.querySelector<HTMLElement>('[data-probe]')! }
}

class FakeViewport extends EventTarget {
  height = 400
  offsetTop = 120
}

const useViewport = (viewport: FakeViewport | undefined) =>
  Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
  if (descriptor) Object.defineProperty(window, 'visualViewport', descriptor)
  else Reflect.deleteProperty(window, 'visualViewport')
})

const read = (probe: HTMLElement) => [
  probe.style.getPropertyValue('--portext-viewport-height'),
  probe.style.getPropertyValue('--portext-viewport-top')
]

describe('useVisualViewport', () => {
  it('sets the height and the top offset, and follows a resize and a scroll', () => {
    const viewport = new FakeViewport()
    useViewport(viewport)
    const { probe } = mount(true)
    expect(read(probe)).toEqual(['400px', '120px'])

    viewport.height = 300
    React.act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(read(probe)).toEqual(['300px', '120px'])

    viewport.offsetTop = 0
    React.act(() => void viewport.dispatchEvent(new Event('scroll')))
    expect(read(probe)).toEqual(['300px', '0px'])
  })

  it('sets nothing while inactive, and takes the values off when it turns inactive', () => {
    const viewport = new FakeViewport()
    useViewport(viewport)
    const { root, probe } = mount(false)
    expect(read(probe)).toEqual(['', ''])

    React.act(() => root.render(<Probe active />))
    expect(read(probe)).toEqual(['400px', '120px'])
    React.act(() => root.render(<Probe active={false} />))
    expect(read(probe)).toEqual(['', ''])
    viewport.height = 200
    React.act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(read(probe)).toEqual(['', ''])
  })

  it('sets nothing where the browser has no visual viewport', () => {
    useViewport(undefined)
    const { probe } = mount(true)
    expect(read(probe)).toEqual(['', ''])
  })
})

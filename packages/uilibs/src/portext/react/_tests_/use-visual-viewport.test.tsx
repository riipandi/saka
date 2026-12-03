import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useVisualViewport } from '../use-visual-viewport'

// Full page sizes to the part of the page the screen shows: with the on-screen keyboard up, the
// visual viewport is shorter than the layout viewport and may be scrolled down inside it.

const roots: Array<{ root: Root; host: HTMLElement }> = []
const descriptor = Object.getOwnPropertyDescriptor(window, 'visualViewport')

function Probe({
  active,
  onResize
}: {
  active: boolean
  onResize?: (height: number, previous: number) => void
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  useVisualViewport(ref, active, undefined, onResize)
  return <div ref={ref} data-probe />
}

function mount(active: boolean, onResize?: (height: number, previous: number) => void) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(<Probe active={active} onResize={onResize} />))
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

  it('tells the callback the new and the previous height when the height changes', () => {
    const viewport = new FakeViewport()
    viewport.height = 800
    useViewport(viewport)
    const onResize = vi.fn()
    const { probe } = mount(true, onResize)
    // The first read is not a resize.
    expect(onResize).not.toHaveBeenCalled()

    viewport.height = 400
    React.act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(onResize).toHaveBeenCalledTimes(1)
    expect(onResize).toHaveBeenLastCalledWith(400, 800)
    // The callback runs after the properties are written.
    expect(read(probe)[0]).toBe('400px')

    // A scroll that leaves the height alone is not a resize.
    viewport.offsetTop = 0
    React.act(() => void viewport.dispatchEvent(new Event('scroll')))
    expect(onResize).toHaveBeenCalledTimes(1)

    viewport.height = 800
    React.act(() => void viewport.dispatchEvent(new Event('resize')))
    expect(onResize).toHaveBeenLastCalledWith(800, 400)
  })
})

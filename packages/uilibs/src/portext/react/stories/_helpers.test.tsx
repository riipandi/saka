import { afterEach, describe, expect, it } from 'vitest'
import { expectInsideFrame, partsOutsideFrame } from './_helpers'

const hosts: HTMLElement[] = []

/** A 200 px frame holding one 120 px box at `left`, optionally inside a clipping or scrolling row. */
function frameWith({ left, row }: { left: number; row?: 'auto' | 'visible' }) {
  const frame = document.createElement('div')
  frame.style.cssText = 'position:relative;width:200px;height:80px;margin:20px'
  const box = document.createElement('button')
  box.textContent = 'Hedwig'
  box.setAttribute('aria-label', 'Hedwig')
  box.style.cssText = `position:absolute;top:4px;left:${left}px;width:120px;height:28px`
  if (row) {
    const wrap = document.createElement('div')
    wrap.style.cssText = `position:relative;width:200px;height:40px;overflow-x:${row}`
    wrap.append(box)
    frame.append(wrap)
  } else {
    frame.append(box)
  }
  document.body.append(frame)
  hosts.push(frame)
  return frame
}

afterEach(() => {
  for (const host of hosts.splice(0)) host.remove()
})

describe('expectInsideFrame', () => {
  it('passes when every part is inside the frame', () => {
    expect(() => expectInsideFrame(frameWith({ left: 40 }))).not.toThrow()
  })

  it('names a part that crosses the frame edge', () => {
    const frame = frameWith({ left: 120 })
    expect(() => expectInsideFrame(frame)).toThrow(/"Hedwig".*outside the frame/)
    expect(partsOutsideFrame(frame)).toHaveLength(1)
  })

  it('names a part that crosses the inline start edge', () => {
    expect(partsOutsideFrame(frameWith({ left: -40 }))).toHaveLength(1)
  })

  it('leaves a part inside a scrolling row to that row', () => {
    expect(partsOutsideFrame(frameWith({ left: 120, row: 'auto' }))).toHaveLength(0)
    // The same row with its overflow visible is not a scroller: the part is drawn past the frame.
    expect(partsOutsideFrame(frameWith({ left: 120, row: 'visible' }))).toHaveLength(1)
  })

  it('skips a part that is not drawn', () => {
    const frame = frameWith({ left: 120 })
    frame.querySelector('button')!.style.display = 'none'
    expect(partsOutsideFrame(frame)).toHaveLength(0)
  })
})

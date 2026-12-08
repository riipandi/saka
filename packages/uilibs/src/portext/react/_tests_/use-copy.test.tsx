import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LiveStatus, useCopy } from '../copy-button'

// A polite live region announces a change of its text. A second copy inside the "Copied" window
// would set the same text, which a screen reader hears as nothing, so the hook clears the words
// first and says them again.

const roots: Array<{ root: Root; host: HTMLElement }> = []

function Probe({ seen }: { seen: string[] }) {
  const copy = useCopy({ copied: 'Copied', failed: 'Could not copy' })
  seen.push(copy.status)
  return (
    <>
      <button type='button' onClick={() => void copy.copy('lumos')}>
        copy
      </button>
      <LiveStatus status={copy.status} />
    </>
  )
}

function mount(seen: string[]) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(<Probe seen={seen} />))
  return host.querySelector('button')!
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
  vi.restoreAllMocks()
})

/** The words the live region held, in order, with repeats of one render folded together. */
const heard = (seen: string[]) => seen.filter((words, at) => words !== seen[at - 1])

describe('useCopy', () => {
  it('says "Copied" again for a second copy inside the window', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const seen: string[] = []
    const button = mount(seen)

    React.act(() => button.click())
    await vi.waitFor(() => expect(seen).toContain('Copied'))
    React.act(() => button.click())
    await vi.waitFor(() => expect(heard(seen)).toEqual(['', 'Copied', '', 'Copied']))
  })
})

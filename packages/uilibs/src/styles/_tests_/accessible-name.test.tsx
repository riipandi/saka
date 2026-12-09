import { Plus } from '@keyline-icons/react'
import { describe, expect, it } from 'vitest'
import { Button } from '../../base/button'
import { ResizableHandle } from '../../extra/resizable'

// `tsc` is the test: each `@ts-expect-error` below is itself an error when the line compiles, so
// an unnamed icon-only button or resize handle cannot come back. The elements are only built.
const cases = {
  // @ts-expect-error an icon-only button has no text to name it
  unnamedIcon: <Button icon={Plus} />,
  labelledIcon: <Button icon={Plus} aria-label='Add a spell' />,
  labelledByIcon: <Button icon={Plus} aria-labelledby='spell-heading' />,
  textIcon: <Button icon={Plus}>Add a spell</Button>,
  // A render target gets its text from the parent (`<DialogTrigger render={<Button />}>`).
  renderTarget: <Button variant='outline' />,
  // @ts-expect-error a resize handle is a separator with no text
  unnamedHandle: <ResizableHandle />,
  labelledHandle: <ResizableHandle aria-label='Resize the common room' />,
  labelledByHandle: <ResizableHandle aria-labelledby='room-heading' />
}

describe('accessible names', () => {
  it('require a name for an icon-only Button and a ResizableHandle, by type', () => {
    expect(Object.keys(cases)).toHaveLength(8)
  })
})

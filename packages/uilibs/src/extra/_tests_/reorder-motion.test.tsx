import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  Kanban,
  KanbanBoard,
  KanbanColumn,
  KanbanColumnContent,
  KanbanItem,
  KanbanOverlay
} from '../kanban'
import { Sortable, SortableItem, SortableOverlay } from '../sortable'

// dnd-kit slides the other items with an inline `transition` and runs the drop as a script
// animation: a stylesheet rule cannot reach either, so the components read the media query. A play
// cannot emulate it, and `useMediaQuery` caches the list it first gets, so one list stands in for
// the query here and its answer is set before each mount (the hook reads `matches` on every render).

const query = '(prefers-reduced-motion: reduce)'
const reader = { reducesMotion: false }
const reduce = {
  get matches() {
    return reader.reducesMotion
  },
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false
} satisfies MediaQueryList
const matchMedia = window.matchMedia.bind(window)
const roots: Array<{ root: Root; host: HTMLElement }> = []

beforeAll(() => {
  window.matchMedia = (text) => (text === query ? reduce : matchMedia(text))
})

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
  vi.restoreAllMocks()
})

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(element))
  return host
}

function Spells() {
  const [value, setValue] = React.useState(['Lumos', 'Nox', 'Accio'])
  return (
    <Sortable value={value} onValueChange={setValue} getItemValue={(spell) => spell}>
      {value.map((spell) => (
        <SortableItem key={spell} value={spell}>
          {spell}
        </SortableItem>
      ))}
      <SortableOverlay>Lifted</SortableOverlay>
    </Sortable>
  )
}

function Houses() {
  const [value, setValue] = React.useState<Record<string, string[]>>({
    todo: ['Lumos', 'Nox', 'Accio'],
    done: ['Alohomora']
  })
  return (
    <Kanban value={value} onValueChange={setValue} getItemValue={(spell) => spell}>
      <KanbanBoard>
        {Object.entries(value).map(([id, spells]) => (
          <KanbanColumn key={id} value={id}>
            <KanbanColumnContent value={id}>
              {spells.map((spell) => (
                <KanbanItem key={spell} value={spell}>
                  {spell}
                </KanbanItem>
              ))}
            </KanbanColumnContent>
          </KanbanColumn>
        ))}
      </KanbanBoard>
      <KanbanOverlay>Lifted</KanbanOverlay>
    </Kanban>
  )
}

/** Drags the first item past the second with the mouse and drops it; returns the slide of the item it passed. */
async function dragFirstItemDown(host: HTMLElement, slot: string) {
  const animate = vi.spyOn(Element.prototype, 'animate')
  const items = () => Array.from(host.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`))
  await vi.waitFor(() => expect(items().length).toBeGreaterThan(1))
  const [first, passed] = items()
  const start = first!.getBoundingClientRect()
  const x = start.left + start.width / 2
  const y = start.top + start.height / 2
  const mouse = (type: string, target: EventTarget, dy: number) =>
    target.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x + 12, clientY: y + dy })
    )
  // The mouse, not the keyboard: a key moves the overlay onto its target, and dnd-kit skips the drop
  // animation once it rests there, so the count would depend on how late the drop comes. A mouse
  // drop beside the target always has a way left to go.
  mouse('mousedown', first!, 0)
  mouse('mousemove', document, 12)
  await vi.waitFor(() => {
    mouse('mousemove', document, passed!.getBoundingClientRect().height + 4)
    expect(passed!.style.transform).not.toBe('')
  })
  const slide = passed!.style.transition
  mouse('mouseup', document, start.height + 4)
  // The drop animation is a script animation that starts after dnd-kit measures the dropped node:
  // leave room for it before counting, so the absence of one means something.
  await new Promise((resolve) => setTimeout(resolve, 400))
  return { slide, drops: animate.mock.calls.length }
}

describe.each([
  ['Sortable', Spells, 'sortable-item'],
  ['Kanban', Houses, 'kanban-item']
] as const)('%s', (_name, Board, slot) => {
  it('slides the other items and animates the drop by default', async () => {
    reader.reducesMotion = false
    const { slide, drops } = await dragFirstItemDown(mount(<Board />), slot)
    expect(slide).toContain('transform')
    expect(drops).toBeGreaterThan(0)
  })

  it('does neither when the reader asks for reduced motion', async () => {
    reader.reducesMotion = true
    const { slide, drops } = await dragFirstItemDown(mount(<Board />), slot)
    expect(slide).toBe('')
    expect(drops).toBe(0)
  })
})

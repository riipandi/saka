import { afterEach, describe, expect, it } from 'vitest'
import {
  createEditor,
  cursorAtEndOf,
  destroyEditors,
  paragraph,
  press,
  select,
  shape,
  type,
  undoSteps
} from '../test-editor'

afterEach(destroyEditors)

const item = (text: string, level: number, listItem: 'bullet' | 'number' | 'task' = 'bullet') =>
  paragraph(text, { listItem, level, ...(listItem === 'task' ? { checked: false } : null) })

describe('portext flat lists: Tab and Shift-Tab', () => {
  it('Tab on a level 1 item makes it level 2', () => {
    const view = createEditor({ value: [item('Godric Gryffindor', 1)] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'Tab')).toBe(true)
    expect(shape(view)).toEqual(['bullet2:Godric Gryffindor'])
  })

  it('Tab stops at level 8, and Shift-Tab takes one level out', () => {
    const view = createEditor({ value: [item('Sword', 8)] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'Tab')).toBe(false)
    expect(shape(view)).toEqual(['bullet8:Sword'])
    press(view, 'Tab', { shift: true })
    expect(shape(view)).toEqual(['bullet7:Sword'])
  })

  it('Shift-Tab on a level 1 item leaves the list', () => {
    const view = createEditor({ value: [item('Cup', 1, 'task')] })
    cursorAtEndOf(view, 0)
    press(view, 'Tab', { shift: true })
    expect(shape(view)).toEqual(['normal:Cup'])
  })

  it('indents every selected item, and leaves a paragraph in the selection alone', () => {
    const view = createEditor({
      value: [item('Ron', 1), paragraph('Between'), item('Hermione', 2)]
    })
    select(view, 1, view.state.doc.content.size - 1)
    press(view, 'Tab')
    expect(shape(view)).toEqual(['bullet2:Ron', 'normal:Between', 'bullet3:Hermione'])
  })

  it('Tab outside a list changes nothing and is left to the browser', () => {
    const view = createEditor({ value: [paragraph('Hogwarts')] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'Tab')).toBe(false)
    expect(shape(view)).toEqual(['normal:Hogwarts'])
  })
})

describe('portext flat lists: Enter', () => {
  it('on an empty level 2 item makes it level 1, then a paragraph', () => {
    const view = createEditor({ value: [item('Founders', 1), item('', 2)] })
    cursorAtEndOf(view, 1)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['bullet1:Founders', 'bullet1:'])
    press(view, 'Enter')
    expect(shape(view)).toEqual(['bullet1:Founders', 'normal:'])
  })

  it('in the middle of an item splits it, and the new item keeps the level and kind', () => {
    const view = createEditor({ value: [item('HarryPotter', 3, 'number')] })
    select(view, 1 + 'Harry'.length)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['number3:Harry', 'number3:Potter'])
  })

  it('at the end of a checked task makes an unchecked task', () => {
    const view = createEditor({
      value: [paragraph('Nagini', { listItem: 'task', level: 1, checked: true })]
    })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['task1[x]:Nagini', 'task1[ ]:'])
  })

  it('at the start of an item opens an empty item above and keeps the text in its block', () => {
    const key = 'aaaaaaaaaaaa'
    const view = createEditor({
      value: [paragraph('Elder Wand', { listItem: 'bullet', level: 1 }, key)]
    })
    select(view, 1)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['bullet1:', 'bullet1:Elder Wand'])
    expect(view.state.doc.child(1).attrs.key).toBe(key)
  })

  it('outside a list falls back to the base Enter', () => {
    const view = createEditor({ value: [paragraph('Langdon')] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['normal:Langdon', 'normal:'])
  })

  it('on an empty heading makes a paragraph', () => {
    const view = createEditor({ value: [paragraph('', { style: 'h2' })] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['normal:'])
  })
})

describe('portext flat lists: Backspace', () => {
  it('at the start of a level 2 item makes it level 1, then a paragraph', () => {
    const view = createEditor({ value: [item('Sword', 2)] })
    select(view, 1)
    press(view, 'Backspace')
    expect(shape(view)).toEqual(['bullet1:Sword'])
    press(view, 'Backspace')
    expect(shape(view)).toEqual(['normal:Sword'])
  })

  it('in the middle of an item is left to the browser: the level stays', () => {
    const view = createEditor({ value: [item('Sword', 2)] })
    select(view, 3)
    expect(press(view, 'Backspace')).toBe(false)
    expect(shape(view)).toEqual(['bullet2:Sword'])
  })

  it('on a selection deletes it instead of changing the level', () => {
    const view = createEditor({ value: [item('Sword', 2)] })
    select(view, 1, 3)
    expect(press(view, 'Backspace')).toBe(true)
    expect(shape(view)).toEqual(['bullet2:ord'])
  })
})

describe('portext flat lists: toggle and task', () => {
  it('Mod-Shift-8 makes bullets, and again turns them back to paragraphs', () => {
    const view = createEditor({ value: [paragraph('Ron'), paragraph('Hermione')] })
    select(view, 1, view.state.doc.content.size - 1)
    press(view, '8', { mod: true, shift: true })
    expect(shape(view)).toEqual(['bullet1:Ron', 'bullet1:Hermione'])
    press(view, '8', { mod: true, shift: true })
    expect(shape(view)).toEqual(['normal:Ron', 'normal:Hermione'])
  })

  it('switching kind keeps the level, and a heading becomes a normal item', () => {
    const view = createEditor({ value: [item('Cup', 3), paragraph('Title', { style: 'h1' })] })
    select(view, 1, view.state.doc.content.size - 1)
    press(view, '7', { mod: true, shift: true })
    expect(shape(view)).toEqual(['number3:Cup', 'number1:Title'])
  })

  it('Mod-Shift-9 makes tasks only where taskLists is on', () => {
    const on = createEditor({ value: [paragraph('Horcrux')] })
    cursorAtEndOf(on, 0)
    press(on, '9', { mod: true, shift: true })
    expect(shape(on)).toEqual(['task1[ ]:Horcrux'])
    const off = createEditor({ value: [paragraph('Horcrux')], features: { taskLists: false } })
    cursorAtEndOf(off, 0)
    press(off, '9', { mod: true, shift: true })
    expect(shape(off)).toEqual(['normal:Horcrux'])
  })

  it('a list change is one undo step', () => {
    const view = createEditor({ value: [item('Cup', 1)] })
    cursorAtEndOf(view, 0)
    const before = undoSteps(view)
    press(view, 'Tab')
    expect(undoSteps(view)).toBe(before + 1)
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['bullet1:Cup'])
    expect(undoSteps(view)).toBe(before)
  })
})

const numbers = (view: ReturnType<typeof createEditor>) =>
  [...view.dom.querySelectorAll('[data-list-item="number"]')].map((el) =>
    el.getAttribute('data-number')
  )

describe('portext flat lists: numbering', () => {
  it('counts each level apart and restarts a deeper level after a shallower item', () => {
    const view = createEditor({
      value: [
        item('a', 1, 'number'),
        item('b', 2, 'number'),
        item('c', 2, 'number'),
        item('d', 1, 'number'),
        item('e', 2, 'number'),
        paragraph('break'),
        item('f', 1, 'number')
      ]
    })
    expect(numbers(view)).toEqual(['1', '1', '2', '2', '1', '1'])
  })

  it('a bullet at the same level ends the run, a deeper bullet does not', () => {
    const view = createEditor({
      value: [
        item('a', 1, 'number'),
        item('x', 2, 'bullet'),
        item('b', 1, 'number'),
        item('y', 1, 'bullet'),
        item('c', 1, 'number')
      ]
    })
    expect(numbers(view)).toEqual(['1', '2', '1'])
  })

  it('renumbers after an edit', () => {
    const view = createEditor({ value: [item('a', 1, 'number'), item('b', 1, 'number')] })
    cursorAtEndOf(view, 1)
    press(view, 'Enter')
    type(view, 'c')
    expect(numbers(view)).toEqual(['1', '2', '3'])
  })
})

/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { NodeSelection } from 'prosemirror-state'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createEditor,
  cursorAtEndOf,
  destroyEditors,
  paragraph,
  press,
  select,
  shape,
  textMarks,
  type
} from './test-editor'

afterEach(destroyEditors)

const bullet = (text: string, level = 1) => paragraph(text, { listItem: 'bullet', level })

describe('portext compact keymap (D19)', () => {
  it('Enter in a paragraph calls submit once, and adds no line', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [paragraph('Lumos')] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'Enter')).toBe(true)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(shape(view)).toEqual(['normal:Lumos'])
  })

  it('hands the state to submit, so the host can read the document', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [paragraph('Nox')] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(onSubmit.mock.calls[0]![0].doc.textContent).toBe('Nox')
  })

  it('Enter in a list item makes a new item and does not call submit', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [bullet('Sword')] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(shape(view)).toEqual(['bullet1:Sword', 'bullet1:'])
  })

  it('Mod+Enter in a list item calls submit', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [bullet('Sword')] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'Enter', { mod: true })).toBe(true)
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(shape(view)).toEqual(['bullet1:Sword'])
  })

  it('Mod+Enter in a paragraph calls submit too', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [paragraph('Accio')] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter', { mod: true })
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('Enter with an empty document does not submit and adds no line', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit })
    expect(press(view, 'Enter')).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(shape(view)).toEqual(['normal:'])
  })

  it('Enter in a document of whitespace does not submit', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [paragraph('   ')] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('Shift+Enter inserts a line break and does not submit', () => {
    const onSubmit = vi.fn()
    const view = createEditor({ preset: 'compact', onSubmit, value: [paragraph('Harry')] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'Enter', { shift: true })).toBe(true)
    type(view, 'Ron')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(shape(view)).toEqual(['normal:Harry\nRon'])
    expect(view.state.doc.child(0).childCount).toBe(3)
  })

  it('Shift+Enter keeps the marks of the cursor on the line break', () => {
    const view = createEditor({ preset: 'compact', onSubmit: vi.fn(), value: [paragraph('Harry')] })
    cursorAtEndOf(view, 0)
    press(view, 'b', { mod: true })
    press(view, 'Enter', { shift: true })
    type(view, 'Ron')
    expect(textMarks(view)).toEqual([
      ['Harry', []],
      ['Ron', ['strong']]
    ])
  })

  it('Enter in a selected code block opens a paragraph and does not submit', () => {
    const onSubmit = vi.fn()
    const view = createEditor({
      preset: 'compact',
      onSubmit,
      value: [{ _type: 'code', _key: 'cccccccccccc', language: 'rust', code: 'fn main() {}' }]
    })
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    expect(press(view, 'Enter')).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(shape(view)[0]).toBe('code(rust):fn main() {}')
    expect(shape(view).length).toBeGreaterThan(1)
  })

  it('Enter without an onSubmit is the plain Enter', () => {
    const view = createEditor({ preset: 'compact', value: [paragraph('Langdon')] })
    cursorAtEndOf(view, 0)
    press(view, 'Enter')
    expect(shape(view)).toEqual(['normal:Langdon', 'normal:'])
  })
})

describe('portext minimal and full keymaps', () => {
  for (const preset of ['minimal', 'full'] as const) {
    it(`${preset}: Enter is a new block and never submits`, () => {
      const onSubmit = vi.fn()
      const view = createEditor({ preset, onSubmit, value: [paragraph('Sophie')] })
      cursorAtEndOf(view, 0)
      press(view, 'Enter')
      expect(onSubmit).not.toHaveBeenCalled()
      expect(shape(view)).toEqual(['normal:Sophie', 'normal:'])
    })

    it(`${preset}: Shift+Enter is a line break`, () => {
      const view = createEditor({ preset, value: [paragraph('Sophie')] })
      cursorAtEndOf(view, 0)
      press(view, 'Enter', { shift: true })
      expect(view.state.doc.child(0).childCount).toBe(2)
    })
  }
})

const marked = (key: string, options: { shift?: boolean } = {}) => {
  const view = createEditor({ value: [paragraph('Teabing')] })
  select(view, 1, 8)
  expect(press(view, key, { mod: true, ...options })).toBe(true)
  return textMarks(view)
}

describe('portext shortcuts', () => {
  it('Mod-B, Mod-I, Mod-U, Mod-E, and Mod-Shift-X toggle their marks', () => {
    expect(marked('b')).toEqual([['Teabing', ['strong']]])
    expect(marked('i')).toEqual([['Teabing', ['em']]])
    expect(marked('u')).toEqual([['Teabing', ['underline']]])
    expect(marked('e')).toEqual([['Teabing', ['code']]])
    expect(marked('x', { shift: true })).toEqual([['Teabing', ['strike_through']]])
  })

  it('Mod-B twice turns bold off', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    press(view, 'b', { mod: true })
    press(view, 'b', { mod: true })
    expect(textMarks(view)).toEqual([['Teabing', []]])
  })

  it('Mod-Alt-1 to 6 set the heading, and again turn it back to normal', () => {
    for (const level of [1, 2, 3, 4, 5, 6]) {
      const view = createEditor({ value: [paragraph('Chapter')] })
      cursorAtEndOf(view, 0)
      press(view, String(level), { mod: true, alt: true })
      expect(shape(view)).toEqual([`h${level}:Chapter`])
      press(view, String(level), { mod: true, alt: true })
      expect(shape(view)).toEqual(['normal:Chapter'])
    }
  })

  it('Mod-K asks the host for its link editor, and does nothing without one', () => {
    const onLink = vi.fn()
    const view = createEditor({ onLink, value: [paragraph('Teabing')] })
    cursorAtEndOf(view, 0)
    expect(press(view, 'k', { mod: true })).toBe(true)
    expect(onLink).toHaveBeenCalledTimes(1)
    const bare = createEditor({ value: [paragraph('Teabing')] })
    cursorAtEndOf(bare, 0)
    expect(press(bare, 'k', { mod: true })).toBe(false)
  })

  it('Mod-Z undoes and Mod-Shift-Z redoes', () => {
    const view = createEditor({ value: [paragraph('Sophie')] })
    cursorAtEndOf(view, 0)
    press(view, 'b', { mod: true })
    type(view, 'X')
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:Sophie'])
    press(view, 'z', { mod: true, shift: true })
    expect(shape(view)).toEqual(['normal:SophieX'])
  })
})

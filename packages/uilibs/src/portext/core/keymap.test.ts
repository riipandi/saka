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

const three = () => [paragraph('Dumbledore'), paragraph('Hagrid'), paragraph('Snape')]

describe('portext block moving (Alt+Shift+Arrow)', () => {
  const alt = { alt: true, shift: true }

  it('Alt+Shift+ArrowDown moves the block down and the cursor goes with it', () => {
    const view = createEditor({ value: three() })
    cursorAtEndOf(view, 1)
    expect(press(view, 'ArrowDown', alt)).toBe(true)
    expect(shape(view)).toEqual(['normal:Dumbledore', 'normal:Snape', 'normal:Hagrid'])
    expect(view.state.selection.$from.parent.textContent).toBe('Hagrid')
    // Two blocks of 12 and 7 before it, its own opening token, then its text.
    expect(view.state.selection.from).toBe(12 + 7 + 1 + 'Hagrid'.length)
  })

  it('Alt+Shift+ArrowUp moves it up, and a second press goes on to the top', () => {
    const view = createEditor({ value: three() })
    cursorAtEndOf(view, 2)
    press(view, 'ArrowUp', alt)
    press(view, 'ArrowUp', alt)
    expect(shape(view)).toEqual(['normal:Snape', 'normal:Dumbledore', 'normal:Hagrid'])
    expect(press(view, 'ArrowUp', alt)).toBe(false)
    expect(shape(view)).toEqual(['normal:Snape', 'normal:Dumbledore', 'normal:Hagrid'])
  })

  it('does nothing past the last block', () => {
    const view = createEditor({ value: three() })
    cursorAtEndOf(view, 2)
    expect(press(view, 'ArrowDown', alt)).toBe(false)
    expect(shape(view)).toEqual(['normal:Dumbledore', 'normal:Hagrid', 'normal:Snape'])
  })

  it('moves every block a selection spans, in their order', () => {
    const view = createEditor({ value: three() })
    // From inside the first block to inside the second.
    select(view, 3, 'Dumbledore'.length + 5)
    press(view, 'ArrowDown', alt)
    expect(shape(view)).toEqual(['normal:Snape', 'normal:Dumbledore', 'normal:Hagrid'])
    expect(view.state.selection.from).toBe('Snape'.length + 2 + 3)
  })

  it('moves a list item as one block with its level', () => {
    const view = createEditor({
      value: [
        paragraph('Wand', { listItem: 'bullet', level: 2 }),
        paragraph('Cauldron', { listItem: 'bullet', level: 1 })
      ]
    })
    cursorAtEndOf(view, 0)
    press(view, 'ArrowDown', alt)
    expect(shape(view)).toEqual(['bullet1:Cauldron', 'bullet2:Wand'])
  })

  it('moves a code block that is the selection, and it stays selected', () => {
    const view = createEditor({
      value: [
        paragraph('Before'),
        { _type: 'code', _key: 'cccccccccccc', language: 'rust', code: 'fn main() {}' }
      ]
    })
    const codeAt = 'Before'.length + 2
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, codeAt)))
    press(view, 'ArrowUp', alt)
    expect(shape(view)).toEqual(['code(rust):fn main() {}', 'normal:Before'])
    expect(view.state.selection).toBeInstanceOf(NodeSelection)
    expect(view.state.selection.from).toBe(0)
  })

  it('moves a whole table when the cursor is in one of its cells', () => {
    const view = createEditor({
      value: [
        {
          _type: 'table',
          _key: 'tttttttttttt',
          headerRows: 1,
          alignment: [null],
          rows: [
            {
              _type: 'row',
              _key: 'rrrrrrrrrrrr',
              cells: [{ _type: 'cell', _key: 'dddddddddddd', value: [paragraph('Owl')] }]
            }
          ]
        },
        paragraph('After')
      ]
    })
    let owl = 0
    view.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === 'Owl') owl = pos
    })
    select(view, owl)
    // The selection is inside the table (document, table, row, cell, block), not on it.
    expect(view.state.selection.$from.node(1).type.name).toBe('table')
    expect(view.state.selection.$from.depth).toBeGreaterThan(1)
    press(view, 'ArrowDown', alt)
    // A table that ends the document is followed by an empty paragraph (D21).
    expect(shape(view)).toEqual(['normal:After', 'table', 'normal:'])
  })

  it('one undo puts the block back', () => {
    const view = createEditor({ value: three() })
    cursorAtEndOf(view, 0)
    press(view, 'ArrowDown', alt)
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:Dumbledore', 'normal:Hagrid', 'normal:Snape'])
  })

  it('is bound with the drag handle only', () => {
    const view = createEditor({ preset: 'minimal', value: three() })
    cursorAtEndOf(view, 1)
    expect(press(view, 'ArrowDown', alt)).toBe(false)
    expect(shape(view)).toEqual(['normal:Dumbledore', 'normal:Hagrid', 'normal:Snape'])
    const off = createEditor({ preset: 'full', features: { dragHandle: false }, value: three() })
    cursorAtEndOf(off, 1)
    expect(press(off, 'ArrowDown', alt)).toBe(false)
  })
})

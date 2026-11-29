/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { afterEach, describe, expect, it } from 'vitest'
import { docToPt, ptToDoc } from './convert'
import { dismissSlash, slashKey } from './plugins/slash'
import { computeStats, getStats } from './plugins/stats'
import {
  createEditor,
  cursorAtEndOf,
  destroyEditors,
  paragraph,
  press,
  select,
  shape,
  textBlocksOf,
  type,
  undoSteps,
  valueOf
} from './test-editor'
import type { PortextTextBlock } from './types'

afterEach(destroyEditors)

const hex12 = /^[0-9a-f]{12}$/

const statsOf = (text: string) => computeStats(ptToDoc([paragraph(text)]))

describe('portext stats', () => {
  it('counts 6 words in "Harry Potter and the Philosopher\'s Stone"', () => {
    expect(statsOf("Harry Potter and the Philosopher's Stone").words).toBe(6)
  })

  it('counts characters with the spaces, and reads one minute for a short text', () => {
    const stats = statsOf('Harry Potter')
    expect(stats.characters).toBe(12)
    expect(stats.words).toBe(2)
    expect(stats.readingTimeMinutes).toBe(1)
  })

  it('reads no time for no words, and 200 words a minute above one', () => {
    expect(statsOf('').readingTimeMinutes).toBe(0)
    expect(statsOf('   ').words).toBe(0)
    expect(statsOf(Array.from({ length: 200 }, () => 'owl').join(' ')).readingTimeMinutes).toBe(1)
    expect(statsOf(Array.from({ length: 201 }, () => 'owl').join(' ')).readingTimeMinutes).toBe(2)
    expect(statsOf(Array.from({ length: 450 }, () => 'owl').join(' ')).readingTimeMinutes).toBe(3)
  })

  it('counts each CJK character as a word', () => {
    expect(statsOf('哈利波特').words).toBe(4)
    expect(statsOf('ハリー・ポッター').words).toBeGreaterThanOrEqual(2)
    expect(statsOf('Harry 哈利 Potter').words).toBe(4)
  })

  it('counts an emoji as one character, and a line break as a space between words', () => {
    expect(statsOf('👨‍👩‍👧').characters).toBe(1)
    const doc = ptToDoc([paragraph('Harry\nRon')])
    expect(computeStats(doc).words).toBe(2)
  })

  it('counts the text of every block, a callout child, and a code block', () => {
    const stats = computeStats(
      ptToDoc([
        paragraph('Robert Langdon'),
        {
          _type: 'callout',
          _key: 'aaaaaaaaaaaa',
          tone: 'note',
          content: [paragraph('Sophie Neveu')]
        },
        { _type: 'code', _key: 'bbbbbbbbbbbb', code: 'cryptex' }
      ])
    )
    expect(stats.words).toBe(5)
  })

  it('follows the document as it is edited', () => {
    const view = createEditor({ preset: 'full', value: [paragraph('Harry')] })
    expect(getStats(view.state).words).toBe(1)
    cursorAtEndOf(view, 0)
    type(view, ' Potter')
    expect(getStats(view.state).words).toBe(2)
  })
})

const state = (view: ReturnType<typeof createEditor>) => slashKey.getState(view.state)!

describe('portext slash state', () => {
  it('opens on a / at the start of a block, with the range and an empty query', () => {
    const view = createEditor()
    type(view, '/')
    expect(state(view)).toMatchObject({ active: true, from: 1, to: 2, query: '' })
  })

  it('reads the query as it is typed', () => {
    const view = createEditor()
    type(view, '/h2')
    expect(state(view)).toMatchObject({ active: true, from: 1, to: 4, query: 'h2' })
  })

  it('opens after a space, not in the middle of a word or a path', () => {
    const view = createEditor()
    type(view, 'Harry /')
    expect(state(view)).toMatchObject({ active: true, from: 7, query: '' })
    const word = createEditor()
    type(word, 'and/or')
    expect(state(word).active).toBe(false)
    const url = createEditor()
    type(url, 'see /a/b')
    expect(state(url).active).toBe(false)
  })

  it('closes when the query would hold a space, or the cursor leaves it', () => {
    const view = createEditor()
    type(view, '/he')
    type(view, ' ')
    expect(state(view).active).toBe(false)
    const moved = createEditor({ value: [paragraph('Hermione')] })
    cursorAtEndOf(moved, 0)
    type(moved, ' /x')
    select(moved, 1)
    expect(state(moved).active).toBe(false)
  })

  it('does not open inside inline code or a code block selection', () => {
    const view = createEditor()
    press(view, 'e', { mod: true })
    type(view, '/')
    expect(state(view).active).toBe(false)
  })

  it('Escape dismisses through meta, and the same / stays closed while typing on', () => {
    const view = createEditor()
    type(view, '/he')
    expect(press(view, 'Escape')).toBe(true)
    expect(state(view).active).toBe(false)
    type(view, 'l')
    expect(state(view).active).toBe(false)
    expect(state(view).dismissedFrom).toBe(1)
  })

  it('a new / opens the menu again after a dismissal', () => {
    const view = createEditor()
    type(view, '/he')
    press(view, 'Escape')
    type(view, ' /')
    expect(state(view)).toMatchObject({ active: true, query: '' })
  })

  it('Escape with no menu open is not handled', () => {
    const view = createEditor()
    expect(press(view, 'Escape')).toBe(false)
  })

  it('dismissSlash is a command: a dry run changes nothing', () => {
    const view = createEditor()
    type(view, '/')
    expect(dismissSlash(view.state)).toBe(true)
    expect(state(view).active).toBe(true)
  })

  it('is not installed without the slashMenu feature', () => {
    const view = createEditor({ preset: 'minimal' })
    type(view, '/')
    expect(slashKey.getState(view.state)).toBeUndefined()
  })
})

const keysOf = (view: ReturnType<typeof createEditor>) => {
  const keys: unknown[] = []
  view.state.doc.forEach((node) => keys.push(node.attrs.key))
  return keys
}

describe('portext key stamping', () => {
  it('gives a block typed into an empty editor a key, once typed', () => {
    const view = createEditor()
    expect(keysOf(view)).toEqual([null])
    type(view, 'Harry')
    expect(String(keysOf(view)[0])).toMatch(hex12)
  })

  it('gives a split a unique key on the second half, and the first half keeps its own', () => {
    const key = 'aaaaaaaaaaaa'
    const view = createEditor({ value: [paragraph('HarryPotter', {}, key)] })
    select(view, 1 + 'Harry'.length)
    press(view, 'Enter')
    const keys = keysOf(view)
    expect(keys[0]).toBe(key)
    expect(String(keys[1])).toMatch(hex12)
    expect(keys[1]).not.toBe(key)
  })

  it('docToPt is stable across two calls on an edited doc', () => {
    const view = createEditor({ value: [paragraph('HarryPotter'), paragraph('Ron')] })
    select(view, 1 + 'Harry'.length)
    press(view, 'Enter')
    type(view, 'x')
    const first = valueOf(view)
    const second = docToPt(view.state.doc)
    expect(second).toStrictEqual(first)
    const keys = first.map((block) => block._key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('docToPt is stable after typing into an empty editor, and for the empty span of a block', () => {
    const view = createEditor()
    type(view, 'a')
    press(view, 'Enter')
    expect(docToPt(view.state.doc)).toStrictEqual(docToPt(view.state.doc))
  })

  it('re-keys a block pasted twice, and leaves the original its key', () => {
    const view = createEditor({ value: [paragraph('Neveu', {}, 'aaaaaaaaaaaa')] })
    const [block] = view.state.doc.content.content
    view.dispatch(view.state.tr.insert(view.state.doc.content.size, block!))
    view.dispatch(view.state.tr.insert(view.state.doc.content.size, block!))
    const keys = keysOf(view)
    expect(keys[0]).toBe('aaaaaaaaaaaa')
    expect(new Set(keys).size).toBe(3)
    expect(keys.every((key) => typeof key === 'string' && hex12.test(key))).toBe(true)
  })

  it('keys the children of a callout, unique among themselves', () => {
    const view = createEditor({
      value: [
        {
          _type: 'callout',
          _key: 'cccccccccccc',
          tone: 'tip',
          content: [paragraph('Langdon', {}, 'aaaaaaaaaaaa')]
        }
      ]
    })
    select(view, 3 + 'Lang'.length)
    press(view, 'Enter')
    const callout = view.state.doc.child(0)
    const keys: unknown[] = []
    callout.forEach((child) => keys.push(child.attrs.key))
    expect(keys[0]).toBe('aaaaaaaaaaaa')
    expect(String(keys[1])).toMatch(hex12)
    expect(new Set(keys).size).toBe(2)
  })

  it('keeps one span key per run: bold on the middle of a span gives the later runs fresh keys', () => {
    const block: PortextTextBlock = {
      ...paragraph('', {}, 'aaaaaaaaaaaa'),
      children: [{ _type: 'span', _key: 'ssssssssssss', text: 'Voldemort', marks: [] }]
    }
    const view = createEditor({ value: [block] })
    select(view, 4, 6)
    press(view, 'b', { mod: true })
    const [out] = textBlocksOf(view)
    const spans = out!.children
    expect(spans.map((span) => span.text)).toEqual(['Vol', 'de', 'mort'])
    expect(spans[0]!._key).toBe('ssssssssssss')
    expect(new Set(spans.map((span) => span._key)).size).toBe(3)
    expect(valueOf(view)).toStrictEqual([out])
  })

  it('stamps a key on every span of a block that comes from parsed DOM, with no span mark', () => {
    const view = createEditor({ value: [paragraph('Hogwarts', {}, 'aaaaaaaaaaaa')] })
    const plain = view.state.schema.text('Gryffindor')
    view.dispatch(
      view.state.tr.insert(
        view.state.doc.content.size,
        view.state.schema.nodes.textblock!.create(null, plain)
      )
    )
    const [, second] = textBlocksOf(view)
    expect(second!._key).toMatch(hex12)
    expect(second!.children[0]!._key).toMatch(hex12)
    expect(docToPt(view.state.doc)).toStrictEqual(valueOf(view))
  })

  it('does not stamp what did not change: a keyed doc stays as it was', () => {
    const view = createEditor({
      value: [paragraph('Harry', {}, 'aaaaaaaaaaaa'), paragraph('Ron', {}, 'bbbbbbbbbbbb')]
    })
    cursorAtEndOf(view, 1)
    type(view, '!')
    expect(keysOf(view)).toEqual(['aaaaaaaaaaaa', 'bbbbbbbbbbbb'])
  })

  it('does not add an undo step: one undo reverses the split, and keys stay unique after redo', () => {
    const view = createEditor({ value: [paragraph('HarryPotter', {}, 'aaaaaaaaaaaa')] })
    cursorAtEndOf(view, 0)
    const before = undoSteps(view)
    select(view, 1 + 'Harry'.length)
    press(view, 'Enter')
    expect(undoSteps(view)).toBe(before + 1)
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:HarryPotter'])
    expect(undoSteps(view)).toBe(before)
    press(view, 'z', { mod: true, shift: true })
    expect(shape(view)).toEqual(['normal:Harry', 'normal:Potter'])
    const keys = keysOf(view)
    expect(new Set(keys).size).toBe(2)
  })

  it('stamps outside the history: undo and redo keep the key a block was stamped with', () => {
    const view = createEditor()
    type(view, 'Harry')
    const stamped = keysOf(view)[0]
    expect(String(stamped)).toMatch(hex12)
    while (undoSteps(view) > 0) press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:'])
    expect(keysOf(view)[0]).toBe(stamped)
    press(view, 'z', { mod: true, shift: true })
    expect(shape(view)).toEqual(['normal:Harry'])
    expect(keysOf(view)[0]).toBe(stamped)
  })
})

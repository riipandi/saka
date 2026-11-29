/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { afterEach, describe, expect, it } from 'vitest'
import {
  createEditor,
  cursorAtEndOf,
  destroyEditors,
  paragraph,
  press,
  shape,
  textMarks,
  type
} from './test-editor'

afterEach(destroyEditors)

// A user types `typed` into an empty editor; the rule fires on the last character.
const typed = (text: string, options?: Parameters<typeof createEditor>[0]) => {
  const view = createEditor(options)
  type(view, text)
  return view
}

describe('portext input rules: blocks', () => {
  const cases: Array<[string, string[]]> = [
    ['# ', ['h1:']],
    ['## ', ['h2:']],
    ['### ', ['h3:']],
    ['#### ', ['h4:']],
    ['##### ', ['h5:']],
    ['###### ', ['h6:']],
    ['> ', ['blockquote:']],
    ['- ', ['bullet1:']],
    ['* ', ['bullet1:']],
    ['1. ', ['number1:']],
    ['[ ] ', ['task1[ ]:']],
    ['[x] ', ['task1[x]:']],
    ['[X] ', ['task1[x]:']],
    ['---', ['hr', 'normal:']]
  ]

  for (const [text, expected] of cases) {
    it(`"${text}" becomes ${expected.join(', ')}, and Backspace gives the text back`, () => {
      const view = typed(text)
      expect(shape(view)).toEqual(expected)
      expect(press(view, 'Backspace')).toBe(true)
      expect(shape(view)).toEqual([`normal:${text}`])
    })
  }

  it('"- [ ] " is two rules: a bullet, then a task; Backspace undoes only the last', () => {
    const view = typed('- [ ] ')
    expect(shape(view)).toEqual(['task1[ ]:'])
    press(view, 'Backspace')
    expect(shape(view)).toEqual(['bullet1:[ ] '])
  })

  it('"```rust " becomes a code block of that language, and Backspace gives the text back', () => {
    const view = typed('```rust ')
    expect(shape(view)).toEqual(['code(rust):', 'normal:'])
    press(view, 'Backspace')
    expect(shape(view)).toEqual(['normal:```rust '])
  })

  it('resolves the language name or alias to its canonical identifier (D29)', () => {
    expect(shape(typed('```js '))).toEqual(['code(javascript):', 'normal:'])
    expect(shape(typed('```Bash '))).toEqual(['code(shell):', 'normal:'])
    expect(shape(typed('```c++ '))).toEqual(['code(c++):', 'normal:'])
    // A name that matches nothing is kept as typed.
    expect(shape(typed('```Parseltongue '))).toEqual(['code(Parseltongue):', 'normal:'])
  })

  it('"``` " becomes a code block with no language', () => {
    expect(shape(typed('``` '))).toEqual(['code():', 'normal:'])
  })

  it('"> [!WARNING] " turns the quote into a callout of that tone, and Backspace undoes it', () => {
    const view = typed('> [!WARNING] ')
    // The callout ends the document, so the rule leaves a paragraph after it (D21).
    expect(shape(view)).toEqual(['callout(warning)[normal:]', 'normal:'])
    press(view, 'Backspace')
    expect(shape(view)).toEqual(['blockquote:[!WARNING] '])
  })

  it('knows every callout tone, in any case', () => {
    for (const [text, tone] of [
      ['[!NOTE] ', 'note'],
      ['[!tip] ', 'tip'],
      ['[!Important] ', 'important'],
      ['[!CAUTION] ', 'caution']
    ]) {
      expect(shape(typed(`> ${text}`))).toEqual([`callout(${tone})[normal:]`, 'normal:'])
    }
  })

  it('leaves "[!NOTE] " as text when it is not a quote, or the tone is unknown', () => {
    expect(shape(typed('[!NOTE] '))).toEqual(['normal:[!NOTE] '])
    expect(shape(typed('> [!DANGER] '))).toEqual(['blockquote:[!DANGER] '])
  })

  it('only fires at the start of a block', () => {
    expect(shape(typed('Harry # '))).toEqual(['normal:Harry # '])
    expect(shape(typed('Hermione - '))).toEqual(['normal:Hermione - '])
    expect(shape(typed('Ron --- '))).toEqual(['normal:Ron --- '])
  })

  it('does not fire for seven hashes, a bare dash, or other numbers', () => {
    expect(shape(typed('####### '))).toEqual(['normal:####### '])
    expect(shape(typed('-'))).toEqual(['normal:-'])
    expect(shape(typed('2. '))).toEqual(['normal:2. '])
    expect(shape(typed('[y] '))).toEqual(['normal:[y] '])
  })

  it('keeps the level of a list item that changes kind', () => {
    const view = createEditor({ value: [paragraph('Sword', { listItem: 'bullet', level: 3 })] })
    type(view, '[x] ')
    expect(shape(view)).toEqual(['task3[x]:Sword'])
  })

  it('does not fire a block rule that would not change the block', () => {
    const view = createEditor({ value: [paragraph('', { listItem: 'bullet', level: 2 })] })
    type(view, '- ')
    expect(shape(view)).toEqual(['bullet2:- '])
  })

  it('does not turn a text that follows the marker into a block (`---` before text)', () => {
    const view = createEditor({ value: [paragraph('Hogwarts')] })
    type(view, '---')
    expect(shape(view)).toEqual(['normal:---Hogwarts'])
  })

  it('replaces the empty line with a divider and keeps the cursor on the next line', () => {
    const view = typed('---')
    type(view, 'Chapter 2')
    expect(shape(view)).toEqual(['hr', 'normal:Chapter 2'])
  })
})

describe('portext input rules: marks', () => {
  const cases: Array<[string, string, string]> = [
    ['**Langdon**', 'Langdon', 'strong'],
    ['*Neveu*', 'Neveu', 'em'],
    ['~~Teabing~~', 'Teabing', 'strike_through'],
    ['`cryptex`', 'cryptex', 'code']
  ]

  for (const [text, inner, mark] of cases) {
    it(`${text} marks "${inner}" as ${mark} and drops the delimiters`, () => {
      const view = typed(`Dear ${text}`)
      expect(shape(view)).toEqual([`normal:Dear ${inner}`])
      expect(textMarks(view)).toEqual([
        ['Dear ', []],
        [inner, [mark]]
      ])
    })

    it(`Backspace after ${text} gives the typed text back, unmarked`, () => {
      const view = typed(text)
      expect(press(view, 'Backspace')).toBe(true)
      expect(shape(view)).toEqual([`normal:${text}`])
      expect(textMarks(view)).toEqual([[text, []]])
    })

    it(`what follows ${text} is not marked`, () => {
      const view = typed(`${text} and more`)
      expect(textMarks(view)).toEqual([
        [inner, [mark]],
        [' and more', []]
      ])
    })
  }

  it('does not italicize arithmetic or a word glued to a star', () => {
    expect(textMarks(typed('2*3*'))).toEqual([['2*3*', []]])
    expect(textMarks(typed('a * b *'))).toEqual([['a * b *', []]])
    expect(textMarks(typed('** **'))).toEqual([['** **', []]])
  })

  it('does not turn `**x*` into italic while the bold is still open', () => {
    expect(textMarks(typed('**Harry*'))).toEqual([['**Harry*', []]])
  })

  it('gives the marked text a span key of its own', () => {
    const view = typed('Dear **Langdon**')
    const keys: unknown[] = []
    view.state.doc.descendants((node) => {
      if (node.isText) keys.push(node.marks.find((mark) => mark.type.name === 'span')?.attrs.key)
      return true
    })
    expect(keys).toHaveLength(2)
    expect(keys.every((key) => typeof key === 'string' && key !== '')).toBe(true)
    expect(keys[0]).not.toBe(keys[1])
  })

  it('does not fire inside inline code', () => {
    const code = {
      ...paragraph('', {}),
      children: [{ _type: 'span' as const, _key: 'aaaaaaaaaaaa', text: 'a ', marks: ['code'] }]
    }
    const view = createEditor({ value: [code] })
    cursorAtEndOf(view, 0)
    type(view, '**b**')
    expect(textMarks(view)).toEqual([['a **b**', ['code']]])
  })
})

describe('portext input rules: features', () => {
  it('has none without markdownShortcuts', () => {
    const view = typed('# ', { features: { markdownShortcuts: false } })
    expect(shape(view)).toEqual(['normal:# '])
    expect(shape(typed('**x**', { features: { markdownShortcuts: false } }))).toEqual([
      'normal:**x**'
    ])
  })

  it('has no task rule without taskLists, but keeps the bullet rule', () => {
    expect(shape(typed('[ ] ', { features: { taskLists: false } }))).toEqual(['normal:[ ] '])
    expect(shape(typed('- ', { features: { taskLists: false } }))).toEqual(['bullet1:'])
  })

  it('has no code block rule without codeBlocks', () => {
    expect(shape(typed('``` ', { features: { codeBlocks: false } }))).toEqual(['normal:``` '])
  })

  it('has no callout rule without callouts, so minimal keeps the quote', () => {
    expect(shape(typed('> [!NOTE] ', { preset: 'minimal' }))).toEqual(['blockquote:[!NOTE] '])
    expect(shape(typed('> [!NOTE] ', { preset: 'compact', features: { callouts: true } }))).toEqual(
      ['callout(note)[normal:]', 'normal:']
    )
  })
})

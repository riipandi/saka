import { markdownLanguage } from '@codemirror/lang-markdown'
import { describe, expect, it } from 'vitest'
import { highlightCode } from '../highlight'

const markdown = markdownLanguage.parser

describe('highlightCode', () => {
  it('splits markdown into tokens with the kinds of their marks, outermost first', () => {
    expect(highlightCode('# Hi\n**b**', markdown)).toEqual([
      { text: '#', kinds: ['heading', 'meta'] },
      { text: ' Hi', kinds: ['heading'] },
      { text: '\n', kinds: [] },
      { text: '**', kinds: ['strong', 'meta'] },
      { text: 'b', kinds: ['strong'] },
      { text: '**', kinds: ['strong', 'meta'] }
    ])
  })

  it('joins back to the code it was given, whatever the grammar made of it', () => {
    const code = '> quote\n\n- [ ] task *em* `code`\n\n```js\nconst x = 1\n```\n'
    expect(
      highlightCode(code, markdown)
        .map(({ text }) => text)
        .join('')
    ).toBe(code)
  })

  it('keeps a language with no grammar as one plain token, and an empty text as none', () => {
    expect(highlightCode('const wand = 1', undefined)).toEqual([
      { text: 'const wand = 1', kinds: [] }
    ])
    expect(highlightCode('', markdown)).toEqual([])
    expect(highlightCode('', undefined)).toEqual([])
  })

  it('does not parse a text over the length limit', () => {
    const long = '# Heading\n'.repeat(5_001)
    expect(highlightCode(long, markdown)).toEqual([{ text: long, kinds: [] }])
  })
})

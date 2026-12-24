/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { TextSelection } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { docToPt, ptToDoc } from '../convert'
import {
  applyMarkdownEdit,
  fromMarkdown,
  selectionToMarkdown,
  toMarkdown,
  type PortextMarkdownDegradation
} from '../markdown'
import { createEditor } from '../test-editor'
import type { PortextBlock, PortextTextBlock, PortextValue } from '../types'

const hex12 = /^[0-9a-f]{12}$/
const fence = '```'

// Written by hand in the form the serializer writes (not copied from its output): a nested list
// item is indented three spaces per level, lists of different kinds follow each other without a
// blank line, `_em_` and `<u>` are how emphasis and underline come out, a table delimiter row has
// a space on each side of its dashes, and a bare URL is how an embed comes out.
const gfm = [
  '# The Da Vinci Code',
  '',
  '## The Louvre',
  '',
  'Robert Langdon lectured at Harvard.',
  '',
  'The **Rose Line** crosses [Saint-Sulpice](https://example.com/sulpice "Paris"), and *Silas* ~~fled~~ hid, <u>unseen</u>, with a `cryptex`.',
  '',
  '- Robert Langdon',
  '   - Sophie Neveu',
  '      - Jacques Saunière',
  '1. Opus Dei',
  '2. Priory of Sion',
  '- [ ] Find the cryptex',
  '- [x] Decode the riddle',
  '',
  '| Name | Role | Chapter | Place |',
  '| :--- | :---: | ---: | --- |',
  '| Langdon | Symbologist | 1 | Paris |',
  '| Neveu | Cryptologist | 2 | London |',
  '',
  '> [!WARNING]',
  '> Do not trust the Teacher.',
  '',
  '> The Teacher knows more than he says.',
  '',
  `${fence}rust`,
  'fn main() {}',
  fence,
  '',
  '![The Louvre Pyramid](https://example.com/pyramid.png "Pei, 1989")',
  '',
  'https://www.youtube.com/watch?v=hiDaVinci1',
  '',
  '---',
  '',
  'Last paragraph.'
].join('\n')

// The tests read fields of values whose shape they know, and build malformed ones on purpose.
interface Loose {
  _type: string
  _key: string
  style?: string
  listItem?: string
  level?: number
  checked?: boolean
  tone?: string
  language?: string
  code?: string
  src?: string
  alt?: string
  title?: string
  url?: string
  provider?: string
  headerRows?: number
  alignment?: Array<string | null>
  markDefs?: Array<{ _key: string; href: string; title?: string }>
  text?: string
  marks?: string[]
  children?: Loose[]
  content?: Loose[]
  rows?: Array<{ cells: Array<{ value: Loose[] }> }>
}
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const loose = (value: unknown) => value as Loose[]
const plain = (block: Loose) => (block.children ?? []).map((child) => child.text).join('')
const keysOf = (value: readonly { _key: string }[]) => value.map((block) => block._key)

const span = (text: string, marks: string[] = []) => ({
  _type: 'span' as const,
  _key: `span-${text.length}-${marks.join('')}`,
  text,
  marks
})
const paragraph = (
  key: string,
  children = [span('Opus Dei')],
  extra: Partial<PortextTextBlock> = {}
): PortextTextBlock => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [],
  children,
  ...extra
})

describe('GFM → PT → markdown', () => {
  const value = fromMarkdown(gfm)

  it('writes the fixture back byte for byte', () => {
    expect(toMarkdown(value)).toBe(gfm)
  })

  it('reads every construct into the PT the schema names', () => {
    const blocks = loose(value)
    expect(blocks.map((block) => block._type)).toEqual([
      'block', // # The Da Vinci Code
      'block', // ## The Louvre
      'block', // Robert Langdon lectured at Harvard.
      'block', // the inline marks
      'block', // Robert Langdon
      'block', // Sophie Neveu
      'block', // Jacques Saunière
      'block', // Opus Dei
      'block', // Priory of Sion
      'block', // - [ ]
      'block', // - [x]
      'table',
      'callout',
      'block', // the quote
      'code',
      'image',
      'embed',
      'horizontal-rule',
      'block'
    ])
    expect(blocks.slice(0, 2).map((block) => [block.style, plain(block)])).toEqual([
      ['h1', 'The Da Vinci Code'],
      ['h2', 'The Louvre']
    ])
    // Flat lists: the kind and the level are attributes of each item.
    expect(
      blocks.slice(4, 11).map((block) => [plain(block), block.listItem, block.level, block.checked])
    ).toEqual([
      ['Robert Langdon', 'bullet', 1, undefined],
      ['Sophie Neveu', 'bullet', 2, undefined],
      ['Jacques Saunière', 'bullet', 3, undefined],
      ['Opus Dei', 'number', 1, undefined],
      ['Priory of Sion', 'number', 1, undefined],
      ['Find the cryptex', 'task', 1, false],
      ['Decode the riddle', 'task', 1, true]
    ])
  })

  it('reads the inline marks and the link', () => {
    const [, , , inline] = loose(value)
    const marked = inline!.children!.filter((child) => child.marks!.length > 0)
    const defKey = inline!.markDefs![0]!._key
    expect(marked.map((child) => [child.text, child.marks])).toEqual([
      ['Rose Line', ['strong']],
      ['Saint-Sulpice', [defKey]],
      ['Silas', ['em']],
      ['fled', ['strike-through']],
      ['unseen', ['underline']],
      ['cryptex', ['code']]
    ])
    expect(inline!.markDefs).toEqual([
      { _key: defKey, _type: 'link', href: 'https://example.com/sulpice', title: 'Paris' }
    ])
  })

  it('reads the table, the callout, the code, the image, and the embed', () => {
    const [table, callout, quote, code, image, embed, rule] = loose(value).slice(11, 18)
    expect(table!.headerRows).toBe(1)
    expect(table!.alignment).toEqual(['left', 'center', 'right', null])
    expect(table!.rows!.map((row) => row.cells.map((cell) => plain(cell.value[0]!)))).toEqual([
      ['Name', 'Role', 'Chapter', 'Place'],
      ['Langdon', 'Symbologist', '1', 'Paris'],
      ['Neveu', 'Cryptologist', '2', 'London']
    ])
    expect(callout!.tone).toBe('warning')
    expect(callout!.content!.map((block) => [block.style, plain(block)])).toEqual([
      ['normal', 'Do not trust the Teacher.']
    ])
    expect([quote!.style, plain(quote!)]).toEqual([
      'blockquote',
      'The Teacher knows more than he says.'
    ])
    expect([code!.language, code!.code]).toEqual(['rust', 'fn main() {}'])
    expect([image!.src, image!.alt, image!.title]).toEqual([
      'https://example.com/pyramid.png',
      'The Louvre Pyramid',
      'Pei, 1989'
    ])
    expect([embed!.url, embed!.provider]).toEqual([
      'https://www.youtube.com/watch?v=hiDaVinci1',
      'youtube'
    ])
    expect(rule!._type).toBe('horizontal-rule')
  })

  it('is in the canonical form of the converter, with unique 12-hex keys', () => {
    expect(docToPt(ptToDoc(value))).toEqual(value)
    const keys = keysOf(value)
    expect(keys.every((key) => hex12.test(key))).toBe(true)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('reads every callout tone, and the empty text as an empty value', () => {
    const tones = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION']
    const callouts = loose(
      fromMarkdown(tones.map((tone) => `> [!${tone}]\n> Hermione read it.`).join('\n\n'))
    )
    expect(callouts.map((callout) => [callout._type, callout.tone])).toEqual(
      tones.map((tone) => ['callout', tone.toLowerCase()])
    )
    expect(fromMarkdown('')).toEqual([])
  })
})

const only = (markdown: string) => loose(fromMarkdown(markdown))
const reportOf = (value: PortextValue) => {
  const found: PortextMarkdownDegradation[] = []
  toMarkdown(value, { onDegradation: (degradation) => found.push(degradation) })
  return found
}
const embedOf = (value: PortextValue) => value.find((block) => block._type === 'embed')

describe('embed in markdown', () => {
  it('turns a lone allowlisted URL into an embed, whatever its provider', () => {
    expect(
      [
        'https://youtu.be/hiDaVinci1',
        'https://vimeo.com/76979871',
        'https://x.com/Hogwarts/status/1234567890',
        'https://codepen.io/hermione/pen/AbCdEf',
        'https://www.figma.com/design/AbC123/Hogwarts-Map'
      ].map((url) => only(url).map((block) => [block._type, block.provider, block.url]))
    ).toEqual([
      [['embed', 'youtube', 'https://youtu.be/hiDaVinci1']],
      [['embed', 'vimeo', 'https://vimeo.com/76979871']],
      [['embed', 'twitter', 'https://x.com/Hogwarts/status/1234567890']],
      [['embed', 'codepen', 'https://codepen.io/hermione/pen/AbCdEf']],
      [['embed', 'figma', 'https://www.figma.com/design/AbC123/Hogwarts-Map']]
    ])
  })

  it('keeps a URL that is not on the allowlist a paragraph with a link', () => {
    const [block, ...rest] = only('https://example.com/page')
    expect(rest).toEqual([])
    expect([block!._type, plain(block!), block!.markDefs!.map((def) => def.href)]).toEqual([
      'block',
      'https://example.com/page',
      ['https://example.com/page']
    ])
  })

  it('keeps a profile or a channel of a provider a link: it is not a piece of content', () => {
    expect(only('https://www.youtube.com/@hogwarts').map((block) => block._type)).toEqual(['block'])
    expect(only('https://x.com/hogwarts').map((block) => block._type)).toEqual(['block'])
  })

  it('never makes an embed of a URL inside a sentence, a titled link, or a list item', () => {
    const types = (markdown: string) => only(markdown).map((block) => block._type)
    expect(types('Watch https://youtu.be/hiDaVinci1 tonight.')).toEqual(['block'])
    expect(types('https://youtu.be/hiDaVinci1 tonight')).toEqual(['block'])
    expect(types('[The trailer](https://youtu.be/hiDaVinci1)')).toEqual(['block'])
    expect(types('- https://youtu.be/hiDaVinci1')).toEqual(['block'])
    expect(types('> [!NOTE]\n> https://youtu.be/hiDaVinci1')).toEqual(['callout'])
    const [callout] = only('> [!NOTE]\n> https://youtu.be/hiDaVinci1')
    expect(callout!.content!.map((block) => block._type)).toEqual(['block'])
  })

  it('exports an embed as a bare URL that reads back as the same embed', () => {
    const value = fromMarkdown('https://vimeo.com/76979871')
    expect(toMarkdown(value)).toBe('https://vimeo.com/76979871')
    expect(loose(fromMarkdown(toMarkdown(value)))[0]).toMatchObject({
      _type: 'embed',
      provider: 'vimeo',
      url: 'https://vimeo.com/76979871'
    })
  })
})

describe('degradations on export', () => {
  const report = reportOf
  const types = (value: PortextValue) => report(value).map((degradation) => degradation.type)

  const aligned = paragraph('a1', [span('Opus Dei')], { textAlign: 'center' })
  const subscript: PortextBlock = paragraph('s1', [span('H'), span('2', ['sub']), span('O')])
  const superscript: PortextBlock = paragraph('s2', [span('x'), span('2', ['sup'])])
  const blank: PortextBlock = paragraph('l1', [span('the Grail', ['k1'])], {
    markDefs: [{ _type: 'link', _key: 'k1', href: 'https://example.com/grail', blank: true }]
  })
  const sized: PortextBlock = {
    _type: 'image',
    _key: 'i1',
    src: 'https://example.com/pyramid.png',
    alt: 'The Louvre Pyramid',
    width: 640,
    height: 480
  }

  it('reports each loss with its own type, and only that one', () => {
    expect(types([aligned])).toEqual(['text-align-dropped'])
    expect(types([subscript])).toEqual(['decorator-dropped'])
    expect(types([superscript])).toEqual(['decorator-dropped'])
    expect(types([blank])).toEqual(['link-target-dropped'])
    expect(types([sized])).toEqual(['image-size-dropped'])
  })

  it('reports touching code spans that markdown can only write as one', () => {
    const touching = paragraph('c1', [span('crypt', ['code']), span('ex', ['code', 'sub'])])
    expect(toMarkdown([touching])).toBe('`cryptex`')
    expect(types([touching])).toEqual(['code-spans-merged', 'decorator-dropped'])
  })

  it('names the text and the block, and keeps writing the rest', () => {
    expect(report([aligned])).toMatchObject([{ snippet: 'Opus Dei', key: 'a1' }])
    expect(report([subscript])).toMatchObject([{ snippet: '2', key: 's1' }])
    expect(report([sized])).toMatchObject([{ snippet: 'The Louvre Pyramid', key: 'i1' }])
    expect(toMarkdown([aligned, subscript, superscript, blank, sized])).toBe(
      [
        'Opus Dei',
        'H2O',
        'x2',
        '[the Grail](https://example.com/grail)',
        '![The Louvre Pyramid](https://example.com/pyramid.png)'
      ].join('\n\n')
    )
  })

  it('reports a loss inside a callout, under the key of the callout', () => {
    expect(
      report([{ _type: 'callout', _key: 'c1', tone: 'note', content: [aligned] }])
    ).toMatchObject([{ type: 'text-align-dropped', key: 'c1' }])
  })

  it('reports each loss once, in order, and nothing for a value markdown holds in full', () => {
    expect(types([aligned, subscript, sized, subscript])).toEqual([
      'decorator-dropped',
      'decorator-dropped',
      'text-align-dropped',
      'image-size-dropped'
    ])
    expect(report(fromMarkdown(gfm))).toEqual([])
    expect(
      report([
        { _type: 'embed', _key: 'e1', url: 'https://youtu.be/hiDaVinci1', provider: 'youtube' }
      ])
    ).toEqual([])
  })
})

describe('degradations on import', () => {
  it('passes the package report through, one call per construct', () => {
    const found: string[] = []
    const value = fromMarkdown('Hogwarts\n\n<div>raw</div>', {
      onDegradation: (degradation) => found.push(degradation.type)
    })
    expect(found).toEqual(['html-block-to-text'])
    expect(loose(value).map(plain)).toEqual(['Hogwarts', '<div>raw</div>'])
  })
})

describe('applyMarkdownEdit', () => {
  const stored = fromMarkdown(gfm)
  const markdown = toMarkdown(stored)
  const edit = (from: string, to: string, base: PortextValue = stored) =>
    applyMarkdownEdit(base, toMarkdown(base).replace(from, to))

  it('keeps the key of every unchanged block when one paragraph is edited', () => {
    const edited = edit(
      'Robert Langdon lectured at Harvard.',
      'Robert Langdon lectured at Harvard on symbology.'
    )
    expect(keysOf(edited)).toEqual(keysOf(stored))
    expect(loose(edited).map(plain)[2]).toBe('Robert Langdon lectured at Harvard on symbology.')
    // Everything but that paragraph is deep-equal, so nothing else was rebuilt.
    expect(edited.filter((_, index) => index !== 2)).toEqual(
      stored.filter((_, index) => index !== 2)
    )
  })

  it('keeps the key of an embed, and it stays an embed', () => {
    const edited = edit('Last paragraph.', 'Last paragraph, edited.')
    expect(embedOf(edited)).toEqual(embedOf(stored))
  })

  it('gives a new block a new key and keeps the others', () => {
    const edited = applyMarkdownEdit(stored, `${markdown}\n\nThe Teacher was Sir Leigh Teabing.`)
    expect(keysOf(edited).slice(0, stored.length)).toEqual(keysOf(stored))
    expect(edited).toHaveLength(stored.length + 1)
    expect(hex12.test(edited.at(-1)!._key)).toBe(true)
    expect(keysOf(stored)).not.toContain(edited.at(-1)!._key)
  })

  it('keeps what markdown cannot write: alignment, subscript, a link target, an image size', () => {
    const base: PortextValue = [
      paragraph('a1', [span('Centered Langdon')], { textAlign: 'center' }),
      paragraph('s1', [span('H'), span('2', ['sub']), span('O in the Louvre')]),
      paragraph('e1', [span('Edit me please')]),
      { _type: 'image', _key: 'i1', src: 'https://example.com/p.png', alt: 'Pyramid', width: 640 }
    ]
    const edited = edit('Edit me please', 'Edited please', base)
    expect(edited[0]).toEqual(base[0])
    expect(edited[1]).toEqual(base[1])
    expect(keysOf(edited)).toEqual(['a1', 's1', 'e1', 'i1'])
    expect(loose(edited).map(plain)[2]).toBe('Edited please')
    expect(edited[3]).toEqual(base[3])
  })

  it('reports what the edited markdown could not keep', () => {
    const found: string[] = []
    applyMarkdownEdit(stored, `${markdown}\n\n<div>raw</div>`, {
      onDegradation: (degradation) => found.push(degradation.type)
    })
    expect(found).toEqual(['html-block-to-text'])
  })
})

// ── Mentions, snippets, column widths, languages, key generators ───────────────────

const counterKeys = () => {
  let count = 0
  return () => `k${++count}`
}
const mentionBlock = (key: string, label = 'Robert Langdon') => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [],
  children: [
    { _type: 'span', _key: `${key}1`, text: 'Ask ', marks: [] },
    { _type: 'mention', _key: `${key}m`, id: 'rl', label, kind: 'person' },
    { _type: 'span', _key: `${key}2`, text: ' now', marks: [] }
  ]
})
const snippetOf = (key: string, fields: object = {}) => ({
  _type: 'snippet',
  _key: key,
  html: '<p>Hogwarts</p>',
  css: 'p { color: red; }',
  js: '',
  mode: 'isolated',
  ...fields
})
// The tests build values by hand, some of them malformed on purpose.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const asValue = (value: unknown) => value as PortextValue

describe('mentions in markdown', () => {
  it('writes `@label` and reports mention-to-text once per mention, under its block key', () => {
    const value = asValue([mentionBlock('b1'), mentionBlock('b2', 'Sophie Neveu')])
    expect(toMarkdown(value)).toBe('Ask @Robert Langdon now\n\nAsk @Sophie Neveu now')
    expect(reportOf(value)).toMatchObject([
      { type: 'mention-to-text', key: 'b1', snippet: 'Robert Langdon' },
      { type: 'mention-to-text', key: 'b2', snippet: 'Sophie Neveu' }
    ])
  })

  it('reports a mention inside a callout under the key of the callout', () => {
    const found = reportOf(
      asValue([{ _type: 'callout', _key: 'c1', tone: 'note', content: [mentionBlock('b1')] }])
    )
    expect(found).toMatchObject([{ type: 'mention-to-text', key: 'c1' }])
  })

  it('never makes a mention on import: `@name` is text', () => {
    const value = loose(fromMarkdown('Ask @Robert Langdon now'))
    expect(value).toHaveLength(1)
    expect(value[0]!.children!.map((child) => child._type)).toEqual(['span'])
    expect(plain(value[0]!)).toBe('Ask @Robert Langdon now')
  })

  it('keeps a mention in a block the edit left alone', () => {
    const base = asValue([mentionBlock('b1'), paragraph('p1', [span('Edit me')])])
    const edited = applyMarkdownEdit(base, toMarkdown(base).replace('Edit me', 'Edited'))
    expect(edited[0]).toEqual(base[0])
    expect(keysOf(edited)).toEqual(['b1', 'p1'])
    expect(plain(loose(edited)[1]!)).toBe('Edited')
  })
})

describe('snippets in markdown', () => {
  const value = asValue([snippetOf('n1'), paragraph('p1', [span('After')])])
  const markdown = [
    '```json:object',
    '{',
    '  "_type": "snippet",',
    '  "_key": "n1",',
    '  "html": "<p>Hogwarts</p>",',
    '  "css": "p { color: red; }",',
    '  "js": "",',
    '  "mode": "isolated"',
    '}',
    '```',
    '',
    'After'
  ].join('\n')

  it('exports through the json:object carrier fence, with no degradation', () => {
    expect(toMarkdown(value)).toBe(markdown)
    expect(reportOf(value)).toEqual([])
  })

  it('reads the carrier back into the same snippet: the object and its key', () => {
    const back = fromMarkdown(markdown)
    expect(back[0]).toStrictEqual(value[0])
    expect(plain(loose(back)[1]!)).toBe('After')
  })

  it('survives code that looks like markdown: fences, backticks, newlines, quotes', () => {
    const nasty = snippetOf('n2', {
      html: '<pre>\n```\nrm -rf /\n```\n</pre><p>`x` "y"</p>',
      js: "console.log('```')\n// done",
      mode: 'inline'
    })
    const base = asValue([nasty])
    expect(fromMarkdown(toMarkdown(base))[0]).toStrictEqual(nasty)
  })

  it('keeps the whole snippet, key included, when the edit changes another block', () => {
    const edited = applyMarkdownEdit(value, markdown.replace('After', 'Afterwards'))
    expect(edited[0]).toStrictEqual(value[0])
    expect(keysOf(edited)).toEqual(['n1', 'p1'])
    expect(plain(loose(edited)[1]!)).toBe('Afterwards')
  })

  it('applies an edit inside the carrier: the code changes and the key stays', () => {
    const edited = applyMarkdownEdit(value, markdown.replace('red', 'blue'))
    expect(edited[0]).toStrictEqual(snippetOf('n1', { css: 'p { color: blue; }' }))
  })

  it('leaves a carrier with a field of the wrong type as it came, an unknown block', () => {
    const bad = markdown.replace('"html": "<p>Hogwarts</p>"', '"html": 5')
    const back = loose(fromMarkdown(bad))
    expect(back[0]).toMatchObject({ _type: 'snippet', html: 5, mode: 'isolated' })
  })
})

const cell = (key: string, text: string) => ({
  _type: 'cell',
  _key: key,
  value: [paragraph(`${key}b`, [span(text)])]
})

describe('table column widths in markdown', () => {
  it('drops the widths, keeps the cells, and reports table-width-dropped once', () => {
    const table = {
      _type: 'table',
      _key: 't1',
      headerRows: 1,
      columnWidths: [120, null],
      rows: [
        { _type: 'row', _key: 'r1', cells: [cell('c1', 'House'), cell('c2', 'Animal')] },
        { _type: 'row', _key: 'r2', cells: [cell('c3', 'Ravenclaw'), cell('c4', 'Eagle')] }
      ]
    }
    expect(reportOf(asValue([table]))).toMatchObject([{ type: 'table-width-dropped', key: 't1' }])
    const markdown = toMarkdown(asValue([table]))
    expect(markdown).toBe(
      ['| House | Animal |', '| --- | --- |', '| Ravenclaw | Eagle |'].join('\n')
    )
    expect(loose(fromMarkdown(markdown))[0]).not.toHaveProperty('columnWidths')
  })
})

const fenced = (info: string) => loose(fromMarkdown(`\`\`\`${info}\nx\n\`\`\``))[0]!.language

it('resolves a fence name or alias to the canonical identifier on import', () => {
  expect(fenced('js')).toBe('javascript')
  expect(fenced('JavaScript')).toBe('javascript')
  expect(fenced('ts')).toBe('typescript')
  expect(fenced('bash')).toBe('shell')
  expect(fenced('sh')).toBe('shell')
  expect(fenced('rs')).toBe('rust')
  expect(fenced('c++')).toBe('c++')
})

describe('code languages in markdown', () => {
  it('keeps a name that matches nothing as written, and a fence with none', () => {
    expect(fenced('parseltongue')).toBe('parseltongue')
    expect(loose(fromMarkdown('```\nx\n```'))[0]).not.toHaveProperty('language')
  })

  it('does not rewrite a stored value when the source view brings it back unchanged', () => {
    const base: PortextValue = [
      { _type: 'code', _key: 'k1', language: 'js', code: 'let a = 1' },
      paragraph('p1', [span('Edit me')])
    ]
    const edited = applyMarkdownEdit(base, toMarkdown(base).replace('Edit me', 'Edited'))
    expect(edited[0]).toEqual(base[0])
  })
})

describe('the key generator in markdown', () => {
  it('names every key fromMarkdown makes, and nothing else', () => {
    const value = fromMarkdown('Harry\n\n- Ron', { keyGenerator: counterKeys() })
    const keys = JSON.stringify(value).match(/"_key":"([^"]+)"/g)
    expect(keys).toBeTruthy()
    expect(keys!.every((entry) => /"_key":"k\d+"/.test(entry))).toBe(true)
  })

  it('keeps the keys of the stored value and makes new ones with the generator', () => {
    const base: PortextValue = [paragraph('p1', [span('Edit me')])]
    const edited = applyMarkdownEdit(base, `${toMarkdown(base)}\n\nNew one`, {
      keyGenerator: counterKeys()
    })
    expect(edited[0]!._key).toBe('p1')
    expect(edited[1]!._key).toMatch(/^k\d+$/)
  })

  it('never writes a duplicate: the package suffixes a repeating generator, an empty one throws', () => {
    const answers = ['a', 'a', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']
    const retried = fromMarkdown('One\n\nTwo', {
      keyGenerator: () => answers.shift() ?? `z${answers.length}`
    })
    expect(new Set(keysOf(retried)).size).toBe(2)
    // `@portabletext/markdown` wraps the generator so that one conversion never repeats a key.
    const constant = fromMarkdown('One\n\nTwo', { keyGenerator: () => 'same' })
    expect(new Set(keysOf(constant)).size).toBe(2)
    expect(() => fromMarkdown('One', { keyGenerator: () => '' })).toThrow(/keyGenerator/)
  })
})

describe('whitespace at the edge of a marked span', () => {
  const trailing: PortextValue = [
    paragraph('p1', [span('Robert '), span('Langdon ', ['strong']), span('ran')])
  ]

  it('is written outside the marker, so the text reads back with the mark on the word', () => {
    expect(toMarkdown(trailing)).toBe('Robert **Langdon** ran')
    const [block] = loose(fromMarkdown(toMarkdown(trailing)))
    expect(block!.children!.map(({ text, marks }) => [text, marks])).toEqual([
      ['Robert ', []],
      ['Langdon', ['strong']],
      [' ran', []]
    ])
  })

  it('moves a leading space and a span of only spaces out of the mark as well', () => {
    const value: PortextValue = [
      paragraph('p1', [
        span('Sophie'),
        span(' Neveu', ['em']),
        span('  ', ['strong']),
        span('fled')
      ])
    ]
    expect(toMarkdown(value)).toBe('Sophie *Neveu*  fled')
  })

  it('leaves a block the edit did not touch exactly as stored', () => {
    const base: PortextValue = [...trailing, paragraph('p2', [span('Silas')])]
    const edited = applyMarkdownEdit(base, toMarkdown(base))
    expect(edited).toEqual(base)
    const changed = applyMarkdownEdit(base, toMarkdown(base).replace('Silas', 'Remy'))
    expect(keysOf(changed)).toEqual(['p1', 'p2'])
    expect(changed[0]).toEqual(base[0])
  })
})

const stateOf = (value: PortextValue, from: number, to: number) => {
  const state = createEditor({ value }).state
  return state.apply(state.tr.setSelection(TextSelection.create(state.doc, from, to)))
}

describe('selectionToMarkdown', () => {
  const value: PortextValue = [
    {
      _type: 'block',
      _key: 'b1',
      style: 'normal',
      markDefs: [],
      children: [
        { _type: 'span', _key: 's1', text: 'Robert ', marks: [] },
        { _type: 'span', _key: 's2', text: 'Langdon', marks: ['strong'] },
        { _type: 'span', _key: 's3', text: ' decoded it.', marks: [] }
      ]
    }
  ]

  it('writes the marks of the selected text', () => {
    // Inside the paragraph, "Langdon" spans offsets 8 to 15.
    expect(selectionToMarkdown(stateOf(value, 8, 15))).toBe('**Langdon**')
  })

  it('writes the blocks a selection spans', () => {
    const two: PortextValue = [
      ...value,
      {
        _type: 'block',
        _key: 'b2',
        style: 'h2',
        markDefs: [],
        children: [{ _type: 'span', _key: 's4', text: 'Sophie', marks: [] }]
      }
    ]
    const state = stateOf(two, 8, state2End(two))
    expect(selectionToMarkdown(state)).toContain('## Sophie')
  })

  it('is empty for a caret', () => {
    expect(selectionToMarkdown(stateOf(value, 3, 3))).toBe('')
  })
})

const state2End = (value: PortextValue) => createEditor({ value }).state.doc.content.size - 1

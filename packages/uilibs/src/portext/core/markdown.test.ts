/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { describe, expect, it } from 'vitest'
import { docToPt, ptToDoc } from './convert'
import {
  applyMarkdownEdit,
  fromMarkdown,
  toMarkdown,
  type PortextMarkdownDegradation
} from './markdown'
import type { PortextBlock, PortextTextBlock, PortextValue } from './types'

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
  'The **Rose Line** crosses [Saint-Sulpice](https://example.com/sulpice "Paris"), and _Silas_ ~~fled~~ hid, <u>unseen</u>, with a `cryptex`.',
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
    // Flat lists (D5): the kind and the level are attributes of each item.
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

/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'
import { docToPt, ptToDoc } from '../convert'
import { portextFixtures } from '../fixtures'
import { decoratorMarkNames, portextPmSchema } from '../pm-schema'
import { portextDecorators, portextSchema } from '../schema'
import type { PortextValue } from '../types'

const hex12 = /^[0-9a-f]{12}$/
const schema = portextPmSchema
const fixtures = Object.entries(portextFixtures) as Array<[string, PortextValue]>

// Written out here, not read from the converter: the ProseMirror node of each PT `_type`.
const nodeNameOf = (type: string) =>
  ({
    block: 'textblock',
    code: 'code_block',
    image: 'image',
    'horizontal-rule': 'horizontal_rule',
    embed: 'embed',
    callout: 'callout',
    table: 'table',
    snippet: 'snippet'
  })[type] ?? 'unknown'
// The one fixture whose table is not well formed (ragged rows) is an `unknown` node, not a table.
const expectedNode = (fixture: string, type: string) =>
  fixture === 'malformedTable' && type === 'table' ? 'unknown' : nodeNameOf(type)

const spanOf = (text: string, key: string, marks: string[] = []) => ({
  _type: 'span',
  _key: key,
  text,
  marks
})
const blockOf = (children: unknown[], fields: object = {}, key = 'aaaaaaaaaaaa') => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: [],
  children,
  ...fields
})
// The tests feed malformed values on purpose and read fields of values whose shape they know.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const asValue = (value: unknown) => value as PortextValue
const convert = (value: unknown) => docToPt(ptToDoc(asValue(value)))
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
const loose = (value: unknown) => value as Loose[]
// A loose view of a converted value, for reading fields the typed value would make us narrow first.
interface Loose {
  _key: string
  text?: string
  marks?: string[]
  children: Loose[]
  content: Loose[]
  markDefs: Array<{ _key: string; href: string }>
}
const keysOf = (value: unknown[]) => loose(value).map((item) => item._key)

const textblock = (attrs: object, content: Node[]) => schema.nodes.textblock!.create(attrs, content)

describe('portext ProseMirror schema', () => {
  it('has a mark per decorator, with strike-through under a valid name', () => {
    for (const decorator of portextDecorators) {
      expect(schema.marks[decoratorMarkNames[decorator]], decorator).toBeDefined()
    }
    expect(decoratorMarkNames['strike-through']).toBe('strike_through')
    expect(Object.keys(schema.marks).toSorted()).toEqual(
      [...portextDecorators.map((name) => decoratorMarkNames[name]), 'link', 'span'].toSorted()
    )
  })

  it('has a node for every PT block object', () => {
    for (const { name } of portextSchema.blockObjects) {
      const node = nodeNameOf(name)
      expect(schema.nodes[node], name).toBeDefined()
      expect(node, name).not.toBe('unknown')
    }
  })

  it('has no list node: a list item is a textblock with attributes', () => {
    expect(Object.keys(schema.nodes).toSorted()).toEqual(
      [
        'callout',
        'code_block',
        'doc',
        'embed',
        'hard_break',
        'horizontal_rule',
        'image',
        'mention',
        'snippet',
        'table',
        'table_cell',
        'table_header',
        'table_row',
        'text',
        'textblock',
        'unknown'
      ].toSorted()
    )
  })
})

describe('portext convert: fixtures', () => {
  it.each(fixtures)('%s round-trips identically', (_name, value) => {
    const before = structuredClone(value)
    expect(convert(value)).toStrictEqual(value)
    expect(value, 'the input is not mutated').toStrictEqual(before)
  })

  it.each(fixtures)('%s is a valid document of one node per block', (name, value) => {
    const doc = ptToDoc(value)
    expect(() => doc.check()).not.toThrow()
    if (value.length === 0) {
      expect(doc.childCount).toBe(1)
      return
    }
    expect(doc.childCount).toBe(value.length)
    value.forEach((block, index) => {
      expect(doc.child(index).type.name).toBe(expectedNode(name, block._type))
    })
  })

  it('gives every key it has to the document', () => {
    const doc = ptToDoc(portextFixtures.article)
    expect(doc.children.map((node) => node.attrs.key)).toEqual(keysOf(portextFixtures.article))
  })

  it('keeps a malformed table and a custom type unchanged, byte for byte', () => {
    const pairs = [
      [portextFixtures.malformedTable, 'table'],
      [portextFixtures.customUnknown, 'pensieveMemory']
    ] as const
    for (const [value, type] of pairs) {
      const doc = ptToDoc(value)
      const unknownIndex = value.findIndex((block) => block._type === type)
      expect(doc.child(unknownIndex).type.name).toBe('unknown')
      expect(JSON.stringify(convert(value)[unknownIndex])).toBe(JSON.stringify(value[unknownIndex]))
    }
  })

  it('keeps two adjacent links with different keys as two links', () => {
    const [block] = portextFixtures.adjacentLinks
    if (block?._type !== 'block') throw new Error('fixture')
    const [first, second] = block.markDefs!
    const doc = ptToDoc(portextFixtures.adjacentLinks)
    const links = doc
      .child(0)
      .children.map((node) => node.marks.find((m) => m.type.name === 'link'))
    expect(links[0]?.attrs).toMatchObject({ href: first!.href, key: first!._key })
    expect(links[1]?.attrs).toMatchObject({ href: second!.href, key: second!._key })
    const [out] = convert(portextFixtures.adjacentLinks)
    expect(out).toHaveProperty('markDefs', block.markDefs)
  })

  it('keeps one text carrying two links', () => {
    const doc = ptToDoc(portextFixtures.overlappingLinks)
    const middle = doc.child(0).child(1)
    expect(middle.marks.filter((mark) => mark.type.name === 'link')).toHaveLength(2)
  })

  it('turns a newline in a span into a hard break with the span marks and back', () => {
    const [block] = portextFixtures.hardBreaks
    const first = ptToDoc([block!]).child(0).child(0)
    expect(first.text).toBe('Harry')
    const breakNode = ptToDoc([block!]).child(0).child(1)
    expect(breakNode.type.name).toBe('hard_break')
    expect(breakNode.marks.map((mark) => mark.type.name).toSorted()).toEqual(['span', 'strong'])
  })

  it('keeps two adjacent spans with the same marks apart', () => {
    const value = [blockOf([spanOf('Harry ', 'bbbbbbbbbbbb'), spanOf('Potter', 'cccccccccccc')])]
    expect(ptToDoc(asValue(value)).child(0).childCount).toBe(2)
    expect(convert(value)).toStrictEqual(value)
  })
})

describe('portext convert: the empty value', () => {
  it('is a document of one empty textblock with no key', () => {
    const doc = ptToDoc([])
    expect(doc.childCount).toBe(1)
    expect(doc.child(0).type.name).toBe('textblock')
    expect(doc.child(0).content.size).toBe(0)
    expect(doc.child(0).attrs.key).toBeNull()
    expect(() => doc.check()).not.toThrow()
    expect(docToPt(doc)).toStrictEqual([])
  })

  it('is not the empty value once the block has a style or a list', () => {
    for (const attrs of [{ style: 'h1' }, { listItem: 'bullet', level: 1 }]) {
      const doc = schema.topNodeType.create(null, [schema.nodes.textblock!.create(attrs)])
      const value = docToPt(doc)
      expect(value).toHaveLength(1)
      expect(value[0]).toMatchObject({ _type: 'block', markDefs: [] })
    }
  })

  it('gives an empty block one empty span', () => {
    const [out] = loose(
      convert([blockOf([spanOf('', 'eeeeeeeeeeee')], { style: 'h1' }, 'ffffffffffff')])
    )
    expect(out).toMatchObject({
      _key: 'ffffffffffff',
      children: [{ _type: 'span', text: '', marks: [] }]
    })
    expect(out!.children[0]!._key).toMatch(hex12)
  })
})

describe('portext convert: canonical form', () => {
  it('turns a valid but non-canonical value into its canonical equal', () => {
    const input = [
      {
        _type: 'block',
        _key: 'aaaaaaaaaaaa',
        level: 2,
        title: 'not a block field',
        markDefs: [
          { _type: 'link', _key: 'lllllllllll1', href: 'https://example.com/a', title: null },
          { _type: 'link', _key: 'lllllllllll2', href: 'https://example.com/b' },
          { _type: 'link', _key: 'lllllllllll3', href: 'https://example.com/unused' }
        ],
        children: [
          {
            _type: 'span',
            _key: 'bbbbbbbbbbbb',
            text: 'Fawkes',
            marks: ['lllllllllll2', 'em', 'nonexistent', 'strong', 'lllllllllll1', 'em']
          },
          { _type: 'span', _key: 'cccccccccccc', text: '' },
          {
            _type: 'span',
            _key: 'dddddddddddd',
            text: ' sings',
            marks: ['highlight', 'lllllllllll1', 'lllllllllll2']
          }
        ]
      },
      {
        _type: 'block',
        _key: 'eeeeeeeeeeee',
        style: 'h2',
        listItem: 'task',
        checked: null,
        children: []
      }
    ]
    expect(convert(input)).toStrictEqual([
      {
        _type: 'block',
        _key: 'aaaaaaaaaaaa',
        style: 'normal',
        markDefs: [
          { _type: 'link', _key: 'lllllllllll2', href: 'https://example.com/b' },
          { _type: 'link', _key: 'lllllllllll1', href: 'https://example.com/a' }
        ],
        children: [
          {
            _type: 'span',
            _key: 'bbbbbbbbbbbb',
            text: 'Fawkes',
            marks: ['strong', 'em', 'lllllllllll2', 'lllllllllll1']
          },
          {
            _type: 'span',
            _key: 'dddddddddddd',
            text: ' sings',
            marks: ['lllllllllll2', 'lllllllllll1']
          }
        ]
      },
      {
        _type: 'block',
        _key: 'eeeeeeeeeeee',
        style: 'h2',
        listItem: 'task',
        markDefs: [],
        children: [expect.objectContaining({ _type: 'span', text: '', marks: [] })]
      }
    ])
  })

  it('merges adjacent spans that the document cannot tell apart', () => {
    const doc = schema.topNodeType.create(null, [
      schema.nodes.textblock!.create({ key: 'aaaaaaaaaaaa' }, [
        schema.text('Harry'),
        schema.nodes.hard_break!.create(),
        schema.text('Potter')
      ])
    ])
    expect(docToPt(doc)).toMatchObject([{ children: [{ text: 'Harry\nPotter', marks: [] }] }])
  })
})

describe('portext convert: keys and repair', () => {
  it('gives a block, span, and callout block without a key a 12 hex key', () => {
    const input = [
      { _type: 'block', children: [{ _type: 'span', text: 'Hermione' }] },
      {
        _type: 'callout',
        tone: 'tip',
        content: [{ _type: 'block', children: [{ _type: 'span', text: 'Alohomora' }] }]
      },
      { _type: 'horizontal-rule' }
    ]
    const out = loose(convert(input))
    const keys = [
      out[0]!._key,
      out[0]!.children[0]!._key,
      out[1]!._key,
      out[1]!.content[0]!._key,
      out[1]!.content[0]!.children[0]!._key,
      out[2]!._key
    ]
    for (const key of keys) expect(key).toMatch(hex12)
    expect(out[0]).toMatchObject({ style: 'normal', children: [{ text: 'Hermione' }] })
    expect(out[1]).toMatchObject({ tone: 'tip', content: [{ children: [{ text: 'Alohomora' }] }] })
    // the keys of the first three levels differ from each other
    expect(new Set([keys[0], keys[2], keys[5]]).size).toBe(3)
  })

  it('repairs a missing _type, a span without text, and a block without children', () => {
    const out = loose(
      convert([
        {
          _key: 'aaaaaaaaaaaa',
          children: [
            { _key: 'bbbbbbbbbbbb', text: 'Dobby' },
            { _type: 'span', _key: 'cccccccccccc' }
          ]
        },
        { _type: 'block', _key: 'dddddddddddd', style: 'h3' }
      ])
    )
    expect(out[0]).toMatchObject({
      _type: 'block',
      children: [{ _type: 'span', _key: 'bbbbbbbbbbbb', text: 'Dobby' }]
    })
    // an empty span is dropped, like any other
    expect(out[0]!.children).toHaveLength(1)
    expect(out[1]).toMatchObject({
      _type: 'block',
      _key: 'dddddddddddd',
      style: 'h3',
      children: [{ _type: 'span', text: '' }]
    })
  })

  it('renames the second of two blocks that share a key, and of two spans', () => {
    const out = loose(
      convert([
        blockOf([spanOf('Sirius', 'bbbbbbbbbbbb', ['strong']), spanOf(' Black', 'bbbbbbbbbbbb')]),
        blockOf([spanOf('Remus Lupin', 'cccccccccccc')], {}, 'aaaaaaaaaaaa')
      ])
    )
    expect(out[0]!._key).toBe('aaaaaaaaaaaa')
    expect(out[1]!._key).toMatch(hex12)
    expect(out[1]!._key).not.toBe('aaaaaaaaaaaa')
    expect(out[0]!.children.map((child: Loose) => child._key)[0]).toBe('bbbbbbbbbbbb')
    expect(out[0]!.children[1]!._key).toMatch(hex12)
    expect(out[0]!.children[1]!._key).not.toBe('bbbbbbbbbbbb')
    expect(out[0]!.children.map((child: Loose) => child.text)).toEqual(['Sirius', ' Black'])
  })

  it('repairs a duplicate key in a run of three', () => {
    const out = convert([
      { _type: 'horizontal-rule', _key: 'aaaaaaaaaaaa' },
      { _type: 'horizontal-rule', _key: 'aaaaaaaaaaaa' },
      { _type: 'horizontal-rule', _key: 'aaaaaaaaaaaa' }
    ])
    expect(new Set(keysOf(out)).size).toBe(3)
    expect(keysOf(out)[0]).toBe('aaaaaaaaaaaa')
  })

  it('keeps an unknown type and a malformed known block as they are', () => {
    const memory = { _type: 'pensieveMemory', _key: 'mmmmmmmmmmmm', owner: 'Severus Snape' }
    const badCallout = {
      _type: 'callout',
      _key: 'cccccccccccc',
      tone: 'tip',
      content: [{ _type: 'image', _key: 'iiiiiiiiiiii', src: '/a.png' }]
    }
    const badTone = { _type: 'callout', _key: 'tttttttttttt', tone: 'sorting-hat', content: [] }
    const badCode = { _type: 'code', _key: 'kkkkkkkkkkkk', code: 42 }
    const badBlock = {
      _type: 'block',
      _key: 'bbbbbbbbbbbb',
      children: [{ _type: 'stock-ticker', _key: 'ssssssssssss' }]
    }
    const input = [memory, badCallout, badTone, badCode, badBlock]
    const doc = ptToDoc(asValue(input))
    expect(doc.children.map((node) => node.type.name)).toEqual(Array(5).fill('unknown'))
    expect(convert(input)).toStrictEqual(input)
  })

  it('drops what is not an object', () => {
    expect(
      convert([null, 3, 'x', { _type: 'horizontal-rule', _key: 'aaaaaaaaaaaa' }])
    ).toStrictEqual([{ _type: 'horizontal-rule', _key: 'aaaaaaaaaaaa' }])
    expect(convert(undefined)).toStrictEqual([])
  })
})

describe('portext convert: a document built by hand', () => {
  it('assigns keys to blocks, spans, links, and callouts, all unique', () => {
    const bold = schema.marks.strong!.create()
    const doc = schema.topNodeType.create(null, [
      textblock({}, [schema.text('The Order ', [bold]), schema.text('of the Phoenix')]),
      schema.nodes.callout!.create({ tone: 'note' }, [textblock({}, [schema.text('Fawkes')])]),
      schema.nodes.horizontal_rule!.create(),
      schema.nodes.code_block!.create({ code: 'lumos' }),
      schema.nodes.image!.create({ src: '/a.png' }),
      schema.nodes.embed!.create({ url: 'https://example.com' })
    ])
    const out = loose(docToPt(doc))
    const keys = [
      ...out.map((block) => block._key),
      ...out[0]!.children.map((span: Loose) => span._key),
      out[1]!.content[0]!._key,
      out[1]!.content[0]!.children[0]!._key
    ]
    for (const key of keys) expect(key).toMatch(hex12)
    expect(new Set(keys).size).toBe(keys.length)
    expect(out[0]).toMatchObject({
      style: 'normal',
      markDefs: [],
      children: [
        { text: 'The Order ', marks: ['strong'] },
        { text: 'of the Phoenix', marks: [] }
      ]
    })
    expect(out[3]).toStrictEqual({ _type: 'code', _key: out[3]!._key, code: 'lumos' })
  })

  it('merges links with no key and equal attributes into one markDef, and splits other ones', () => {
    const link = (href: string, key: string | null = null) =>
      schema.marks.link!.create({ href, key })
    const a = link('https://example.com/a')
    const doc = schema.topNodeType.create(null, [
      textblock({ key: 'aaaaaaaaaaaa' }, [
        schema.text('Dumbledore', [a]),
        schema.nodes.hard_break!.create(null, null, [a]),
        schema.text('Grindelwald', [link('https://example.com/b')]),
        schema.text('Aberforth', [link('https://example.com/a', 'kkkkkkkkkkkk')]),
        // the same key with another href cannot share the markDef
        schema.text('Ariana', [link('https://example.com/c', 'kkkkkkkkkkkk')])
      ])
    ])
    const [out] = loose(docToPt(doc))
    const defs = out!.markDefs as Array<{ _key: string; href: string }>
    expect(defs.map((def) => def.href)).toEqual([
      'https://example.com/a',
      'https://example.com/b',
      'https://example.com/a',
      'https://example.com/c'
    ])
    expect(new Set(defs.map((def) => def._key)).size).toBe(4)
    expect(defs[2]!._key).toBe('kkkkkkkkkkkk')
    expect(out!.children.map((span: Loose) => [span.text, span.marks])).toStrictEqual([
      ['Dumbledore\n', [defs[0]!._key]],
      ['Grindelwald', [defs[1]!._key]],
      ['Aberforth', [defs[2]!._key]],
      ['Ariana', [defs[3]!._key]]
    ])
  })

  it('stamps a fresh key on a block that repeats a sibling key after a split', () => {
    const doc = schema.topNodeType.create(null, [
      textblock({ key: 'aaaaaaaaaaaa' }, [schema.text('Harry')]),
      textblock({ key: 'aaaaaaaaaaaa' }, [schema.text('Potter')])
    ])
    const out = docToPt(doc)
    expect(keysOf(out)[0]).toBe('aaaaaaaaaaaa')
    expect(keysOf(out)[1]).toMatch(hex12)
    expect(keysOf(out)[1]).not.toBe('aaaaaaaaaaaa')
  })

  it('gives the pieces of one span that took different marks different keys', () => {
    const key = schema.marks.span!.create({ key: 'ssssssssssss' })
    const bold = schema.marks.strong!.create()
    const doc = schema.topNodeType.create(null, [
      textblock({ key: 'aaaaaaaaaaaa' }, [
        schema.text('Ha', [key]),
        schema.text('rr', [key, bold]),
        schema.text('y', [key])
      ])
    ])
    const [out] = loose(docToPt(doc))
    expect(out!.children.map((span: Loose) => span.text)).toEqual(['Ha', 'rr', 'y'])
    expect(out!.children[0]!._key).toBe('ssssssssssss')
    expect(new Set(keysOf(out!.children)).size).toBe(3)
  })
})

// ── Mentions, snippets, column widths, key generators ──────────────────────────────

const counter = () => {
  let count = 0
  return () => `k${++count}`
}
const mentionOf = (key: string, fields: object = {}) => ({
  _type: 'mention',
  _key: key,
  id: 'rl',
  label: 'Robert Langdon',
  ...fields
})
const snippetOf = (fields: object = {}) => ({
  _type: 'snippet',
  _key: 'sn',
  html: '<p>Hogwarts</p>',
  css: '',
  js: '',
  mode: 'isolated',
  ...fields
})
const tableOf = (fields: object = {}) => ({
  _type: 'table',
  _key: 'tt',
  headerRows: 0,
  rows: [0, 1].map((row) => ({
    _type: 'row',
    _key: `r${row}`,
    cells: [0, 1, 2].map((cell) => ({
      _type: 'cell',
      _key: `c${row}${cell}`,
      value: [blockOf([spanOf('x', `s${row}${cell}`)], {}, `b${row}${cell}`)]
    }))
  })),
  ...fields
})
const nameOf = (value: unknown) => ptToDoc(asValue(value)).firstChild!.type.name
const colwidths = (value: unknown) =>
  ptToDoc(asValue([value]))
    .firstChild!.child(0)
    .children.map((cell) => cell.attrs.colwidth)

describe('portext convert: mentions', () => {
  const block = blockOf([
    spanOf('Ask ', 'sa'),
    mentionOf('m1', { kind: 'person' }),
    spanOf(' and ', 'sb'),
    mentionOf('m2')
  ])

  it('is an inline atom with its id, label, kind, and key', () => {
    const [mention] = ptToDoc(asValue([block])).firstChild!.children.filter(
      (child) => child.type.name === 'mention'
    )
    expect(mention!.isAtom).toBe(true)
    expect(mention!.attrs).toEqual({ id: 'rl', label: 'Robert Langdon', kind: 'person', key: 'm1' })
  })

  it('round-trips between two spans and at the end of a block, `kind` only when set', () => {
    expect(convert([block])).toStrictEqual([block])
  })

  it('writes a mention a command marked as a mention without marks, and splits the span', () => {
    const { strong } = schema.marks
    const doc = schema.topNodeType.create(null, [
      textblock({ key: 'b' }, [
        schema.text('a', [schema.marks.span!.create({ key: 's1' })]),
        schema.nodes.mention!.create({ id: 'x', label: 'Ron', key: 'm' }, null, [strong!.create()]),
        schema.text('b', [schema.marks.span!.create({ key: 's2' })])
      ])
    ])
    const [out] = loose(docToPt(doc))
    expect(out!.children.map((child) => [child._key, child.marks])).toEqual([
      ['s1', []],
      ['m', undefined],
      ['s2', []]
    ])
  })

  it.each([
    ['no id', { id: undefined }],
    ['an empty id', { id: '' }],
    ['a label that is not a string', { label: 3 }],
    ['an empty label', { label: '' }],
    ['a kind that is not a string', { kind: 5 }]
  ])('leaves the block unknown, unchanged, for a mention with %s', (_name, fields) => {
    const bad = blockOf([spanOf('Ask ', 'sa'), mentionOf('m1', fields)], {}, 'bad')
    const good = blockOf([spanOf('Fine', 'sg')], {}, 'good')
    expect(nameOf([bad])).toBe('unknown')
    expect(convert([bad, good])).toStrictEqual([bad, good])
  })

  it('gives a mention a key of its own, unique among the spans of its block', () => {
    const twice = blockOf([mentionOf('same'), mentionOf('same'), spanOf('x', 'same')])
    const keys = loose(convert([twice]))[0]!.children.map((child) => child._key)
    expect(keys[0]).toBe('same')
    expect(new Set(keys).size).toBe(3)
  })
})

describe('portext convert: snippets', () => {
  it('round-trips all four fields', () => {
    const value = [snippetOf({ css: 'p { color: red; }', js: 'alert(1)', mode: 'inline' })]
    expect(convert(value)).toStrictEqual(value)
    expect(ptToDoc(asValue(value)).firstChild!.attrs).toMatchObject({
      html: '<p>Hogwarts</p>',
      css: 'p { color: red; }',
      js: 'alert(1)',
      mode: 'inline'
    })
  })

  it('fills the fields that are absent: empty code, and the isolated mode', () => {
    expect(convert([{ _type: 'snippet', _key: 'sn', html: '<b>x</b>' }])).toStrictEqual([
      snippetOf({ html: '<b>x</b>' })
    ])
  })

  it.each([
    ['html that is not a string', { html: 5 }],
    ['css that is not a string', { css: ['a'] }],
    ['js that is not a string', { js: {} }],
    ['another mode', { mode: 'popup' }]
  ])('leaves a snippet with %s unknown, unchanged', (_name, fields) => {
    const bad = snippetOf(fields)
    expect(nameOf([bad])).toBe('unknown')
    expect(convert([bad])).toStrictEqual([bad])
  })
})

describe('portext convert: column widths', () => {
  it('sets the width on every cell of its column, and nothing on a column without one', () => {
    const widths = colwidths(tableOf({ columnWidths: [120, null, 240] }))
    expect(widths).toEqual([[120], null, [240]])
    const lastRow = ptToDoc(
      asValue([tableOf({ columnWidths: [120, null, 240] })])
    ).firstChild!.child(1)
    expect(lastRow.children.map((cell) => cell.attrs.colwidth)).toEqual([[120], null, [240]])
  })

  it('round-trips, and is absent when no column has a width', () => {
    const wide = tableOf({ columnWidths: [120, null, 240] })
    expect(convert([wide])).toStrictEqual([{ ...wide, headerRows: 0 }])
    expect(convert([tableOf({ columnWidths: [null, null, null] })])[0]).not.toHaveProperty(
      'columnWidths'
    )
    expect(convert([tableOf()])[0]).not.toHaveProperty('columnWidths')
  })

  it.each([
    ['too few entries', [120, null]],
    ['too many entries', [1, 2, 3, 4]],
    ['a zero', [0, null, null]],
    ['a negative number', [-5, null, null]],
    ['a fraction', [10.5, null, null]],
    ['a string', ['wide', null, null]],
    ['a value that is not an array', 'wide']
  ])('leaves a table with %s unknown, unchanged', (_name, columnWidths) => {
    const bad = tableOf({ columnWidths })
    expect(nameOf([bad])).toBe('unknown')
    expect(convert([bad])).toStrictEqual([bad])
  })

  it('writes whole pixels from what `columnResizing` left, and none below half a pixel', () => {
    const doc = ptToDoc(asValue([tableOf()]))
    const { table_cell: cell } = schema.nodes
    const withWidths = (widths: Array<number[] | null>) => {
      const rows = doc.firstChild!.children.map((row) =>
        row.type.create(
          row.attrs,
          row.children.map((c, index) =>
            cell!.create({ ...c.attrs, colwidth: widths[index] }, c.content)
          )
        )
      )
      return docToPt(
        schema.topNodeType.create(null, [doc.firstChild!.type.create(doc.firstChild!.attrs, rows)])
      )
    }
    expect(loose(withWidths([[100.6], [0.4], [96.2]]))[0]).toHaveProperty('columnWidths', [
      101,
      null,
      96
    ])
  })

  it('reads the widths from the first row only', () => {
    const doc = ptToDoc(asValue([tableOf({ columnWidths: [120, null, null] })]))
    const [table] = doc.children
    const [first, second] = table!.children
    const { table_cell: cell } = schema.nodes
    const reset = first!.type.create(
      first!.attrs,
      first!.children.map((c) => cell!.create({ ...c.attrs, colwidth: null }, c.content))
    )
    const next = schema.topNodeType.create(null, [
      table!.type.create(table!.attrs, [reset, second!])
    ])
    expect(loose(docToPt(next))[0]).not.toHaveProperty('columnWidths')
  })
})

const unkeyed = (text: string) => ({
  _type: 'block',
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', text, marks: [] }]
})

describe('portext convert: the key generator', () => {
  it('makes every missing key with the generator, and keeps the keys that are there', () => {
    const keyGenerator = counter()
    const doc = ptToDoc(
      asValue([unkeyed('Harry'), blockOf([spanOf('Ron', 'sr')], {}, 'kept')]),
      undefined,
      { keyGenerator }
    )
    const out = loose(docToPt(doc, { keyGenerator }))
    expect(out[1]!._key).toBe('kept')
    expect(out[1]!.children[0]!._key).toBe('sr')
    expect(out[0]!._key).toMatch(/^k\d+$/)
    expect(out[0]!.children[0]!._key).toMatch(/^k\d+$/)
    expect(out[0]!._key).not.toBe(out[0]!.children[0]!._key)
  })

  it('writes the keys a document lacks with the generator, and never touches the ones it has', () => {
    const doc = schema.topNodeType.create(null, [
      textblock({ key: 'stored' }, [schema.text('Harry')]),
      textblock({}, [schema.text('Ron')])
    ])
    const out = loose(docToPt(doc, { keyGenerator: counter() }))
    expect(out[0]!._key).toBe('stored')
    expect(out[1]!._key).toMatch(/^k\d+$/)
    expect(out[0]!.children[0]!._key).toMatch(/^k\d+$/)
  })

  it('asks again for a key that a sibling or a stored key has', () => {
    const answers = ['stored', 'stored', 'fresh', 'fresh2']
    const doc = schema.topNodeType.create(null, [
      textblock({}, [schema.text('Harry')]),
      textblock({ key: 'stored' }, [schema.text('Ron')])
    ])
    const out = loose(docToPt(doc, { keyGenerator: () => answers.shift() ?? 'zzz' }))
    expect(out[1]!._key).toBe('stored')
    // `stored` was answered twice and refused twice: it belongs to the second block.
    expect(['fresh', 'fresh2']).toContain(out[0]!._key)
    expect(out[0]!.children[0]!._key).not.toBe('stored')
    expect(out[0]!.children[0]!._key).not.toBe(out[0]!._key)
  })

  it('ends a duplicate with a new key from the generator, the first one keeping its own', () => {
    const value = [blockOf([spanOf('a', 'sa')], {}, 'dup'), blockOf([spanOf('b', 'sb')], {}, 'dup')]
    const out = loose(convert(value))
    expect(out[0]!._key).toBe('dup')
    expect(out[1]!._key).not.toBe('dup')
    const counted = loose(docToPt(ptToDoc(asValue(value), undefined, { keyGenerator: counter() })))
    expect(counted[1]!._key).toMatch(/^k\d+$/)
  })

  it('throws, naming the generator, when it only ever gives one key', () => {
    const constant = { keyGenerator: () => 'same' }
    expect(() => ptToDoc(asValue([unkeyed('Harry'), unkeyed('Ron')]), undefined, constant)).toThrow(
      /keyGenerator/
    )
    const doc = schema.topNodeType.create(null, [
      textblock({}, [schema.text('Harry')]),
      textblock({}, [schema.text('Ron')])
    ])
    expect(() => docToPt(doc, constant)).toThrow(/keyGenerator/)
  })

  it('is stable: a document that ends in an empty paragraph reads the same twice', () => {
    const doc = ptToDoc(
      asValue([snippetOf(), blockOf([spanOf('', 'se')], {}, 'tail')]),
      undefined,
      { keyGenerator: counter() }
    )
    const first = docToPt(doc)
    expect(docToPt(doc)).toStrictEqual(first)
    expect(docToPt(ptToDoc(asValue(first)))).toStrictEqual(first)
    expect(loose(first)[1]!.children).toHaveLength(1)
  })
})

describe('portext convert: an unknown block', () => {
  it('gets a new key when a sibling holds the same one, as every other block does', () => {
    const unknown = { _type: 'cryptex', _key: 'uuuuuuuuuuuu', code: 'ORCHID' }
    const node = ptToDoc(asValue([unknown])).child(0)
    expect(node.type.name).toBe('unknown')
    const doc = schema.topNodeType.create(null, [node, node])
    const keys = keysOf(docToPt(doc))
    expect(keys[0]).toBe('uuuuuuuuuuuu')
    expect(new Set(keys).size).toBe(2)
  })
})

describe('portext convert: a cleared document', () => {
  it('is the empty value although the empty block holds a key', () => {
    const doc = schema.topNodeType.create(null, [
      schema.nodes.textblock!.create({ key: 'dddddddddddd' })
    ])
    expect(docToPt(doc)).toStrictEqual([])
  })
})

const longValue = (count: number): PortextValue =>
  Array.from({ length: count }, (_, index) => ({
    _type: 'block',
    _key: `k${index}`,
    style: 'normal',
    markDefs: [],
    children: [
      { _type: 'span', _key: `s${index}`, text: `Sophie Neveu, riddle ${index}`, marks: [] }
    ]
  }))

describe('portext convert: a long document', () => {
  it('converts 9,000 blocks in well under the quadratic time the key check once took', () => {
    const value = longValue(9000)
    const start = performance.now()
    const doc = ptToDoc(value)
    // The scan of every sibling for every block took close to three seconds here.
    expect(performance.now() - start).toBeLessThan(1000)
    expect(doc.childCount).toBe(9000)
  })

  it('still ends a duplicate and fills a missing key inside a long level', () => {
    const value = longValue(3000)
    value[2500] = { ...value[2500]!, _key: 'k10' }
    Reflect.deleteProperty(value[700]!, '_key')
    const keys = docToPt(ptToDoc(value)).map((block) => block._key)
    expect(new Set(keys).size).toBe(3000)
    expect(keys[10]).toBe('k10')
    expect(keys[2500]).not.toBe('k10')
    expect(keys[700]).toMatch(hex12)
  })
})

// One block rewritten the way an edit does it: a new node that keeps its keys, in the old document.
const edited = (doc: Node, index: number, text: string) => {
  const block = loose(docToPt(doc))[index]!
  const rewritten = { ...block, children: [{ ...block.children[0]!, text }] }
  return doc.copy(doc.content.replaceChild(index, ptToDoc(asValue([rewritten])).child(0)))
}
// A copy no cache entry knows: the same content in new node objects.
const cold = (doc: Node) => Node.fromJSON(schema, doc.toJSON())
// A browser clock can tick in whole milliseconds: time the conversions together.
const timed = (docs: Node[]) => {
  const start = performance.now()
  for (const doc of docs) docToPt(doc)
  return performance.now() - start
}

describe('portext convert: the block cache', () => {
  it('reads a block that did not change instead of converting it again', () => {
    const doc = ptToDoc(longValue(50))
    const first = docToPt(doc)
    const second = docToPt(doc)
    expect(second).toStrictEqual(first)
    expect(second.every((block, index) => block === first[index])).toBe(true)
    const next = docToPt(edited(doc, 7, 'Robert Langdon'))
    expect(next[7]).not.toBe(first[7])
    expect(next.filter((block, index) => block === first[index])).toHaveLength(49)
  })

  it('gives what a cold conversion gives after an edit', () => {
    const doc = ptToDoc(Object.values(portextFixtures).flat())
    docToPt(doc)
    const next = edited(doc, 1, 'Dobby is a free elf')
    expect(docToPt(next)).toStrictEqual(docToPt(cold(next)))
    expect(docToPt(doc)).toStrictEqual(docToPt(cold(doc)))
  })

  it('writes every fixture the way a cold conversion does, warm', () => {
    for (const [, value] of fixtures) {
      const doc = ptToDoc(value)
      const warm = docToPt(doc)
      expect(docToPt(doc)).toStrictEqual(warm)
      expect(docToPt(cold(doc))).toStrictEqual(warm)
    }
  })

  it('never keeps a generated key: the next call, and another generator, make their own', () => {
    const doc = schema.topNodeType.create(null, [
      textblock({}, [schema.text('Hermione')]),
      textblock({ key: 'kept' }, [schema.text('Ron')])
    ])
    const first = loose(docToPt(doc, { keyGenerator: counter() }))
    const other = loose(docToPt(doc, { keyGenerator: () => 'mine' }))
    expect(first[0]!._key).toMatch(/^k\d+$/)
    expect(other[0]!._key).toBe('mine')
    expect(other[1]!._key).toBe('kept')
  })

  it('ends a duplicate that a cached block meets in its new place', () => {
    const doc = ptToDoc(longValue(3))
    const [one, two] = docToPt(doc)
    expect(keysOf([one, two])).toStrictEqual(['k0', 'k1'])
    // A pasted copy of `k1` now comes first: the cached `k1` is the second of its key.
    const pasted = textblock({ key: 'k1' }, [schema.text('Brown')])
    const moved = doc.copy(doc.content.replaceChild(0, pasted))
    const keys = keysOf(docToPt(moved))
    expect(keys[0]).toBe('k1')
    expect(new Set(keys).size).toBe(3)
  })

  it('holds plain data, and no node', () => {
    const doc = ptToDoc(Object.values(portextFixtures).flat())
    const value = docToPt(doc)
    // A block that held its node would keep the document alive in the map.
    expect(structuredClone(value)).toStrictEqual(value)
    expect(JSON.stringify(value)).not.toContain('"type":{"name"')
  })

  it('converts a 5,000 block document after a one-block edit faster than from nothing', () => {
    const doc = ptToDoc(longValue(5000))
    // The value of the previous keystroke; every block of it is cached now.
    docToPt(doc)
    const runs = 20
    const edits = Array.from({ length: runs }, (_, run) =>
      edited(doc, 100 + run, `Keystroke ${run}`)
    )
    const uncached = edits.map(cold)
    // Both sides run on the same machine, so a slow CI runner slows them alike; a fixed limit fails there.
    const warm = timed(edits)
    const full = timed(uncached)
    expect(warm).toBeLessThan(full / 2)
  })
})

/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { portextCalloutTones, portextDecorators } from './schema'
import type {
  PortextBlock,
  PortextCallout,
  PortextLinkMarkDef,
  PortextMention,
  PortextSpan,
  PortextTable,
  PortextTableCell,
  PortextTableRow,
  PortextTextBlock,
  PortextValue
} from './types'

// Sample values in canonical form (see `convert.ts`): `docToPt(ptToDoc(x))` equals `x`. Keys are
// 12 hex characters counted up in the order the fixtures are built, so a run is reproducible.

let counter = 0
const key = () => (++counter).toString(16).padStart(12, '0')

const span = (text: string, marks: string[] = []): PortextSpan => ({
  _type: 'span',
  _key: key(),
  text,
  marks
})

const link = (href: string, fields: { title?: string; blank?: boolean } = {}) =>
  ({ _type: 'link', _key: key(), href, ...fields }) satisfies PortextLinkMarkDef

const mention = (id: string, label: string, kind?: string): PortextMention => ({
  _type: 'mention',
  _key: key(),
  id,
  label,
  ...(kind ? { kind } : null)
})

const block = (
  children: Array<PortextSpan | PortextMention>,
  fields: Partial<Omit<PortextTextBlock, '_type' | '_key' | 'children' | 'markDefs'>> = {},
  markDefs: PortextLinkMarkDef[] = []
): PortextTextBlock => ({
  _type: 'block',
  _key: key(),
  style: 'normal',
  ...fields,
  markDefs,
  children
})

const text = (words: string, fields: Parameters<typeof block>[1] = {}) =>
  block([span(words)], fields)

const styles: PortextValue = [
  text('The Da Vinci Code', { style: 'h1' }),
  text('The Louvre', { style: 'h2' }),
  text('The Pyramid', { style: 'h3' }),
  text('The Rose Line', { style: 'h4' }),
  text('The Holy Grail', { style: 'h5' }),
  text('Priory of Sion', { style: 'h6' }),
  text('Jacques Saunière lay dying beneath the Grand Gallery.'),
  text('“The Teacher knows more than he says.”', { style: 'blockquote' })
]

const decoratorsEach: PortextValue = [
  block(
    portextDecorators.flatMap((decorator) => [
      span(`Robert Langdon, ${decorator}`, [decorator]),
      span(' and ')
    ])
  )
]

const decoratorsCombined: PortextValue = [
  block([
    span('Sophie Neveu', ['strong', 'em']),
    span(' decoded ', ['underline', 'strike-through']),
    span('the cryptex', ['strong', 'code']),
    span(', every mark at once: '),
    span('Opus Dei', [...portextDecorators]),
    span(' and the Grail', ['em', 'sub', 'sup'])
  ])
]

const adjacentLinks = (() => {
  const langdon = link('https://example.com/langdon', { title: 'Robert Langdon' })
  const neveu = link('https://example.com/neveu', { blank: true })
  return [
    block(
      [span('Langdon', [langdon._key]), span('Neveu', [neveu._key]), span(' solve the riddle')],
      {},
      [langdon, neveu]
    )
  ] satisfies PortextValue
})()

const linkAcrossMarks = (() => {
  const grail = link('https://example.com/grail')
  return [
    block(
      [
        span('Seek the '),
        span('Holy ', [grail._key]),
        span('Grail', ['strong', grail._key]),
        span(' beneath the Rose Line', ['em'])
      ],
      {},
      [grail]
    )
  ] satisfies PortextValue
})()

// One piece of text with two annotations: PT allows it, so the PM link mark must too.
const overlappingLinks = (() => {
  const teacher = link('https://example.com/teacher')
  const remy = link('https://example.com/remy', { title: 'Remy Legaludec' })
  return [
    block(
      [
        span('The Teacher', [teacher._key]),
        span(' is ', [teacher._key, remy._key]),
        span('Leigh Teabing', [remy._key])
      ],
      {},
      [teacher, remy]
    )
  ] satisfies PortextValue
})()

const hardBreaks: PortextValue = [
  block([
    span('Harry\nRon\nHermione', ['strong']),
    span(' and the trio\n'),
    span('Hogwarts\n\nGryffindor', ['em'])
  ])
]

const listLevels = (listItem: 'bullet' | 'number', words: string[]) =>
  [1, 2, 3, 2, 1].map((level, index) => text(words[index]!, { listItem, level }))

const bulletList: PortextValue = [
  text('The founders of Hogwarts:'),
  ...listLevels('bullet', ['Godric Gryffindor', 'Sword', 'Ruby hilt', 'Helga Hufflepuff', 'Cup'])
]

const numberList: PortextValue = listLevels('number', [
  'Philosopher’s Stone',
  'Chamber of Secrets',
  'Prisoner of Azkaban',
  'Goblet of Fire',
  'Order of the Phoenix'
])

const tasks: PortextValue = [
  text('Find the Horcruxes', { listItem: 'task', level: 1, checked: false }),
  text('The diary', { listItem: 'task', level: 2, checked: true }),
  text('The locket', { listItem: 'task', level: 2, checked: false }),
  text('Nagini', { listItem: 'task', level: 3, checked: true }),
  text('Destroy the Elder Wand', { listItem: 'task', level: 1, checked: true })
]

const textAligns: PortextValue = [
  text('Platform nine and three-quarters', { textAlign: 'start', style: 'h2' }),
  text('Dear Mr. Potter, we are pleased to inform you…', { textAlign: 'center' }),
  text('Yours sincerely, Minerva McGonagall', { textAlign: 'end' }),
  text('It is our choices, Harry, that show what we truly are.', { textAlign: 'justify' }),
  text('Wands', { textAlign: 'center', listItem: 'bullet', level: 1 })
]

const codeBlocks: PortextValue = [
  {
    _type: 'code',
    _key: key(),
    language: 'rust',
    code: 'fn main() {\n    println!("Lumos maxima");\n}'
  },
  {
    _type: 'code',
    _key: key(),
    code: 'The Elder Wand,\nthe Resurrection Stone,\nthe Invisibility Cloak'
  },
  { _type: 'code', _key: key(), language: 'text', code: '' }
]

const images: PortextValue = [
  {
    _type: 'image',
    _key: key(),
    src: 'https://example.com/images/louvre-pyramid.jpg',
    alt: 'The glass pyramid of the Louvre at dusk',
    title: 'Le Louvre',
    width: 1280,
    height: 720
  },
  { _type: 'image', _key: key(), src: 'https://example.com/images/hogwarts-express.jpg' },
  { _type: 'image', _key: key(), src: '/images/rose-line.png', alt: '', width: 0 }
]

const horizontalRule: PortextValue = [
  text('Chapter 1'),
  { _type: 'horizontal-rule', _key: key() },
  text('Chapter 2')
]

const embeds: PortextValue = [
  {
    _type: 'embed',
    _key: key(),
    url: 'https://www.youtube.com/watch?v=hogwarts-legacy',
    provider: 'youtube'
  },
  { _type: 'embed', _key: key(), url: 'https://example.com/the-lost-symbol' }
]

const callouts: PortextValue = portextCalloutTones.map((tone): PortextCallout => ({
  _type: 'callout',
  _key: key(),
  tone,
  content: [text(`A ${tone} for Professor Langdon.`)]
}))

const calloutWithList: PortextValue = [
  {
    _type: 'callout',
    _key: key(),
    tone: 'warning',
    content: [
      text('Do not trust the Teacher.', { style: 'h4' }),
      text('Remy Legaludec', { listItem: 'bullet', level: 1 }),
      text('The butler', { listItem: 'number', level: 2 }),
      text('Fetch the keystone', { listItem: 'task', level: 1, checked: false }),
      block([span('Sir Isaac Newton', ['strong'])], { textAlign: 'center' })
    ]
  }
]

const cell = (...value: PortextTextBlock[]): PortextTableCell => ({
  _type: 'cell',
  _key: key(),
  value
})
const row = (...cells: PortextTableCell[]): PortextTableRow => ({
  _type: 'row',
  _key: key(),
  cells
})
const table = (fields: Omit<PortextTable, '_type' | '_key'>): PortextTable => ({
  _type: 'table',
  _key: key(),
  ...fields
})

// A header row, a column of each alignment, and a list in a cell.
const tableWithList: PortextValue = [
  table({
    headerRows: 1,
    alignment: ['left', null, 'right'],
    rows: [
      row(cell(text('House')), cell(text('Founder')), cell(text('Animal'))),
      row(
        cell(text('Slytherin')),
        cell(
          text('Salazar Slytherin', { listItem: 'bullet', level: 1 }),
          text('Parseltongue', { listItem: 'bullet', level: 2 })
        ),
        cell(text('Serpent'))
      )
    ]
  })
]

// The 3×3 of the plan: a header row and an alignment for every column.
const tableGrid: PortextValue = [
  table({
    headerRows: 1,
    alignment: ['left', 'center', 'right'],
    rows: [
      row(cell(text('Name')), cell(text('Role')), cell(text('Novel'))),
      row(cell(text('Robert Langdon')), cell(text('Symbologist')), cell(text('Angels & Demons'))),
      row(cell(text('Sophie Neveu')), cell(text('Cryptologist')), cell(text('The Da Vinci Code')))
    ]
  })
]

// No header and no alignment, and two header rows; marks and a link live inside cells.
const tableVariants: PortextValue = (() => {
  const brown = link('https://example.com/dan-brown')
  return [
    table({
      headerRows: 0,
      rows: [
        row(
          cell(block([span('Dan Brown', ['strong', brown._key])], {}, [brown])),
          cell(text('Inferno', { style: 'h4' }))
        ),
        row(cell(text('The Lost Symbol')), cell(text('Origin', { textAlign: 'center' })))
      ]
    }),
    table({
      headerRows: 2,
      alignment: [null, 'right'],
      rows: [
        row(cell(text('Hogwarts')), cell(text('Founders'))),
        row(cell(text('House')), cell(text('Animal'))),
        row(cell(text('Ravenclaw')), cell(text('Eagle')))
      ]
    })
  ]
})()

// Ragged rows: the second row has one cell too few. It cannot be a PM table, so it stays an
// `unknown` node, byte for byte.
const malformedTable: PortextValue = [
  text('Before the table'),
  table({
    headerRows: 1,
    rows: [row(cell(text('Wand')), cell(text('Core'))), row(cell(text('Elder')))]
  })
]

// Not a `PortextBlock`: a consumer's own type, which the editor keeps and does not understand.
const customUnknown: PortextValue = [
  text('Memories from the Pensieve'),
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a custom block is not in the `PortextBlock` union
  {
    _type: 'pensieveMemory',
    _key: key(),
    owner: 'Albus Dumbledore',
    depth: 3,
    sealed: false,
    tags: ['tom-riddle', 'horcrux'],
    nested: { silver: true, wisp: null }
  } as unknown as PortextBlock
]

const article: PortextValue = (() => {
  const brown = link('https://example.com/dan-brown', { title: 'Dan Brown' })
  return [
    text('Angels & Demons', { style: 'h1' }),
    block(
      [
        span('Robert Langdon races the clock in Rome, a novel by '),
        span('Dan Brown', ['strong', brown._key]),
        span('.')
      ],
      {},
      [brown]
    ),
    text('The four brandings', { style: 'h2' }),
    ...['Earth', 'Air', 'Fire', 'Water'].map((word) =>
      text(word, { listItem: 'number', level: 1 })
    ),
    { _type: 'horizontal-rule', _key: key() },
    {
      _type: 'callout',
      _key: key(),
      tone: 'important',
      content: [text('The antimatter canister has a battery of 24 hours.')]
    },
    { _type: 'code', _key: key(), language: 'text', code: 'ILLUMINATI' }
  ]
})()

// Widths on two of three columns, the middle one takes its share (D28).
const tableWidths: PortextValue = [
  table({
    headerRows: 1,
    alignment: [null, 'center', null],
    columnWidths: [120, null, 240],
    rows: [
      row(cell(text('House')), cell(text('Animal')), cell(text('Founder'))),
      row(cell(text('Gryffindor')), cell(text('Lion')), cell(text('Godric Gryffindor'))),
      row(cell(text('Slytherin')), cell(text('Serpent')), cell(text('Salazar Slytherin')))
    ]
  })
]

// Inline objects: a mention with and without `kind`, next to a mark and at the end of a block.
const mentions: PortextValue = [
  block([
    span('Ask '),
    mention('rl', 'Robert Langdon', 'person'),
    span(' about '),
    mention('sn', 'Sophie Neveu'),
    span(' and the cryptex.', ['em'])
  ]),
  block([span('Handed to '), mention('hp', 'Harry Potter', 'person')], {
    listItem: 'bullet',
    level: 1
  })
]

// Code and mode: an isolated snippet with all three, and an inline one that keeps its unused code.
const snippets: PortextValue = [
  {
    _type: 'snippet',
    _key: key(),
    html: '<h2>The Great Hall</h2>\n<p>Dinner is served.</p>',
    css: 'h2 { color: darkred; }',
    js: "document.querySelector('p').append('!')",
    mode: 'isolated'
  },
  {
    _type: 'snippet',
    _key: key(),
    html: '<p>A <b>Horcrux</b> hides in <code>```</code> and `ticks`.</p>',
    css: '',
    js: '',
    mode: 'inline'
  }
]

/** Every fixture by name; `[]` (the empty value) is `empty`. */
export const portextFixtures = {
  styles,
  decoratorsEach,
  decoratorsCombined,
  adjacentLinks,
  linkAcrossMarks,
  overlappingLinks,
  hardBreaks,
  bulletList,
  numberList,
  tasks,
  textAligns,
  codeBlocks,
  images,
  horizontalRule,
  embeds,
  callouts,
  calloutWithList,
  tableWithList,
  tableGrid,
  tableVariants,
  tableWidths,
  mentions,
  snippets,
  malformedTable,
  customUnknown,
  article,
  empty: []
} satisfies Record<string, PortextValue>

/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import type {
  PortextBlock,
  PortextCallout,
  PortextLinkMarkDef,
  PortextMention,
  PortextSnippet,
  PortextSpan,
  PortextTable,
  PortextTextBlock,
  PortextValue
} from '../../core/types'

// Stories only: fixed keys, so a story renders the same value every time.

let counter = 0
const key = () => `story${(++counter).toString(16).padStart(6, '0')}`

export const span = (text: string, marks: string[] = []): PortextSpan => ({
  _type: 'span',
  _key: key(),
  text,
  marks
})

type BlockFields = Partial<
  Pick<PortextTextBlock, 'style' | 'listItem' | 'level' | 'checked' | 'textAlign'>
>

/** A text block of the given spans; a plain string is one span. */
export function block(
  children: string | Array<PortextSpan | PortextMention>,
  fields: BlockFields = {},
  markDefs: PortextLinkMarkDef[] = []
): PortextTextBlock {
  return {
    _type: 'block',
    _key: key(),
    style: 'normal',
    ...fields,
    markDefs,
    children: typeof children === 'string' ? [span(children)] : children
  }
}

const owlLink: PortextLinkMarkDef = {
  _type: 'link',
  _key: 'owlpost',
  href: 'https://www.wizardingworld.com'
}

/** A letter with every kind of text the minimal toolbar makes. */
export const acceptanceLetter: PortextValue = [
  block('Acceptance letter', { style: 'h2' }),
  block(
    [
      span('Dear Mr. Potter, we are pleased to inform you that you have been accepted at '),
      span('Hogwarts School of Witchcraft and Wizardry', ['strong']),
      span('. Please read the '),
      span('enclosed list', ['owlpost']),
      span(' of books and equipment.')
    ],
    {},
    [owlLink]
  ),
  block('Bring with you', { style: 'h3' }),
  block('Three sets of plain work robes', { listItem: 'bullet', level: 1 }),
  block('One wand', { listItem: 'bullet', level: 1 }),
  block('A cauldron, pewter, standard size 2', { listItem: 'bullet', level: 1 }),
  block('Buy the books', { listItem: 'task', level: 1, checked: true }),
  block('Find platform nine and three-quarters', { listItem: 'task', level: 1, checked: false }),
  block('It does not do to dwell on dreams and forget to live.', { style: 'blockquote' })
]

/** A shorter one, for the stories that show several editors at once. */
export const shortLetter: PortextValue = [
  block('The Louvre, midnight. Robert Langdon found the curator on the floor of the Grand Gallery.')
]

/** The second letter of the Controlled story. */
export const secondLetter: PortextValue = [
  block('Message from the Priory', { style: 'h2' }),
  block('The Grail is not a cup. Sophie Neveu has the key; Langdon has the poem.')
]

export const emptyValue: PortextValue = []

/** A list and a paragraph, for the Keyboard story. */
export const keyboardLetter: PortextValue = [
  block('Sophie Neveu followed the cryptex to the Temple Church.'),
  block('Robert Langdon', { listItem: 'bullet', level: 1 }),
  block('Sophie Neveu', { listItem: 'bullet', level: 1 })
]

// ── Every block ───────────────────────────────────────────────────────────────────────────────

const link = (markKey: string, href: string, blank?: boolean): PortextLinkMarkDef => ({
  _type: 'link',
  _key: markKey,
  href,
  ...(blank === undefined ? null : { blank })
})

/** A callout of one paragraph. */
export const callout = (tone: PortextCallout['tone'], text: string): PortextCallout => ({
  _type: 'callout',
  _key: key(),
  tone,
  content: [block(text)]
})

/** A table of plain text cells; the first `headerRows` rows are the header. */
export function table(
  headerRows: number,
  alignment: PortextTable['alignment'],
  rows: string[][]
): PortextTable {
  return {
    _type: 'table',
    _key: key(),
    headerRows,
    alignment,
    rows: rows.map((cells) => ({
      _type: 'row',
      _key: key(),
      cells: cells.map((text) => ({ _type: 'cell', _key: key(), value: [block(text)] }))
    }))
  }
}

/** A block of a type the viewer has no component for, as a newer schema could store it. */
export function unknownBlock(type: string): PortextBlock {
  const custom: unknown = { _type: type, _key: key(), title: 'The Ministry of Magic' }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a custom block is not in the `PortextBlock` union
  return custom as PortextBlock
}

const markdownCode = `# The Da Vinci Code

- [x] Find the cryptex
- [ ] Solve the *riddle*

> The Grail is **not** a cup.

\`\`\`js
const key = 'Sophie Neveu'
\`\`\``

/** One block of every type, with a mark of every kind: the viewer's whole vocabulary. */
export const everyBlock: PortextValue = [
  block('The Order of the Phoenix', { style: 'h1' }),
  block(
    [
      span('Harry opened the letter: '),
      span('bold', ['strong']),
      span(', '),
      span('italic', ['em']),
      span(', '),
      span('underlined', ['underline']),
      span(', '),
      span('struck', ['strike-through']),
      span(', '),
      span('code', ['code']),
      span(', H'),
      span('2', ['sub']),
      span('O and E=mc'),
      span('2', ['sup']),
      span(', and a '),
      span('link to the Ministry', ['ministry']),
      span('.')
    ],
    {},
    [link('ministry', 'https://www.wizardingworld.com', true)]
  ),
  block('Centered, like the Great Hall banner.', { textAlign: 'center' }),
  block('The Philosopher’s Stone', { style: 'h2' }),
  block('The Chamber of Secrets', { style: 'h3' }),
  block('The Prisoner of Azkaban', { style: 'h4' }),
  block('The Goblet of Fire', { style: 'h5' }),
  block('The Half-Blood Prince', { style: 'h6' }),
  block('It does not do to dwell on dreams and forget to live.', { style: 'blockquote' }),
  block('Bring with you', { style: 'h3' }),
  block('Three sets of plain work robes', { listItem: 'bullet', level: 1 }),
  block('One wand', { listItem: 'bullet', level: 1 }),
  block('Core: phoenix feather', { listItem: 'bullet', level: 2 }),
  block('Wood: holly', { listItem: 'bullet', level: 2 }),
  block('Eleven inches', { listItem: 'bullet', level: 3 }),
  block('Climb the stairs', { listItem: 'number', level: 1 }),
  block('Find the corridor', { listItem: 'number', level: 1 }),
  block('Mind the third floor', { listItem: 'number', level: 2 }),
  block('Open the trapdoor', { listItem: 'number', level: 1 }),
  block('Buy the books', { listItem: 'task', level: 1, checked: true }),
  block('Find platform nine and three-quarters', { listItem: 'task', level: 1, checked: false }),
  {
    _type: 'code',
    _key: key(),
    language: 'markdown',
    code: markdownCode
  },
  { _type: 'code', _key: key(), language: 'js', code: "const wand = 'holly'\nwand.cast('lumos')" },
  {
    _type: 'image',
    _key: key(),
    src: '/favicon.svg',
    alt: 'The Hogwarts crest',
    width: 64,
    height: 64
  },
  { _type: 'horizontal-rule', _key: key() },
  callout('note', 'The Philosopher’s Stone is kept in Gringotts, vault 713.'),
  callout('tip', 'Tap the brick three up and two across.'),
  callout('important', 'Platform nine and three-quarters closes at eleven.'),
  callout('warning', 'Do not trust the Teacher.'),
  callout('caution', 'The Whomping Willow fights back.'),
  table(
    1,
    ['left', 'center', 'right'],
    [
      ['House', 'Founder', 'Points'],
      ['Gryffindor', 'Godric', '482'],
      ['Slytherin', 'Salazar', '472']
    ]
  ),
  { _type: 'embed', _key: key(), url: 'https://www.wizardingworld.com/news' },
  unknownBlock('prophecy')
]

/** Links and an image that must not become what they ask to be. */
export const unsafeValue: PortextValue = [
  block(
    [
      span('Click '),
      span('this', ['bad']),
      span(' or '),
      span('that', ['worse']),
      span(' or '),
      span('the owl', ['good']),
      span('.')
    ],
    {},
    [
      link('bad', 'javascript:alert(1)'),
      link('worse', 'data:text/html,<b>x</b>'),
      link('good', 'https://www.wizardingworld.com')
    ]
  ),
  { _type: 'image', _key: key(), src: 'javascript:alert(1)', alt: 'A trap' },
  block('The image above has an address that is not safe, so it is not drawn.')
]

/** A blocks of types the viewer does not know, between two it does. */
export const unknownValue: PortextValue = [
  block('A prophecy follows.'),
  unknownBlock('prophecy'),
  unknownBlock('horcrux'),
  block('Nothing else is lost.')
]

/** A value for the Views story: a heading, a paragraph with marks, and a list. */
export const priorySource: PortextValue = [
  block('The Priory of Sion', { style: 'h2' }),
  block([span('Sophie Neveu', ['strong']), span(' followed the cryptex to the Temple Church.')]),
  block('Robert Langdon', { listItem: 'bullet', level: 1 }),
  block('Sophie Neveu', { listItem: 'bullet', level: 1 })
]

/** The source of the Views story with a paragraph that markdown cannot hold in full. */
export const alignedValue: PortextValue = [
  block('The Louvre, midnight.', { textAlign: 'center' }),
  block('Robert Langdon found the curator on the floor of the Grand Gallery.')
]

// ── The full and compact presets ─────────────────────────────────────────────────────

/** The message of the compact composer: a Camerlengo line with two marks. */
export const camerlengoMessage: PortextValue = [
  block([
    span('Langdon, the four '),
    span('preferiti', ['em']),
    span(' are missing from the '),
    span('Sistine Chapel', ['strong']),
    span('.')
  ])
]

/** Three short blocks, to move around with the keyboard and the drag handle. */
export const vaticanBlocks: PortextValue = [
  block('The Vatican Archives', { style: 'h2' }),
  block('Vittoria Vetra studied the canister.'),
  block('Antimatter does not forgive.')
]

/** A text of exactly 40 characters and 6 words, for the footer. */
export const stonePage: PortextValue = [block("Harry Potter and the Philosopher's Stone")]

/** A line with a link in it, for the bubble menu. */
export const diagramNote: PortextValue = [
  block(
    [span('Read the '), span('Illuminati diagram', ['diagram']), span(' before midnight.')],
    {},
    [{ _type: 'link', _key: 'diagram', href: 'https://www.vatican.va' }]
  )
]

// ── Node views, mentions, snippets ───────────────────────────────────────────────────

/** An inline mention, as `onMentionSearch` would have made it. */
export const mention = (id: string, label: string, kind = 'person'): PortextMention => ({
  _type: 'mention',
  _key: key(),
  id,
  label,
  kind
})

export const code = (language: string, text: string): PortextBlock => ({
  _type: 'code',
  _key: key(),
  language,
  code: text
})

/** A letter in Arabic: a heading, a paragraph, a quote, a bullet list, a task, a callout, and code. */
export const arabicLetter: PortextValue = [
  block('القاعة الكبرى', { style: 'h2' }),
  block('فتح هاري بوتر الرسالة وقرأها على ضوء الشمعة.'),
  block('لا يليق بنا أن نغرق في الأحلام وننسى أن نعيش.', { style: 'blockquote' }),
  block('ثلاثة أثواب عمل بسيطة', { listItem: 'bullet', level: 1 }),
  block('عصا واحدة', { listItem: 'bullet', level: 1 }),
  block('اشترِ الكتب', { listItem: 'task', level: 1, checked: true }),
  callout('note', 'حجر الفيلسوف محفوظ في بنك غرينغوتس.'),
  code('js', "const wand = 'holly'")
]

export const snippet = (
  fields: Partial<Pick<PortextSnippet, 'html' | 'css' | 'js' | 'mode'>>
): PortextSnippet => ({
  _type: 'snippet',
  _key: key(),
  html: '',
  css: '',
  js: '',
  mode: 'isolated',
  ...fields
})

/** A cryptex riddle in JavaScript, three lines, for the code block. */
export const cryptex = code(
  'javascript',
  `const cryptex = ['V', 'I', 'T', 'R', 'U']\nconst word = cryptex.join('')\nconsole.log(word) // VITRU`
)

/** A table whose first two columns were resized and whose third takes the rest. */
export const resizedTable: PortextBlock = {
  ...table(
    1,
    ['left', 'center', 'right'],
    [
      ['House', 'Founder', 'Points'],
      ['Gryffindor', 'Godric', '482'],
      ['Ravenclaw', 'Rowena', '426']
    ]
  ),
  columnWidths: [160, 140, null]
}

/** The first chapter of a manuscript: every block the full preset can make, mentions and snippets in. */
export const manuscript: PortextValue = [
  block('The Priory of Sion', { style: 'h2' }),
  block([
    span('Curator '),
    mention('ps', 'Jacques Saunière'),
    span(' left a message for '),
    mention('sn', 'Sophie Neveu'),
    span(' and '),
    span('Robert Langdon', ['strong']),
    span(' on the floor of the Grand Gallery.')
  ]),
  cryptex,
  callout('warning', 'Do not trust the Teacher.'),
  block('Gringotts', { style: 'h3' }),
  block('Harry Potter and Hagrid went down to vault 713, where the Philosopher’s Stone lay.'),
  resizedTable,
  { _type: 'embed', _key: key(), url: 'https://www.wizardingworld.com/news' },
  snippet({
    html: '<h3>Hogwarts crest</h3><p class="motto">Draco dormiens nunquam titillandus</p>',
    css: '.motto { color: #7f4d1f; font-style: italic }',
    js: "document.querySelector('.motto').title = 'Never tickle a sleeping dragon'"
  }),
  snippet({ html: '<p>Hagrid’s <b>umbrella</b> is a wand.</p>', mode: 'inline' }),
  block('It does not do to dwell on dreams and forget to live.', { style: 'blockquote' })
]

/**
 * A frame from a provider on the allowlist and a link card. It is in a story of its own, not in
 * `everyBlock` or `manuscript`, because a docs page that embedded the frame would load the
 * provider's player (and its console messages) on every render of the page.
 */
export const embeds: PortextValue = [
  { _type: 'embed', _key: key(), url: 'https://vimeo.com/76979871', provider: 'vimeo' },
  { _type: 'embed', _key: key(), url: 'https://www.wizardingworld.com/news' }
]

/** The people the mention menu finds in the stories. */
export const people = [
  { id: 'hp', label: 'Harry Potter', description: 'Gryffindor' },
  { id: 'hg', label: 'Hermione Granger', description: 'Gryffindor' },
  { id: 'rw', label: 'Ron Weasley', description: 'Gryffindor' },
  { id: 'rl', label: 'Robert Langdon', description: 'Harvard University' },
  { id: 'sn', label: 'Sophie Neveu', description: 'Cryptology' }
]

/** `people` that contain `query`, as an async search would answer. */
export const findPeople = (query: string) =>
  Promise.resolve(
    people.filter(({ label }) => label.toLowerCase().includes(query.trim().toLowerCase()))
  )

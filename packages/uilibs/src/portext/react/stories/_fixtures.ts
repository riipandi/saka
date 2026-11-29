/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import type {
  PortextLinkMarkDef,
  PortextSpan,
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

type BlockFields = Partial<Pick<PortextTextBlock, 'style' | 'listItem' | 'level' | 'checked'>>

/** A text block of the given spans; a plain string is one span. */
export function block(
  children: string | PortextSpan[],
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

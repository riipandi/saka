/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { splitBlock } from 'prosemirror-commands'
import { NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { afterEach, describe, expect, it } from 'vitest'
import {
  addTableColumnAfter,
  addTableRowAfter,
  insertCallout,
  insertCodeBlock,
  insertDivider,
  insertEmbed,
  insertImage,
  insertMention,
  insertSlash,
  insertSnippet,
  insertTable,
  setLink
} from './commands'
import { docToPt, ptToDoc } from './convert'
import { dismissSlash, slashKey } from './plugins/slash'
import { computeStats, getStats } from './plugins/stats'
import { getSuggestion } from './plugins/suggest'
import { resolveFeatures } from './presets'
import { filterSlashItems, runSlashItem, slashItemsFor } from './slash-items'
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
  spansOf,
  valueOf
} from './test-editor'
import type { PortextCodeBlock, PortextTextBlock, PortextValue } from './types'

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

const features = resolveFeatures('full')
const items = slashItemsFor(features)
const titles: Record<string, string> = { h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3' }
const descriptions: Record<string, string> = {
  h1: 'The biggest heading',
  h2: 'A section heading',
  h3: 'A subsection heading',
  divider: 'A line between sections',
  table: 'Rows and columns'
}
const titleOf = ({ id }: { id: string }) => ({ title: titles[id] ?? id, description: '' })
const textOf = ({ id }: { id: string }) => ({
  title: titles[id] ?? id,
  description: descriptions[id] ?? ''
})

/** The first item the query finds, run the way Enter on the highlighted item runs it. */
const choose = (view: ReturnType<typeof createEditor>) => {
  const [first] = filterSlashItems(items, state(view).query, titleOf)
  return runSlashItem(first!)(view.state, view.dispatch)
}

const ids = (overrides: Parameters<typeof resolveFeatures>[1]) =>
  slashItemsFor(resolveFeatures('full', overrides)).map(({ id }) => id)

describe('portext slash menu items', () => {
  it('/h2 then Enter makes the block a heading 2 and removes the /h2 text', () => {
    const view = createEditor()
    type(view, '/h2')
    expect(choose(view)).toBe(true)
    expect(shape(view)).toEqual(['h2:'])
    expect(state(view).active).toBe(false)
    expect(textBlocksOf(view)[0]!.style).toBe('h2')
  })

  it('keeps the text before the / when the block is not empty', () => {
    const view = createEditor({ value: [paragraph('Accio ')] })
    cursorAtEndOf(view, 0)
    type(view, '/h2')
    choose(view)
    expect(shape(view)).toEqual(['h2:Accio '])
  })

  it('one undo brings the typed /h2 back, with the menu open again', () => {
    const view = createEditor()
    type(view, '/h2')
    choose(view)
    expect(undoSteps(view)).toBeGreaterThan(0)
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:/h2'])
    expect(state(view)).toMatchObject({ active: true, query: 'h2' })
  })

  it('/divider puts a rule in place of the empty line, then an empty line to type in', () => {
    const view = createEditor()
    type(view, '/divider')
    choose(view)
    expect(shape(view)).toEqual(['hr', 'normal:'])
  })

  it('a list item turns into a heading 1 and loses its list attributes', () => {
    const view = createEditor({ value: [paragraph('Sword', { listItem: 'bullet', level: 2 })] })
    cursorAtEndOf(view, 0)
    type(view, ' /h1')
    choose(view)
    expect(shape(view)).toEqual(['h1:Sword '])
  })

  it('is false, and changes nothing, when no menu is open', () => {
    const view = createEditor({ value: [paragraph('Harry')] })
    cursorAtEndOf(view, 0)
    const [h2] = filterSlashItems(items, 'h2', titleOf)
    expect(runSlashItem(h2!)(view.state, view.dispatch)).toBe(false)
    expect(shape(view)).toEqual(['normal:Harry'])
  })

  it('a dry run does not change the document', () => {
    const view = createEditor()
    type(view, '/h2')
    const [h2] = filterSlashItems(items, 'h2', titleOf)
    expect(runSlashItem(h2!)(view.state)).toBe(true)
    expect(shape(view)).toEqual(['normal:/h2'])
  })

  it('does not open when a code block is the selection', () => {
    const view = createEditor({
      value: [{ _type: 'code', _key: 'cccccccccccc', language: 'rust', code: 'fn main() {}' }]
    })
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)))
    expect(state(view).active).toBe(false)
    press(view, '/')
    expect(state(view).active).toBe(false)
  })

  it('offers no table, task, code, or callout item when their features are off', () => {
    expect(ids({})).toContain('table')
    expect(ids({ tables: false })).not.toContain('table')
    expect(ids({ taskLists: false })).not.toContain('task')
    expect(ids({ codeBlocks: false })).not.toContain('code')
    expect(ids({ callouts: false })).not.toContain('callout')
    expect(slashItemsFor(resolveFeatures('compact')).map(({ id }) => id)).not.toContain('table')
  })

  it('finds an item by its title or an alias, the exact word first', () => {
    const found = (query: string) => filterSlashItems(items, query, titleOf).map(({ id }) => id)
    expect(found('')).toHaveLength(items.length)
    expect(found('h2')[0]).toBe('h2')
    expect(found('heading')).toEqual(['h1', 'h2', 'h3'])
    expect(found('list')).toEqual(['bullet', 'number', 'task'])
    expect(found('TODO')).toEqual(['task'])
    expect(found('zzz')).toEqual([])
  })
})

const found = (query: string, text = textOf) =>
  filterSlashItems(items, query, text).map(({ id }) => id)

const accented = (item: { id: string }) => ({
  title: item.id === 'quote' ? 'Citação' : item.id,
  description: item.id === 'table' ? 'Linhas e colunas — éclair' : ''
})

describe('portext slash menu search', () => {
  it('/hea keeps the headings, in the order of the menu, and nothing else', () => {
    expect(found('hea')).toEqual(['h1', 'h2', 'h3'])
  })

  it('finds an item by an alias that is not in its title', () => {
    expect(found('todo')).toEqual(['task'])
    expect(found('hr')).toEqual(['divider'])
    // The alias of the numbered list, then "columns" holding it in a description.
    expect(found('ol')).toEqual(['number', 'table'])
    expect(found('admonition')).toEqual(['callout'])
  })

  it('finds an item by its description, a prefix of a word before a part of one', () => {
    // "section" starts a word in two descriptions; "subsection" only holds it, so it comes last.
    expect(found('sec')).toEqual(['h2', 'divider', 'h3'])
    expect(found('columns')).toEqual(['table'])
  })

  it('puts an exact alias before a longer prefix', () => {
    expect(found('h1')[0]).toBe('h1')
    expect(found('line')[0]).toBe('divider')
  })

  it('ignores case and accents in the query and in the words', () => {
    expect(found('HÉADING')).toEqual(['h1', 'h2', 'h3'])
    expect(found('citacao', accented)).toEqual(['quote'])
    expect(found('CITAÇÃO', accented)).toEqual(['quote'])
    expect(found('eclair', accented)).toEqual(['table'])
  })

  it('finds nothing for a query that is no title, alias, or description, and a space is not matched', () => {
    expect(found('zzz')).toEqual([])
    expect(found('   ')).toHaveLength(items.length)
  })

  it('a space after a query that found nothing closes the menu', () => {
    const view = createEditor()
    type(view, '/zzz')
    expect(state(view).active).toBe(true)
    expect(filterSlashItems(items, state(view).query, textOf)).toEqual([])
    type(view, ' ')
    expect(state(view).active).toBe(false)
  })
})

describe('portext insertSlash', () => {
  it('types a / in an empty block and opens the menu', () => {
    const view = createEditor()
    expect(insertSlash(view.state, view.dispatch)).toBe(true)
    expect(shape(view)).toEqual(['normal:/'])
    expect(state(view)).toMatchObject({ active: true, query: '' })
  })

  it('puts a space first after a word, so the / is allowed to open the menu', () => {
    const view = createEditor({ value: [paragraph('Harry')] })
    cursorAtEndOf(view, 0)
    insertSlash(view.state, view.dispatch)
    expect(shape(view)).toEqual(['normal:Harry /'])
    expect(state(view).active).toBe(true)
  })

  it('adds no space after a space, and is false in inline code', () => {
    const view = createEditor({ value: [paragraph('Harry ')] })
    cursorAtEndOf(view, 0)
    insertSlash(view.state, view.dispatch)
    expect(shape(view)).toEqual(['normal:Harry /'])
    const code = createEditor()
    press(code, 'e', { mod: true })
    expect(insertSlash(code.state, code.dispatch)).toBe(false)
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
    const spans = spansOf(out!.children)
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

// ── Phase 9a: the `@` trigger, mentions, the trailing node, the key generator ───────────────

const counterKeys = () => {
  let count = 0
  return () => `k${++count}`
}
const mentionsOn = { mentions: true }
const at = (view: ReturnType<typeof createEditor>) => getSuggestion(view.state, '@')!
const langdon = { id: 'rl', label: 'Robert Langdon', kind: 'person' }

describe('portext @ trigger', () => {
  it('is off by default, in every preset: no entry, and typing @ opens nothing', () => {
    for (const preset of ['minimal', 'compact', 'full'] as const) {
      expect(resolveFeatures(preset).mentions, preset).toBe(false)
      const view = createEditor({ preset })
      type(view, '@')
      expect(getSuggestion(view.state, '@'), preset).toBeUndefined()
    }
  })

  it('opens at the start of a block with the range and an empty query', () => {
    const view = createEditor({ features: mentionsOn })
    type(view, '@')
    expect(at(view)).toMatchObject({ active: true, from: 1, to: 2, query: '' })
  })

  it('reads the query as it is typed, slashes included', () => {
    const view = createEditor({ features: mentionsOn })
    type(view, '@rob/x')
    expect(at(view)).toMatchObject({ active: true, from: 1, to: 7, query: 'rob/x' })
  })

  it('opens after a space and after a line break, not in a word, an email, or after a bracket', () => {
    const view = createEditor({ features: mentionsOn })
    type(view, 'Ask @')
    expect(at(view)).toMatchObject({ active: true, from: 5, query: '' })
    const lines = createEditor({ features: mentionsOn })
    type(lines, 'Ask')
    press(lines, 'Enter', { shift: true })
    type(lines, '@')
    expect(at(lines).active).toBe(true)
    for (const text of ['harry@hogwarts.example', 'a@', '(@', 'x-@', '@@']) {
      const other = createEditor({ features: mentionsOn })
      type(other, text)
      expect(at(other).active, text).toBe(false)
    }
  })

  it('closes when the query would hold a space, or the cursor leaves it', () => {
    const view = createEditor({ features: mentionsOn })
    type(view, '@ro')
    expect(at(view).active).toBe(true)
    type(view, ' ')
    expect(at(view).active).toBe(false)
    const moved = createEditor({ value: [paragraph('Hermione')], features: mentionsOn })
    cursorAtEndOf(moved, 0)
    type(moved, ' @x')
    select(moved, 1)
    expect(at(moved).active).toBe(false)
  })

  it('does not open inside inline code', () => {
    const view = createEditor({ features: mentionsOn })
    press(view, 'e', { mod: true })
    type(view, '@')
    expect(at(view).active).toBe(false)
  })

  it('Escape dismisses it, even with the slash menu off, and the same @ stays closed', () => {
    const view = createEditor({ features: { mentions: true, slashMenu: false } })
    type(view, '@ro')
    expect(press(view, 'Escape')).toBe(true)
    expect(at(view).active).toBe(false)
    type(view, 'n')
    expect(at(view).active).toBe(false)
    type(view, ' @')
    expect(at(view)).toMatchObject({ active: true, query: '' })
    expect(getSuggestion(view.state, '/')).toBeUndefined()
  })

  it('works beside the slash menu: each trigger has its own entry, and one does not open the other', () => {
    const view = createEditor({ features: mentionsOn })
    type(view, '/he')
    expect(getSuggestion(view.state, '/')).toMatchObject({ active: true, query: 'he' })
    expect(at(view).active).toBe(false)
    type(view, ' @r')
    expect(getSuggestion(view.state, '/')!.active).toBe(false)
    expect(at(view)).toMatchObject({ active: true, query: 'r' })
    // Escape closes the open one only; the other keeps its state.
    press(view, 'Escape')
    expect(at(view).active).toBe(false)
  })

  it('a @ in a slash query is part of the slash query', () => {
    const view = createEditor({ features: mentionsOn })
    type(view, '/a@b')
    expect(getSuggestion(view.state, '/')).toMatchObject({ active: true, query: 'a@b' })
    expect(at(view).active).toBe(false)
  })
})

const typed = (text: string, options: Parameters<typeof createEditor>[0] = {}) => {
  const view = createEditor({ features: mentionsOn, ...options })
  type(view, text)
  return view
}

describe('portext insertMention', () => {
  it('replaces @query with the mention and a space, and puts the cursor after the space', () => {
    const view = typed('Ask @rob')
    expect(insertMention(langdon)(view.state, view.dispatch)).toBe(true)
    const [block] = textBlocksOf(view)
    expect(block!.children).toMatchObject([
      { _type: 'span', text: 'Ask ' },
      { _type: 'mention', id: 'rl', label: 'Robert Langdon', kind: 'person' },
      { _type: 'span', text: ' ' }
    ])
    // Block start, `Ask ` (4), the mention (1), the space (1): the cursor is at the end.
    expect(view.state.selection.from).toBe(1 + 4 + 1 + 1)
    expect(at(view).active).toBe(false)
    type(view, 'now')
    expect(
      textBlocksOf(view)[0]!.children.map((child) => ('text' in child ? child.text : '@'))
    ).toEqual(['Ask ', '@', ' now'])
  })

  it('leaves out `kind` when there is none, and carries no marks into the mention or the space', () => {
    const view = typed('')
    press(view, 'b', { mod: true })
    type(view, '@x')
    insertMention({ id: 'sn', label: 'Sophie Neveu' })(view.state, view.dispatch)
    const [mention, space] = view.state.doc.firstChild!.children
    expect(mention!.type.name).toBe('mention')
    expect(mention!.attrs.kind).toBeNull()
    expect(mention!.marks).toHaveLength(0)
    expect(space!.marks.map((mark) => mark.type.name).filter((name) => name !== 'span')).toEqual([])
    expect(textBlocksOf(view)[0]!.children[0]).not.toHaveProperty('kind')
  })

  it('is one history step after the typed text: one undo brings back @query with the menu open', () => {
    const view = typed('Ask @rob')
    const before = undoSteps(view)
    insertMention(langdon)(view.state, view.dispatch)
    expect(undoSteps(view)).toBe(before + 1)
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:Ask @rob'])
    expect(at(view)).toMatchObject({ active: true, query: 'rob' })
  })

  it('is false when no menu is open, the menu was dismissed, or the item has no id or label', () => {
    const closed = typed('Ask')
    expect(insertMention(langdon)(closed.state)).toBe(false)
    const dismissed = typed('Ask @rob')
    press(dismissed, 'Escape')
    expect(insertMention(langdon)(dismissed.state, dismissed.dispatch)).toBe(false)
    const open = typed('@')
    expect(insertMention({ id: '', label: 'Ron' })(open.state)).toBe(false)
    expect(insertMention({ id: 'rw', label: '' })(open.state)).toBe(false)
    expect(shape(open)).toEqual(['normal:@'])
  })

  it('a dry run says yes and changes nothing', () => {
    const view = typed('@ro')
    expect(insertMention(langdon)(view.state)).toBe(true)
    expect(shape(view)).toEqual(['normal:@ro'])
  })

  it('works inside a callout', () => {
    const view = createEditor({ features: mentionsOn, value: [paragraph('')] })
    insertCallout()(view.state, view.dispatch)
    type(view, '@r')
    expect(insertMention(langdon)(view.state, view.dispatch)).toBe(true)
    expect(valueOf(view)[0]).toMatchObject({
      _type: 'callout',
      content: [{ children: [{ _type: 'mention', id: 'rl' }, { text: ' ' }] }]
    })
  })

  it('keys the mention with the key generator, and keeps stored keys', () => {
    const keyGenerator = counterKeys()
    const view = typed('Ask @r', { keyGenerator })
    insertMention(langdon, { keyGenerator })(view.state, view.dispatch)
    const [block] = textBlocksOf(view)
    const mention = block!.children.find((child) => child._type === 'mention')!
    expect(mention._key).toMatch(/^k\d+$/)
    // The same document read again gives the same keys.
    expect(valueOf(view)).toEqual(valueOf(view))
  })

  it('counts as the words and letters it shows in the stats', () => {
    const view = typed('Ask @r')
    insertMention(langdon)(view.state, view.dispatch)
    type(view, 'now')
    // `Ask @Robert Langdon now`: four words, 23 letters.
    expect(computeStats(view.state.doc)).toMatchObject({ words: 4, characters: 23 })
  })
})

describe('portext trailing node', () => {
  const codeBlock: PortextCodeBlock = {
    _type: 'code',
    _key: 'cccccccccccc',
    language: 'js',
    code: 'let a'
  }
  const endings: Array<[string, PortextValue[number]]> = [
    ['a code block', codeBlock],
    ['an image', { _type: 'image', _key: 'iiiiiiiiiiii', src: 'https://example.com/p.png' }],
    ['a divider', { _type: 'horizontal-rule', _key: 'hhhhhhhhhhhh' }],
    ['an embed', { _type: 'embed', _key: 'eeeeeeeeeeee', url: 'https://youtu.be/hiDaVinci1' }],
    [
      'a snippet',
      {
        _type: 'snippet',
        _key: 'nnnnnnnnnnnn',
        html: '<p>x</p>',
        css: '',
        js: '',
        mode: 'isolated'
      }
    ],
    // A block of a type the schema does not know, which is not a `PortextBlock` on purpose.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    ['an unknown block', { _type: 'quiz', _key: 'qqqqqqqqqqqq' } as never],
    [
      'a callout',
      { _type: 'callout', _key: 'llllllllllll', tone: 'note', content: [paragraph('Note')] }
    ],
    [
      'a table',
      {
        _type: 'table',
        _key: 'tttttttttttt',
        headerRows: 0,
        rows: [
          {
            _type: 'row',
            _key: 'rrrrrrrrrrrr',
            cells: [{ _type: 'cell', _key: 'dddddddddddd', value: [paragraph('Owl')] }]
          }
        ]
      }
    ]
  ]

  it.each(endings)('puts an empty paragraph after %s once the document changes', (_name, last) => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp'), last] })
    expect(view.state.doc.lastChild!.type.name).not.toBe('textblock')
    cursorAtEndOf(view, 0)
    type(view, '!')
    expect(view.state.doc.lastChild).toMatchObject({ type: { name: 'textblock' } })
    expect(view.state.doc.lastChild!.content.size).toBe(0)
    expect(view.state.doc.childCount).toBe(3)
    expect(shape(view)[0]).toBe('normal:Harry!')
  })

  it('does not touch a document that ends in a text block, or one that is empty', () => {
    const view = createEditor({ value: [codeBlock, paragraph('Harry', {}, 'pppppppppppp')] })
    cursorAtEndOf(view, 1)
    type(view, '!')
    expect(view.state.doc.childCount).toBe(2)
    const empty = createEditor()
    type(empty, 'a')
    expect(empty.state.doc.childCount).toBe(1)
  })

  it('waits for a change of the document: a selection alone adds nothing', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock] })
    select(view, 2)
    expect(shape(view)).toEqual(['normal:Harry', 'code(js):let a'])
  })

  it('gives the paragraph a key at once, so key stamping has nothing left to do', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock] })
    cursorAtEndOf(view, 0)
    const edit = view.state.tr.insertText('!', 6)
    const { state: next, transactions } = view.state.applyTransaction(edit)
    // The typed transaction and the trailing paragraph: nothing is appended after that.
    expect(transactions).toHaveLength(2)
    expect(next.doc.lastChild!.attrs.key).toMatch(hex12)
    const again = next.applyTransaction(next.tr.insertText('?', 7))
    expect(again.transactions).toHaveLength(1)
  })

  it('takes its key from the generator, and never a key a block holds', () => {
    const answers = ['pppppppppppp', 'cccccccccccc', 'tail']
    const view = createEditor({
      value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock],
      keyGenerator: () => answers.shift() ?? 'more'
    })
    cursorAtEndOf(view, 0)
    type(view, '!')
    expect(view.state.doc.lastChild!.attrs.key).toBe('tail')
  })

  it('is one undo step with the edit that made it: undo removes both, redo brings both back', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock] })
    cursorAtEndOf(view, 0)
    type(view, '!')
    expect(undoSteps(view)).toBe(1)
    press(view, 'z', { mod: true })
    expect(shape(view)).toEqual(['normal:Harry', 'code(js):let a'])
    press(view, 'z', { mod: true, shift: true })
    expect(shape(view)).toEqual(['normal:Harry!', 'code(js):let a', 'normal:'])
  })

  it('puts the paragraph back when something deletes it', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock] })
    cursorAtEndOf(view, 0)
    type(view, '!')
    const { content } = view.state.doc
    const last = content.size - view.state.doc.lastChild!.nodeSize
    view.dispatch(view.state.tr.delete(last, content.size))
    expect(shape(view)).toEqual(['normal:Harry!', 'code(js):let a', 'normal:'])
  })

  it('leaves a value that ends in the empty paragraph stable, read any number of times', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock] })
    cursorAtEndOf(view, 0)
    type(view, '!')
    const first = valueOf(view)
    expect(first.at(-1)).toMatchObject({ _type: 'block', children: [{ text: '' }] })
    expect(valueOf(view)).toStrictEqual(first)
    expect(docToPt(ptToDoc(first))).toStrictEqual(first)
    expect(docToPt(ptToDoc(docToPt(ptToDoc(first))))).toStrictEqual(first)
  })

  it('is on whatever the preset: the minimal and compact editors have it too', () => {
    for (const preset of ['minimal', 'compact'] as const) {
      const view = createEditor({
        preset,
        value: [paragraph('Harry', {}, 'pppppppppppp'), codeBlock]
      })
      cursorAtEndOf(view, 0)
      type(view, '!')
      expect(view.state.doc.childCount, preset).toBe(3)
    }
  })
})

describe('portext key generator in the editor', () => {
  const everyKey = (value: unknown, keys: string[] = []): string[] => {
    if (Array.isArray(value)) value.forEach((item) => everyKey(item, keys))
    else if (typeof value === 'object' && value !== null) {
      for (const [name, field] of Object.entries(value)) {
        if (name === '_key') keys.push(String(field))
        else everyKey(field, keys)
      }
    }
    return keys
  }

  it('makes every key of a long session with the counter, and no key of the default kind', () => {
    const keyGenerator = counterKeys()
    const options = { keyGenerator }
    const view = createEditor({
      keyGenerator,
      features: { mentions: true, snippets: true }
    })
    const apply = (command: Command) => command(view.state, view.dispatch, view)
    type(view, 'Harry Potter')
    press(view, 'Enter')
    type(view, '**Ron** and *Hermione* and `Hedwig`')
    press(view, 'Enter')
    type(view, '- Owl')
    press(view, 'Enter')
    press(view, 'Enter')
    type(view, '---')
    type(view, '```rust ')
    press(view, 'ArrowDown')
    type(view, '> [!NOTE] ')
    press(view, 'ArrowDown')
    type(view, 'Ask @r')
    apply(insertMention(langdon, options))
    select(view, 3, 8)
    apply(setLink({ href: 'https://example.com/hogwarts' }, options))
    apply(insertTable(options))
    apply(addTableRowAfter(options))
    apply(addTableColumnAfter(options))
    apply(insertImage({ src: 'https://example.com/p.png' }, options))
    apply(insertEmbed('https://youtu.be/hiDaVinci1', options))
    apply(insertCallout('tip', options))
    apply(insertSnippet({ html: '<p>x</p>' }, options))
    apply(insertCodeBlock({}, options))
    apply(insertDivider(options))

    const keys = everyKey(valueOf(view))
    expect(keys.length).toBeGreaterThan(40)
    for (const key of keys) {
      // A key of the counter, or the key an empty span derives from its block's (reversed).
      expect(key, key).toMatch(/^(?:k\d+|\d+k)$/)
    }
  })

  it('makes 12-hex keys when no generator is given', () => {
    const view = createEditor()
    type(view, 'Harry')
    press(view, 'Enter')
    type(view, '- Ron')
    for (const key of everyKey(valueOf(view))) expect(key).toMatch(hex12)
  })

  it('keeps the keys of the stored value, whatever generator the editor was given', () => {
    const keyGenerator = counterKeys()
    const view = createEditor({
      keyGenerator,
      value: [paragraph('Harry', {}, 'stored-block'), paragraph('Ron', {}, 'stored-two')]
    })
    cursorAtEndOf(view, 0)
    type(view, '!')
    press(view, 'Enter')
    type(view, 'Hermione')
    const out = textBlocksOf(view)
    expect(out.map((block) => block._key).filter((key) => key.startsWith('stored'))).toEqual([
      'stored-block',
      'stored-two'
    ])
    expect(out.find((block) => !block._key.startsWith('stored'))!._key).toMatch(/^k\d+$/)
  })

  it('refuses to write a duplicate, and says which generator is wrong, when it only gives one key', () => {
    const view = createEditor({ keyGenerator: () => 'same', value: [] })
    type(view, 'Harry')
    // A key press would swallow the error in its event listener; the command shows it.
    expect(() => splitBlock(view.state, view.dispatch)).toThrow(/keyGenerator/)
    // The state the failed transaction would have made was never applied.
    expect(shape(view)).toEqual(['normal:Harry'])
  })

  it('applies the key options to the slash items and the insert commands, on a dry run too', () => {
    const keyGenerator = counterKeys()
    const view = createEditor({ keyGenerator, features: { snippets: true } })
    type(view, '/')
    const item = slashItemsFor(resolveFeatures('full', { snippets: true }), { keyGenerator }).find(
      ({ id }) => id === 'snippet'
    )!
    expect(runSlashItem(item)(view.state)).toBe(true)
    runSlashItem(item)(view.state, view.dispatch)
    const [snippet] = valueOf(view)
    expect(snippet).toMatchObject({ _type: 'snippet', mode: 'isolated' })
    expect(snippet!._key).toMatch(/^k\d+$/)
  })
})

describe('portext features: mentions, snippets, output view', () => {
  it('has mentions, snippets, and outputView off in every preset by default', () => {
    for (const preset of ['minimal', 'compact', 'full'] as const) {
      expect(resolveFeatures(preset), preset).toMatchObject({
        mentions: false,
        snippets: false,
        outputView: false
      })
    }
  })

  it('offers snippets only in the full preset, whatever the override says', () => {
    expect(resolveFeatures('full', { snippets: true }).snippets).toBe(true)
    expect(resolveFeatures('minimal', { snippets: true }).snippets).toBe(false)
    expect(resolveFeatures('compact', { snippets: true }).snippets).toBe(false)
    expect(resolveFeatures('minimal', { mentions: true, outputView: true })).toMatchObject({
      mentions: true,
      outputView: true
    })
  })

  it('puts the snippet slash item in Advanced, after the callout, only when the feature is on', () => {
    expect(ids({})).not.toContain('snippet')
    expect(ids({ snippets: true }).slice(-2)).toEqual(['callout', 'snippet'])
    const item = slashItemsFor(resolveFeatures('full', { snippets: true })).find(
      ({ id }) => id === 'snippet'
    )!
    expect(item).toMatchObject({ category: 'advanced', feature: 'snippets', shortcut: null })
    expect(
      slashItemsFor(resolveFeatures('compact', { snippets: true })).map(({ id }) => id)
    ).not.toContain('snippet')
  })

  it('the snippet item makes a snippet block, selects it, and leaves a paragraph after it', () => {
    const view = createEditor()
    type(view, '/')
    const item = slashItemsFor(resolveFeatures('full', { snippets: true })).find(
      ({ id }) => id === 'snippet'
    )!
    expect(runSlashItem(item)(view.state, view.dispatch)).toBe(true)
    expect(shape(view)).toEqual(['snippet', 'normal:'])
    expect(view.state.selection).toBeInstanceOf(NodeSelection)
    expect(view.state.doc.firstChild!.attrs).toMatchObject({
      html: '',
      css: '',
      js: '',
      mode: 'isolated'
    })
  })

  it('insertSnippet takes the code and the mode', () => {
    const view = createEditor({ value: [paragraph('Harry')] })
    select(view, 3)
    insertSnippet({ html: '<b>x</b>', css: 'b{}', js: 'go()', mode: 'inline' })(
      view.state,
      view.dispatch
    )
    expect(valueOf(view)[1]).toMatchObject({
      _type: 'snippet',
      html: '<b>x</b>',
      css: 'b{}',
      js: 'go()',
      mode: 'inline'
    })
    expect(view.state.selection).toBeInstanceOf(NodeSelection)
    expect(view.state.selection).not.toBeInstanceOf(TextSelection)
  })
})

describe('portext features: floating toolbar', () => {
  it('is on in the full preset only, and an override turns it on or off anywhere', () => {
    expect(resolveFeatures('full').floatingToolbar).toBe(true)
    expect(resolveFeatures('minimal').floatingToolbar).toBe(false)
    expect(resolveFeatures('compact').floatingToolbar).toBe(false)
    expect(resolveFeatures('full', { floatingToolbar: false }).floatingToolbar).toBe(false)
    expect(resolveFeatures('minimal', { floatingToolbar: true }).floatingToolbar).toBe(true)
  })
})

describe('portext stats: a long document', () => {
  const paragraphs = (count: number) =>
    Array.from({ length: count }, (_, index) => paragraph(`Robert Langdon, riddle ${index}`))

  it('counts what a fresh count would, after an edit in the middle', () => {
    const view = createEditor({ value: paragraphs(300) })
    const before = getStats(view.state)
    const middle = view.state.doc.child(0).nodeSize * 150 + 2
    view.dispatch(view.state.tr.insertText('Sophie Neveu ', middle))
    const after = getStats(view.state)
    expect(after).toEqual(computeStats(ptToDoc(docToPt(view.state.doc))))
    expect(after.words).toBe(before.words + 2)
  })

  it('keeps a change in a 3,000 block document cheap: a block is counted once', () => {
    const view = createEditor({ value: paragraphs(3000) })
    const middle = view.state.doc.child(0).nodeSize * 1500 + 2
    const start = performance.now()
    for (let edit = 0; edit < 20; edit++) {
      view.dispatch(view.state.tr.insertText('x', middle))
    }
    // Counting the whole document each time took about 28 ms a change here.
    expect(performance.now() - start).toBeLessThan(200)
  })
})

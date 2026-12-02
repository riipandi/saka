/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { DOMParser, DOMSerializer } from 'prosemirror-model'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearFormatting,
  deleteBlock,
  duplicateBlock,
  insertCallout,
  insertCodeBlock,
  insertDivider,
  insertEmbed,
  insertImage,
  insertSnippet,
  setAlign,
  setLink,
  setStyle,
  submit,
  toggleDecorator,
  toggleStyle,
  toggleTaskChecked,
  unsetLink
} from './commands'
import { docToPt, ptToDoc } from './convert'
import { portextFixtures } from './fixtures'
import { portextPmSchema } from './pm-schema'
import { resolveFeatures } from './presets'
import { portextSlashCategories, runSlashItem, slashItemsFor } from './slash-items'
import {
  createEditor,
  cursorAtEndOf,
  destroyEditors,
  paragraph,
  select,
  shape,
  textBlocksOf,
  spansOf,
  textMarks,
  type,
  valueOf
} from './test-editor'
import { activeLink, activeList, activeStyle, canRun, isMarkActive } from './toolbar-state'
import type { PortextTextBlock } from './types'

afterEach(destroyEditors)

const run = (view: ReturnType<typeof createEditor>, command: Parameters<typeof canRun>[1]) =>
  command(view.state, view.dispatch, view)

const linkOf = (view: ReturnType<typeof createEditor>) => {
  const links: Array<[string, unknown]> = []
  view.state.doc.descendants((node) => {
    const mark = node.marks.find((candidate) => candidate.type.name === 'link')
    if (mark) links.push([node.text!, mark.attrs.href])
    return true
  })
  return links
}

describe('portext link commands', () => {
  it('sets a link on the selected text', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    expect(run(view, setLink({ href: 'https://example.com/teabing', title: 'Sir Leigh' }))).toBe(
      true
    )
    expect(linkOf(view)).toEqual([['Teabing', 'https://example.com/teabing']])
    const [block] = textBlocksOf(view)
    expect(block!.markDefs).toMatchObject([
      { _type: 'link', href: 'https://example.com/teabing', title: 'Sir Leigh' }
    ])
  })

  it('replaces the old link: one link on the text after setting another', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    run(view, setLink({ href: 'https://example.com/old' }))
    run(view, setLink({ href: 'https://example.com/new', blank: true }))
    expect(linkOf(view)).toEqual([['Teabing', 'https://example.com/new']])
    const [block] = textBlocksOf(view)
    expect(block!.markDefs).toHaveLength(1)
    expect(block!.markDefs?.[0]).toMatchObject({ href: 'https://example.com/new', blank: true })
    expect(spansOf(block!.children)[0]!.marks).toEqual([block!.markDefs?.[0]?._key])
  })

  it('replaces the old link across a range that covers part of it', () => {
    const view = createEditor({ value: [paragraph('Remy Legaludec')] })
    select(view, 1, 5)
    run(view, setLink({ href: 'https://example.com/a' }))
    select(view, 3, 10)
    run(view, setLink({ href: 'https://example.com/b' }))
    const [block] = textBlocksOf(view)
    const hrefOf = (key: string | undefined) =>
      block!.markDefs?.find((def) => def._key === key)?.href
    expect(spansOf(block!.children).map((span) => [span.text, hrefOf(span.marks?.[0])])).toEqual([
      ['Re', 'https://example.com/a'],
      // Two spans, because the stamping plugin gave the later run of the old span its own key.
      ['my', 'https://example.com/b'],
      [' Lega', 'https://example.com/b'],
      ['ludec', undefined]
    ])
    expect(block!.markDefs).toHaveLength(2)
    expect(new Set(block!.children.map((span) => span._key)).size).toBe(4)
  })

  it('with a cursor inside a link, changes the whole link and keeps its key', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    run(view, setLink({ href: 'https://example.com/old' }))
    const key = view.state.doc.firstChild!.firstChild!.marks.find((m) => m.type.name === 'link')!
      .attrs.key
    select(view, 4)
    run(view, setLink({ href: 'https://example.com/new' }))
    expect(linkOf(view)).toEqual([['Teabing', 'https://example.com/new']])
    expect(
      view.state.doc.firstChild!.firstChild!.marks.find((m) => m.type.name === 'link')!.attrs.key
    ).toBe(key)
  })

  it('refuses a javascript: href, an empty one, and a cursor outside a link', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    expect(run(view, setLink({ href: 'javascript:alert(1)' }))).toBe(false)
    expect(run(view, setLink({ href: '  ' }))).toBe(false)
    expect(linkOf(view)).toEqual([])
    select(view, 3)
    expect(run(view, setLink({ href: 'https://example.com' }))).toBe(false)
  })

  it('unsets the link under the cursor, or in the selection', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    run(view, setLink({ href: 'https://example.com' }))
    select(view, 3)
    expect(activeLink(view.state)).toMatchObject({ from: 1, to: 8 })
    expect(run(view, unsetLink)).toBe(true)
    expect(linkOf(view)).toEqual([])
    expect(run(view, unsetLink)).toBe(false)
  })
})

const render = (href: string, extra: object = {}) => {
  const doc = ptToDoc([
    {
      _type: 'block',
      _key: 'aaaaaaaaaaaa',
      style: 'normal',
      markDefs: [{ _type: 'link', _key: 'llllllllllll', href, ...extra }],
      children: [{ _type: 'span', _key: 'ssssssssssss', text: 'Langdon', marks: ['llllllllllll'] }]
    }
  ])
  const host = document.createElement('div')
  host.append(DOMSerializer.fromSchema(portextPmSchema).serializeFragment(doc.content))
  return host
}

describe('portext link rendering', () => {
  it('renders a safe href as an anchor, without the key and without target', () => {
    const a = render('https://example.com/langdon', { title: 'Robert' }).querySelector('a')!
    expect(a.getAttribute('href')).toBe('https://example.com/langdon')
    expect(a.getAttribute('title')).toBe('Robert')
    expect(a.hasAttribute('target')).toBe(false)
    expect(a.hasAttribute('rel')).toBe(false)
    expect(a.getAttributeNames().toSorted()).toEqual(['href', 'title'])
  })

  it('adds target and rel noopener noreferrer only for blank', () => {
    const a = render('https://example.com', { blank: true }).querySelector('a')!
    expect(a.getAttribute('target')).toBe('_blank')
    expect(a.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('renders mailto, tel, and relative hrefs as anchors', () => {
    for (const href of [
      'mailto:langdon@example.com',
      'tel:+33123456789',
      '/louvre',
      '#rose-line'
    ]) {
      expect(render(href).querySelector('a')?.getAttribute('href')).toBe(href)
    }
  })

  it('never renders an unsafe href as <a href>', () => {
    for (const href of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd'
    ]) {
      const host = render(href)
      expect(host.querySelector('a')).toBeNull()
      expect(host.querySelector('[href]')).toBeNull()
      expect(host.textContent).toBe('Langdon')
    }
  })

  it('does not parse an unsafe anchor back into a link', () => {
    const dom = document.createElement('div')
    dom.innerHTML =
      '<p><a href="javascript:alert(1)">Langdon</a> <a href="https://example.com">Neveu</a></p>'
    const doc = DOMParser.fromSchema(portextPmSchema).parse(dom)
    const hrefs: string[] = []
    doc.descendants((node) => {
      node.marks.forEach((mark) => {
        if (mark.type.name === 'link') hrefs.push(mark.attrs.href)
      })
      return true
    })
    expect(hrefs).toEqual(['https://example.com'])
  })
})

describe('portext mark, style, and align commands', () => {
  it('sub and sup are mutually exclusive', () => {
    const view = createEditor({ value: [paragraph('H2O')] })
    select(view, 2, 3)
    run(view, toggleDecorator('sub'))
    expect(textMarks(view)[1]).toEqual(['2', ['sub']])
    run(view, toggleDecorator('sup'))
    expect(textMarks(view)[1]).toEqual(['2', ['sup']])
    run(view, toggleDecorator('sup'))
    expect(textMarks(view)[1]).toEqual(['2', []])
  })

  it('sub at a cursor switches the stored mark from sup', () => {
    const view = createEditor({ value: [paragraph('x')] })
    cursorAtEndOf(view, 0)
    run(view, toggleDecorator('sup'))
    run(view, toggleDecorator('sub'))
    const stored = view.state.storedMarks?.map((mark) => mark.type.name) ?? []
    expect(stored).toContain('sub')
    expect(stored).not.toContain('sup')
  })

  it('setStyle drops the list attributes, and toggleStyle turns a style off', () => {
    const view = createEditor({ value: [paragraph('Pyramid', { listItem: 'bullet', level: 2 })] })
    cursorAtEndOf(view, 0)
    run(view, setStyle('h2'))
    expect(shape(view)).toEqual(['h2:Pyramid'])
    run(view, toggleStyle('h2'))
    expect(shape(view)).toEqual(['normal:Pyramid'])
    run(view, toggleStyle('blockquote'))
    expect(shape(view)).toEqual(['blockquote:Pyramid'])
  })

  it('setAlign aligns every selected block, and null removes it', () => {
    const view = createEditor({ value: [paragraph('Harry'), paragraph('Ron')] })
    select(view, 1, view.state.doc.content.size - 1)
    run(view, setAlign('center'))
    expect(view.state.doc.child(0).attrs.textAlign).toBe('center')
    expect(view.state.doc.child(1).attrs.textAlign).toBe('center')
    run(view, setAlign(null))
    expect(view.state.doc.child(1).attrs.textAlign).toBeNull()
    expect(valueOf(view)[1]).not.toHaveProperty('textAlign')
  })

  it('toggleTaskChecked flips a task, by position or by selection, and ignores a paragraph', () => {
    const view = createEditor({
      value: [
        paragraph('Nagini', { listItem: 'task', level: 1, checked: false }),
        paragraph('Plain')
      ]
    })
    cursorAtEndOf(view, 0)
    expect(run(view, toggleTaskChecked())).toBe(true)
    expect(shape(view)[0]).toBe('task1[x]:Nagini')
    expect(run(view, toggleTaskChecked(0))).toBe(true)
    expect(shape(view)[0]).toBe('task1[ ]:Nagini')
    cursorAtEndOf(view, 1)
    expect(run(view, toggleTaskChecked())).toBe(false)
  })

  it('a click on a box (a position) toggles only that task', () => {
    const view = createEditor({
      value: [
        paragraph('One', { listItem: 'task', level: 1, checked: false }),
        paragraph('Two', { listItem: 'task', level: 1, checked: false })
      ]
    })
    run(view, toggleTaskChecked(view.state.doc.child(0).nodeSize))
    expect(shape(view)).toEqual(['task1[ ]:One', 'task1[x]:Two'])
  })
})

describe('portext insert commands', () => {
  it('inserts a divider in place of an empty line, with an empty line after it', () => {
    const view = createEditor()
    expect(run(view, insertDivider())).toBe(true)
    expect(shape(view)).toEqual(['hr', 'normal:'])
    expect(valueOf(view).map((block) => block._type)).toEqual(['horizontal-rule', 'block'])
  })

  it('inserts after the current block when it is not empty', () => {
    const view = createEditor({ value: [paragraph('Chapter 1'), paragraph('Chapter 2')] })
    cursorAtEndOf(view, 0)
    run(view, insertDivider())
    expect(shape(view)).toEqual(['normal:Chapter 1', 'hr', 'normal:Chapter 2'])
  })

  it('inserts a code block with a language, selected', () => {
    const view = createEditor({ value: [paragraph('Langdon')] })
    cursorAtEndOf(view, 0)
    run(view, insertCodeBlock({ language: 'rust', code: 'fn lumos() {}' }))
    expect(shape(view)).toEqual(['normal:Langdon', 'code(rust):fn lumos() {}', 'normal:'])
    expect(view.state.selection.constructor.name).toBe('NodeSelection')
  })

  it('inserts an image, and refuses an unsafe src', () => {
    const view = createEditor()
    expect(run(view, insertImage({ src: 'javascript:alert(1)' }))).toBe(false)
    expect(run(view, insertImage({ src: 'data:image/svg+xml,<svg/>' }))).toBe(false)
    expect(
      run(view, insertImage({ src: 'https://example.com/louvre.jpg', alt: 'The Louvre' }))
    ).toBe(true)
    expect(valueOf(view)[0]).toMatchObject({
      _type: 'image',
      src: 'https://example.com/louvre.jpg',
      alt: 'The Louvre'
    })
  })

  it('inserts an embed with its provider, or none for an unlisted URL, and refuses a non-http URL', () => {
    const view = createEditor()
    expect(run(view, insertEmbed('javascript:alert(1)'))).toBe(false)
    expect(run(view, insertEmbed('https://www.youtube.com/watch?v=hogwarts'))).toBe(true)
    expect(run(view, insertEmbed('https://example.com/the-lost-symbol'))).toBe(true)
    const embeds = valueOf(view).filter((block) => block._type === 'embed')
    expect(embeds.map((embed) => (embed as { provider?: string }).provider)).toEqual([
      'youtube',
      undefined
    ])
  })

  it('inserts a callout with the cursor in it, and never inside another callout', () => {
    const view = createEditor()
    run(view, insertCallout('warning'))
    expect(shape(view)).toEqual(['callout(warning)[normal:]', 'normal:'])
    expect(view.state.selection.$from.parent.type.name).toBe('textblock')
    expect(view.state.selection.$from.depth).toBe(2)
    run(view, insertCallout('tip'))
    expect(shape(view)).toEqual(['callout(warning)[normal:]', 'callout(tip)[normal:]', 'normal:'])
  })

  it('keeps an image out of a callout: it goes after it', () => {
    const view = createEditor()
    run(view, insertCallout())
    run(view, insertImage({ src: '/rose-line.png' }))
    expect(shape(view)).toEqual(['callout(note)[normal:]', 'image(/rose-line.png)', 'normal:'])
  })

  it('every inserted node has a key at once', () => {
    const view = createEditor()
    run(view, insertCodeBlock())
    run(view, insertDivider())
    const keys: unknown[] = []
    view.state.doc.forEach((node) => keys.push(node.attrs.key))
    expect(keys.every((key) => typeof key === 'string' && key !== '')).toBe(true)
  })
})

describe('portext submit and canRun', () => {
  it('submit applies only with content and a callback, and a dry run does not call it', () => {
    const onSubmit = vi.fn()
    const filled = createEditor({ value: [paragraph('Send')] })
    const empty = createEditor()
    expect(submit(onSubmit)(filled.state)).toBe(true)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(submit(onSubmit)(empty.state)).toBe(false)
    expect(submit()(filled.state)).toBe(false)
    submit(onSubmit)(filled.state, filled.dispatch)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('an image alone is something to send', () => {
    const view = createEditor({ value: [{ _type: 'image', _key: 'iiiiiiiiiiii', src: '/a.png' }] })
    expect(submit(vi.fn())(view.state)).toBe(true)
  })

  it('a mention alone is something to send, and a hard break alone is not', () => {
    const message: PortextTextBlock = {
      _type: 'block',
      _key: 'bbbbbbbbbbbb',
      style: 'normal',
      markDefs: [],
      children: [{ _type: 'mention', _key: 'mmmmmmmmmmmm', id: 'rl', label: 'Robert Langdon' }]
    }
    const mention = createEditor({ value: [message] })
    expect(submit(vi.fn())(mention.state)).toBe(true)
    const lineBreak = createEditor({ value: [paragraph('')] })
    lineBreak.dispatch(
      lineBreak.state.tr.insert(1, lineBreak.state.schema.nodes.hard_break!.create())
    )
    expect(submit(vi.fn())(lineBreak.state)).toBe(false)
  })

  it('canRun is a dry run: it answers and changes nothing', () => {
    const view = createEditor({ value: [paragraph('Ron')] })
    const before = view.state.doc
    cursorAtEndOf(view, 0)
    expect(canRun(view.state, setStyle('h1'))).toBe(true)
    expect(canRun(view.state, toggleTaskChecked())).toBe(false)
    expect(canRun(view.state, unsetLink)).toBe(false)
    expect(view.state.doc).toBe(before)
  })
})

describe('portext toolbar state', () => {
  it('isMarkActive reads the cursor and the selection', () => {
    const view = createEditor({ value: [paragraph('Neveu')] })
    select(view, 1, 6)
    expect(isMarkActive(view.state, 'strong')).toBe(false)
    run(view, toggleDecorator('strong'))
    expect(isMarkActive(view.state, 'strong')).toBe(true)
    expect(isMarkActive(view.state, 'em')).toBe(false)
    select(view, 3)
    expect(isMarkActive(view.state, 'strong')).toBe(true)
  })

  it('activeStyle and activeList are null when the blocks differ', () => {
    const view = createEditor({
      value: [
        paragraph('Title', { style: 'h1' }),
        paragraph('Item', { listItem: 'number', level: 1 }),
        paragraph('Other', { listItem: 'number', level: 2 })
      ]
    })
    cursorAtEndOf(view, 0)
    expect(activeStyle(view.state)).toBe('h1')
    expect(activeList(view.state)).toBeNull()
    cursorAtEndOf(view, 1)
    expect(activeList(view.state)).toBe('number')
    select(view, 1, view.state.doc.content.size - 1)
    expect(activeStyle(view.state)).toBeNull()
    expect(activeList(view.state)).toBeNull()
    select(view, view.state.doc.child(0).nodeSize + 1, view.state.doc.content.size - 1)
    expect(activeList(view.state)).toBe('number')
  })
})

describe('portext DOM round trip: ptToDoc → render → parseDOM', () => {
  const serializer = DOMSerializer.fromSchema(portextPmSchema)
  const parser = DOMParser.fromSchema(portextPmSchema)

  // Keys are identity and are not rendered, so the comparison is on the shape: the canonical PT of
  // both documents with every `_key` removed. A link's key is the one thing a parse invents, so a
  // mark that names a definition is compared by what the definition says.
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(strip)
    if (typeof value !== 'object' || value === null) return value
    const record: Record<string, unknown> = { ...value }
    const defs = Array.isArray(record.markDefs) ? record.markDefs : []
    const describeKey = (key: unknown) => {
      const def = defs.find((candidate) => candidate?._key === key)
      return def ? `link:${JSON.stringify([def.href, def.title, def.blank])}` : key
    }
    if (Array.isArray(record.children)) {
      record.children = record.children.map((child) =>
        Array.isArray(child?.marks) ? { ...child, marks: child.marks.map(describeKey) } : child
      )
    }
    return Object.fromEntries(
      Object.entries(record)
        .filter(([name]) => name !== '_key' && name !== 'markDefs')
        .map(([name, child]) => [name, strip(child)])
    )
  }

  // Spans of one block that differ only by key merge in the DOM: the structure compared is the text
  // of each block with its marks, which `strip` leaves after the keys go.
  const roundTrip = (name: keyof typeof portextFixtures) => {
    const doc = ptToDoc(portextFixtures[name])
    const host = document.createElement('div')
    host.append(serializer.serializeFragment(doc.content))
    return { host, back: parser.parse(host) }
  }

  it('keeps list attributes, styles, and alignment of a text block', () => {
    for (const name of ['styles', 'bulletList', 'numberList', 'tasks', 'textAligns'] as const) {
      const { back } = roundTrip(name)
      const original = ptToDoc(portextFixtures[name])
      const attrsOf = (doc: typeof back) => {
        const out: object[] = []
        doc.forEach((node) => {
          const { style, listItem, level, checked, textAlign } = node.attrs
          out.push({ style, listItem, level, checked, textAlign, text: node.textContent })
        })
        return out
      }
      expect(attrsOf(back)).toEqual(attrsOf(original))
    }
  })

  it('keeps the marks and the link of a block', () => {
    for (const name of ['decoratorsCombined', 'adjacentLinks', 'hardBreaks'] as const) {
      const { back } = roundTrip(name)
      expect(strip(docToPt(back))).toEqual(strip(docToPt(ptToDoc(portextFixtures[name]))))
    }
  })

  it('keeps block objects: hr, image, embed, code, callout', () => {
    for (const name of [
      'horizontalRule',
      'images',
      'embeds',
      'callouts',
      'calloutWithList'
    ] as const) {
      const { back } = roundTrip(name)
      expect(strip(docToPt(back))).toEqual(strip(docToPt(ptToDoc(portextFixtures[name]))))
    }
  })

  it('keeps a code block, its language, and an unknown block', () => {
    for (const name of [
      'codeBlocks',
      'customUnknown',
      'malformedTable',
      'tableWithList'
    ] as const) {
      const { back } = roundTrip(name)
      expect(strip(docToPt(back))).toEqual(strip(docToPt(ptToDoc(portextFixtures[name]))))
    }
  })

  it('renders semantic elements and a level hook only for list items', () => {
    const { host } = roundTrip('styles')
    expect([...host.children].map((el) => el.tagName)).toEqual([
      'H1',
      'H2',
      'H3',
      'H4',
      'H5',
      'H6',
      'P',
      'BLOCKQUOTE'
    ])
    expect(host.querySelector('[style]')).toBeNull()
    const list = roundTrip('bulletList').host.querySelector(
      '[data-list-item="bullet"][data-level="3"]'
    )!
    expect(list.getAttribute('style')).toMatch(/^--portext-level: 3;?$/)
    expect(list.tagName).toBe('P')
  })

  it('renders a task with data-checked and a divider as hr', () => {
    const tasks = roundTrip('tasks').host
    expect(
      [...tasks.querySelectorAll('[data-list-item="task"]')].map((el) =>
        el.getAttribute('data-checked')
      )
    ).toEqual(['false', 'true', 'false', 'true', 'true'])
    expect(roundTrip('horizontalRule').host.querySelector('hr')).not.toBeNull()
  })

  it('renders no key, and no attribute named for one', () => {
    const { host } = roundTrip('article')
    expect(host.innerHTML).not.toMatch(/key/i)
  })
})

// ── Phase 9a: the DOM of mentions and snippets ───────────────────────────────────────────────

const mentionBlock = (fields: object = {}) => ({
  _type: 'block',
  _key: 'bbbbbbbbbbbb',
  style: 'normal',
  markDefs: [],
  children: [
    { _type: 'span', _key: 'aaaaaaaaaaaa', text: 'Ask ', marks: [] },
    { _type: 'mention', _key: 'mmmmmmmmmmmm', id: 'rl', label: 'Robert Langdon', ...fields }
  ]
})

describe('portext DOM: mentions and snippets', () => {
  const serializer = DOMSerializer.fromSchema(portextPmSchema)
  const parser = DOMParser.fromSchema(portextPmSchema)
  const hostOf = (value: Parameters<typeof ptToDoc>[0]) => {
    const host = document.createElement('div')
    host.append(serializer.serializeFragment(ptToDoc(value).content))
    return host
  }

  it('renders a mention as one span with data-mention-* and the @label, and no key', () => {
    const span = hostOf([mentionBlock({ kind: 'person' })]).querySelector('[data-mention-id]')!
    expect(span.localName).toBe('span')
    expect(span.getAttributeNames().toSorted()).toEqual([
      'data-mention-id',
      'data-mention-kind',
      'data-mention-label'
    ])
    expect(span.getAttribute('data-mention-id')).toBe('rl')
    expect(span.getAttribute('data-mention-label')).toBe('Robert Langdon')
    expect(span.getAttribute('data-mention-kind')).toBe('person')
    expect(span.textContent).toBe('@Robert Langdon')
    expect(
      hostOf([mentionBlock()]).querySelector('[data-mention-id]')!.hasAttribute('data-mention-kind')
    ).toBe(false)
  })

  it('parses its own DOM back into a mention with the same fields', () => {
    const back = parser.parse(hostOf([mentionBlock({ kind: 'person' })]))
    const mention = back.firstChild!.lastChild!
    expect(mention.type.name).toBe('mention')
    expect(mention.attrs).toMatchObject({ id: 'rl', label: 'Robert Langdon', kind: 'person' })
    expect(mention.attrs.key).toBeNull()
    expect(back.firstChild!.textContent).toBe('Ask @Robert Langdon')
  })

  it('a span without an id or a label is text, not a mention', () => {
    const host = document.createElement('div')
    host.innerHTML =
      '<p>Hi <span data-mention-id="x">@x</span> and <span data-mention-label="y">@y</span></p>'
    const back = parser.parse(host)
    let mentions = 0
    back.descendants((node) => {
      if (node.type.name === 'mention') mentions++
      return true
    })
    expect(mentions).toBe(0)
    expect(back.firstChild!.textContent).toBe('Hi @x and @y')
  })

  it('renders a snippet with its code as attributes only: no element of its own can run', () => {
    const host = hostOf([
      {
        _type: 'snippet',
        _key: 'ssssssssssss',
        html: '<script>alert(1)</script><img src=x onerror=alert(2)>',
        css: '</style><script>alert(3)</script>',
        js: 'alert(4)',
        mode: 'inline'
      }
    ])
    expect(host.querySelector('script, style, img, iframe, [onerror]')).toBeNull()
    const div = host.firstElementChild!
    expect(div.getAttribute('data-portext')).toBe('snippet')
    expect(div.getAttribute('data-mode')).toBe('inline')
    expect(div.getAttribute('data-js')).toBe('alert(4)')
    expect(div.childNodes).toHaveLength(0)
  })

  it('parses a snippet back with its four fields, and the isolated mode for any other', () => {
    const value = [
      {
        _type: 'snippet',
        _key: 'ssssssssssss',
        html: '<p>x</p>',
        css: 'p{}',
        js: 'go()',
        mode: 'inline'
      }
    ]
    const snippet = parser.parse(hostOf(value)).firstChild!
    expect(snippet.type.name).toBe('snippet')
    expect(snippet.attrs).toMatchObject({
      html: '<p>x</p>',
      css: 'p{}',
      js: 'go()',
      mode: 'inline'
    })
    const host = document.createElement('div')
    host.innerHTML = '<div data-portext="snippet" data-mode="popup" data-html="<b>"></div>'
    expect(parser.parse(host).firstChild!.attrs).toMatchObject({
      html: '<b>',
      css: '',
      js: '',
      mode: 'isolated'
    })
  })

  it('insertSnippet and insertMention take the key options of a stored document', () => {
    const view = createEditor({ value: [paragraph('Harry', {}, 'pppppppppppp')] })
    cursorAtEndOf(view, 0)
    insertSnippet({ html: '<p>x</p>' }, { keyGenerator: () => 'snip-key' })(
      view.state,
      view.dispatch
    )
    expect(valueOf(view).map((block) => block._key)).toContain('snip-key')
  })
})

describe('portext context menu commands (phase 9b)', () => {
  it('duplicates the block under the caret after itself and moves the caret to the copy', () => {
    const view = createEditor({ value: [paragraph('Sophie'), paragraph('Robert')] })
    select(view, 3)
    expect(run(view, duplicateBlock)).toBe(true)
    expect(shape(view)).toEqual(['normal:Sophie', 'normal:Sophie', 'normal:Robert'])
    // The caret is in the copy (offset 3 into the second block).
    expect(view.state.selection.from).toBe(1 + 'Sophie'.length + 1 + 1 + 3 - 1)
    const keys = valueOf(view).map((block) => block._key)
    expect(new Set(keys).size).toBe(3)
  })

  it('duplicates every block a selection across blocks touches', () => {
    const view = createEditor({ value: [paragraph('A'), paragraph('B'), paragraph('C')] })
    select(view, 2, 5)
    run(view, duplicateBlock)
    expect(shape(view)).toEqual(['normal:A', 'normal:B', 'normal:A', 'normal:B', 'normal:C'])
  })

  it('deletes the block and leaves one empty paragraph when it was the only one', () => {
    const view = createEditor({ value: [paragraph('Sophie'), paragraph('Robert')] })
    select(view, 3)
    run(view, deleteBlock())
    expect(shape(view)).toEqual(['normal:Robert'])
    run(view, deleteBlock({ keyGenerator: () => 'fresh-key' }))
    expect(shape(view)).toEqual(['normal:'])
    // The keyed empty paragraph is the empty value.
    expect(valueOf(view)).toEqual([])
  })

  it('clears every decorator and link of the selected text, and is false when there is nothing to clear', () => {
    const view = createEditor({ value: [paragraph('Teabing')] })
    select(view, 1, 8)
    expect(canRun(view.state, clearFormatting, view)).toBe(false)
    run(view, toggleDecorator('strong'))
    run(view, toggleDecorator('em'))
    run(view, setLink({ href: 'https://example.com' }))
    expect(run(view, clearFormatting)).toBe(true)
    const [block] = textBlocksOf(view)
    expect(block!.markDefs).toEqual([])
    expect(textMarks(view)).toEqual([['Teabing', []]])
    expect(canRun(view.state, clearFormatting, view)).toBe(false)
  })

  it('offers an image and an embed in Media, in order, only when their features are on', () => {
    const on = slashItemsFor(resolveFeatures('full'))
    const media = on.filter((item) => item.category === 'media')
    expect(media.map((item) => item.id)).toEqual(['image', 'embed'])
    expect(media.map((item) => item.opens)).toEqual(['image', 'embed'])
    const off = slashItemsFor(resolveFeatures('full', { images: false, embeds: false }))
    expect(off.some((item) => item.category === 'media')).toBe(false)
    // The categories keep their order: media sits between basic and advanced.
    expect(portextSlashCategories).toEqual(['basic', 'media', 'advanced'])
  })

  it('an image or embed item only clears the slash text: the dialog makes the block', () => {
    const view = createEditor()
    type(view, '/ima')
    const item = slashItemsFor(resolveFeatures('full')).find(({ id }) => id === 'image')!
    expect(runSlashItem(item)(view.state, view.dispatch)).toBe(true)
    expect(shape(view)).toEqual(['normal:'])
  })
})

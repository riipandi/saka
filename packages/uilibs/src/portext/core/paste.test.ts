import { DOMSerializer, type Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'
import { ptToDoc } from './convert'
import { looksLikeMarkdown, pasteToSlice, plainPasteToSlice } from './paste'
import { portextPmSchema } from './pm-schema'

// A flat view of a slice's top-level nodes, read from the ProseMirror nodes (not from `docToPt`),
// so the expectations are about what the view would insert.
interface Seen {
  node: string
  style?: string
  listItem?: string
  level?: number
  checked?: boolean
  text?: string
  marks?: string[]
  attrs?: Record<string, unknown>
}
const seen = (node: Node): Seen => {
  if (node.type.name !== 'textblock') return { node: node.type.name }
  return {
    node: 'textblock',
    style: node.attrs.style,
    listItem: node.attrs.listItem ?? undefined,
    level: node.attrs.level ?? undefined,
    checked: node.attrs.checked ?? undefined,
    text: node.textContent
  }
}
const nodesOf = (clipboard: Parameters<typeof pasteToSlice>[0]) => {
  const slice = pasteToSlice(clipboard)
  const nodes: Node[] = []
  slice?.content.forEach((node) => nodes.push(node))
  return { slice, nodes }
}
// Every mark on the text of a node, as `name` or `name:href` for a link.
const marksIn = (node: Node) => {
  const found = new Set<string>()
  node.descendants((child) => {
    for (const mark of child.marks) {
      if (mark.type.name === 'span') continue
      found.add(mark.type.name === 'link' ? `link:${mark.attrs.href}` : mark.type.name)
    }
  })
  return [...found].toSorted()
}

describe('pasteToSlice: HTML', () => {
  const html =
    '<h2>The Louvre</h2><p>Langdon <b>decoded</b> the <a href="https://example.com/grail">Grail</a>.</p>' +
    '<ul><li>Opus Dei<ul><li>Silas</li></ul></li></ul><blockquote>The Teacher</blockquote>'

  it('becomes blocks with their style, marks, and list levels', () => {
    const { nodes } = nodesOf({ html })
    expect(nodes.map(seen)).toEqual([
      { node: 'textblock', style: 'h2', text: 'The Louvre' },
      { node: 'textblock', style: 'normal', text: 'Langdon decoded the Grail.' },
      { node: 'textblock', style: 'normal', listItem: 'bullet', level: 1, text: 'Opus Dei' },
      { node: 'textblock', style: 'normal', listItem: 'bullet', level: 2, text: 'Silas' },
      { node: 'textblock', style: 'blockquote', text: 'The Teacher' }
    ])
    expect(marksIn(nodes[1]!)).toEqual(['link:https://example.com/grail', 'strong'])
  })

  it('opens the slice at both text ends so it joins the paragraph around the cursor', () => {
    const { slice } = nodesOf({ html })
    expect([slice!.openStart, slice!.openEnd]).toEqual([1, 1])
    // A block object at the end is not open: it does not join the paragraph around the cursor.
    const { slice: ended } = nodesOf({ html: '<p>Langdon</p><pre><code>fn main() {}</code></pre>' })
    expect(ended!.content.lastChild!.type.name).toBe('code_block')
    expect([ended!.openStart, ended!.openEnd]).toEqual([1, 0])
  })

  it('wins over the plain text that comes with it', () => {
    const { nodes } = nodesOf({ html: '<h1>Rich</h1>', text: '# Plain\n\nmarkdown' })
    expect(nodes.map(seen)).toEqual([{ node: 'textblock', style: 'h1', text: 'Rich' }])
  })

  it('falls back to the text when the HTML holds nothing', () => {
    const { nodes } = nodesOf({ html: '<script>alert(1)</script>', text: 'Sophie Neveu' })
    expect(nodes.map(seen)).toEqual([{ node: 'textblock', style: 'normal', text: 'Sophie Neveu' }])
  })

  it('keeps no script, no javascript: link, and no javascript: image', () => {
    const { nodes } = nodesOf({
      html:
        '<p>Hi <a href="javascript:alert(1)">bad</a> <a href="  JavaScript:alert(2)">worse</a> ' +
        '<a href="https://example.com/ok">ok</a><script>alert(3)</script>' +
        '<img src="javascript:alert(4)" onerror="alert(5)"><img src="data:image/svg+xml,<svg/>"></p>'
    })
    const text = nodes.map((node) => node.textContent).join('')
    expect(text).not.toContain('alert')
    const json = JSON.stringify(nodes.map((node) => node.toJSON()))
    expect(json).not.toMatch(/javascript:/i)
    expect(json).not.toContain('data:')
    expect(json).not.toContain('onerror')
    expect(nodes.map(marksIn)).toEqual([['link:https://example.com/ok']])
    expect(text).toBe('Hi bad worse ok')
  })

  it('keeps a mailto link and a relative one', () => {
    const { nodes } = nodesOf({
      html: '<p><a href="mailto:robert@example.com">Robert</a> <a href="/louvre">Louvre</a></p>'
    })
    expect(marksIn(nodes[0]!)).toEqual(['link:/louvre', 'link:mailto:robert@example.com'])
  })
})

describe('pasteToSlice: markdown', () => {
  it('goes through fromMarkdown: structure, lists, objects', () => {
    const { nodes, slice } = nodesOf({
      text: '# The Da Vinci Code\n\n- Langdon\n   - Neveu\n- [x] Decoded\n\n> [!WARNING]\n> Do not trust the Teacher.\n\n---'
    })
    expect(nodes.map(seen)).toEqual([
      { node: 'textblock', style: 'h1', text: 'The Da Vinci Code' },
      { node: 'textblock', style: 'normal', listItem: 'bullet', level: 1, text: 'Langdon' },
      { node: 'textblock', style: 'normal', listItem: 'bullet', level: 2, text: 'Neveu' },
      {
        node: 'textblock',
        style: 'normal',
        listItem: 'task',
        level: 1,
        checked: true,
        text: 'Decoded'
      },
      { node: 'callout' },
      { node: 'horizontal_rule' }
    ])
    expect(nodes[4]!.attrs.tone).toBe('warning')
    expect([slice!.openStart, slice!.openEnd]).toEqual([1, 0])
  })

  it('turns a lone allowlisted URL inside markdown into an embed', () => {
    const { nodes } = nodesOf({ text: '## Trailer\n\nhttps://youtu.be/hiDaVinci1' })
    expect(nodes.map((node) => node.type.name)).toEqual(['textblock', 'embed'])
    expect(nodes[1]!.attrs).toMatchObject({
      provider: 'youtube',
      url: 'https://youtu.be/hiDaVinci1'
    })
  })

  it('never makes a link or an image of a javascript: URL written in markdown', () => {
    // `@portabletext/markdown` leaves such a construct as literal text; either way no mark or
    // node carries the URL.
    const { nodes } = nodesOf({
      text: '**Beware** [the link](javascript:alert(1)) and [a good one](https://example.com/ok)\n\n![Pyramid](javascript:alert(2))'
    })
    expect(nodes.map((node) => node.type.name)).toEqual(['textblock', 'textblock'])
    expect(marksIn(nodes[0]!)).toEqual(['link:https://example.com/ok', 'strong'])
    expect(marksIn(nodes[1]!)).toEqual([])
    expect(nodes[0]!.textContent).toBe('Beware [the link](javascript:alert(1)) and a good one')
  })

  it('drops a link whose protocol is not allowed and an image that is not http(s)', () => {
    const { nodes } = nodesOf({
      text: 'Read [the FTP](ftp://example.com/grail) and [mail](mailto:robert@example.com).\n\n![inline](data:image/png;base64,AAAA)\n\n![remote](https://example.com/a.png)'
    })
    expect(nodes.map((node) => node.type.name)).toEqual(['textblock', 'image'])
    expect(nodes[0]!.textContent).toBe('Read the FTP and mail.')
    expect(marksIn(nodes[0]!)).toEqual(['link:mailto:robert@example.com'])
    expect(nodes[1]!.attrs.src).toBe('https://example.com/a.png')
  })
})

describe('pasteToSlice: plain text', () => {
  it('is one paragraph per non-empty line, whatever the line ending', () => {
    const { nodes } = nodesOf({
      text: 'Robert Langdon\r\n\r\nSophie Neveu\nJacques Saunière\r  Silas  '
    })
    expect(nodes.map(seen)).toEqual([
      { node: 'textblock', style: 'normal', text: 'Robert Langdon' },
      { node: 'textblock', style: 'normal', text: 'Sophie Neveu' },
      { node: 'textblock', style: 'normal', text: 'Jacques Saunière' },
      { node: 'textblock', style: 'normal', text: '  Silas  ' }
    ])
  })

  it('keeps a bare URL text, even an allowlisted one, so a link pasted into a sentence stays text', () => {
    const { nodes } = nodesOf({ text: 'https://youtu.be/hiDaVinci1' })
    expect(nodes.map(seen)).toEqual([
      { node: 'textblock', style: 'normal', text: 'https://youtu.be/hiDaVinci1' }
    ])
  })

  it('does not read identifiers, a lone star, or a hashtag as markdown', () => {
    for (const text of [
      'snake_case_name and *args',
      '#hashtag in a sentence',
      'a * b * c',
      '2 > 1'
    ]) {
      const { nodes } = nodesOf({ text })
      expect(nodes.map(seen)).toEqual([{ node: 'textblock', style: 'normal', text }])
    }
  })

  it('returns null when the clipboard holds nothing to paste', () => {
    for (const clipboard of [{}, { html: '', text: '' }, { html: null, text: '  \n ' }]) {
      expect(pasteToSlice(clipboard)).toBeNull()
    }
  })
})

describe('plainPasteToSlice', () => {
  it('keeps markdown syntax as the text it is: one paragraph per line, no marks', () => {
    const slice = plainPasteToSlice('**Langdon** and `Neveu`\n# Not a heading')!
    const nodes: Node[] = []
    slice.content.forEach((node) => nodes.push(node))
    expect(nodes.map(seen)).toEqual([
      { node: 'textblock', style: 'normal', text: '**Langdon** and `Neveu`' },
      { node: 'textblock', style: 'normal', text: '# Not a heading' }
    ])
    expect(nodes.flatMap((node) => marksIn(node))).toEqual([])
  })

  it('returns null for a blank text', () => {
    expect(plainPasteToSlice('  \n ')).toBeNull()
  })
})

describe('looksLikeMarkdown', () => {
  it('knows block syntax and complete inline syntax', () => {
    for (const text of [
      '# Heading',
      'Intro\n\n## Heading',
      '> quote',
      '- item',
      '* item',
      '1. item',
      '- [ ] task',
      '```rust\nfn main() {}\n```',
      '---',
      '| a | b |\n| --- | --- |\n| 1 | 2 |',
      'some **bold** text',
      'some ~~strike~~ text',
      'some `code` text',
      'a [link](https://example.com) here',
      '![alt](https://example.com/a.png)'
    ]) {
      expect([text, looksLikeMarkdown(text)]).toEqual([text, true])
    }
  })

  it('does not take prose for markdown', () => {
    for (const text of [
      'Robert Langdon',
      'He said **hello',
      '#nospace',
      '-nospace',
      '1.5 million',
      'see [brackets] and (parens)',
      'a_b_c',
      'https://example.com/page'
    ]) {
      expect([text, looksLikeMarkdown(text)]).toEqual([text, false])
    }
  })
})

// ── Phase 9a: mentions, column widths, the key generator ─────────────────────────────────────

const mentionsIn = (slice: ReturnType<typeof pasteToSlice>) => {
  const found: Array<Record<string, unknown>> = []
  slice?.content.descendants((node) => {
    if (node.type.name === 'mention') found.push({ ...node.attrs })
    return true
  })
  return found
}

const ownHtml = () => {
  const doc = ptToDoc([
    {
      _type: 'block',
      _key: 'bbbbbbbbbbbb',
      style: 'normal',
      markDefs: [],
      children: [
        { _type: 'span', _key: 'aaaaaaaaaaaa', text: 'Ask ', marks: [] },
        {
          _type: 'mention',
          _key: 'mmmmmmmmmmmm',
          id: 'rl',
          label: 'Robert Langdon',
          kind: 'person'
        },
        { _type: 'span', _key: 'cccccccccccc', text: ' about ', marks: [] },
        { _type: 'mention', _key: 'nnnnnnnnnnnn', id: 'sn', label: 'Sophie Neveu' }
      ]
    }
  ])
  const host = document.createElement('div')
  host.append(DOMSerializer.fromSchema(portextPmSchema).serializeFragment(doc.content))
  return host.innerHTML
}

describe('paste: mentions', () => {
  // The DOM the editor itself writes when the user copies a block that holds mentions.

  it("keeps the mentions of the editor's own DOM, with id, label, and kind but a new key", () => {
    const slice = pasteToSlice({ html: ownHtml() })
    expect(mentionsIn(slice)).toMatchObject([
      { id: 'rl', label: 'Robert Langdon', kind: 'person' },
      { id: 'sn', label: 'Sophie Neveu', kind: null }
    ])
    const [first, second] = mentionsIn(slice)
    expect(first!.key).toMatch(/^[0-9a-f]{12}$/)
    expect(second!.key).not.toBe(first!.key)
    // A mention reads as the `@label` it shows.
    expect(slice!.content.firstChild!.textContent).toBe('Ask @Robert Langdon about @Sophie Neveu')
  })

  it('does not make a mention of @name text, of plain text, or of markdown', () => {
    expect(mentionsIn(pasteToSlice({ text: 'Ask @Robert Langdon' }))).toEqual([])
    expect(mentionsIn(pasteToSlice({ text: '**Ask** @Robert Langdon' }))).toEqual([])
    expect(
      mentionsIn(pasteToSlice({ html: '<p>Ask <a href="/u/1">@Robert Langdon</a></p>' }))
    ).toEqual([])
    expect(
      mentionsIn(
        pasteToSlice({ html: '<p>Ask <span class="mention" data-user="1">@Ron</span></p>' })
      )
    ).toEqual([])
  })

  it('drops the mention of a span that lacks an id or a label, keeping its text', () => {
    for (const span of [
      '<span data-mention-id="x">@x</span>',
      '<span data-mention-label="Ron">@Ron</span>',
      '<span data-mention-id="" data-mention-label="Ron">@Ron</span>'
    ]) {
      const slice = pasteToSlice({ html: `<p>Hi ${span}</p>` })
      expect(mentionsIn(slice), span).toEqual([])
      expect(slice!.content.firstChild!.textContent, span).toMatch(/^Hi @/)
    }
  })
})

describe('paste: column widths and keys', () => {
  it('ignores the widths a pasted table says, in HTML', () => {
    const { nodes } = nodesOf({
      html: '<table><colgroup><col style="width:300px"></colgroup><tr><th style="width:300px" width="300">A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>'
    })
    const [table] = nodes
    expect(table!.type.name).toBe('table')
    table!.descendants((node) => {
      if (node.type.name === 'table_cell' || node.type.name === 'table_header') {
        expect(node.attrs.colwidth, node.textContent).toBeNull()
      }
      return true
    })
  })

  it('makes every key it needs with the generator, and is the default kind without one', () => {
    let count = 0
    const slice = pasteToSlice(
      { html: '<h2>Harry</h2><ul><li>Ron</li></ul><table><tr><td>x</td></tr></table>' },
      undefined,
      { keyGenerator: () => `k${++count}` }
    )!
    const keys: unknown[] = []
    slice.content.descendants((node) => {
      if ('key' in node.attrs) keys.push(node.attrs.key)
      node.marks.forEach((mark) => keys.push(mark.attrs.key))
      return true
    })
    expect(keys.length).toBeGreaterThan(6)
    expect(keys.every((key) => /^k\d+$/.test(String(key)))).toBe(true)
    expect(count).toBeGreaterThan(6)
    const plain = pasteToSlice({ text: 'Harry' })!
    expect(plain.content.firstChild!.attrs.key).toMatch(/^[0-9a-f]{12}$/)
  })

  it('uses the generator for a markdown paste and a plain text paste too', () => {
    let count = 0
    const options = { keyGenerator: () => `k${++count}` }
    expect(
      pasteToSlice({ text: '# Harry\n\n- Ron' }, undefined, options)!.content.firstChild!.attrs.key
    ).toMatch(/^k\d+$/)
    expect(
      pasteToSlice({ text: 'Harry\nRon' }, undefined, options)!.content.lastChild!.attrs.key
    ).toMatch(/^k\d+$/)
  })
})

describe('paste: widths in a markdown carrier', () => {
  it('drops the column widths of a table that a json:object fence brings', () => {
    const table = {
      _type: 'table',
      _key: 'tttttttttttt',
      headerRows: 1,
      columnWidths: [120, null],
      rows: [
        {
          _type: 'row',
          _key: 'rrrrrrrrrrrr',
          cells: ['House', 'Animal'].map((text, index) => ({
            _type: 'cell',
            _key: `cccccccccc${index}0`,
            value: [
              {
                _type: 'block',
                _key: `bbbbbbbbbb${index}0`,
                style: 'normal',
                markDefs: [],
                children: [{ _type: 'span', _key: `ssssssssss${index}0`, text, marks: [] }]
              }
            ]
          }))
        }
      ]
    }
    const text = `\`\`\`json:object\n${JSON.stringify(table, null, 2)}\n\`\`\``
    const { nodes } = nodesOf({ text })
    expect(nodes.map((node) => node.type.name)).toEqual(['table'])
    nodes[0]!.descendants((node) => {
      if (node.type.name === 'table_header') expect(node.attrs.colwidth).toBeNull()
      return true
    })
  })
})

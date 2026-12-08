/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { EditorView } from '@codemirror/view'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fromMarkdown } from '../../core/markdown'
import { spansOf } from '../../core/test-editor'
import type { PortextBlock, PortextTextBlock, PortextValue } from '../../core/types'
import { PortextEditor, type PortextEditorProps, type PortextView } from '../portext-editor'
import { PortextViewer } from '../portext-viewer'
import { block, span, unknownBlock } from '../stories/_fixtures'
import { sourceSyncDelay } from '../use-source-session'

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(element))
  return {
    host,
    rerender: (next: React.ReactElement) => React.act(() => root.render(next)),
    unmount: () => {
      React.act(() => root.unmount())
      roots.splice(
        roots.findIndex((entry) => entry.root === root),
        1
      )
      host.remove()
    }
  }
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
})

const click = (element: Element | null) => {
  if (!(element instanceof HTMLElement)) throw new Error('Nothing to click')
  React.act(() => element.click())
}

const byName = (host: HTMLElement, role: string, name: string) =>
  [...host.querySelectorAll<HTMLElement>(`[role=${role}]`)].find(
    (element) => element.getAttribute('aria-label') === name || element.textContent === name
  ) ?? null
const tab = (host: HTMLElement, name: string) => byName(host, 'tab', name)
// The plain text button shows its text from 660 px up and only its icon under it; its name is the
// `aria-label` either way.
const button = (host: HTMLElement, name: string) =>
  [...host.querySelectorAll('button')].find(
    (element) => element.getAttribute('aria-label') === name
  ) ?? null

/** The CodeMirror document of the source view in `host`. */
function sourceView(host: HTMLElement) {
  const editor = host.querySelector<HTMLElement>('.cm-editor')
  return editor ? (EditorView.findFromDOM(editor) ?? null) : null
}

/** Puts `text` in the place of the whole source text, as typing would: through the view, so CodeMirror reports it. */
function setSource(view: EditorView, text: string) {
  React.act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }))
}

/** The text block `item` is; anything else fails the test. */
function textBlockOf(item: PortextBlock | undefined): PortextTextBlock {
  if (item?._type !== 'block') throw new Error('Not a text block')
  return item
}

/** A value without its keys: two values with this shape and text are the same content. */
const withoutKeys = (value: unknown) =>
  JSON.parse(JSON.stringify(value, (name, field: unknown) => (name === '_key' ? undefined : field)))

const letter: PortextValue = [
  block('The Priory of Sion', { style: 'h2' }),
  block('Sophie Neveu followed the cryptex.'),
  block('Robert Langdon found the curator.')
]

const editor = (props: Partial<PortextEditorProps> = {}) => (
  <PortextEditor aria-label='Chapter' defaultValue={letter} {...props} />
)

function ControlledParent() {
  const [value, setValue] = React.useState<PortextValue>(letter)
  return (
    <PortextEditor aria-label='Chapter' value={value} onChange={setValue} defaultView='source' />
  )
}

describe('source view', () => {
  it('reads what was typed in the source as fromMarkdown reads it, and keeps the keys of the paragraphs it left alone', async () => {
    const onChange = vi.fn<(value: PortextValue) => void>()
    const { host } = mount(editor({ onChange }))
    click(button(host, 'Switch to plain text editing'))
    const source = sourceView(host)!
    expect(source.state.doc.toString()).toBe(
      '## The Priory of Sion\n\nSophie Neveu followed the cryptex.\n\nRobert Langdon found the curator.'
    )

    const typed =
      '## The Priory of Sion\n\nSophie Neveu followed the cryptex.\n\nRobert Langdon found the curator.\n\nThe Teacher waits.'
    setSource(source, typed)

    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    const emitted = onChange.mock.lastCall![0]
    // The same content as the text alone gives.
    expect(withoutKeys(emitted)).toEqual(withoutKeys(fromMarkdown(typed)))
    // By hand: a heading and three paragraphs.
    expect(emitted.map((item) => textBlockOf(item).style)).toEqual([
      'h2',
      'normal',
      'normal',
      'normal'
    ])
    expect(spansOf(textBlockOf(emitted[3]).children)[0]!.text).toBe('The Teacher waits.')
    // The blocks the edit left alone are the stored ones, key for key.
    expect(emitted[0]).toEqual(letter[0])
    expect(emitted[1]).toEqual(letter[1])
    expect(emitted[2]).toEqual(letter[2])
    // The new one has a key of its own.
    const keys = emitted.map((item) => item._key)
    expect(new Set(keys).size).toBe(4)
  })

  it('brings the edit back to the rich text on the switch, and a rich edit after it still reports the same keys', async () => {
    const onChange = vi.fn<(value: PortextValue) => void>()
    const { host } = mount(editor({ onChange }))
    click(button(host, 'Switch to plain text editing'))
    setSource(
      sourceView(host)!,
      '## The Priory of Sion\n\nSophie Neveu followed the cryptex.\n\nThe Teacher waits.'
    )
    click(button(host, 'Switch to rich text editing'))

    expect(sourceView(host)).toBeNull()
    const rich = host.querySelector<HTMLElement>('[role=textbox][contenteditable=true]')!
    expect(rich.textContent).toBe(
      'The Priory of SionSophie Neveu followed the cryptex.The Teacher waits.'
    )
    expect(rich.querySelector('h2, p')).not.toBeNull()

    // An edit in the rich text reports the whole document, with the key the heading always had.
    onChange.mockClear()
    rich.focus()
    const text = document
      .createTreeWalker(rich.querySelectorAll('p')[0]!, NodeFilter.SHOW_TEXT)
      .nextNode()!
    window.getSelection()?.collapse(text, 0)
    document.execCommand('insertText', false, '>')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    const emitted = onChange.mock.lastCall![0]
    expect(emitted.map((item) => spansOf(textBlockOf(item).children)[0]!.text)).toEqual([
      'The Priory of Sion',
      '>Sophie Neveu followed the cryptex.',
      'The Teacher waits.'
    ])
    expect(emitted[0]!._key).toBe(letter[0]!._key)
  })

  it('reports a burst of keystrokes once, after the pause, with the last text', async () => {
    const onChange = vi.fn<(value: PortextValue) => void>()
    const { host } = mount(editor({ onChange }))
    click(button(host, 'Switch to plain text editing'))
    const source = sourceView(host)!
    for (const text of ['The Teacher', 'The Teacher wa', 'The Teacher waits.'])
      setSource(source, text)
    expect(onChange).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    expect(spansOf(textBlockOf(onChange.mock.lastCall![0][0]).children)[0]!.text).toBe(
      'The Teacher waits.'
    )
  })

  it('keeps the last edit when the view switches before the pause is over', () => {
    const onChange = vi.fn<(value: PortextValue) => void>()
    const { host } = mount(editor({ onChange }))
    click(button(host, 'Switch to plain text editing'))
    setSource(sourceView(host)!, 'The Teacher waits.')
    expect(onChange).not.toHaveBeenCalled()
    click(button(host, 'Switch to rich text editing'))
    // Reported on the switch, and in the rich text, with no wait.
    expect(onChange).toHaveBeenCalledTimes(1)
    const rich = host.querySelector<HTMLElement>('[role=textbox][contenteditable=true]')!
    expect(rich.textContent).toBe('The Teacher waits.')
  })

  it('reports the last text when the editor unmounts inside the pause', () => {
    const onChange = vi.fn<(value: PortextValue) => void>()
    const { host, unmount } = mount(editor({ onChange }))
    click(button(host, 'Switch to plain text editing'))
    setSource(sourceView(host)!, 'The Teacher waits.')
    expect(onChange).not.toHaveBeenCalled()
    unmount()
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(spansOf(textBlockOf(onChange.mock.lastCall![0][0]).children)[0]!.text).toBe(
      'The Teacher waits.'
    )
  })

  it('does not report a visit that changed nothing, and leaves an aligned paragraph aligned', async () => {
    const aligned: PortextValue = [block('The Louvre, midnight.', { textAlign: 'center' })]
    const onChange = vi.fn<(value: PortextValue) => void>()
    const onDegradation = vi.fn()
    const { host } = mount(editor({ defaultValue: aligned, onChange, onDegradation }))
    click(button(host, 'Switch to plain text editing'))
    expect(onDegradation).toHaveBeenCalledTimes(1)
    expect(onDegradation.mock.lastCall![0].map(({ type }: { type: string }) => type)).toEqual([
      'text-align-dropped'
    ])
    expect(host.querySelector('[role=status]')?.textContent).toBe(
      'Markdown cannot hold text alignment, so it is left out of this text.'
    )
    click(button(host, 'Switch to rich text editing'))
    expect(onChange).not.toHaveBeenCalled()
    // The paragraph kept its alignment: the next edit in the rich text still reports it.
    const rich = host.querySelector<HTMLElement>('[role=textbox][contenteditable=true]')!
    rich.focus()
    const text = document
      .createTreeWalker(rich.querySelector('p')!, NodeFilter.SHOW_TEXT)
      .nextNode()!
    window.getSelection()?.collapse(text, 0)
    document.execCommand('insertText', false, '>')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(textBlockOf(onChange.mock.lastCall![0][0]).textAlign).toBe('center')
  })

  it('stays consistent with a controlled value: an edit comes back as `value` without reopening the text', async () => {
    const { host } = mount(<ControlledParent />)
    const first = sourceView(host)!
    setSource(first, '## A new heading\n\nOne paragraph.')
    // Once the typing pauses the edit is reported and comes back as `value`.
    await new Promise((resolve) => setTimeout(resolve, sourceSyncDelay + 100))
    // The parent stored what the editor reported and passed it back: the same view, the same text.
    expect(sourceView(host)).toBe(first)
    expect(first.state.doc.toString()).toBe('## A new heading\n\nOne paragraph.')
  })

  it('reopens the text when the parent sets a value the source did not report', () => {
    const { host, rerender } = mount(editor({ value: letter, onChange: () => {} }))
    click(button(host, 'Switch to plain text editing'))
    const other: PortextValue = [block('Message from the Priory', { style: 'h2' })]
    rerender(editor({ value: other, onChange: () => {} }))
    expect(sourceView(host)!.state.doc.toString()).toBe('## Message from the Priory')
  })
})

describe('views', () => {
  it('follows a controlled `view` and asks for a change through `onViewChange`', () => {
    const onViewChange = vi.fn<(view: PortextView) => void>()
    const { host, rerender } = mount(editor({ view: 'rich', onViewChange }))
    click(tab(host, 'Preview'))
    expect(onViewChange).toHaveBeenCalledExactlyOnceWith('preview')
    // The parent has not agreed yet: still the Write tab, with no preview drawn.
    expect(host.querySelector('[role=tab][aria-selected=true]')?.textContent).toBe('Write')
    expect(host.querySelector('[role=tabpanel]:not([hidden]) [role=textbox]')).not.toBeNull()
    expect(host.querySelector('[role=tabpanel]:not([hidden]) hr, [aria-label=Preview]')).toBeNull()

    rerender(editor({ view: 'preview', onViewChange }))
    const panel = host.querySelector('[role=tabpanel]:not([hidden])')!
    expect(panel.querySelector('h2')?.textContent).toBe('The Priory of Sion')
    expect(panel.querySelectorAll('p')).toHaveLength(2)

    rerender(editor({ view: 'source', onViewChange }))
    expect(sourceView(host)).not.toBeNull()
    rerender(editor({ view: 'rich', onViewChange }))
    expect(sourceView(host)).toBeNull()
  })

  it('has Write and Preview tabs and the plain text button in the minimal preset', () => {
    const { host } = mount(editor())
    expect([...host.querySelectorAll('[role=tab]')].map((item) => item.textContent)).toEqual([
      'Write',
      'Preview'
    ])
    expect(button(host, 'Switch to plain text editing')).not.toBeNull()
  })

  it('has a Source tab and no plain text button in the full preset', () => {
    const { host } = mount(editor({ preset: 'full' }))
    expect([...host.querySelectorAll('[role=tab]')].map((item) => item.textContent)).toEqual([
      'Write',
      'Preview',
      'Source'
    ])
    expect(button(host, 'Switch to plain text editing')).toBeNull()
    click(tab(host, 'Source'))
    expect(sourceView(host)).not.toBeNull()
  })

  it('hides what its feature switches off', () => {
    const noSource = mount(editor({ features: { sourceView: false } }))
    expect(button(noSource.host, 'Switch to plain text editing')).toBeNull()
    expect(tab(noSource.host, 'Preview')).not.toBeNull()

    const noPreview = mount(editor({ features: { previewView: false } }))
    expect(tab(noPreview.host, 'Preview')).toBeNull()
    expect(button(noPreview.host, 'Switch to plain text editing')).not.toBeNull()

    const neither = mount(editor({ features: { previewView: false, sourceView: false } }))
    expect(neither.host.querySelector('[role=tablist]')).toBeNull()
    expect(button(neither.host, 'Switch to plain text editing')).toBeNull()

    const fullNoSource = mount(editor({ preset: 'full', features: { sourceView: false } }))
    expect(tab(fullNoSource.host, 'Source')).toBeNull()
    expect(tab(fullNoSource.host, 'Preview')).not.toBeNull()
  })

  it('falls back to the rich text for a view its features turn off', () => {
    const { host } = mount(editor({ defaultView: 'source', features: { sourceView: false } }))
    expect(sourceView(host)).toBeNull()
    expect(host.querySelector('[role=textbox][contenteditable=true]')).not.toBeNull()
  })

  it('names the source text as the rich text is named', () => {
    const { host } = mount(editor({ defaultView: 'source' }))
    const textbox = host.querySelector('.cm-content')!
    expect(textbox.getAttribute('aria-label')).toBe('Chapter')
    expect(textbox.getAttribute('role')).toBe('textbox')
  })
})

const tableCell = (text: string) => ({
  _type: 'cell' as const,
  _key: text,
  value: [block(text)]
})

describe('PortextViewer', () => {
  it('draws a link whose address is not safe as its text, and a safe one as a link', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          block(
            [
              span('a', ['x']),
              span(' b ', []),
              span('c', ['y']),
              span(' d ', []),
              span('e', ['z'])
            ],
            {},
            [
              { _type: 'link', _key: 'x', href: 'javascript:alert(1)' },
              { _type: 'link', _key: 'y', href: ' JavaScript:alert(1)' },
              { _type: 'link', _key: 'z', href: 'https://www.wizardingworld.com', blank: true }
            ]
          )
        ]}
      />
    )
    const links = host.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.getAttribute('rel')).toBe('noopener noreferrer')
    expect(links[0]!.getAttribute('target')).toBe('_blank')
    expect(host.querySelector('p')!.textContent).toBe('a b c d e')
  })

  it('does not set rel or target on a link that stays in the tab', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          block([span('owl', ['x'])], {}, [
            { _type: 'link', _key: 'x', href: 'mailto:hedwig@owl.post' }
          ])
        ]}
      />
    )
    const link = host.querySelector('a')!
    expect(link.getAttribute('href')).toBe('mailto:hedwig@owl.post')
    expect(link.hasAttribute('rel')).toBe(false)
    expect(link.hasAttribute('target')).toBe(false)
  })

  it('drops an image whose source is not safe and keeps one that is', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          { _type: 'image', _key: 'a', src: 'javascript:alert(1)', alt: 'A trap' },
          { _type: 'image', _key: 'b', src: 'data:image/svg+xml,<svg/>', alt: 'Inline' },
          { _type: 'image', _key: 'c', src: 'https://owl.post/hedwig.png', alt: 'Hedwig' }
        ]}
      />
    )
    expect([...host.querySelectorAll('img')].map((image) => image.alt)).toEqual(['Hedwig'])
  })

  it('asks a remote image to send no referrer', () => {
    const { host } = mount(
      <PortextViewer
        value={[{ _type: 'image', _key: 'c', src: 'https://owl.post/hedwig.png', alt: 'Hedwig' }]}
      />
    )
    expect(host.querySelector('img')?.referrerPolicy).toBe('no-referrer')
  })

  it('draws a block of an unknown type as a box that names it, between the blocks it knows', () => {
    const { host } = mount(
      <PortextViewer value={[block('Before.'), unknownBlock('prophecy'), block('After.')]} />
    )
    const box = host.querySelector('[role=note]')!
    expect(box.textContent).toBe('Unsupported block: prophecy')
    expect([...host.querySelectorAll('p')].map((paragraph) => paragraph.textContent)).toEqual([
      'Before.',
      'After.'
    ])
  })

  it('takes the text of the box from `labels`', () => {
    const { host } = mount(
      <PortextViewer
        value={[unknownBlock('prophecy')]}
        labels={{ unsupportedBlock: (type) => `Inconnu : ${type}` }}
      />
    )
    expect(host.textContent).toBe('Inconnu : prophecy')
  })

  it('nests a list in the item of its parent and starts a nested number list again at one', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          block('Climb', { listItem: 'number', level: 1 }),
          block('Mind the third floor', { listItem: 'number', level: 2 }),
          block('Mind the trapdoor', { listItem: 'number', level: 2 }),
          block('Descend', { listItem: 'number', level: 1 })
        ]}
      />
    )
    const outer = host.querySelector('ol')!
    expect(outer.children).toHaveLength(2)
    const inner = outer.querySelectorAll(':scope > li > ol > li')
    expect([...inner].map((item) => item.getAttribute('data-number'))).toEqual(['1', '2'])
    expect(outer.children[1]!.getAttribute('data-number')).toBe('2')
  })

  it('draws header rows as `th` with a column scope and the rest as `td`', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          {
            _type: 'table',
            _key: 't',
            headerRows: 1,
            alignment: ['left', 'right'],
            rows: [
              { _type: 'row', _key: 'r1', cells: [tableCell('House'), tableCell('Points')] },
              { _type: 'row', _key: 'r2', cells: [tableCell('Gryffindor'), tableCell('482')] }
            ]
          }
        ]}
      />
    )
    expect(
      [...host.querySelectorAll('thead th')].map((item) => item.getAttribute('scope'))
    ).toEqual(['col', 'col'])
    expect([...host.querySelectorAll('tbody td')].map((item) => item.textContent)).toEqual([
      'Gryffindor',
      '482'
    ])
  })

  it('draws a callout with a title for its tone and a task with a read-only named checkbox', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          {
            _type: 'callout',
            _key: 'c',
            tone: 'warning',
            content: [block('Do not trust the Teacher.')]
          },
          block('Buy the books', { listItem: 'task', level: 1, checked: true })
        ]}
      />
    )
    expect(host.querySelector('[role=note]')!.textContent).toBe('WarningDo not trust the Teacher.')
    const box = host.querySelector<HTMLInputElement>('input[type=checkbox]')!
    expect(box.checked).toBe(true)
    expect(box.getAttribute('aria-label')).toBe('Done')
    React.act(() => box.click())
    expect(box.checked).toBe(true)
  })

  it('marks the tokens of a code block once its grammar has loaded, and leaves an unknown language plain', async () => {
    const { host } = mount(
      <PortextViewer
        value={[
          { _type: 'code', _key: 'a', language: 'markdown', code: '# Hi\n**b**' },
          { _type: 'code', _key: 'b', language: 'rust', code: 'let wand = 1;' },
          { _type: 'code', _key: 'c', language: 'parseltongue', code: 'let wand = 1;' }
        ]}
      />
    )
    const [markdown, rust, unknown] = host.querySelectorAll('pre')
    // The grammars are loaded on demand; until they arrive the code is plain. A cold chunk can take
    // longer than the default second when the whole suite runs in Firefox.
    await vi.waitFor(
      () => {
        expect(markdown!.querySelectorAll('code span').length).toBeGreaterThan(3)
        expect(rust!.querySelectorAll('code span').length).toBeGreaterThan(0)
      },
      { timeout: 10_000 }
    )
    expect(markdown!.textContent).toBe('# Hi\n**b**')
    expect(rust!.textContent).toBe('let wand = 1;')
    expect(unknown!.querySelectorAll('code span')).toHaveLength(0)
    expect(unknown!.textContent).toBe('let wand = 1;')
  })

  it('draws a provider embed as a sandboxed frame, any other address as a link card, and drops one that is not http', () => {
    const { host } = mount(
      <PortextViewer
        value={[
          { _type: 'embed', _key: 'a', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
          { _type: 'embed', _key: 'b', url: 'https://example.com/the-priory-of-sion' },
          { _type: 'embed', _key: 'c', url: 'javascript:alert(1)' }
        ]}
      />
    )
    const frames = host.querySelectorAll('iframe')
    expect(frames).toHaveLength(1)
    expect(frames[0]!.getAttribute('src')).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ')
    expect(frames[0]!.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin allow-popups')
    // The card is the only link: the second embed.
    const links = host.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.getAttribute('href')).toBe('https://example.com/the-priory-of-sion')
  })
})

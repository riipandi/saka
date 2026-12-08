/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { EditorView as CodeView } from '@codemirror/view'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import type { PortextBlock, PortextMentionItem, PortextValue } from '../../core/types'
import { PortextEditor, type PortextEditorProps } from '../portext-editor'
import { PortextViewer } from '../portext-viewer'
import { block, callout, table } from '../stories/_fixtures'

// The node views and menus of the React layer, driven the way a person drives it: real keys, real clicks,
// and the clipboard and drop events a browser sends. Every expected value is written by hand.

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(element))
  return host
}

afterEach(() => {
  vi.restoreAllMocks()
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
})

const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'
const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

const editor = (props: Partial<PortextEditorProps> = {}) => (
  <PortextEditor aria-label='Chapter' preset='full' {...props} />
)

const editorOf = async (host: HTMLElement) => {
  await vi.waitFor(() => expect(host.querySelector('.ProseMirror')).not.toBeNull())
  return host.querySelector<HTMLElement>('.ProseMirror')!
}

// The unit project loads no StyleX sheet, so a dialog is drawn unstyled and the inert layers Base UI
// puts beside it take a pointer's click. A click inside an overlay is the element's own `click()`,
// which is what a keyboard activation sends too.
const press = (target: { element: () => Element }) =>
  React.act(() => {
    const element = target.element()
    if (element instanceof HTMLElement) element.click()
  })

/** The height a snippet frame was given: the number in its one dynamic style. */
const heightOf = (frame: HTMLElement) =>
  Number.parseFloat(/(\d+(?:\.\d+)?)px/.exec(frame.getAttribute('style') ?? '')?.[1] ?? 'NaN')

/** Puts the cursor `offset` characters into the first text under `element`, in the focused editor. */
function placeCursor(pm: HTMLElement, element: Element, offset: number) {
  pm.focus()
  const text = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode()
  if (!(text instanceof Text)) throw new Error('No text in the element')
  window.getSelection()?.collapse(text, offset)
}

const typeText = (pm: HTMLElement, text: string) => {
  pm.focus()
  document.execCommand('insertText', false, text)
}

const changeSpy = () => vi.fn<(value: PortextValue) => void>()

const emitted = (onChange: ReturnType<typeof changeSpy>): PortextValue =>
  onChange.mock.lastCall?.[0] ?? []

const codeViewIn = async (root: ParentNode) => {
  await vi.waitFor(() => expect(root.querySelector('.cm-editor')).not.toBeNull())
  return CodeView.findFromDOM(root.querySelector<HTMLElement>('.cm-editor')!)!
}

const code = (language: string, text: string): PortextBlock => ({
  _type: 'code',
  _key: 'codekey00001',
  language,
  code: text
})

const inCodeEditor = () => document.activeElement?.classList.contains('cm-content') === true

const paste = (target: HTMLElement, data: DataTransfer) =>
  React.act(() => {
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true })
    // Firefox copies `clipboardData` from the init dictionary into an empty `DataTransfer`, so the
    // data is set on the event itself, which every engine honors.
    Object.defineProperty(event, 'clipboardData', { value: data })
    target.dispatchEvent(event)
  })

// ── The code block ───────────────────────────────────────────────────────────────────────────

describe('code block', () => {
  it('ArrowDown from a paragraph enters CodeMirror, and ArrowDown on its last line exits to the next block', async () => {
    const host = mount(
      editor({
        defaultValue: [
          block('Sophie Neveu'),
          code('javascript', 'let a = 1\nlet b = 2'),
          block('Robert Langdon')
        ]
      })
    )
    const pm = await editorOf(host)
    placeCursor(pm, pm.querySelector('p')!, 'Sophie Neveu'.length)

    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() => expect(inCodeEditor()).toBe(true))
    const cm = await codeViewIn(host)
    // It arrived from above: the cursor is at the start of line 1.
    expect(cm.state.doc.lineAt(cm.state.selection.main.head).number).toBe(1)

    // Line 1 is not the last line: the key moves inside CodeMirror and stays there.
    await userEvent.keyboard('{ArrowDown}')
    expect(inCodeEditor()).toBe(true)
    expect(cm.state.doc.lineAt(cm.state.selection.main.head).number).toBe(2)

    // On the last line the key leaves, into the start of the next block.
    await userEvent.keyboard('{ArrowDown}')
    await vi.waitFor(() => expect(document.activeElement).toBe(pm))
    expect(window.getSelection()?.anchorNode?.textContent).toBe('Robert Langdon')
  })

  it('ArrowUp on the first line exits to the block above, with the cursor at its end', async () => {
    const host = mount(
      editor({
        defaultValue: [block('Sophie Neveu'), code('javascript', 'let a = 1'), block('Robert')]
      })
    )
    const pm = await editorOf(host)
    placeCursor(pm, pm.querySelectorAll('p')[1]!, 0)
    await userEvent.keyboard('{ArrowUp}')
    await vi.waitFor(() => expect(inCodeEditor()).toBe(true))
    const cm = await codeViewIn(host)
    // Arriving from below puts the cursor at the end of the text.
    expect(cm.state.selection.main.head).toBe('let a = 1'.length)
    await userEvent.keyboard('{ArrowUp}')
    await vi.waitFor(() => expect(document.activeElement).toBe(pm))
    expect(window.getSelection()?.anchorNode?.textContent).toBe('Sophie Neveu')
  })

  it('Mod-Z inside a code block undoes through the history of the document', async () => {
    const onChange = changeSpy()
    const host = mount(editor({ defaultValue: [code('javascript', 'let a = 1')], onChange }))
    const cm = await codeViewIn(host)
    const codeOf = () => {
      const found = emitted(onChange).find((item) => item._type === 'code')
      return found?._type === 'code' ? found.code : undefined
    }
    cm.focus()
    cm.dispatch({ changes: { from: cm.state.doc.length, insert: '\nlet b = 2' } })
    await vi.waitFor(() => expect(codeOf()).toBe('let a = 1\nlet b = 2'))

    await userEvent.keyboard(`{${mod}>}z{/${mod}}`)
    await vi.waitFor(() => expect(codeOf()).toBe('let a = 1'))
    expect(cm.state.doc.toString()).toBe('let a = 1')
  })

  it('the language picker stores the canonical id, found by alias, and the list opens on Plain text', async () => {
    const onChange = changeSpy()
    const host = mount(editor({ defaultValue: [code('', 'let a = 1')], onChange }))
    await codeViewIn(host)
    const language = () => {
      const found = emitted(onChange).find((item) => item._type === 'code')
      return found?._type === 'code' ? found.language : undefined
    }

    await userEvent.click(page.getByRole('button', { name: 'Language: Plain text' }))
    await userEvent.fill(page.getByPlaceholder('Search languages…'), 'js')
    await userEvent.click(page.getByRole('option', { name: 'JavaScript', exact: true }))
    await vi.waitFor(() => expect(language()).toBe('javascript'))

    // "bash" is an alias of Shell in `@codemirror/language-data`, and Shell is what is stored.
    await userEvent.click(page.getByRole('button', { name: 'Language: JavaScript' }))
    await userEvent.fill(page.getByPlaceholder('Search languages…'), 'bash')
    await userEvent.click(page.getByRole('option', { name: 'Shell', exact: true }))
    await vi.waitFor(() => expect(language()).toBe('shell'))
  })

  it('the copy button writes the code to the clipboard and says so, and says it when that fails', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const host = mount(editor({ defaultValue: [code('javascript', 'wand.cast("lumos")')] }))
    await codeViewIn(host)
    const said = () => host.querySelector('[role=status]')?.textContent

    press(page.getByRole('button', { name: 'Copy code' }))
    await vi.waitFor(() => expect(said()).toBe('Copied'))
    expect(write).toHaveBeenCalledExactlyOnceWith('wand.cast("lumos")')

    write.mockRejectedValue(new Error('denied'))
    press(page.getByRole('button', { name: 'Copy code' }))
    await vi.waitFor(() => expect(said()).toBe('Could not copy'))
  })
})

// ── Images ───────────────────────────────────────────────────────────────────────────────────

/** A paste whose clipboard holds one file, as a screenshot paste does. */
const filePaste = (name: string) => {
  const data = new DataTransfer()
  data.items.add(new File(['x'], name, { type: 'image/png' }))
  return data
}

function deferred() {
  const parts: { resolve: (value: { url: string }) => void; reject: (reason: unknown) => void } = {
    resolve: () => undefined,
    reject: () => undefined
  }
  const promise = new Promise<{ url: string }>((resolve, reject) => {
    parts.resolve = resolve
    parts.reject = reject
  })
  return { promise, ...parts }
}

const chooseWithAlt = async (alt: string) => {
  await userEvent.fill(page.getByRole('textbox', { name: 'Alt text' }), alt)
  press(page.getByRole('dialog').getByRole('button', { name: 'Insert', exact: true }))
}

describe('images', () => {
  it('a rejected upload shows a message and inserts no node', async () => {
    const upload = deferred()
    const onChange = changeSpy()
    const host = mount(
      editor({
        defaultValue: [block('The Louvre')],
        onChange,
        onUploadImage: () => upload.promise
      })
    )
    const pm = await editorOf(host)
    paste(pm, filePaste('owl.png'))
    await chooseWithAlt('An owl')

    // While the file is on its way a placeholder holds the place.
    await vi.waitFor(() => expect(host.textContent).toContain('Uploading owl.png…'))
    upload.reject(new Error('413'))
    await vi.waitFor(() =>
      expect(host.textContent).toContain('Could not upload owl.png. No image was added.')
    )
    expect(host.textContent).not.toContain('Uploading owl.png…')
    expect(host.querySelector('img')).toBeNull()
    const nodes = onChange.mock.calls.flatMap(([value]) => value)
    expect(nodes.some((item) => item._type === 'image')).toBe(false)
  })

  it('the editor asks a remote image to send no referrer', async () => {
    const host = mount(
      editor({
        defaultValue: [
          {
            _type: 'image',
            _key: 'imgaaaaaaaaa',
            src: 'https://owl.post/hedwig.png',
            alt: 'Hedwig'
          }
        ]
      })
    )
    await vi.waitFor(() => expect(host.querySelector('img')).not.toBeNull())
    expect(host.querySelector('img')?.referrerPolicy).toBe('no-referrer')
  })

  it('a finished upload inserts the image with the alt text the person wrote', async () => {
    const upload = deferred()
    const onChange = changeSpy()
    const host = mount(
      editor({ defaultValue: [block('The Louvre')], onChange, onUploadImage: () => upload.promise })
    )
    const pm = await editorOf(host)
    paste(pm, filePaste('owl.png'))
    await chooseWithAlt('An owl')
    await vi.waitFor(() => expect(host.textContent).toContain('Uploading owl.png…'))
    upload.resolve({ url: 'https://example.com/owl.png' })
    await vi.waitFor(() => {
      const image = emitted(onChange).find((item) => item._type === 'image')
      expect(image).toMatchObject({ src: 'https://example.com/owl.png', alt: 'An owl' })
    })
    expect(host.textContent).not.toContain('Uploading owl.png…')
  })

  it('the dialog asks for alt text and inserts nothing without it', async () => {
    const onChange = changeSpy()
    mount(editor({ defaultValue: [block('The Louvre')], onChange }))
    await userEvent.click(page.getByRole('button', { name: 'Insert', exact: true }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Image' }))
    await userEvent.fill(
      page.getByRole('textbox', { name: 'Image address' }),
      'https://example.com/a.png'
    )
    press(page.getByRole('dialog').getByRole('button', { name: 'Insert', exact: true }))
    await expect.element(page.getByText('Alt text is required.')).toBeVisible()
    expect(onChange).not.toHaveBeenCalled()
  })
})

// ── Embeds, callouts ─────────────────────────────────────────────────────────────────────────

describe('embeds', () => {
  it('a YouTube address is an iframe with a sandbox, and any other address is a link card', async () => {
    const host = mount(
      editor({
        defaultValue: [
          {
            _type: 'embed',
            _key: 'e1',
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            provider: 'youtube'
          },
          { _type: 'embed', _key: 'e2', url: 'https://example.com/the-priory-of-sion' },
          block('After')
        ]
      })
    )
    await editorOf(host)
    await vi.waitFor(() => expect(host.querySelectorAll('iframe')).toHaveLength(1))
    const frame = host.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ')
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin allow-popups')
    expect(frame.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin')
    expect(frame.getAttribute('loading')).toBe('lazy')
    expect(frame.getAttribute('title')).toBe('YouTube embed')
    const links = host.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.getAttribute('href')).toBe('https://example.com/the-priory-of-sion')
  })
})

describe('callouts', () => {
  it('the tone select changes the tone of the callout', async () => {
    const onChange = changeSpy()
    const host = mount(
      editor({ defaultValue: [callout('note', 'Do not trust the Teacher.')], onChange })
    )
    await editorOf(host)
    await userEvent.click(page.getByRole('combobox', { name: 'Callout type' }))
    await userEvent.click(page.getByRole('option', { name: 'Warning' }))
    await vi.waitFor(() =>
      expect(emitted(onChange).find((item) => item._type === 'callout')).toMatchObject({
        tone: 'warning'
      })
    )
  })
})

// ── Snippets ─────────────────────────────────────────────────────────────────────────────────

const snippet = (
  html: string,
  mode: 'isolated' | 'inline' = 'isolated',
  js = ''
): PortextBlock => ({
  _type: 'snippet',
  _key: 'snippet000001',
  html,
  css: '',
  js,
  mode
})

/** A `message` event as a page, a frame, or nothing at all could send it. */
const message = (source: MessageEventSource | null, value: number) =>
  React.act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { type: 'portext-snippet-height', height: value },
        source
      })
    )
  })

describe('snippet', () => {
  it('the isolated frame is sandboxed without allow-same-origin and ignores a height from any other source', async () => {
    // The author's script relays the height the host sends it, as the frame's own window.
    const relay =
      "addEventListener('message', function (e) { parent.postMessage({ type: 'portext-snippet-height', height: e.data }, '*') })"
    const host = mount(
      <PortextViewer value={[snippet('<div style="height:300px"></div>', 'isolated', relay)]} />
    )
    const frame = host.querySelector('iframe')!
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts')
    expect(frame.getAttribute('sandbox')).not.toContain('allow-same-origin')
    // An author's frame below the fold does not run until it is near.
    expect(frame.getAttribute('loading')).toBe('lazy')
    const height = () => heightOf(frame)

    // The frame's own script reports the height of its content: 300 pixels and the body's margin.
    await vi.waitFor(() => expect(height()).toBeGreaterThanOrEqual(300))
    const settled = height()
    // This page, any other page, and a message with no source are not the frame.
    message(window, 1500)
    message(null, 1500)
    await pause(50)
    expect(height()).toBe(settled)

    // The frame's own window counts, and the number is clamped to 2000. The frame sends it itself
    // (a `MessageEvent` cannot be built with a cross-origin window as `source` in Firefox).
    const ask = (value: number) => frame.contentWindow!.postMessage(value, '*')
    ask(700)
    await vi.waitFor(() => expect(height()).toBe(700))
    ask(99_999)
    await vi.waitFor(() => expect(height()).toBe(2000))
  })

  it('the inline mode renders sanitized HTML: no script, no handler, no unsafe address', () => {
    const host = mount(
      <PortextViewer
        value={[
          snippet(
            '<p onclick="steal()">Hi <b>there</b><script>steal()</script></p><a href="javascript:steal()">trap</a>',
            'inline'
          )
        ]}
      />
    )
    expect(host.querySelector('iframe')).toBeNull()
    expect(host.querySelector('script')).toBeNull()
    expect(host.querySelector('[onclick]')).toBeNull()
    expect(host.querySelector('p')?.textContent).toBe('Hi there')
    expect(host.querySelector('p b')?.textContent).toBe('there')
    const link = host.querySelector('a')!
    expect(link.textContent).toBe('trap')
    expect(link.hasAttribute('href')).toBe(false)
  })

  it('the inline mode asks a remote image to send no referrer', () => {
    const host = mount(
      <PortextViewer
        value={[snippet('<img src="https://owl.post/hedwig.png" alt="Hedwig">', 'inline')]}
      />
    )
    expect(host.querySelector('img')?.referrerPolicy).toBe('no-referrer')
  })

  it('the editor hides the CSS and JS tabs in inline mode and shows them in isolated mode', async () => {
    const host = mount(
      editor({ features: { snippets: true }, defaultValue: [snippet('<p>Hi</p>'), block('After')] })
    )
    await editorOf(host)
    const tabs = () =>
      [...host.querySelectorAll('[role=tablist][aria-label=Snippet] [role=tab]')].map(
        (tab) => tab.textContent
      )
    await vi.waitFor(() => expect(tabs()).toEqual(['HTML', 'CSS', 'JS', 'Preview']))

    await userEvent.click(page.getByRole('button', { name: 'Snippet options' }))
    await userEvent.click(page.getByRole('menuitemradio', { name: 'Inline' }))
    await vi.waitFor(() => expect(tabs()).toEqual(['HTML', 'Preview']))
  })
})

// ── Tables ───────────────────────────────────────────────────────────────────────────────────

const houses = () =>
  table(1, undefined, [
    ['House', 'Founder'],
    ['Gryffindor', 'Godric']
  ])

const tablesOf = (value: PortextValue) =>
  value.flatMap((item) => (item._type === 'table' ? [item] : []))

const openAtCaret = async (pm: HTMLElement, element: Element) => {
  placeCursor(pm, element, 1)
  await userEvent.keyboard('{Shift>}{F10}{/Shift}')
  await vi.waitFor(() =>
    expect(page.getByRole('menu', { name: 'Editor actions' }).elements()).toHaveLength(1)
  )
}
const tableTrigger = () => page.getByRole('menuitem', { name: 'Table', exact: true })

const text = (item: PortextBlock | undefined) =>
  item?._type === 'block'
    ? item.children.map((child) => ('text' in child ? child.text : '')).join('')
    : ''

describe('context menu', () => {
  it('shows the table items only inside a cell, and an item runs its command', async () => {
    const onChange = changeSpy()
    const host = mount(editor({ defaultValue: [houses(), block('Outside')], onChange }))
    const pm = await editorOf(host)

    // Outside a table: the clipboard and block items, and no Table submenu.
    await openAtCaret(pm, [...pm.querySelectorAll('p')].at(-1)!)
    expect(tableTrigger().elements()).toHaveLength(0)
    expect(page.getByRole('menuitem', { name: 'Duplicate' }).elements()).toHaveLength(1)
    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() =>
      expect(page.getByRole('menu', { name: 'Editor actions' }).elements()).toHaveLength(0)
    )

    // Inside a cell: the Table submenu holds the column items too, and "Insert row below" adds a
    // row to the stored table.
    await openAtCaret(pm, pm.querySelector('td p, td')!)
    expect(tableTrigger().elements()).toHaveLength(1)
    await userEvent.click(tableTrigger())
    await vi.waitFor(() =>
      expect(page.getByRole('menuitem', { name: 'Insert column after' }).elements()).toHaveLength(1)
    )
    await userEvent.click(page.getByRole('menuitem', { name: 'Insert row below' }))
    await vi.waitFor(() => expect(tablesOf(emitted(onChange))[0]?.rows).toHaveLength(3))
  })

  it('Duplicate copies the block under the caret, with keys of its own', async () => {
    const onChange = changeSpy()
    const host = mount(editor({ defaultValue: [block('Sophie Neveu'), block('Robert')], onChange }))
    const pm = await editorOf(host)
    await openAtCaret(pm, pm.querySelector('p')!)
    await userEvent.click(page.getByRole('menuitem', { name: 'Duplicate' }))
    await vi.waitFor(() => expect(emitted(onChange)).toHaveLength(3))
    const [first, copy, last] = emitted(onChange)
    expect([text(first), text(copy), text(last)]).toEqual([
      'Sophie Neveu',
      'Sophie Neveu',
      'Robert'
    ])
    expect(first!._key).not.toBe(copy!._key)
  })

  it('keeps the browser menu in a read only editor', async () => {
    const host = mount(editor({ defaultValue: [block('Sophie Neveu')], readOnly: true }))
    const pm = await editorOf(host)
    pm.focus()
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    React.act(() => {
      pm.querySelector('p')!.dispatchEvent(event)
    })
    await pause(50)
    expect(page.getByRole('menu', { name: 'Editor actions' }).elements()).toHaveLength(0)
  })
})

const cell = (rows: number, columns: number) =>
  page.getByRole('gridcell', { name: `${rows} rows by ${columns} columns`, exact: true })

const openGrid = () => userEvent.click(page.getByRole('button', { name: 'Insert table' }))
describe('table size grid', () => {
  it('inserts the chosen size, with a header row unless the switch is off', async () => {
    const onChange = changeSpy()
    mount(editor({ defaultValue: [block('Intro')], onChange }))
    await openGrid()
    await expect.element(page.getByText('Table 3 × 3')).toBeVisible()
    press(cell(2, 3))
    await vi.waitFor(() => expect(tablesOf(emitted(onChange))).toHaveLength(1))
    const [first] = tablesOf(emitted(onChange))
    expect([first!.rows.length, first!.rows[0]!.cells.length, first!.headerRows]).toEqual([2, 3, 1])

    await openGrid()
    press(page.getByRole('switch', { name: 'Header row' }))
    press(cell(4, 2))
    await vi.waitFor(() => expect(tablesOf(emitted(onChange))).toHaveLength(2))
    const second = tablesOf(emitted(onChange))[1]!
    expect([second.rows.length, second.rows[0]!.cells.length, second.headerRows ?? 0]).toEqual([
      4, 2, 0
    ])
  })

  it('moves with the arrow keys, titles the size, and Enter inserts it', async () => {
    const onChange = changeSpy()
    mount(editor({ defaultValue: [block('Intro')], onChange }))
    await openGrid()
    cell(3, 3).element().focus()
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
    // Rows go down and columns go across: 4 rows by 4 columns after one step each way.
    await expect.element(page.getByText('Table 4 × 4')).toBeVisible()
    await userEvent.keyboard('{ArrowLeft}{Enter}')
    await vi.waitFor(() => {
      const [only] = tablesOf(emitted(onChange))
      expect([only?.rows.length, only?.rows[0]?.cells.length]).toEqual([4, 3])
    })
  })
})

describe('column resizing', () => {
  it('a drag on a column border persists columnWidths through onChange', async () => {
    const onChange = changeSpy()
    const host = mount(editor({ defaultValue: [houses(), block('After')], onChange }))
    const pm = await editorOf(host)
    const cellEl = pm.querySelector<HTMLElement>('th')!
    const box = cellEl.getBoundingClientRect()
    const x = box.right - 2
    const y = box.top + box.height / 2
    const before = cellEl.offsetWidth
    const mouse = (type: string, target: EventTarget) =>
      React.act(() => {
        target.dispatchEvent(
          new MouseEvent(type, {
            clientX: x + (type === 'mouseup' ? 60 : 0),
            clientY: y,
            bubbles: true
          })
        )
      })

    mouse('mousemove', cellEl)
    mouse('mousedown', cellEl)
    mouse('mouseup', window)
    await vi.waitFor(() => expect(tablesOf(emitted(onChange))[0]?.columnWidths).toBeDefined())
    const widths = tablesOf(emitted(onChange))[0]!.columnWidths!
    // The first column grew by what the pointer moved; the other has no width of its own.
    expect(Number.isInteger(widths[0])).toBe(true)
    expect(Math.abs(widths[0]! - (before + 60))).toBeLessThanOrEqual(1)
    expect(widths[1]).toBeNull()
  })
})

// ── Mentions ─────────────────────────────────────────────────────────────────────────────────

function searchLog() {
  const calls: Array<{ query: string; resolve: (items: PortextMentionItem[]) => void }> = []
  const search = (query: string) =>
    new Promise<PortextMentionItem[]>((resolve) => {
      calls.push({ query, resolve })
    })
  return { calls, search }
}
const mentionEditor = (
  search: PortextEditorProps['onMentionSearch'],
  onChange?: (value: PortextValue) => void
) =>
  editor({
    features: { mentions: true },
    defaultValue: [block('')],
    onMentionSearch: search,
    onChange
  })
const bodyText = () => document.body.textContent ?? ''

describe('mentions', () => {
  it('keeps only the latest search: a slow answer for an older query is dropped', async () => {
    const { calls, search } = searchLog()
    const onChange = changeSpy()
    const host = mount(mentionEditor(search, onChange))
    const pm = await editorOf(host)
    typeText(pm, '@r')
    await vi.waitFor(() => expect(calls.map((call) => call.query)).toEqual(['r']))
    typeText(pm, 'o')
    await vi.waitFor(() => expect(calls.map((call) => call.query)).toEqual(['r', 'ro']))
    // The menu says it is searching until the answer for the query on screen arrives.
    await vi.waitFor(() => expect(bodyText()).toContain('Searching…'))

    // The newer answer arrives first; the older one arrives after and must not replace it.
    calls[1]!.resolve([{ id: 'ron', label: 'Ron Weasley', description: 'Gryffindor' }])
    await vi.waitFor(() =>
      expect(page.getByRole('option', { name: /Ron Weasley/ }).elements()).toHaveLength(1)
    )
    calls[0]!.resolve([{ id: 'rubeus', label: 'Rubeus Hagrid' }])
    await pause(50)
    expect(bodyText()).not.toContain('Rubeus Hagrid')
    expect(page.getByRole('option', { name: /Ron Weasley/ }).elements()).toHaveLength(1)

    // Enter chooses it: an inline object with the id, and the label as the text.
    await userEvent.keyboard('{Enter}')
    await vi.waitFor(() => {
      const first = emitted(onChange)[0]
      const mention =
        first?._type === 'block' ? first.children.find((child) => child._type === 'mention') : null
      expect(mention).toMatchObject({ _type: 'mention', id: 'ron', label: 'Ron Weasley' })
    })
  })

  it('says so when nothing matches', async () => {
    const { calls, search } = searchLog()
    const host = mount(mentionEditor(search))
    const pm = await editorOf(host)
    typeText(pm, '@zz')
    await vi.waitFor(() => expect(calls).toHaveLength(1))
    calls[0]!.resolve([])
    await vi.waitFor(() => expect(bodyText()).toContain('No one matches.'))
  })

  it('stays off without a search to ask', async () => {
    const host = mount(editor({ features: { mentions: true }, defaultValue: [block('')] }))
    const pm = await editorOf(host)
    typeText(pm, '@r')
    await pause(100)
    expect(bodyText()).not.toContain('Searching…')
    expect(page.getByRole('listbox').elements()).toHaveLength(0)
  })

  it('draws a chip in the viewer, and a consumer can render it as a link', () => {
    const value: PortextValue = [
      {
        _type: 'block',
        _key: 'b1',
        style: 'normal',
        markDefs: [],
        children: [
          { _type: 'span', _key: 's1', text: 'Ask ' },
          { _type: 'mention', _key: 'm1', id: 'sn', label: 'Sophie Neveu' }
        ]
      }
    ]
    const chip = mount(<PortextViewer value={value} />)
    expect(chip.querySelector('[data-mention-id=sn]')?.textContent).toBe('@Sophie Neveu')
    const linked = mount(
      <PortextViewer
        value={value}
        renderMention={({ id, label }) => <a href={`/people/${id}`}>{label}</a>}
      />
    )
    expect(linked.querySelector('a')?.getAttribute('href')).toBe('/people/sn')
    expect(linked.querySelector('[data-mention-id]')).toBeNull()
  })
})

// ── Output view, keys, paste ─────────────────────────────────────────────────────────────────

describe('output view', () => {
  it('is the JSON of the value the editor emits, and follows the edits', async () => {
    const onChange = changeSpy()
    const host = mount(
      editor({
        features: { outputView: true },
        defaultValue: [block('The Louvre')],
        onChange
      })
    )
    const pm = await editorOf(host)
    typeText(pm, '!')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    press(page.getByRole('tab', { name: 'Output' }))
    const view = await codeViewIn(host.querySelector('[data-portext=output]')!)
    expect(view.state.doc.toString()).toBe(JSON.stringify(emitted(onChange), null, 2))
    expect(view.state.readOnly).toBe(true)

    press(page.getByRole('tab', { name: 'Write' }))
    typeText(await editorOf(host), '?')
    await vi.waitFor(() => expect(JSON.stringify(emitted(onChange))).toContain('!?'))
    press(page.getByRole('tab', { name: 'Output' }))
    const next = await codeViewIn(host.querySelector('[data-portext=output]')!)
    expect(next.state.doc.toString()).toBe(JSON.stringify(emitted(onChange), null, 2))
  })

  it('is off unless the feature is on', async () => {
    const host = mount(editor({ defaultValue: [block('The Louvre')], view: 'output' }))
    await editorOf(host)
    expect(page.getByRole('tab', { name: 'Output' }).elements()).toHaveLength(0)
    expect(host.querySelector('[data-portext=output]')).toBeNull()
  })
})

describe('keyGenerator', () => {
  it('names the keys the editor creates, and leaves the stored keys alone', async () => {
    let count = 0
    const onChange = changeSpy()
    const host = mount(
      editor({
        keyGenerator: () => `wand-${++count}`,
        defaultValue: [
          {
            _type: 'block',
            _key: 'storedblock1',
            style: 'normal',
            markDefs: [],
            children: [{ _type: 'span', _key: 'storedspan01', text: 'Lumos' }]
          }
        ],
        onChange
      })
    )
    const pm = await editorOf(host)
    placeCursor(pm, pm.querySelector('p')!, 'Lumos'.length)
    // The test is about the key, not the keyboard: a dispatched keydown runs the same keymap without
    // a round trip to the browser driver, which stalled past the timeout under a full test run.
    pm.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    )
    await vi.waitFor(() => expect(emitted(onChange)).toHaveLength(2))
    const [first, second] = emitted(onChange)
    expect(first!._key).toBe('storedblock1')
    expect(second!._key).toMatch(/^wand-\d+$/)
    // A block with no text has one empty span; no text node can hold its key, so it is the block's
    // key reversed (`core/convert.ts`): still made from what the generator gave.
    const child = second?._type === 'block' ? second.children[0] : undefined
    expect(child?._key).toBe(second!._key.split('').toReversed().join(''))
  })
})

describe('paste', () => {
  it('HTML that carries data-portext markup from outside does not make a snippet', async () => {
    const onChange = changeSpy()
    const host = mount(
      editor({ features: { snippets: true }, defaultValue: [block('')], onChange })
    )
    const pm = await editorOf(host)
    pm.focus()
    const data = new DataTransfer()
    data.setData(
      'text/html',
      '<div data-portext="snippet" data-mode="isolated" data-js="steal()"></div><div data-portext="unknown" data-value=\'{"_type":"evil"}\'></div><p>Robert Langdon</p>'
    )
    data.setData('text/plain', 'Robert Langdon')
    paste(pm, data)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    const types = emitted(onChange).map((item) => item._type)
    expect(types).not.toContain('snippet')
    expect(types).not.toContain('evil')
    expect(JSON.stringify(emitted(onChange))).toContain('Robert Langdon')
    expect(JSON.stringify(emitted(onChange))).not.toContain('steal()')
  })
})

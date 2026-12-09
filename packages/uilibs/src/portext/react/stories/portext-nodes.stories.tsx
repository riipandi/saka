import { EditorView } from '@codemirror/view'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, screen, spyOn, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../../.storybook/preview'
import { Button } from '../../../base/button'
import { pressUntil } from '../../../contracts/keyboard'
import { mediaRules } from '../../../contracts/motion'
import { untilGone } from '../../../contracts/overlay'
import { unit } from '../../../styles/tokens.stylex'
import type { PortextUploadedImage } from '../dialogs/image-flow'
import { gridStyles } from '../node-views/node-views.stylex'
import { PortextEditor } from '../portext-editor'
import { PortextViewer } from '../portext-viewer'
import { prose } from '../prose.stylex'
import { block, callout, code, cryptex, resizedTable, snippet } from './_fixtures'
import {
  editorIn,
  expectInsideFrame,
  frameOf,
  mediumSearchHeader,
  placeCursor,
  searchHeaderOf
} from './_helpers'

// The node views of the full preset: the code block, images, embeds,
// callouts, snippets, and tables. Menus, mentions, and the Output view are in
// `portext-menus.stories.tsx`.
const meta = preview.meta({ title: 'Rich Text Editor/Nodes' })

const styles = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: unit.x3, width: '100%' },
  row: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: unit.x2 }
})

const desktop = { viewport: { value: 'desktop', isRotated: false } } as const

// ── Code block ────────────────────────────────────────────────────────────────────────────────

const codeBlocks = [block('Sophie Neveu typed the word.'), cryptex, block('Then she looked up.')]

/**
 * A code block is a CodeMirror editor in a node view, with its language and a copy button in a strip
 * above the code. The arrow keys cross between the text and the code.
 */
export const CodeBlock = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  defaultValue={[
    { _type: 'code', _key: 'a1', language: 'javascript', code: "console.log('VITRU')" }
  ]}
/>`
      }
    }
  },
  render: () => <PortextEditor aria-label='Chapter' preset='full' defaultValue={codeBlocks} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const codeEditor = await canvas.findByRole('textbox', { name: 'Code, JavaScript' })
    await expect(canvas.getByRole('button', { name: 'Language: JavaScript' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Copy code' })).toBeVisible()
    await waitFor(() => expect(codeEditor.querySelectorAll('span').length).toBeGreaterThan(3))

    // A click puts the cursor in the code. ArrowDown moves down its lines, and on the last one it
    // leaves for the start of the next block: `userEvent` sends the keys but moves no native
    // caret, so the way in (ArrowDown from the paragraph above) is proved by the unit tests.
    await userEvent.click(codeEditor)
    await expect(codeEditor).toHaveFocus()
    await pressUntil('{ArrowDown}', () => expect(editor).toHaveFocus(), {
      when: () => document.activeElement === codeEditor
    })
    await waitFor(() =>
      expect(window.getSelection()?.anchorNode?.textContent).toBe('Then she looked up.')
    )
  }
})

// ── Code line numbers ─────────────────────────────────────────────────────────────────────────

const numberedValue = [
  block('Sophie Neveu typed the word.'),
  cryptex,
  snippet({ html: '<p>Hogwarts</p>\n<p>Gringotts</p>' })
]

function CodeLineNumbersDemo() {
  const [numbered, setNumbered] = React.useState(false)
  return (
    <div {...stylex.props(styles.column)}>
      <Button variant='outline' size='small' onClick={() => setNumbered((on) => !on)}>
        {numbered ? 'Hide line numbers' : 'Show line numbers'}
      </Button>
      <PortextEditor
        aria-label='Numbered chapter'
        preset='full'
        features={{ snippets: true, codeLineNumbers: numbered }}
        defaultValue={numberedValue}
      />
      <PortextViewer value={[cryptex]} codeLineNumbers={numbered} />
    </div>
  )
}

/** The numbers an editor's gutter shows: CodeMirror also keeps a hidden element that sizes the gutter. */
const numbersOf = (root: Element) =>
  [...root.querySelectorAll('.cm-lineNumbers .cm-gutterElement')]
    .filter((element) => getComputedStyle(element).visibility !== 'hidden')
    .map((element) => element.textContent ?? '')

/**
 * `features.codeLineNumbers` draws a line number gutter in the code block and in the code tabs of
 * a snippet, and `codeLineNumbers` does the same for the code block of `PortextViewer`. It is off by
 * default. Turning it on or off while the editor is open changes the gutter only: the text and the
 * selection stay. In the viewer the numbers are hidden from assistive technology and cannot be
 * selected, so Copy gives the code alone.
 */
export const CodeLineNumbers = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' features={{ codeLineNumbers: true }} />
<PortextViewer value={value} codeLineNumbers />`
      }
    }
  },
  render: () => <CodeLineNumbersDemo />,
  play: async ({ canvasElement, canvas }) => {
    await editorIn(canvasElement, 'Numbered chapter')
    const codeEditor = await canvas.findByRole('textbox', { name: 'Code, JavaScript' })
    const codeFrame = codeEditor.closest<HTMLElement>('.cm-editor')!
    const viewerFrame = canvasElement.querySelector<HTMLElement>('pre[data-language]')!
    const pre = viewerFrame
    const gutterOf = () => pre.querySelector<HTMLElement>('[data-portext="line-numbers"]')

    // Off by default, in the editor and in the viewer.
    await expect(numbersOf(canvasElement)).toEqual([])
    await expect(gutterOf()).toBeNull()

    // A selection in the code, to prove it survives the toggle.
    const cm = EditorView.findFromDOM(codeFrame)!
    const text = cm.state.doc.toString()
    cm.dispatch({ selection: { anchor: 2, head: 7 } })

    await userEvent.click(canvas.getByRole('button', { name: 'Show line numbers' }))
    await waitFor(() => expect(numbersOf(codeFrame)).toEqual(['1', '2', '3']))
    // The snippet's HTML tab has two lines.
    const htmlCode = (await canvas.findByRole('textbox', { name: 'HTML code' })).closest(
      '.cm-editor'
    )!
    await waitFor(() => expect(numbersOf(htmlCode)).toEqual(['1', '2']))
    await expect(cm.state.doc.toString()).toBe(text)
    await expect(cm.state.selection.main.from).toBe(2)
    await expect(cm.state.selection.main.to).toBe(7)

    // The viewer's gutter is decoration: hidden, unselectable, and left out of Copy.
    const gutter = gutterOf()!
    await expect(gutter).toHaveAttribute('aria-hidden', 'true')
    await expect(gutter.textContent).toBe('1\n2\n3')
    await expect(getComputedStyle(gutter).userSelect).toBe('none')
    const write = spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    try {
      await userEvent.click(
        within(viewerFrame.parentElement!).getByRole('button', { name: 'Copy code' })
      )
      await waitFor(() => expect(write).toHaveBeenCalledWith(text))
    } finally {
      write.mockRestore()
    }

    await userEvent.click(canvas.getByRole('button', { name: 'Hide line numbers' }))
    await waitFor(() => expect(numbersOf(canvasElement)).toEqual([]))
    await expect(gutterOf()).toBeNull()
    await expect(cm.state.doc.toString()).toBe(text)
    await expect(cm.state.selection.main.to).toBe(7)
  }
})

// ── Code frames ───────────────────────────────────────────────────────────────────────────────

/** The left edge of the text inside `element`, not of its box: padding does not count. */
function textLeft(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().left
}

/** The top of the text inside `element`. */
function textTop(element: Element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  return range.getBoundingClientRect().top
}

interface Frame {
  frame: HTMLElement
  /** The start label of the strip: a language, or what the Output view shows. */
  label: string
  /** The first line of code, or the gutter that sits where the code starts. */
  edge: Element
  line: Element
}

/**
 * What every code frame shares: a strip as tall as `unit.x8`, its label at the start and its copy
 * button at the end, the label's text on the same edge as the code, and the same gap between the
 * strip and the first line.
 */
async function measureFrame({ frame, label, edge, line }: Frame) {
  const strip = frame.firstElementChild!
  const stripBox = strip.getBoundingClientRect()
  await expect(stripBox.height).toBe(32)
  const name = within(frame).getByText(label)
  const copy = within(frame).getByRole('button', { name: /^Copy/ })
  const frameBox = frame.getBoundingClientRect()
  await expect(name.getBoundingClientRect().right).toBeLessThan(copy.getBoundingClientRect().left)
  await expect(copy.getBoundingClientRect().right).toBeLessThanOrEqual(frameBox.right)
  await expect(frameBox.right - copy.getBoundingClientRect().right).toBeLessThan(16)
  return {
    inset: textLeft(name) - frameBox.left - (textLeft(edge) - frameBox.left),
    gap: Math.round(textTop(line) - stripBox.bottom)
  }
}

function CodeFramesDemo() {
  return (
    <div {...stylex.props(styles.column)}>
      <PortextEditor
        aria-label='Frame block'
        preset='full'
        features={{ snippets: true }}
        defaultValue={[cryptex, snippet({ html: '<p>Hogwarts</p>' })]}
      />
      <PortextViewer value={[cryptex]} />
      <PortextEditor
        aria-label='Frame output'
        preset='full'
        features={{ outputView: true }}
        defaultView='output'
        defaultValue={[cryptex]}
      />
    </div>
  )
}

/**
 * The code block, the viewer's code block, and the Output view are one frame: a strip with the
 * language (or what the view shows) at the start and copy at the end, the code on the strip's own
 * edge, and the same room between them. The Output view fills its panel edge to edge.
 */
export const CodeFrames = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Frame block'
  preset='full'
  features={{ snippets: true }}
  defaultValue={value}
/>

<PortextViewer value={value} />

<PortextEditor
  aria-label='Frame output'
  preset='full'
  features={{ outputView: true }}
  defaultView='output'
  defaultValue={value}
/>`
      }
    }
  },
  globals: desktop,
  render: () => <CodeFramesDemo />,
  play: async ({ canvasElement, canvas }) => {
    const codeEditor = await canvas.findByRole('textbox', { name: 'Code, JavaScript' })
    const blockEl = codeEditor.closest<HTMLElement>('[data-portext-chrome]')!
    const blockFrame = await measureFrame({
      frame: blockEl,
      label: 'JavaScript',
      edge: codeEditor.querySelector('.cm-line')!,
      line: codeEditor.querySelector('.cm-line')!
    })

    const pre = canvasElement.querySelector<HTMLElement>('pre[data-language]')!
    const viewerFrame = await measureFrame({
      frame: pre.parentElement!,
      label: 'JavaScript',
      edge: pre.querySelector('code')!,
      line: pre.querySelector('code')!
    })

    const output = await canvas.findByRole('textbox', { name: 'Portable Text output' })
    await waitFor(() => expect(output.querySelector('.cm-line')).not.toBeNull())
    const outputFrameElement = canvasElement.querySelector<HTMLElement>('[data-portext="output"]')!
    const outputFrame = await measureFrame({
      frame: outputFrameElement,
      label: 'Portable Text',
      edge: outputFrameElement.querySelector('.cm-gutters')!,
      line: output.querySelector('.cm-line')!
    })

    // The label stands on the code's edge (the gutter's, in the Output view) and the gap is one.
    for (const frame of [blockFrame, viewerFrame, outputFrame]) {
      await expect(Math.abs(frame.inset)).toBeLessThanOrEqual(1)
    }
    await expect(Math.abs(viewerFrame.gap - blockFrame.gap)).toBeLessThanOrEqual(1)
    await expect(Math.abs(outputFrame.gap - blockFrame.gap)).toBeLessThanOrEqual(1)

    // The reset sets `code` in the system monospace stack: the viewer's code keeps the block's font.
    await expect(getComputedStyle(pre.querySelector('code')!).fontFamily).toBe(
      getComputedStyle(pre).fontFamily
    )

    // The Output view has no padded surface and no rounded box inside the panel.
    const panel = outputFrameElement.closest<HTMLElement>('[role="tabpanel"]')!
    const panelBox = panel.getBoundingClientRect()
    const box = outputFrameElement.getBoundingClientRect()
    await expect(box.left).toBe(panelBox.left)
    await expect(box.width).toBe(panelBox.width)
    await expect(getComputedStyle(outputFrameElement).borderRadius).toBe('0px')

    // The viewer's code takes the keyboard; the frame draws the one ring and the code none.
    pre.focus()
    await expect(getComputedStyle(pre).outlineStyle).toBe('none')
    await expect(getComputedStyle(pre.parentElement!).outlineStyle).toBe('solid')
  }
})

// ── System modes ──────────────────────────────────────────────────────────────────────────────

/** A throwaway element that carries a style's class, so the rules it matches can be read. */
function carrying(className: string | undefined, attributes: string[] = []) {
  const element = document.createElement('div')
  element.className = className ?? ''
  for (const name of attributes) element.setAttribute(name, '')
  document.body.append(element)
  return element
}

/**
 * Forced colors drop background fills, so a state drawn by a fill alone disappears. Each of these
 * has a `forced-colors: active` rule in the system `Highlight` color: the drop cursor, the column
 * resize handle, a selected table cell, and the highlighted cell of the table size grid.
 */
export const SystemModes = meta.story({
  render: () => (
    <PortextEditor aria-label='Chapter' preset='full' defaultValue={[block('Quiet')]} />
  ),
  play: async () => {
    const cases = [
      stylex.props(prose.dropCursor),
      stylex.props(prose.resizeHandle),
      stylex.props(prose.selectedCell),
      stylex.props(gridStyles.cell)
    ]
    for (const { className } of cases) {
      const element = carrying(className, ['data-active'])
      const rules = mediaRules(element, 'forced-colors')
      await expect(
        rules
          .map((rule) => rule.style.cssText)
          .join(' ')
          .toLowerCase()
      ).toContain('highlight')
      element.remove()
    }
  }
})

/** The language picker: a search field and every language, the current one checked. */
export const LanguagePickerOpen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  defaultValue={[{ _type: 'code', _key: 'cryptex', language: 'javascript', code: "log('VITRU')" }]}
/>`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={[code('javascript', "log('VITRU')")]}
    />
  ),
  play: async ({ canvas }) => {
    await canvas.findByRole('textbox', { name: 'Code, JavaScript' })
    await userEvent.click(canvas.getByRole('button', { name: 'Language: JavaScript' }))
    const search = await screen.findByPlaceholderText('Search languages…')
    await waitFor(() => expect(search).toBeVisible())
    // The search field is the row the slash and mention menus have: same height, type, glyph,
    // inset, and divider.
    await expect(searchHeaderOf(search.parentElement!)).toEqual(mediumSearchHeader)
    // A search matches the aliases: `sh` finds Shell, whose alias it is.
    await userEvent.type(search, 'sh')
    await expect(await screen.findByRole('option', { name: 'Shell' })).toBeVisible()
    await userEvent.clear(search)
    await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(20))
    await expect(screen.getAllByRole('option')[0]).toHaveTextContent('Plain text')
  }
})

/** The highlighted row of the open picker, and whether it is inside the list's visible box. */
const highlightedLanguage = async () => {
  const dialog = screen.getByRole('dialog', { name: 'Language' })
  const row = await waitFor(() => {
    const found = dialog.querySelector<HTMLElement>('[role="option"][data-highlighted]')
    if (!found) throw new Error('No highlighted language yet')
    return found
  })
  const box = dialog.getBoundingClientRect()
  const edge = dialog.querySelector('[role="separator"]')!.getBoundingClientRect().bottom
  const at = row.getBoundingClientRect()
  return {
    name: row.textContent,
    visible: at.top >= edge - 1 && at.bottom <= box.bottom + 1
  }
}

/**
 * The picker opens with the current language highlighted and in view, so `Enter` right after
 * opening keeps it; a block with no language highlights "Plain text".
 */
export const LanguagePickerEnter = meta.story({
  render: () => (
    <>
      <PortextEditor
        aria-label='Chapter'
        preset='full'
        defaultValue={[code('javascript', "log('VITRU')")]}
      />
      <PortextEditor aria-label='Notes' preset='full' defaultValue={[code('', 'Cryptex')]} />
    </>
  ),
  play: async ({ canvas }) => {
    await canvas.findByRole('textbox', { name: 'Code, JavaScript' })
    await userEvent.click(canvas.getByRole('button', { name: 'Language: JavaScript' }))
    await screen.findByPlaceholderText('Search languages…')
    await waitFor(async () =>
      expect(await highlightedLanguage()).toEqual({ name: 'JavaScript', visible: true })
    )
    await userEvent.keyboard('{Enter}')
    await untilGone(() => screen.queryByRole('dialog', { name: 'Language' }))
    await expect(canvas.getByRole('button', { name: 'Language: JavaScript' })).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: 'Language: Plain text' }))
    await screen.findByPlaceholderText('Search languages…')
    await waitFor(async () =>
      expect(await highlightedLanguage()).toEqual({ name: 'Plain text', visible: true })
    )
    await userEvent.keyboard('{Enter}')
    await untilGone(() => screen.queryByRole('dialog', { name: 'Language' }))
    await expect(canvas.getByRole('button', { name: 'Language: Plain text' })).toBeVisible()
  }
})

// ── Images ────────────────────────────────────────────────────────────────────────────────────

const crest = [
  block('The Hogwarts crest hangs above the staff table.'),
  {
    _type: 'image' as const,
    _key: 'crest0000001',
    src: '/favicon.svg',
    alt: 'The Hogwarts crest',
    width: 64,
    height: 64
  },
  block('Below it, the students’ four tables.')
]

/** An image block. One that cannot load keeps its box and names itself by its alt text. */
export const Image = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => <PortextEditor aria-label='Chapter' preset='full' defaultValue={crest} />,
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    await waitFor(() =>
      expect(within(editor).getByRole('img', { name: 'The Hogwarts crest' })).toBeVisible()
    )
  }
})

/** The image dialog: a file or an address, and alt text, which is required. */
export const ImageDialogOpen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  defaultValue={value}
  onUploadImage={(file) => upload(file)}
/>`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={crest}
      onUploadImage={() => Promise.resolve({ url: '/favicon.svg' })}
    />
  ),
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Insert' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Image' }))
    const dialog = await screen.findByRole('dialog', { name: 'Insert image' })
    await waitFor(() => expect(dialog).toBeVisible())
    await expect(within(dialog).getByRole('textbox', { name: 'Alt text' })).toBeVisible()
    await expect(within(dialog).getByRole('textbox', { name: 'Image address' })).toBeVisible()
    // Without alt text nothing is inserted: the dialog says so and stays.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Insert' }))
    await expect(await within(dialog).findByText('Alt text is required.')).toBeVisible()
  }
})

/**
 * A backend that answers when the story says so: no timers, so the story reads the same every run.
 * `finish` and `reject` settle the one upload that is waiting.
 */
function UploadDemo() {
  const pending = React.useRef<{
    resolve: (image: PortextUploadedImage) => void
    reject: (reason: unknown) => void
  } | null>(null)
  const [waiting, setWaiting] = React.useState(false)
  const settle = (outcome: 'finish' | 'reject') => {
    if (outcome === 'finish')
      pending.current?.resolve({ url: '/favicon.svg', width: 64, height: 64 })
    else pending.current?.reject(new Error('The upload was refused'))
    pending.current = null
    setWaiting(false)
  }
  return (
    <div {...stylex.props(styles.column)}>
      <PortextEditor
        aria-label='Chapter'
        preset='full'
        defaultValue={[block('The Louvre, midnight.')]}
        onUploadImage={() =>
          new Promise<PortextUploadedImage>((resolve, reject) => {
            pending.current = { resolve, reject }
            setWaiting(true)
          })
        }
      />
      <div {...stylex.props(styles.row)}>
        <Button size='small' variant='outline' disabled={!waiting} onClick={() => settle('finish')}>
          Finish upload
        </Button>
        <Button
          size='small'
          variant='outline'
          color='critical'
          disabled={!waiting}
          onClick={() => settle('reject')}
        >
          Reject upload
        </Button>
      </div>
    </div>
  )
}

async function startUpload(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await userEvent.click(await canvas.findByRole('button', { name: 'Insert' }))
  await userEvent.click(await screen.findByRole('menuitem', { name: 'Image' }))
  const dialog = await screen.findByRole('dialog', { name: 'Insert image' })
  // The dialog moves the focus in once it has opened; keys typed before that move go to the part
  // it focuses, and a slow runner left the alt text empty that way.
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
  const input = dialog.querySelector<HTMLInputElement>('input[type=file]')
  if (!input) throw new Error('The dialog has no file input')
  await userEvent.upload(input, new File(['owl'], 'owl.png', { type: 'image/png' }))
  const alt = within(dialog).getByRole('textbox', { name: 'Alt text' })
  await userEvent.type(alt, 'Hedwig')
  await expect(alt).toHaveValue('Hedwig')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Insert' }))
  await untilGone(() => screen.queryByRole('dialog'))
  // A placeholder holds the place while the file is on its way.
  await expect(await canvas.findByText('Uploading owl.png…')).toBeVisible()
  return canvas
}

/** A file chosen in the dialog uploads through `onUploadImage`; the image lands where the placeholder was. */
export const ImageUpload = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  onUploadImage={async (file) => {
    const { url } = await storage.put(file)
    return { url, width: 64, height: 64 }
  }}
/>`
      }
    }
  },
  render: () => <UploadDemo />,
  play: async ({ canvasElement }) => {
    const canvas = await startUpload(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Finish upload' }))
    const editor = await editorIn(canvasElement, 'Chapter')
    await waitFor(() => expect(within(editor).getByRole('img', { name: 'Hedwig' })).toBeVisible())
    await expect(canvas.queryByText('Uploading owl.png…')).toBeNull()
  }
})

/** A rejected upload says so and inserts no image. */
export const ImageUploadRejected = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  preset='full'
  defaultValue={value}
  onUploadImage={(file) => upload(file)} // a rejected promise shows the error in the dialog
/>`
      }
    }
  },
  render: () => <UploadDemo />,
  play: async ({ canvasElement }) => {
    const canvas = await startUpload(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Reject upload' }))
    await expect(
      await canvas.findByText('Could not upload owl.png. No image was added.')
    ).toBeVisible()
    const editor = await editorIn(canvasElement, 'Chapter')
    await expect(canvas.queryByText('Uploading owl.png…')).toBeNull()
    await expect(editor.querySelector('img, [role=img]')).toBeNull()
  }
})

// ── Embed ─────────────────────────────────────────────────────────────────────────────────────

/**
 * A provider on the allowlist is a sandboxed iframe; any other address is a link card. The frame
 * plays once its block is selected, so a click on the block selects it instead of the provider's page.
 */
export const Embed = meta.story({
  globals: desktop,
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={[
        {
          _type: 'embed',
          _key: 'em0000000001',
          url: 'https://vimeo.com/76979871',
          provider: 'vimeo'
        },
        { _type: 'embed', _key: 'em0000000002', url: 'https://www.wizardingworld.com/news' },
        block('The Daily Prophet reports.')
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const frame = await within(editor).findByTitle('Vimeo embed')
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups')
    await expect(frame).toHaveAttribute('src', 'https://player.vimeo.com/video/76979871')
    await expect(frame).toHaveAttribute('loading', 'lazy')
    await expect(
      within(editor).getByRole('link', { name: 'https://www.wizardingworld.com/news' })
    ).toBeVisible()
  }
})

// ── Callout ───────────────────────────────────────────────────────────────────────────────────

/** A callout's tone is a select above its text; the text is edited in place. */
export const Callout = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={[callout('note', 'Platform nine and three-quarters closes at eleven.')]}
    />
  ),
  play: async ({ canvasElement, canvas }) => {
    await editorIn(canvasElement, 'Chapter')
    const tone = canvas.getByRole('combobox', { name: 'Callout type' })
    await expect(tone).toHaveTextContent('Note')
    await userEvent.click(tone)
    await userEvent.click(await screen.findByRole('option', { name: 'Warning' }))
    await untilGone(() => screen.queryByRole('listbox'))
    await waitFor(() => expect(tone).toHaveTextContent('Warning'))
  }
})

// ── Snippet ───────────────────────────────────────────────────────────────────────────────────

const wizardingSnippet = snippet({
  html: '<h3>Hogwarts crest</h3><p class="motto">Draco dormiens nunquam titillandus</p>',
  css: '.motto { font-style: italic }',
  js: "document.querySelector('.motto').title = 'Never tickle a sleeping dragon'"
})

/**
 * A snippet is tabs of HTML, CSS, and JS with a preview. Isolated runs all three in a sandboxed
 * frame (never `allow-same-origin`); inline keeps sanitized HTML only and hides the CSS and JS tabs.
 */
export const Snippet = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' features={{ snippets: true }} defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      features={{ snippets: true }}
      defaultValue={[wizardingSnippet, block('After the snippet.')]}
    />
  ),
  play: async ({ canvasElement, canvas }) => {
    await editorIn(canvasElement, 'Chapter')
    const tabs = await canvas.findByRole('tablist', { name: 'Snippet' })
    await expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.textContent)
    ).toEqual(['HTML', 'CSS', 'JS', 'Preview'])
    await userEvent.click(within(tabs).getByRole('tab', { name: 'Preview' }))
    const frame = await canvas.findByTitle('HTML preview')
    await expect(frame).toHaveAttribute('sandbox', 'allow-scripts')
    // Author HTML names no colors, so the frame is a light canvas whatever the theme: black text
    // on a dark page would not be readable.
    await expect(getComputedStyle(frame).backgroundColor).toMatch(
      /^(rgb\(255, 255, 255\)|oklch\(1 0 0\)|lab\(100 0 0\))$/
    )
    await expect(getComputedStyle(frame).colorScheme).toBe('light')

    // Inline: only HTML and Preview, and the note says what is removed.
    await userEvent.click(canvas.getByRole('button', { name: 'Snippet options' }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Inline' }))
    // A radio item keeps the menu open, so a second choice is one click away.
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu'))
    await waitFor(() =>
      expect(
        within(tabs)
          .getAllByRole('tab')
          .map((tab) => tab.textContent)
      ).toEqual(['HTML', 'Preview'])
    )
    await userEvent.click(within(tabs).getByRole('tab', { name: 'Preview' }))
    await expect(await canvas.findByText(/Inline blocks use the page’s styles/)).toBeVisible()
  }
})

/** The ⋮ menu: the two render modes, and a destructive Delete. */
export const SnippetMenuOpen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' features={{ snippets: true }} defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      features={{ snippets: true }}
      defaultValue={[snippet({ html: '<p>Hello</p>' }), block('After the snippet.')]}
    />
  ),
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Snippet options' }))
    const menu = await screen.findByRole('menu')
    await waitFor(() => expect(menu).toBeVisible())
    await expect(within(menu).getByRole('menuitemradio', { name: 'Isolated frame' })).toBeChecked()
    await expect(within(menu).getByRole('menuitem', { name: 'Delete block' })).toBeVisible()
  }
})

/** A snippet in a 390 px page: the tab list scrolls sideways, so no label is cut. */
export const SnippetTabs = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' features={{ snippets: true }} defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      features={{ snippets: true }}
      defaultValue={[snippet({ html: '<p>Hello</p>' })]}
    />
  ),
  play: async ({ canvas }) => {
    const tabs = await canvas.findByRole('tablist', { name: 'Snippet' })
    for (const tab of within(tabs).getAllByRole('tab')) {
      await expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth + 1)
    }
  }
})

// ── Tables ────────────────────────────────────────────────────────────────────────────────────

/**
 * A table whose first two columns were resized: the widths are stored, and the third takes the rest.
 * On a phone the table is wider than the column and scrolls inside its own box; the text around it
 * stays where it is.
 */
export const Tables = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={[block('House points'), resizedTable, block('After the table.')]}
    />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const cols = [...editor.querySelectorAll<HTMLElement>('table colgroup col')]
    await waitFor(() => expect(cols.map((col) => col.style.width)).toEqual(['160px', '140px', '']))
    const table = editor.querySelector('table')!
    await expect(getComputedStyle(table).tableLayout).toBe('fixed')
    expectInsideFrame(frameOf(editor))
    // The box around the table scrolls; the writing area does not scroll sideways with it.
    const wrapper = table.parentElement!
    await expect(getComputedStyle(wrapper).overflowX).toBe('auto')
    await expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth)
    let host = editor.parentElement!
    while (getComputedStyle(host).overflowY === 'visible') host = host.parentElement!
    await expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth)
  }
})

/** While the cursor is in a cell the table has a floating menu: row, column, header, and the rest. */
export const TableMenuOpen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={[block('House points'), resizedTable, block('After the table.')]}
    />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    placeCursor(editor, editor.querySelector('td p')!, 1)
    const bar = await screen.findByRole('dialog', { name: 'Table options' })
    await waitFor(() => expect(bar).toBeVisible())
    await expect(within(bar).getByRole('button', { name: 'Row' })).toBeVisible()
    await expect(within(bar).getByRole('button', { name: 'Column' })).toBeVisible()
    await expect(within(bar).getByRole('button', { name: 'Header row' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  }
})

/**
 * The toolbar's table button opens a 10 by 10 grid (6 by 6 on a phone). The arrow keys move one
 * rectangle, the title reads its size, and Enter inserts it. The grid is left open here.
 */
export const TableInsert = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => (
    <PortextEditor aria-label='Chapter' preset='full' defaultValue={[block('House points')]} />
  ),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    // On a phone the toolbar scrolls sideways: the button is brought into view as a thumb would.
    const insert = await canvas.findByRole('button', { name: 'Insert table' })
    insert.scrollIntoView({ inline: 'center' })
    await userEvent.click(insert)
    const grid = await screen.findByRole('grid', { name: 'Table size' })
    await waitFor(() => expect(grid).toBeVisible())
    await expect(await screen.findByText('Table 3 × 3')).toBeVisible()
    const first = within(grid).getByRole('gridcell', { name: '3 rows by 3 columns' })
    first.focus()
    await userEvent.keyboard('{ArrowRight}{ArrowDown}')
    await expect(await screen.findByText('Table 4 × 4')).toBeVisible()
    await expect(within(grid).getByRole('gridcell', { name: '4 rows by 4 columns' })).toHaveFocus()
    // The grid shrinks to 6 by 6 at phone width and is 10 by 10 above it.
    const columns = within(grid.querySelector<HTMLElement>('[role=row]')!).getAllByRole('gridcell')
    await expect(columns.length).toBe(window.innerWidth >= 660 ? 10 : 6)
    await expect(
      within(screen.getByRole('dialog')).getByRole('switch', { name: 'Header row' })
    ).toBeChecked()
    await expect(editor.querySelector('table')).toBeNull()
  }
})

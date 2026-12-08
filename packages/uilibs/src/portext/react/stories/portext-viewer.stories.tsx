import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../../.storybook/preview'
import { Button } from '../../../base/button'
import { cellOf, controlSizeNames } from '../../../contracts/control-sizes'
import { Axis } from '../../../contracts/story-axes'
import { fontFamily, fontFamilyVar } from '../../../styles/tokens.stylex'
import { PortextViewer, type PortextViewerProps } from '../portext-viewer'
import { arabicLetter, block, cryptex, snippet } from './_fixtures'
import { embeds, everyBlock, manuscript, shortLetter, unknownValue, unsafeValue } from './_fixtures'

const meta = preview.meta({
  title: 'Rich Text Editor/Viewer',
  component: PortextViewer
})

// ── Playground ────────────────────────────────────────────────────────────────────────────────

export const Playground = meta
  .type<{ args: Pick<PortextViewerProps, 'size' | 'codeLineNumbers'> }>()
  .story({
    parameters: {
      controls: { disable: false, include: ['size', 'codeLineNumbers'] },
      docs: {
        source: {
          code: `<PortextViewer value={letter} />`
        }
      }
    },
    argTypes: {
      size: { control: 'radio', options: [...controlSizeNames] },
      codeLineNumbers: { control: 'boolean' }
    },
    args: { size: 'medium', codeLineNumbers: false },
    render: (args) => <PortextViewer {...args} value={everyBlock} />,
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)
      await expect(
        await canvas.findByRole('heading', { level: 1, name: 'The Order of the Phoenix' })
      ).toBeVisible()
    }
  })

// ── Code line numbers ─────────────────────────────────────────────────────────────────────────

/**
 * `codeLineNumbers` draws a gutter before the code of each code block. The numbers are hidden from
 * assistive technology and cannot be selected, so a screen reader and the Copy button get the code
 * alone.
 */
export const CodeLineNumbers = meta.story({
  parameters: {
    docs: { source: { code: `<PortextViewer value={value} codeLineNumbers />` } }
  },
  render: () => <PortextViewer value={[cryptex]} codeLineNumbers />,
  play: async ({ canvasElement }) => {
    const pre = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>('pre[data-language]')
      if (!found) throw new Error('No code block')
      return found
    })
    const gutter = pre.querySelector<HTMLElement>('[data-portext="line-numbers"]')!
    await expect(gutter).toHaveAttribute('aria-hidden', 'true')
    await expect(gutter.textContent).toBe('1\n2\n3')
    await expect(getComputedStyle(gutter).userSelect).toBe('none')
    // The number of a line sits on the same row as its code.
    const code = pre.querySelector('code')!
    await expect(
      Math.abs(gutter.getBoundingClientRect().top - code.getBoundingClientRect().top)
    ).toBeLessThan(1)
    await expect(gutter.getBoundingClientRect().height).toBe(code.getBoundingClientRect().height)
    // The code reads as before: the same text, no digits from the gutter.
    await expect(code.textContent).toBe(
      "const cryptex = ['V', 'I', 'T', 'R', 'U']\nconst word = cryptex.join('')\nconsole.log(word) // VITRU"
    )
  }
})

// ── Every block ───────────────────────────────────────────────────────────────────────────────

/** One block of every type, so the Storybook page is also the reference for what the viewer draws. */
export const EveryBlock = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer value={value} />`
      }
    }
  },
  render: () => <PortextViewer value={everyBlock} />,
  play: async ({ canvasElement }) => {
    const root = canvasElement

    // Styles: a heading for each of h1 to h6, a quote, and a centered paragraph.
    for (const level of [1, 2, 3, 4, 5, 6] as const) {
      await expect(root.querySelector(`h${level}`)).not.toBeNull()
    }
    await expect(root.querySelector('blockquote')).toHaveTextContent('It does not do to dwell')
    await expect(getComputedStyle(root.querySelector('p:nth-of-type(2)')!).textAlign).toBe('center')

    // Decorators.
    await expect(root.querySelector('strong')).toHaveTextContent('bold')
    await expect(root.querySelector('em')).toHaveTextContent('italic')
    await expect(root.querySelector('u')).toHaveTextContent('underlined')
    await expect(root.querySelector('del')).toHaveTextContent('struck')
    await expect(root.querySelector('sub')).toHaveTextContent('2')
    await expect(root.querySelector('sup')).toHaveTextContent('2')
    await expect(root.querySelector('p code')).toHaveTextContent('code')

    // A link with `blank` opens in a new tab and cannot reach the page that opened it.
    const link = within(root).getByRole('link', { name: 'link to the Ministry' })
    await expect(link).toHaveAttribute('href', 'https://www.wizardingworld.com')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    // Lists: a bullet list nested three deep, a numbered list that counts each level, tasks.
    const lists = root.querySelectorAll('ul')
    await expect(root.querySelector('ul ul ul li')).toHaveTextContent('Eleven inches')
    await expect(lists.length).toBeGreaterThan(3)
    const numbered = root.querySelector('ol')!.children
    await expect(numbered).toHaveLength(3)
    await expect(numbered[2]).toHaveAttribute('data-number', '3')
    // Firefox serializes the resolved `attr() "."` as two strings (`"3" "."`); the marker is the same.
    await expect(getComputedStyle(numbered[2]!, '::before').content.replaceAll('" "', '')).toBe(
      '"3."'
    )
    // The nested list counts from one again.
    await expect(numbered[1]!.querySelector('ol > li')).toHaveAttribute('data-number', '1')
    await expect(within(root).getByRole('checkbox', { name: 'Done' })).toBeChecked()
    await expect(within(root).getByRole('checkbox', { name: 'Not done' })).not.toBeChecked()

    // Code: a language label and a copy button, and the Lezer tokens of a grammar once it is
    // loaded, so the markdown block turns into spans after the first paint.
    const [highlighted, plain] = [...root.querySelectorAll('pre')]
    await expect(highlighted).toHaveAttribute('data-language', 'markdown')
    await waitFor(() =>
      expect(highlighted!.querySelectorAll('code span').length).toBeGreaterThan(5)
    )
    await waitFor(() => expect(plain!.querySelectorAll('code span').length).toBeGreaterThan(2))
    await expect(plain).toHaveTextContent("const wand = 'holly'")
    await expect(within(root).getAllByRole('button', { name: 'Copy code' })).toHaveLength(2)

    // Image, divider, callouts, table, embeds, and a box for the type nobody knows.
    await expect(within(root).getByRole('img', { name: 'The Hogwarts crest' })).toHaveAttribute(
      'src',
      '/favicon.svg'
    )
    await expect(root.querySelector('hr')).not.toBeNull()
    await expect(within(root).getAllByRole('note').length).toBeGreaterThanOrEqual(6)
    const table = within(root).getByRole('table')
    await expect(within(table).getAllByRole('columnheader')).toHaveLength(3)
    await expect(within(table).getByRole('cell', { name: '482' })).toBeInTheDocument()
    // A right aligned column is `end`: it follows the reading direction.
    await expect(getComputedStyle(within(table).getByRole('cell', { name: '482' })).textAlign).toBe(
      'end'
    )
    // An address no provider owns is a link card (a provider's frame is in `Embeds`).
    await expect(
      within(root).getByRole('link', { name: 'https://www.wizardingworld.com/news' })
    ).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(within(root).getByText('Unsupported block: prophecy')).toBeVisible()
  }
})

/**
 * In a right to left page the prose follows the reading direction: text starts at the right edge,
 * the edge of a quote or a callout and the indent of a list sit on the start side, a task checkbox
 * comes before its text, and a code block stays left to right.
 */
export const RightToLeft = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<div dir='rtl'>
  <PortextViewer value={value} />
</div>`
      }
    }
  },
  render: () => (
    <div dir='rtl'>
      <PortextViewer value={arabicLetter} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const root = canvasElement
    const q = (selector: string) => {
      const found = root.querySelector<HTMLElement>(selector)
      if (!found) throw new Error(`No ${selector}`)
      return found
    }
    const style = (selector: string) => getComputedStyle(q(selector))

    // Text starts at the right edge of its box.
    const paragraph = q('p')
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    const text = range.getBoundingClientRect()
    const box = paragraph.getBoundingClientRect()
    await expect(style('p').direction).toBe('rtl')
    await expect(Math.abs(box.right - text.right)).toBeLessThan(1)
    await expect(text.left - box.left).toBeGreaterThan(1)

    // The edge of a quote and of a callout, and the indent of a list item, are on the right.
    await expect(style('blockquote').borderRightWidth).toBe('3px')
    await expect(style('blockquote').borderLeftWidth).toBe('0px')
    await expect(style('[role="note"]').borderRightWidth).toBe('3px')
    await expect(style('[role="note"]').borderLeftWidth).toBe('0px')
    await expect(Number.parseFloat(style('ul li').paddingRight)).toBeGreaterThan(0)
    await expect(style('ul li').paddingLeft).toBe('0px')

    // A task checkbox comes first in reading order: it sits at the right end of its row.
    const box1 = q('input[type="checkbox"]').getBoundingClientRect()
    const row = q('input[type="checkbox"]').closest('li')!.getBoundingClientRect()
    await expect(row.right - box1.right).toBeLessThan(row.width / 4)

    // Code is read left to right whatever the page does.
    await expect(style('pre').direction).toBe('ltr')
  }
})

// ── Content of the later node types ───────────────────────────────────────────────────────────────────────────

/**
 * What the editor of the full preset writes, read back: code with its language label and copy
 * button, a link card, a table whose colgroup keeps the widths, snippets in
 * both render modes, and mention chips.
 */
export const Manuscript = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer value={manuscript} />`
      }
    }
  },
  render: () => <PortextViewer value={manuscript} />,
  play: async ({ canvasElement }) => {
    const root = canvasElement
    await expect(root.querySelector('[data-mention-id="ps"]')).toHaveTextContent('Jacques Saunière')
    await expect(root.querySelector('[data-mention-id="sn"]')).toHaveTextContent('Sophie Neveu')

    const pre = root.querySelector('pre')!
    await expect(pre).toHaveAttribute('data-language', 'javascript')
    await expect(within(root).getByText('JavaScript')).toBeVisible()
    await waitFor(() => expect(pre.querySelectorAll('code span').length).toBeGreaterThan(5))

    const table = root.querySelector('table')!
    await expect(getComputedStyle(table).tableLayout).toBe('fixed')
    // The widths that were set are kept; the column with none takes the rest.
    // Measured on the cells: WebKit reports `0px` for the computed width of a `<col>` itself.
    await expect(
      [...table.rows[0]!.cells].slice(0, 2).map((cell) => cell.getBoundingClientRect().width)
    ).toEqual([160, 140])

    // The snippet frame runs the author's script, so it never shares the page's origin.
    const snippets = root.querySelectorAll('iframe[srcdoc]')
    await expect(snippets).toHaveLength(1)
    await expect(snippets[0]).toHaveAttribute('sandbox', 'allow-scripts')
    // The inline snippet is the page's own markup, sanitized.
    await expect(within(root).getByText('umbrella')).toBeVisible()
  }
})

/**
 * An embed on the provider allowlist is a sandboxed, lazily loaded frame whose address is the
 * provider's player, not the address that was pasted; any other `http(s)` address is a link card.
 */
export const Embeds = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer value={[
  { _type: 'embed', _key: 'a1', url: 'https://vimeo.com/76979871', provider: 'vimeo' },
  { _type: 'embed', _key: 'a2', url: 'https://www.wizardingworld.com/news' }
]} />`
      }
    }
  },
  render: () => <PortextViewer value={embeds} />,
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe')!
    await expect(frame).toHaveAttribute('src', 'https://player.vimeo.com/video/76979871')
    await expect(frame).toHaveAttribute('sandbox', expect.stringContaining('allow-scripts'))
    await expect(frame).toHaveAttribute('loading', 'lazy')
    await expect(frame).toHaveAccessibleName('Vimeo embed')
    await expect(
      within(canvasElement).getByRole('link', { name: 'https://www.wizardingworld.com/news' })
    ).toHaveAttribute('rel', 'noopener noreferrer')
  }
})

/** `renderMention` replaces the chip, to link a mention to a profile. */
export const Mentions = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer
  value={value}
  renderMention={({ id, label }) => <a href={\`/people/\${id}\`}>{label}</a>}
/>`
      }
    }
  },
  render: () => (
    <PortextViewer
      value={manuscript.slice(0, 2)}
      renderMention={({ id, label }) => <a href={`#/people/${id}`}>{label}</a>}
    />
  ),
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'Sophie Neveu' })
    await expect(link).toHaveAttribute('href', '#/people/sn')
    await expect(canvasElement.querySelector('[data-mention-id]')).toBeNull()
  }
})

/** The root takes the attributes of a `div` (`id`, `role`, `aria-*`, `data-*`, `ref`), so a host can name and anchor it. */
export const Named = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer role='note' aria-label='Acceptance letter' id='letter' value={value} />`
      }
    }
  },
  render: () => (
    <PortextViewer role='note' aria-label='Acceptance letter' id='letter' value={shortLetter} />
  ),
  play: async ({ canvas }) => {
    const region = canvas.getByRole('note', { name: 'Acceptance letter' })
    await expect(region).toHaveAttribute('id', 'letter')
    await expect(within(region).getByText(/Louvre/)).toBeVisible()
  }
})

function InlineProps() {
  const [renders, setRenders] = React.useState(0)
  return (
    <>
      <Button variant='outline' size='small' onClick={() => setRenders((count) => count + 1)}>
        Render again
      </Button>
      <output>{renders} renders</output>
      <PortextViewer
        value={embeds}
        labels={{ snippetFrame: `Preview ${renders}` }}
        renderMention={({ label }) => <b>{label}</b>}
      />
    </>
  )
}

/**
 * `labels` and `renderMention` written inline are new objects on every render of the host. The
 * blocks keep their elements, so an embed does not reload its frame.
 */
export const Rerender = meta.story({
  render: () => <InlineProps />,
  play: async ({ canvasElement, canvas }) => {
    const frame = canvasElement.querySelector('iframe')!
    await userEvent.click(canvas.getByRole('button', { name: 'Render again' }))
    await expect(await canvas.findByText('1 renders')).toBeVisible()
    await expect(canvasElement.querySelector('iframe')).toBe(frame)
  }
})

// ── Headings ──────────────────────────────────────────────────────────────────────────────────

// A theme that retunes the title role. The headings compose the roles, so they follow it; the
// paragraph does not use the role and stays.
const familyOf = (element: HTMLElement) => getComputedStyle(element).fontFamily
const retuned = stylex.createTheme(fontFamilyVar, { featured3: fontFamily.monospace })

/**
 * A heading composes the typography role of its level, so a theme that retunes a role retunes the
 * headings with it.
 */
export const Headings = meta.story({
  render: () => (
    <div {...stylex.props(retuned)}>
      <PortextViewer
        value={[
          block('Heading one', { style: 'h1' }),
          block('Heading two', { style: 'h2' }),
          block('A paragraph.')
        ]}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const one = await canvas.findByRole('heading', { level: 1 })
    const two = canvas.getByRole('heading', { level: 2 })
    await expect(familyOf(one)).toContain('monospace')
    await expect(familyOf(two)).not.toContain('monospace')
    await expect(familyOf(canvas.getByText('A paragraph.'))).not.toContain('monospace')
    await expect(getComputedStyle(one).fontWeight).toBe('600')
  }
})

/** `code` in a `pre` is the block's own text: it takes neither the box nor the smaller size of inline code. */
export const InlineCode = meta.story({
  render: () => (
    <PortextViewer
      value={[
        snippet({
          mode: 'inline',
          html: '<p>Say <code>VITRU</code>.</p><pre><code>const word = "VITRU"</code></pre>'
        })
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const inline = canvasElement.querySelector<HTMLElement>('p code')!
    const pre = canvasElement.querySelector<HTMLElement>('pre')!
    const inPre = pre.querySelector<HTMLElement>('code')!
    await expect(getComputedStyle(inline).backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
    await expect(getComputedStyle(inPre).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(getComputedStyle(inPre).fontSize).toBe(getComputedStyle(pre).fontSize)
  }
})

// ── Sizes ─────────────────────────────────────────────────────────────────────────────────────

const sizeFontPx = { small: 14, medium: 14, large: 16 } as const

/** `size` sets the type, the same scale the editor's writing area uses. */
export const Sizes = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer size='small' value={value} />
<PortextViewer size='medium' value={value} />
<PortextViewer size='large' value={value} />`
      }
    }
  },
  render: () => (
    <Axis axis='size' rows={controlSizeNames} wide>
      {(size) => <PortextViewer size={size} value={shortLetter} />}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const size of controlSizeNames) {
      const paragraph = cellOf(canvasElement, 'size', size).querySelector('p')!
      await expect(getComputedStyle(paragraph).fontSize).toBe(`${sizeFontPx[size]}px`)
    }
  }
})

// ── States ────────────────────────────────────────────────────────────────────────────────────

const states = ['empty', 'unknown', 'unsafe'] as const

/**
 * An empty value draws nothing. A block type the viewer does not know is a box that names it, and
 * the rest of the content still shows. A link or image with an address that is not safe loses the
 * address: the text stays, the image is not drawn.
 */
export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextViewer value={[]} />

<PortextViewer value={valueWithAPropheciesBlock} />

<PortextViewer value={valueWithAJavascriptLink} />`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={states} wide>
      {(state) => (
        <PortextViewer
          value={state === 'empty' ? [] : state === 'unknown' ? unknownValue : unsafeValue}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const cell = (state: string) => cellOf(canvasElement, 'state', state)

    await expect(cell('empty').firstElementChild).toBeEmptyDOMElement()

    const unknown = within(cell('unknown'))
    await expect(unknown.getByText('Unsupported block: prophecy')).toBeVisible()
    await expect(unknown.getByText('Unsupported block: horcrux')).toBeVisible()
    await expect(unknown.getByText('A prophecy follows.')).toBeVisible()
    await expect(unknown.getByText('Nothing else is lost.')).toBeVisible()

    // `javascript:` and `data:` links are text; the owl link is a link.
    const unsafe = within(cell('unsafe'))
    await expect(unsafe.getAllByRole('link')).toHaveLength(1)
    await expect(unsafe.getByRole('link', { name: 'the owl' })).toHaveAttribute(
      'href',
      'https://www.wizardingworld.com'
    )
    await expect(unsafe.getByText(/this/)).toBeVisible()
    await expect(cell('unsafe').querySelector('a[href^="javascript"]')).toBeNull()
    await expect(cell('unsafe').querySelector('img')).toBeNull()
  }
})

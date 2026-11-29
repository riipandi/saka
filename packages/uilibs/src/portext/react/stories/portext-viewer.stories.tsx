import type { Meta, StoryObj } from '@storybook/tanstack-react'
import { expect, within } from 'storybook/test'
import { cellOf, controlSizeNames } from '../../../contracts/control-sizes'
import { Axis } from '../../../contracts/story-axes'
import { PortextViewer, type PortextViewerProps } from '../portext-viewer.component'
import { everyBlock, shortLetter, unknownValue, unsafeValue } from './_fixtures'

const meta = {
  title: 'Rich Editor/Viewer',
  component: PortextViewer
} satisfies Meta<typeof PortextViewer>

type Story = StoryObj<typeof meta>

export default meta

// ── Playground ────────────────────────────────────────────────────────────────────────────────

export const Playground: StoryObj<Pick<PortextViewerProps, 'size'>> = {
  parameters: {
    controls: { disable: false, include: ['size'] },
    docs: {
      source: {
        code: `<PortextViewer value={letter} />`
      }
    }
  },
  argTypes: { size: { control: 'radio', options: [...controlSizeNames] } },
  args: { size: 'medium' },
  render: (args) => <PortextViewer {...args} value={everyBlock} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'The Order of the Phoenix' })
    ).toBeVisible()
  }
}

// ── Every block ───────────────────────────────────────────────────────────────────────────────

/** One block of every type, so the Storybook page is also the reference for what the viewer draws. */
export const EveryBlock: Story = {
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
    await expect(getComputedStyle(numbered[2]!, '::before').content).toBe('"3."')
    // The nested list counts from one again.
    await expect(numbered[1]!.querySelector('ol > li')).toHaveAttribute('data-number', '1')
    await expect(within(root).getByRole('checkbox', { name: 'Done' })).toBeChecked()
    await expect(within(root).getByRole('checkbox', { name: 'Not done' })).not.toBeChecked()

    // Code: Markdown has a grammar, so its tokens are spans; JavaScript has none yet and stays text.
    const [highlighted, plain] = [...root.querySelectorAll('pre')]
    await expect(highlighted).toHaveAttribute('data-language', 'markdown')
    await expect(highlighted!.querySelectorAll('code span').length).toBeGreaterThan(5)
    await expect(plain!.querySelectorAll('code span')).toHaveLength(0)
    await expect(plain).toHaveTextContent("const wand = 'holly'")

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
    await expect(
      within(root).getByRole('link', { name: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })
    ).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(within(root).getByText('Unsupported block: prophecy')).toBeVisible()
  }
}

// ── Sizes ─────────────────────────────────────────────────────────────────────────────────────

const sizeFontPx = { small: 14, medium: 14, large: 16 } as const

/** `size` sets the type, the same scale the editor's writing area uses. */
export const Sizes: Story = {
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
}

// ── States ────────────────────────────────────────────────────────────────────────────────────

const states = ['empty', 'unknown', 'unsafe'] as const

/**
 * An empty value draws nothing. A block type the viewer does not know is a box that names it, and
 * the rest of the content still shows. A link or image with an address that is not safe loses the
 * address: the text stays, the image is not drawn.
 */
export const States: Story = {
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
}

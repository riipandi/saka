import { EditorView } from '@codemirror/view'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../../.storybook/preview'
import { Button } from '../../../base/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '../../../base/field'
import { cellOf, controlSizeNames, expectDisabledLook } from '../../../contracts/control-sizes'
import { expectHitArea } from '../../../contracts/hit-area'
import { pressUntil } from '../../../contracts/keyboard'
import { expectMediaValue } from '../../../contracts/media-values'
import { mediaRules } from '../../../contracts/motion'
import { untilGone } from '../../../contracts/overlay'
import { Axis } from '../../../contracts/story-axes'
import { colors } from '../../../styles/colors.stylex'
import {
  container,
  fontFamily,
  fontSize,
  fontLineHeight,
  unit
} from '../../../styles/tokens.stylex'
import type { PortextValue } from '../../core/types'
import { PortextEditor, type PortextEditorHandle, type PortextEditorProps } from '../portext-editor'
import {
  acceptanceLetter,
  alignedValue,
  arabicLetter,
  cryptex,
  emptyValue,
  keyboardLetter,
  priorySource,
  secondLetter,
  shortLetter
} from './_fixtures'
import {
  blockTexts,
  expectInsideFrame,
  expectToolbarReachable,
  openContextMenu,
  placeCursor,
  slashList,
  typeText
} from './_helpers'

// No `component`: the editor needs a name by type, so a story has no default args to infer from.
const meta = preview.meta({ title: 'Rich Text Editor/Editor' })

const styles = stylex.create({
  column: { display: 'flex', flexDirection: 'column', gap: unit.x3, width: '100%' },
  row: { alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: unit.x3 },
  output: {
    color: colors.foregroundNeutralFaded,
    fontFamily: fontFamily.body,
    fontSize: fontSize.caption1,
    lineHeight: fontLineHeight.caption1
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────────────────────

/** The key `Mod` is on this platform, as user-event names it. */
const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'
const chord = (key: string) => `{${mod}>}${key}{/${mod}}`

/** A window wide enough for any layout that follows the window: the editor's own width is what is under test. */
const desktop = { viewport: { value: 'desktop', isRotated: false } } as const

const editorIn = (root: HTMLElement, name: string) => within(root).findByRole('textbox', { name })

/** Focuses the editor and selects everything inside `element`, the way a drag with the mouse would. */
function selectContents(editor: HTMLElement, element: Element) {
  editor.focus()
  window.getSelection()?.selectAllChildren(element)
}

/** The first text node under `element`. */
function firstTextNode(element: Element): Text {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()
  if (!(node instanceof Text)) throw new Error('No text in the element')
  return node
}

/** The frame around the writing area. */
const frameOf = (editor: HTMLElement) => editor.closest<HTMLElement>('[data-portext="editor"]')!

const listItems = (editor: HTMLElement) => [...editor.querySelectorAll('[data-list-item]')]

// ── Playground ────────────────────────────────────────────────────────────────────────────────

type PlaygroundArgs = Pick<
  PortextEditorProps,
  | 'placeholder'
  | 'readOnly'
  | 'disabled'
  | 'size'
  | 'contentWidth'
  | 'preset'
  | 'defaultView'
  | 'formattingVisible'
  | 'defaultFormattingVisible'
  | 'fullPage'
  | 'defaultFullPage'
  | 'zen'
  | 'defaultZen'
  | 'zenShortcut'
  | 'tooltips'
  | 'tooltipDelay'
> & { 'aria-label': string }

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  parameters: {
    controls: {
      disable: false,
      include: [
        'aria-label',
        'placeholder',
        'preset',
        'defaultView',
        'size',
        'contentWidth',
        'readOnly',
        'disabled',
        'formattingVisible',
        'defaultFormattingVisible',
        'fullPage',
        'defaultFullPage',
        'zen',
        'defaultZen',
        'zenShortcut',
        'tooltips',
        'tooltipDelay'
      ]
    },
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Letter body'
  placeholder='Write to Hogwarts…'
  defaultValue={acceptanceLetter}
/>`
      }
    }
  },
  argTypes: {
    'aria-label': { control: 'text' },
    placeholder: { control: 'text' },
    preset: { control: 'radio', options: ['minimal', 'compact', 'full'] },
    defaultView: { control: 'radio', options: ['rich', 'preview', 'source'] },
    size: { control: 'radio', options: [...controlSizeNames] },
    contentWidth: { control: 'radio', options: ['narrow', 'wide', 'full'] },
    readOnly: { control: 'boolean' },
    disabled: { control: 'boolean' },
    formattingVisible: { control: 'boolean' },
    defaultFormattingVisible: { control: 'boolean' },
    fullPage: { control: 'boolean' },
    defaultFullPage: { control: 'boolean' },
    zen: { control: 'boolean' },
    defaultZen: { control: 'boolean' },
    zenShortcut: { control: 'text' },
    tooltips: { control: 'boolean' },
    tooltipDelay: { control: 'number' }
  },
  args: {
    'aria-label': 'Letter body',
    placeholder: 'Write to Hogwarts…',
    preset: 'minimal',
    defaultView: 'rich',
    size: 'medium',
    contentWidth: 'full',
    readOnly: false,
    disabled: false,
    tooltips: true,
    tooltipDelay: 700
  },
  // `defaultView` is read once, and a preset draws a different frame, so a new one remounts the editor.
  render: (args) => (
    <PortextEditor
      key={`${args.preset}-${args.defaultView}-${args.defaultFormattingVisible}-${args.defaultFullPage}-${args.defaultZen}`}
      {...args}
      defaultValue={acceptanceLetter}
    />
  ),
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter body')
    // The textbox is the ProseMirror element itself, named and multiline.
    await expect(editor).toHaveAttribute('contenteditable', 'true')
    await expect(editor).toHaveAttribute('aria-multiline', 'true')
    await expect(editor.querySelector('h2')).toHaveTextContent('Acceptance letter')
    await expect(canvas.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument()
    // The link keeps its address, and the bold span is a `strong`.
    await expect(editor.querySelector('a')).toHaveAttribute(
      'href',
      'https://www.wizardingworld.com'
    )
    await expect(editor.querySelector('strong')).toHaveTextContent('Hogwarts School')
  }
})

// ── Variants ──────────────────────────────────────────────────────────────────────────────────

const variants = ['minimal', 'compact', 'full', 'trimmed'] as const

/**
 * The three presets as they ship, and `trimmed`, which switches two features of `minimal` off with
 * `features`. `minimal` is GitHub's short toolbar and Write/Preview tabs; `compact` is Slack's
 * composer, with an action bar under the writing area; `full` has the whole toolbar, the three
 * views, and a footer.
 */
export const Variants = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Minimal' defaultValue={letter} />

<PortextEditor aria-label='Compact' preset='compact' onSubmit={send} defaultValue={letter} />

<PortextEditor aria-label='Full' preset='full' defaultValue={letter} />

<PortextEditor
  aria-label='Trimmed'
  features={{ taskLists: false, codeBlocks: false }}
  defaultValue={letter}
/>`
      }
    }
  },
  render: () => (
    <Axis axis='preset' rows={variants} wide>
      {(preset) => (
        <PortextEditor
          aria-label={`Letter ${preset}`}
          preset={preset === 'trimmed' ? 'minimal' : preset}
          features={preset === 'trimmed' ? { taskLists: false, codeBlocks: false } : undefined}
          onSubmit={preset === 'compact' ? () => {} : undefined}
          defaultValue={shortLetter}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const cell = (preset: (typeof variants)[number]) =>
      within(cellOf(canvasElement, 'preset', preset))
    const minimal = cell('minimal')
    const compact = cell('compact')
    const full = cell('full')
    const trimmed = cell('trimmed')
    await minimal.findByRole('textbox', { name: 'Letter minimal' })
    const has = (scope: typeof minimal, name: string) => scope.queryByRole('button', { name })

    // Minimal: the short toolbar, with the task list and the code block.
    await expect(has(minimal, 'Task list')).toBeInTheDocument()
    await expect(has(minimal, 'Code block')).toBeInTheDocument()
    await expect(has(minimal, 'Underline')).toBeNull()
    await expect(has(minimal, 'Align left')).toBeNull()
    await expect(minimal.queryByRole('toolbar', { name: 'Message actions' })).toBeNull()

    // Compact: underline, a divider, and the action bar; no task list.
    await compact.findByRole('textbox', { name: 'Letter compact' })
    await expect(has(compact, 'Underline')).toBeInTheDocument()
    await expect(has(compact, 'Divider')).toBeInTheDocument()
    await expect(has(compact, 'Task list')).toBeNull()
    await expect(has(compact, 'Subscript')).toBeNull()
    await expect(compact.getByRole('toolbar', { name: 'Message actions' })).toBeInTheDocument()
    await expect(has(compact, 'Send')).toHaveAttribute('aria-disabled', 'false')

    // Full: everything of the compact toolbar but the divider button, plus alignment, subscript
    // and superscript, the insert menu, undo and redo, and the footer.
    await full.findByRole('textbox', { name: 'Letter full' })
    for (const name of ['Underline', 'Subscript', 'Superscript', 'Align left', 'Insert', 'Undo']) {
      await expect(has(full, name)).toBeInTheDocument()
    }
    await expect(full.getByRole('tab', { name: 'Source' })).toBeInTheDocument()
    await expect(
      cellOf(canvasElement, 'preset', 'full').querySelector('[data-portext="stats"]')
    ).not.toBeNull()
    await expect(
      cellOf(canvasElement, 'preset', 'minimal').querySelector('[data-portext="stats"]')
    ).toBeNull()

    // Trimmed: the minimal toolbar without the two features that are off.
    await trimmed.findByRole('textbox', { name: 'Letter trimmed' })
    await expect(has(trimmed, 'Task list')).toBeNull()
    await expect(has(trimmed, 'Code block')).toBeNull()
    await expect(has(trimmed, 'Bold')).toBeInTheDocument()
  }
})

// ── Wrapping ──────────────────────────────────────────────────────────────────────────────────

// Box widths in pixels around the 660 px step where the toolbar turns from one scrolling row into
// a wrapped one. The full toolbar needs about 925 px for one row. 670 and 800 are widths where a
// separator and its group land together at the start of a line.
const wrapWidths = ['600', '670', '680', '760', '800', '860'] as const

const wrapStyles = stylex.create({
  box: (width: number) => ({ maxWidth: '100%', width })
})

const middleOf = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect()
  return (top + bottom) / 2
}

/** Whether the separator's group starts a line of the wrapped toolbar. */
const onBreak = (separator: Element) => {
  const group = separator.parentElement!
  const before = group.previousElementSibling
  return !before || Math.abs(middleOf(group) - middleOf(before)) >= 8
}

/**
 * The first group of every line of the wrapped toolbar, with the inline start of its content. The
 * end group is pushed to the end of its line and is not one of them.
 */
const linesStarts = (toolbar: Element) => {
  const style = getComputedStyle(toolbar)
  const start =
    toolbar.getBoundingClientRect().left +
    parseFloat(style.borderInlineStartWidth) +
    parseFloat(style.paddingInlineStart)
  const groups = [...toolbar.children].filter(
    (child) =>
      child.matches('[role="group"]') &&
      child.getBoundingClientRect().width > 0 &&
      getComputedStyle(child).position !== 'sticky'
  )
  return groups
    .filter((group, at) => at === 0 || middleOf(group) - middleOf(groups[at - 1]!) >= 8)
    .map((group) => [group, start] as const)
}

/** Whether every button of a group is on one line: a wrap never lands inside a group. */
const groupIsWhole = (group: Element) => {
  const items = [...group.querySelectorAll('button, [role="combobox"]')]
  return items.every((item) => Math.abs(middleOf(item) - middleOf(items[0]!)) < 8)
}

/**
 * The full toolbar follows the width of its editor, not the window (this runs in a 1200 px window).
 * In a box under 660 px it is one row that scrolls; from 660 px up it wraps by whole group, and a
 * group is never split across two lines. A separator sits in the gap before its group and takes no
 * room, so a wrapped line starts flush with the toolbar; the separator of a group that starts a
 * line is not drawn, and the separators inside a line are. Nothing is drawn past the editor's frame.
 */
export const Wrapping = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' defaultValue={letter} />`
      }
    }
  },
  globals: desktop,
  render: () => (
    <Axis axis='width' rows={wrapWidths} wide>
      {(width) => (
        <div {...stylex.props(wrapStyles.box(Number(width)))}>
          <PortextEditor aria-label={`Letter ${width}`} preset='full' defaultValue={shortLetter} />
        </div>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    let broken = 0
    let drawn = 0
    for (const width of wrapWidths) {
      const cell = within(cellOf(canvasElement, 'width', width))
      const editor = await cell.findByRole('textbox', { name: `Letter ${width}` })
      const toolbar = cell.getByRole('toolbar', { name: 'Formatting' })
      expectInsideFrame(frameOf(editor))
      if (Number(width) < 660) {
        // One row that scrolls, with every separator drawn.
        await expect(getComputedStyle(toolbar).flexWrap).toBe('nowrap')
        await expect(getComputedStyle(toolbar).overflowX).toBe('auto')
        await expect(toolbar.getBoundingClientRect().height).toBeLessThan(48)
        await expect(toolbar.scrollWidth).toBeGreaterThan(toolbar.clientWidth)
        for (const separator of toolbar.querySelectorAll('[role="separator"]')) {
          await expect(getComputedStyle(separator).opacity).toBe('1')
        }
        continue
      }
      // It wraps: more than one line of 28 px buttons.
      await waitFor(() => expect(toolbar.getBoundingClientRect().height).toBeGreaterThan(48))
      await expect(getComputedStyle(toolbar).flexWrap).toBe('wrap')
      // The end group is at the end of the last line, with no fade or mask: nothing scrolls.
      const end = within(toolbar)
        .getByRole('button', { name: 'Zen mode' })
        .closest('[role="group"]')!
      await expect(getComputedStyle(end).backgroundImage).toBe('none')
      await expect(getComputedStyle(toolbar).maskImage).toBe('none')
      for (const group of toolbar.querySelectorAll('[role="group"]')) {
        await expect(groupIsWhole(group)).toBe(true)
      }
      // A line starts flush with the toolbar's content: no separator leaves room before its group.
      for (const [group, start] of linesStarts(toolbar)) {
        await expect(
          Math.abs(group.getBoundingClientRect().left - start),
          width
        ).toBeLessThanOrEqual(1)
      }
      // The hook measures after layout, so the drawing settles a frame later.
      await waitFor(async () => {
        for (const separator of toolbar.querySelectorAll('[role="separator"]')) {
          const hidden = getComputedStyle(separator).opacity === '0'
          await expect(hidden).toBe(onBreak(separator))
          await expect(separator.hasAttribute('aria-hidden')).toBe(hidden)
        }
      })
      for (const separator of toolbar.querySelectorAll('[role="separator"]')) {
        if (onBreak(separator)) broken += 1
        else drawn += 1
      }
    }
    // The wrapped widths put separators on both sides of the rule.
    await expect(broken).toBeGreaterThan(0)
    await expect(drawn).toBeGreaterThan(0)
  }
})

/**
 * On a phone the full toolbar is one row that scrolls sideways: it never wraps, so no separator is
 * ever at the end of a row, and the page does not grow wider.
 */
export const Scrolling = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' defaultValue={letter} />`
      }
    }
  },
  render: () => (
    <PortextEditor aria-label='Letter phone' preset='full' defaultValue={shortLetter} />
  ),
  play: async ({ canvas }) => {
    await canvas.findByRole('textbox', { name: 'Letter phone' })
    const toolbar = canvas.getByRole('toolbar', { name: 'Formatting' })
    const style = getComputedStyle(toolbar)
    await expect(style.flexWrap).toBe('nowrap')
    await expect(style.overflowX).toBe('auto')
    // One row of 28 px buttons with the toolbar's padding, and more content than room.
    await expect(toolbar.getBoundingClientRect().height).toBeLessThan(48)
    await expect(toolbar.scrollWidth).toBeGreaterThan(toolbar.clientWidth)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth)
    const separators = [...toolbar.querySelectorAll('[role="separator"]')]
    await expect(separators.length).toBeGreaterThan(0)
    for (const separator of separators) {
      await expect(getComputedStyle(separator).opacity).toBe('1')
      await expect(separator.hasAttribute('aria-hidden')).toBe(false)
    }
    // The first and last things in the row are controls, not separators.
    await expect(toolbar.firstElementChild?.getAttribute('role')).not.toBe('separator')
    await expect(toolbar.lastElementChild?.getAttribute('role')).not.toBe('separator')
    // The tabs and the plain text button of a non-full preset share one row; see `Views`.
  }
})

const viewPresets = ['minimal', 'full'] as const

const narrowBox = stylex.create({
  box: { maxWidth: '100%', width: container.small }
})

/**
 * A narrow editor in a wide window: a sidebar, a card, a split pane. The layout follows the box,
 * not the window, so it is the phone layout here too: the toolbar is one row that scrolls, the plain
 * text button is only its icon, the tabs scroll instead of crossing the frame, and nothing is
 * drawn past the frame.
 */
export const NarrowBox = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='minimal' defaultValue={letter} />

<PortextEditor aria-label='Letter' preset='compact' defaultValue={letter} />

<PortextEditor
  aria-label='Letter'
  preset='full'
  features={{ outputView: true }}
  defaultValue={letter}
/>`
      }
    }
  },
  globals: desktop,
  render: () => (
    <Axis axis='preset' rows={viewPresets} wide>
      {(preset) => (
        <div {...stylex.props(narrowBox.box)}>
          <PortextEditor
            aria-label={`Letter ${preset}`}
            preset={preset}
            features={preset === 'full' ? { outputView: true } : undefined}
            defaultValue={shortLetter}
          />
        </div>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const preset of viewPresets) {
      const cell = within(cellOf(canvasElement, 'preset', preset))
      const editor = await cell.findByRole('textbox', { name: `Letter ${preset}` })
      expectInsideFrame(frameOf(editor))
      const toolbar = cell.getByRole('toolbar', { name: 'Formatting' })
      await expect(getComputedStyle(toolbar).flexWrap).toBe('nowrap')
      await expect(toolbar.getBoundingClientRect().height).toBeLessThan(48)
      await expect(toolbar.scrollWidth).toBeGreaterThan(toolbar.clientWidth)
      expectToolbarReachable(frameOf(editor), toolbar)
    }
    // The minimal preset's button is its icon: a 28 px square that keeps its name.
    const plain = within(cellOf(canvasElement, 'preset', 'minimal')).getByRole('button', {
      name: 'Switch to plain text editing'
    })
    await expect(plain.getBoundingClientRect().width).toBe(28)
    // The end group stays in view over the scrolled buttons, on an opaque fill that fades in over
    // a short gap, so a button it covers disappears under it and is not cut by a line.
    const end = within(cellOf(canvasElement, 'preset', 'full'))
      .getByRole('button', { name: 'Zen mode' })
      .closest<HTMLElement>('[role="group"]')!
    await expect(getComputedStyle(end).backgroundImage).toContain('linear-gradient')
    await expect(getComputedStyle(end).borderInlineStartWidth).toBe('0px')
    // A row with nothing at its end fades its last button out at the edge instead of cutting it.
    const minimalBar = within(cellOf(canvasElement, 'preset', 'minimal')).getByRole('toolbar', {
      name: 'Formatting'
    })
    await expect(getComputedStyle(minimalBar).maskImage).toContain('linear-gradient')
    // Only the buttons fade: a second, solid layer keeps the row's bottom divider whole to its end.
    const mask = getComputedStyle(minimalBar)
    await expect(mask.maskImage.match(/linear-gradient/g)).toHaveLength(2)
    await expect(mask.maskSize).toContain(`100% ${mask.borderBottomWidth}`)
    // Four tabs need more than the box has: the list scrolls and its last tab can be reached.
    const full = within(cellOf(canvasElement, 'preset', 'full'))
    const list = full.getByRole('tablist')
    await expect(list.scrollWidth).toBeGreaterThan(list.clientWidth)
    full.getByRole('tab', { name: 'Output' }).scrollIntoView({ inline: 'nearest' })
    await waitFor(() => {
      const tab = full.getByRole('tab', { name: 'Output' }).getBoundingClientRect()
      const edge = list.getBoundingClientRect()
      return expect(tab.right).toBeLessThanOrEqual(edge.right + 1)
    })
  }
})

/**
 * A screen with no hover or a coarse pointer (a phone, a tablet in the hand): the block handle is
 * not drawn and its gutter goes back to the text's padding, the text and the fields are 16 px so
 * iOS does not zoom on focus, and the dense controls step up from 28 to 36 px (the task box has a
 * 24 px square to press). A play cannot turn a media query on, so it reads the rules the editor ships.
 */
export const TouchScreen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' preset='full' defaultValue={letter} />

<PortextEditor aria-label='Letter' preset='compact' defaultValue={letter} />`
      }
    }
  },
  render: () => (
    <Axis axis='preset' rows={['full', 'compact'] as const} wide>
      {(preset) => (
        <PortextEditor
          aria-label={`Letter ${preset}`}
          preset={preset}
          defaultValue={acceptanceLetter}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const full = within(cellOf(canvasElement, 'preset', 'full'))
    const editor = await full.findByRole('textbox', { name: 'Letter full' })
    const frame = frameOf(editor)
    const handle = frame.querySelector<HTMLElement>('[data-portext-handle]')!
    await expectMediaValue(handle, '(hover: none)', 'display', 'none')
    // The gutter the handle stood in is the padding the other side has.
    await expectMediaValue(
      editor,
      '(hover: none)',
      'padding-inline-start',
      getComputedStyle(editor).paddingInlineEnd
    )
    await expectMediaValue(editor, '(pointer: coarse)', 'font-size', '16px')
    await expectMediaValue(editor, '(pointer: coarse)', 'line-height', '24px')
    // Toolbar buttons, tabs, and the style picker are 36 px.
    const bold = full.getByRole('button', { name: 'Bold' })
    await expectMediaValue(bold, '(pointer: coarse)', 'height', '36px')
    await expectMediaValue(bold, '(pointer: coarse)', 'min-width', '36px')
    const redo = full.getByRole('button', { name: 'Redo' })
    await expectMediaValue(redo, '(pointer: coarse)', 'height', '36px')
    await expectMediaValue(redo, '(pointer: coarse)', 'width', '36px')
    await expectMediaValue(
      full.getByRole('tab', { name: 'Write' }),
      '(pointer: coarse)',
      'height',
      '36px'
    )
    await expectMediaValue(full.getByRole('combobox'), '(pointer: coarse)', 'height', '36px')
    // Send is 36 px in the compact preset.
    const compact = within(cellOf(canvasElement, 'preset', 'compact'))
    await compact.findByRole('textbox', { name: 'Letter compact' })
    const send = compact.getByRole('button', { name: 'Send' })
    await expectMediaValue(send, '(pointer: coarse)', 'height', '36px')
    await expectMediaValue(send, '(pointer: coarse)', 'width', '36px')
    // The task box is 16 px inside a 24 px square that takes the press.
    const box = editor.querySelector('input[type="checkbox"]')!
    await expectHitArea(box.parentElement!)
    await expect(box.getBoundingClientRect().width).toBe(16)
  }
})

/**
 * A screen with no hover has no right click and no Shift+F10, and a long press on text belongs to
 * the platform's own selection. The More actions button opens the same menu at the caret instead:
 * the toolbar of the full preset and the action bar of the compact one both end with it. It is
 * drawn under `(hover: none)` only, by CSS, so a play reads the shipped rules and presses the
 * button where it is (a query that skips hidden nodes would not find it on a desktop).
 */
export const TouchMoreActions = meta.story({
  render: () => (
    <Axis axis='preset' rows={['full', 'compact'] as const} wide>
      {(preset) => (
        <PortextEditor
          aria-label={`Letter ${preset}`}
          preset={preset}
          defaultValue={secondLetter}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const preset of ['full', 'compact'] as const) {
      const cell = within(cellOf(canvasElement, 'preset', preset))
      await cell.findByRole('textbox', { name: `Letter ${preset}` })
      const button = cell.getByRole('button', { name: 'More actions', hidden: true })
      const group = button.closest<HTMLElement>('[role="group"]')!
      await expectMediaValue(group, '(hover: none)', 'display', 'flex')
      await expect(getComputedStyle(group).display).toBe(
        matchMedia('(hover: none)').matches ? 'flex' : 'none'
      )
    }
    const cell = within(cellOf(canvasElement, 'preset', 'full'))
    const editor = await cell.findByRole('textbox', { name: 'Letter full' })
    placeCursor(editor, editor.querySelector('h2')!, 3)
    await userEvent.click(cell.getByRole('button', { name: 'More actions', hidden: true }))
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    // The caret is in the first block: it cannot move up and can move down.
    await expect(within(menu).getByRole('menuitem', { name: /^Move up/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    await userEvent.click(within(menu).getByRole('menuitem', { name: /^Move down/ }))
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
    await waitFor(() => expect(blockTexts(editor)[1]).toBe('Message from the Priory'))
  }
})

// ── Sizes ─────────────────────────────────────────────────────────────────────────────────────

const writing = { small: [14, 8], medium: [14, 12], large: [16, 12] } as const

/** The type and padding of the writing area; the toolbar is the same dense row at every size. */
export const Sizes = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor size='small' aria-label='Small' defaultValue={letter} />
<PortextEditor size='medium' aria-label='Medium' defaultValue={letter} />
<PortextEditor size='large' aria-label='Large' defaultValue={letter} />`
      }
    }
  },
  render: () => (
    <Axis axis='size' rows={controlSizeNames} wide>
      {(size) => (
        <PortextEditor size={size} aria-label={`Letter ${size}`} defaultValue={shortLetter} />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const size of controlSizeNames) {
      const editor = await editorIn(cellOf(canvasElement, 'size', size), `Letter ${size}`)
      const style = getComputedStyle(editor)
      const [fontSizePx, paddingPx] = writing[size]
      await expect(style.fontSize).toBe(`${fontSizePx}px`)
      await expect(style.paddingTop).toBe(`${paddingPx}px`)
    }
    // The toolbar buttons are 28 px at every size.
    for (const size of controlSizeNames) {
      const bold = within(cellOf(canvasElement, 'size', size)).getByRole('button', { name: 'Bold' })
      await expect(bold.getBoundingClientRect().height).toBe(28)
    }
  }
})

// ── Content widths ────────────────────────────────────────────────────────────────────────────

const contentWidths = ['narrow', 'wide', 'full'] as const

/** The text column of each width, in pixels at the 16 px root: 44rem, 64rem, and the whole box. */
const columnWidth = { narrow: 704, wide: 1024 } as const

/**
 * `contentWidth` sets how wide the text column of Write and Preview is: `full` (the default, the
 * whole editor), `wide` (64rem), or `narrow` (44rem, about 70 characters a line). A capped column
 * is centered; Source and Output, being code, always fill the editor.
 */
export const ContentWidths = meta.story({
  globals: desktop,
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Narrow' contentWidth='narrow' defaultValue={letter} />
<PortextEditor aria-label='Wide' contentWidth='wide' defaultValue={letter} />
<PortextEditor aria-label='Full' contentWidth='full' defaultValue={letter} />`
      }
    }
  },
  render: () => (
    <Axis axis='width' rows={contentWidths} wide>
      {(width) => (
        <PortextEditor
          aria-label={`Letter ${width}`}
          preset='full'
          features={{ outputView: true }}
          contentWidth={width}
          defaultValue={shortLetter}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const width of contentWidths) {
      const cell = cellOf(canvasElement, 'width', width)
      const editor = await editorIn(cell, `Letter ${width}`)
      const box = editor.getBoundingClientRect()
      const frameEl = frameOf(editor)
      expectInsideFrame(frameEl)
      const frame = frameEl.getBoundingClientRect()
      if (width === 'full') {
        // The frame's own edge is a border, so the box inside it is `clientWidth` wide.
        await expect(Math.round(box.width)).toBe(frameEl.clientWidth)
      } else {
        await expect(Math.round(box.width)).toBe(columnWidth[width])
        // Centered: the same room on both sides.
        await expect(Math.abs(box.left - frame.left - (frame.right - box.right))).toBeLessThan(2)
      }
    }
    // Source and Output fill the editor whatever the width, here under the narrowest column.
    const narrow = within(cellOf(canvasElement, 'width', 'narrow'))
    const narrowEditor = await narrow.findByRole('textbox', { name: 'Letter narrow' })
    const frame = frameOf(narrowEditor)
    // The drag handle stands in the column's own gutter, not at the frame's edge.
    await userEvent.hover(narrowEditor.querySelector('p')!)
    const handle = await waitFor(() => {
      const found = frame.querySelector<HTMLElement>('[data-portext-handle]')
      if (!found || getComputedStyle(found).visibility === 'hidden') throw new Error('No handle')
      return found
    })
    const column = narrowEditor.getBoundingClientRect()
    await expect(handle.getBoundingClientRect().left).toBeGreaterThanOrEqual(column.left)
    await expect(handle.getBoundingClientRect().right).toBeLessThanOrEqual(column.left + 32)
    await userEvent.click(narrow.getByRole('tab', { name: 'Source' }))
    const source = await waitFor(() => {
      const found = frame.querySelector<HTMLElement>('[data-portext="source"]')
      if (!found) throw new Error('The source view is not open')
      return found
    })
    await expect(Math.round(source.getBoundingClientRect().width)).toBe(frame.clientWidth)
    await userEvent.click(narrow.getByRole('tab', { name: 'Output' }))
    const output = await waitFor(() => {
      const found = frame.querySelector<HTMLElement>('[data-portext="output"]')
      if (!found) throw new Error('The output view is not open')
      return found
    })
    await expect(Math.round(output.getBoundingClientRect().width)).toBe(frame.clientWidth)
    // The Preview takes the same centered column as the writing area.
    await userEvent.click(narrow.getByRole('tab', { name: 'Preview' }))
    const paragraph = await waitFor(() => {
      // The Write panel stays mounted behind the preview: skip its text.
      const found = [...frame.querySelectorAll<HTMLElement>('[role="tabpanel"] p')].find(
        (item) => !item.closest('[contenteditable]') && item.checkVisibility()
      )
      if (!found) throw new Error('The preview is not open')
      return found
    })
    const text = paragraph.getBoundingClientRect()
    const edge = frame.getBoundingClientRect()
    await expect(text.width).toBeLessThanOrEqual(columnWidth.narrow)
    await expect(Math.abs(text.left - edge.left - (edge.right - text.right))).toBeLessThan(24)
  }
})

/** On a phone every width is the box: nothing is wider than the viewport and the text never scrolls sideways. */
export const ContentWidthsPhone = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Letter' contentWidth='narrow' defaultValue={letter} />

<PortextEditor aria-label='Letter' contentWidth='wide' defaultValue={letter} />

<PortextEditor aria-label='Letter' contentWidth='full' defaultValue={letter} />`
      }
    }
  },
  render: () => (
    <Axis axis='width' rows={contentWidths}>
      {(width) => (
        <PortextEditor
          aria-label={`Letter ${width}`}
          contentWidth={width}
          defaultValue={shortLetter}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const sizes = new Set<number>()
    for (const width of contentWidths) {
      const editor = await editorIn(cellOf(canvasElement, 'width', width), `Letter ${width}`)
      expectInsideFrame(frameOf(editor))
      // The story is phone wide: the row's label is above the editor, not beside it.
      await expect(frameOf(editor).getBoundingClientRect().width).toBeGreaterThanOrEqual(
        window.innerWidth - 16
      )
      await expect(editor.scrollWidth).toBeLessThanOrEqual(editor.clientWidth)
      const { right } = editor.getBoundingClientRect()
      await expect(right).toBeLessThanOrEqual(window.innerWidth)
      sizes.add(Math.round(editor.getBoundingClientRect().width))
    }
    // The box is narrower than 44rem, so the three widths come out the same.
    await expect(sizes.size).toBe(1)
  }
})

// ── Right to left ─────────────────────────────────────────────────────────────────────────────

/**
 * In a right to left page the writing area follows the reading direction: text starts at the right
 * edge, the edge of a quote or a callout and the indent of a list sit on the start side, a task
 * checkbox comes first, the toolbar starts at the right, and code stays left to right.
 */
export const RightToLeft = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<div dir='rtl'>
  <PortextEditor aria-label='Letter' preset='full' defaultValue={letter} />
</div>`
      }
    }
  },
  render: () => (
    <div dir='rtl'>
      <PortextEditor aria-label='Letter in Arabic' preset='full' defaultValue={arabicLetter} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Letter in Arabic')
    const q = (selector: string) => {
      const found = editor.querySelector<HTMLElement>(selector)
      if (!found) throw new Error(`No ${selector}`)
      return found
    }

    // Text starts at the right edge of its box.
    const range = document.createRange()
    range.selectNodeContents(q('p'))
    const text = range.getBoundingClientRect()
    const box = q('p').getBoundingClientRect()
    await expect(getComputedStyle(q('p')).direction).toBe('rtl')
    await expect(Math.abs(box.right - text.right)).toBeLessThan(1)
    await expect(text.left - box.left).toBeGreaterThan(1)

    // The edge of a quote and of a callout, and the indent of a list item, are on the right.
    await expect(getComputedStyle(q('blockquote')).borderRightWidth).toBe('3px')
    await expect(getComputedStyle(q('blockquote')).borderLeftWidth).toBe('0px')
    const callout = q('[data-node-view-root]:has([data-portext-chrome] [role="combobox"])')
    await expect(getComputedStyle(callout).borderRightWidth).toBe('3px')
    await expect(getComputedStyle(callout).borderLeftWidth).toBe('0px')
    const item = q('[data-list-item="bullet"]')
    await expect(Number.parseFloat(getComputedStyle(item).paddingRight)).toBeGreaterThan(0)
    await expect(getComputedStyle(item).paddingLeft).toBe('0px')

    // A task checkbox sits at the right end of its row, ahead of its text.
    const task = q('[data-list-item="task"]').getBoundingClientRect()
    await expect(
      task.right - q('input[type="checkbox"]').getBoundingClientRect().right
    ).toBeLessThan(task.width / 4)

    // The toolbar starts at the right: its first button is to the right of its last.
    const buttons = [...canvasElement.querySelectorAll<HTMLElement>('[role="toolbar"] button')].map(
      (button) => button.getBoundingClientRect()
    )
    await expect(buttons[0]!.right).toBeGreaterThan(buttons.at(-1)!.right)

    // Code is read left to right whatever the page does.
    await expect(getComputedStyle(q('.cm-content')).direction).toBe('ltr')
  }
})

// ── States ────────────────────────────────────────────────────────────────────────────────────

const states = ['placeholder', 'readOnly', 'disabled', 'invalid'] as const

/** Empty with a placeholder, read only (no toolbar), disabled, and invalid through a `Field`. */
export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Empty' placeholder='Write to Hogwarts…' />

<PortextEditor aria-label='Read only' readOnly defaultValue={letter} />

<PortextEditor aria-label='Disabled' disabled defaultValue={letter} />

<Field invalid>
  <FieldLabel>Letter</FieldLabel>
  <PortextEditor aria-label='Letter' defaultValue={letter} />
  <FieldError errors={[{ message: 'The owl cannot find that address.' }]} />
</Field>`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={states} wide>
      {(state) =>
        state === 'invalid' ? (
          <Field invalid>
            <FieldLabel>Letter to the Ministry</FieldLabel>
            <PortextEditor aria-label='Letter invalid' defaultValue={shortLetter} />
            <FieldDescription>Owls reply within two days.</FieldDescription>
            <FieldError errors={[{ message: 'The owl cannot find that address.' }]} />
          </Field>
        ) : (
          <PortextEditor
            aria-label={`Letter ${state}`}
            placeholder={state === 'placeholder' ? 'Write to Hogwarts…' : undefined}
            readOnly={state === 'readOnly'}
            disabled={state === 'disabled'}
            defaultValue={state === 'placeholder' ? emptyValue : shortLetter}
          />
        )
      }
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const cell = (state: string) => within(cellOf(canvasElement, 'state', state))

    // The placeholder is the empty block's `data-placeholder`, drawn by the stylesheet.
    const placeholder = await cell('placeholder').findByRole('textbox', {
      name: 'Letter placeholder'
    })
    const empty = placeholder.querySelector('[data-placeholder]')!
    await expect(getComputedStyle(empty, '::before').content).toBe('"Write to Hogwarts…"')

    // Read only: no toolbar, still a tab stop, not editable.
    const readOnly = await cell('readOnly').findByRole('textbox', { name: 'Letter readOnly' })
    await expect(readOnly).toHaveAttribute('aria-readonly', 'true')
    await expect(readOnly).toHaveAttribute('contenteditable', 'false')
    await expect(readOnly).toHaveAttribute('tabindex', '0')
    await expect(cell('readOnly').queryByRole('toolbar')).toBeNull()

    // Disabled: the disabled tokens, no tab stop, a disabled toolbar.
    const disabled = await cell('disabled').findByRole('textbox', { name: 'Letter disabled' })
    await expect(disabled).toHaveAttribute('aria-disabled', 'true')
    await expect(disabled).not.toHaveAttribute('tabindex')
    await expectDisabledLook(frameOf(disabled), { text: true, edge: true })
    // A toolbar button keeps its place in the arrow-key order, so it is `aria-disabled`, not `disabled`.
    await expect(cell('disabled').getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )

    // Invalid: the Field names the textbox, describes it, and marks it and the frame.
    const invalid = await cell('invalid').findByRole('textbox', {
      name: 'Letter to the Ministry'
    })
    await expect(invalid).toHaveAttribute('aria-invalid', 'true')
    await expect(frameOf(invalid)).toHaveAttribute('data-invalid')
    await expect(invalid).toHaveAccessibleDescription(/The owl cannot find that address\./)
    await expect(cell('invalid').getByRole('alert')).toHaveTextContent(
      'The owl cannot find that address.'
    )
    // The style picker is not the control of that Field: it is named by its own label and is not invalid.
    const picker = cell('invalid').getByRole('combobox', { name: 'Text style' })
    await expect(picker).not.toHaveAttribute('data-invalid')
    await expect(getComputedStyle(frameOf(invalid)).borderTopColor).not.toBe(
      getComputedStyle(frameOf(placeholder)).borderTopColor
    )
  }
})

// ── Keyboard ──────────────────────────────────────────────────────────────────────────────────

/** Mod-B bolds the selection, Tab indents a list item, Mod-K opens the link popover, Escape closes it. */
export const Keyboard = meta.story({
  render: () => <PortextEditor aria-label='Letter keyboard' defaultValue={keyboardLetter} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter keyboard')
    const [first] = listItems(editor)
    selectContents(editor, first!)
    // The toolbar follows the selection: the item the selection is in is a bullet.
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Bulleted list' })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
    )

    // Mod-B.
    await pressUntil(chord('b'), () => expect(editor.querySelector('strong')).not.toBeNull(), {
      when: () => editor.querySelector('strong') === null
    })
    await expect(editor.querySelector('strong')).toHaveTextContent('Robert Langdon')
    await expect(canvas.getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    // Tab in a list.
    const level = () => listItems(editor)[0]!.getAttribute('data-level')
    await expect(level()).toBe('1')
    await pressUntil('{Tab}', () => expect(level()).toBe('2'), { when: () => level() === '1' })
    await expect(editor).toHaveFocus()

    // Mod-K opens the link popover on the selection; Escape closes it and returns to the editor.
    await pressUntil(
      chord('k'),
      async () => expect(await screen.findByRole('dialog', { name: 'Edit link' })).toBeVisible(),
      { when: () => screen.queryByRole('dialog') === null }
    )
    await expect(screen.getByRole('textbox', { name: 'Link address' })).toBeVisible()
    await pressUntil('{Escape}', () => expect(screen.queryByRole('dialog')).toBeNull())
    await untilGone(() => screen.queryByRole('dialog'))
    await waitFor(() => expect(editor).toHaveFocus())
  }
})

// ── Open ──────────────────────────────────────────────────────────────────────────────────────

/** The link popover, open on a selection: the story the a11y gate reads the popup through. */
export const Open = meta.story({
  render: () => <PortextEditor aria-label='Letter link' defaultValue={shortLetter} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter link')
    selectContents(editor, editor.querySelector('p')!)
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Link' })).toBeEnabled())
    await userEvent.click(canvas.getByRole('button', { name: 'Link' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit link' })
    // The popup fades in: wait until it is opaque, which is when the gate reads it.
    await waitFor(() => expect(dialog).toBeVisible())
    await expect(within(dialog).getByRole('textbox', { name: 'Link address' })).toBeVisible()
    await expect(within(dialog).getByRole('button', { name: 'Apply' })).toBeVisible()
  }
})

// ── Focus handle ──────────────────────────────────────────────────────────────────────────────

function FocusFromOutside() {
  const editor = React.useRef<PortextEditorHandle>(null)
  return (
    <div {...stylex.props(styles.column)}>
      <PortextEditor ref={editor} aria-label='Letter reply' defaultValue={shortLetter} />
      <div {...stylex.props(styles.row)}>
        <Button variant='outline' size='small' onClick={() => editor.current?.focus()}>
          Focus the editor
        </Button>
      </div>
    </div>
  )
}

/**
 * `ref` gives a handle with `focus()`: a host that clears the editor after a send puts the cursor
 * back in it without reaching for the DOM.
 */
export const FocusHandle = meta.story({
  parameters: {
    docs: {
      source: {
        code: `const editor = React.useRef<PortextEditorHandle>(null)

<PortextEditor ref={editor} aria-label='Letter reply' />
<Button onClick={() => editor.current?.focus()}>Focus the editor</Button>`
      }
    }
  },
  render: () => <FocusFromOutside />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Letter reply')
    await expect(editor).not.toHaveFocus()
    await userEvent.click(canvas.getByRole('button', { name: 'Focus the editor' }))
    await waitFor(() => expect(editor).toHaveFocus())
  }
})

// ── Full page ─────────────────────────────────────────────────────────────────────────────────

/** Whether the point at the middle of the element reaches the element, not something over it. */
const onTop = (element: HTMLElement) => {
  const { x, y, width, height } = element.getBoundingClientRect()
  return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
}

const regionName = 'Full page writing'

/** The page is fixed under the frame, so the frame's box is the viewport's. */
const coversViewport = (frame: HTMLElement) => {
  const { x, y, width, height } = frame.getBoundingClientRect()
  return (
    x === 0 &&
    y === 0 &&
    Math.round(width) === document.documentElement.clientWidth &&
    Math.round(height) === document.documentElement.clientHeight
  )
}

function FullPageEditor({ onFullPageChange }: { onFullPageChange?: (open: boolean) => void }) {
  return (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={acceptanceLetter}
      onFullPageChange={onFullPageChange}
    />
  )
}

/**
 * The toolbar's last button makes the editor cover the page: a centered column of text under a top
 * toolbar that keeps its place, and the page behind it stops scrolling. The same button leaves.
 * The editor is restyled in place, so the text, the selection, and the undo history stay.
 */
export const FullPage = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />

// Controlled:
<PortextEditor
  aria-label='Chapter'
  preset='full'
  fullPage={open}
  onFullPageChange={setOpen}
/>`
      }
    }
  },
  render: () => <FullPageEditor />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    typeText(editor, '!')
    const text = editor.textContent
    // No width is the whole editor, inline and in full page alike.
    await expect(getComputedStyle(editor).maxWidth).toBe('none')
    await userEvent.click(canvas.getByRole('button', { name: 'Full page' }))
    const region = await screen.findByRole('region', { name: regionName })
    await waitFor(() => expect(coversViewport(region)).toBe(true))
    await expect(document.body.style.overflow).toBe('hidden')
    await expect(editor.isConnected).toBe(true)
    await expect(editor.textContent).toBe(text)
    await expect(getComputedStyle(editor).maxWidth).toBe('none')
    await userEvent.click(within(region).getByRole('button', { name: 'Exit full page' }))
    await untilGone(() => screen.queryByRole('region', { name: regionName }))
    await expect(document.body.style.overflow).not.toBe('hidden')
    await expect(editor.textContent).toBe(text)
  }
})

/**
 * The editor starts over the page; the toolbar's last button is the way out. On a phone the bar is
 * the inline toolbar's one row that scrolls sideways, and the end buttons stay in view.
 */
export const FullPageOpen = meta.story({
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultFullPage
      defaultValue={acceptanceLetter}
    />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const region = await screen.findByRole('region', { name: regionName })
    await waitFor(() => expect(coversViewport(region)).toBe(true))
    const exit = within(region).getByRole('button', { name: 'Exit full page' })
    await expect(exit).toBeVisible()
    await expect(editor.closest('[data-portext="editor"]')).toBe(region)
    expectInsideFrame(region)
    const bar = within(region).getByRole('toolbar', { name: 'Formatting' })
    await expect(getComputedStyle(bar).flexWrap).toBe('nowrap')
    expectToolbarReachable(region, bar)
    // One row of 28 px buttons with the toolbar's padding, not four.
    await expect(bar.getBoundingClientRect().height).toBeLessThan(48)
    // The exit and zen buttons are inside the viewport whatever the row has scrolled.
    const viewport = document.documentElement.clientWidth
    for (const name of ['Zen mode', 'Exit full page']) {
      const { left, right } = within(bar).getByRole('button', { name }).getBoundingClientRect()
      await expect(left).toBeGreaterThanOrEqual(0)
      await expect(right).toBeLessThanOrEqual(viewport)
    }
    await expect(within(bar).getByRole('button', { name: 'Exit full page' })).toBe(exit)
  }
})

const callerFrame = stylex.create({ rounded: { borderRadius: 12 } })

/** The caller's `style` is applied after the full page frame, which sets its own `borderRadius: 0`. */
export const FullPageCallerStyle = meta.story({
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultFullPage
      defaultValue={acceptanceLetter}
      style={callerFrame.rounded}
    />
  ),
  play: async ({ canvasElement }) => {
    await editorIn(canvasElement, 'Chapter')
    const region = await screen.findByRole('region', { name: regionName })
    await expect(getComputedStyle(region).borderRadius).toBe('12px')
  }
})

/** The boxes of `FullPageBarWidths`: a transform makes the fixed frame fill the box, not the window. */
const fullPageBox = stylex.create({
  box: (width: number) => ({
    height: 360,
    maxWidth: '100%',
    position: 'relative',
    transform: 'translateZ(0)',
    width
  })
})

const barWidths = ['660', '768', '820', '1024'] as const

/**
 * From 660 px the full page bar wraps and reserves room at both ends, so no toolbar button sits
 * under the zen and exit buttons at any width on the way up to a desktop. Each box stands for a
 * window of that width: the frame fills it, and the layout follows the frame.
 */
export const FullPageBarWidths = meta.story({
  globals: desktop,
  render: () => (
    <Axis axis='width' rows={barWidths} wide>
      {(width) => (
        <div {...stylex.props(fullPageBox.box(Number(width)))}>
          <PortextEditor
            aria-label={`Chapter ${width}`}
            preset='full'
            defaultFullPage
            // Four full page regions on one page each need a name of their own.
            labels={{ fullPageRegion: `Full page ${width}` }}
            defaultValue={shortLetter}
          />
        </div>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const width of barWidths) {
      const cell = within(cellOf(canvasElement, 'width', width))
      await cell.findByRole('textbox', { name: `Chapter ${width}` })
      const region = cell.getByRole('region', { name: `Full page ${width}` })
      expectInsideFrame(region)
      const bar = within(region).getByRole('toolbar', { name: 'Formatting' })
      const end = within(bar).getByRole('button', { name: 'Zen mode' }).closest('[role="group"]')!
      const reserved = end.getBoundingClientRect()
      const covered = [
        ...within(bar).getAllByRole('button'),
        ...within(bar).queryAllByRole('combobox')
      ]
        .filter((button) => !end.contains(button))
        .filter((button) => {
          const box = button.getBoundingClientRect()
          return (
            box.right > reserved.left &&
            box.left < reserved.right &&
            box.bottom > reserved.top &&
            box.top < reserved.bottom
          )
        })
        .map((button) => button.getAttribute('aria-label'))
      await expect(covered, `${width}: under the end buttons`).toEqual([])
    }
  }
})

/** On a desktop window the full page toolbar is one row, centered, with the exit button at the end of the bar. */
export const FullPageToolbarOneRow = meta.story({
  globals: desktop,
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultFullPage
      defaultValue={acceptanceLetter}
    />
  ),
  play: async ({ canvasElement }) => {
    await editorIn(canvasElement, 'Chapter')
    const region = await screen.findByRole('region', { name: regionName })
    await waitFor(() => expect(coversViewport(region)).toBe(true))
    expectInsideFrame(region)
    const bar = within(region).getByRole('toolbar', { name: 'Formatting' })
    const buttons = [
      ...within(bar).getAllByRole('button'),
      ...within(bar).queryAllByRole('combobox')
    ]
    const tops = new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top)))
    await expect([...tops]).toHaveLength(1)
    const exit = within(bar).getByRole('button', { name: 'Exit full page' })
    const edge = bar.getBoundingClientRect()
    // The exit button ends the bar, not the text column.
    await expect(edge.right - exit.getBoundingClientRect().right).toBeLessThan(24)
    // The rest is centered: the space before the first button equals the space after the last
    // one that is not the exit button.
    // The end group is the exit button and the zen button beside it.
    const zen = within(bar).getByRole('button', { name: 'Zen mode' })
    const rest = buttons
      .filter((button) => button !== exit && button !== zen)
      .map((b) => b.getBoundingClientRect())
    const before = Math.min(...rest.map((box) => box.left)) - edge.left
    const after = edge.right - Math.max(...rest.map((box) => box.right))
    await expect(Math.abs(before - after)).toBeLessThan(96)
  }
})

function ControlledFullPage({ onChange }: { onChange: (open: boolean) => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div {...stylex.props(styles.column)}>
      <PortextEditor
        aria-label='Chapter'
        preset='full'
        fullPage={open}
        onFullPageChange={(next) => {
          onChange(next)
          setOpen(next)
        }}
        defaultValue={shortLetter}
      />
      <Button variant='outline' size='small' onClick={() => setOpen(true)}>
        Write full page
      </Button>
    </div>
  )
}

const controlled = fn()

/** The parent can own `fullPage`: a button of its own opens it, and the editor reports each change. */
export const FullPageControlled = meta.story({
  parameters: {
    docs: {
      source: {
        code: `const [open, setOpen] = React.useState(false)

<PortextEditor
  aria-label='Chapter'
  preset='full'
  fullPage={open}
  onFullPageChange={setOpen}
  defaultValue={value}
/>
<Button onClick={() => setOpen(true)}>Write full page</Button>`
      }
    }
  },
  beforeEach: () => controlled.mockClear(),
  render: () => <ControlledFullPage onChange={controlled} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Write full page' }))
    const region = await screen.findByRole('region', { name: regionName })
    // The parent set it: the editor did not report that.
    await expect(controlled).not.toHaveBeenCalled()
    await userEvent.click(within(region).getByRole('button', { name: 'Exit full page' }))
    await waitFor(() => expect(controlled).toHaveBeenCalledWith(false))
    await untilGone(() => screen.queryByRole('region', { name: regionName }))
  }
})

/**
 * Escape leaves full page, but only when nothing else has just answered it: a menu closes first,
 * and so does the floating toolbar over a selection.
 */
export const FullPageKeyboard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => <FullPageEditor />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    editor.focus()
    await userEvent.click(canvas.getByRole('button', { name: 'Full page' }))
    await screen.findByRole('region', { name: regionName })
    await waitFor(() => expect(editor).toHaveFocus())

    // A context menu is open: Escape closes it and the page stays.
    const paragraph = editor.querySelector('p')!
    openContextMenu(paragraph)
    await screen.findByRole('menu', { name: 'Editor actions' })
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
    await expect(screen.getByRole('region', { name: regionName })).toBeVisible()

    // A selection shows the floating toolbar: the first Escape puts it away, the second leaves.
    await waitFor(() => expect(editor).toHaveFocus())
    selectContents(editor, editor.querySelector('strong')!)
    await screen.findByRole('toolbar', { name: 'Format selection' })
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('toolbar', { name: 'Format selection' }))
    await expect(screen.getByRole('region', { name: regionName })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('region', { name: regionName }))
    await expect(document.body.style.overflow).not.toBe('hidden')
  }
})

/** The text, the cursor, and the undo history are the same across the switch: typing, entering, and undoing takes the typing back. */
export const FullPageHistory = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => <FullPageEditor />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    editor.focus()
    window.getSelection()?.collapse(firstTextNode(editor.querySelector('p')!), 0)
    typeText(editor, 'Harry')
    await waitFor(() => expect(editor.querySelector('p')).toHaveTextContent(/^Harry/))
    await userEvent.click(canvas.getByRole('button', { name: 'Full page' }))
    await screen.findByRole('region', { name: regionName })
    await expect(editor.querySelector('p')).toHaveTextContent(/^Harry/)
    await userEvent.keyboard(chord('z'))
    await waitFor(() => expect(editor.querySelector('p')).not.toHaveTextContent(/^Harry/))
    await userEvent.keyboard(chord('{Shift>}z{/Shift}'))
    await waitFor(() => expect(editor.querySelector('p')).toHaveTextContent(/^Harry/))
    await userEvent.click(screen.getByRole('button', { name: 'Exit full page' }))
    await untilGone(() => screen.queryByRole('region', { name: regionName }))
  }
})

/** Menus and the floating toolbar are above the page: the point at the middle of each reaches it. */
export const FullPageMenus = meta.story({
  render: () => (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultFullPage
      defaultValue={acceptanceLetter}
    />
  ),
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    await screen.findByRole('region', { name: regionName })
    editor.focus()
    selectContents(editor, editor.querySelector('strong')!)
    const bar = await screen.findByRole('toolbar', { name: 'Format selection' })
    await waitFor(() => expect(bar).toBeVisible())
    await expect(onTop(bar)).toBe(true)
    openContextMenu(editor.querySelector('strong')!)
    const menu = await screen.findByRole('menu', { name: 'Editor actions' })
    await waitFor(() => expect(menu).toBeVisible())
    await expect(onTop(menu)).toBe(true)
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
  }
})

// ── Zen mode ──────────────────────────────────────────────────────────────────────────────────

const zenName = 'Zen writing'

function ZenEditor({
  onZenChange,
  ...props
}: Partial<PortextEditorProps> & { onZenChange?: (zen: boolean) => void }) {
  return (
    <PortextEditor
      aria-label='Chapter'
      preset='full'
      defaultValue={acceptanceLetter}
      onZenChange={onZenChange}
      {...props}
    />
  )
}

/** Whether the exit button is drawn: it is faded out until the pointer or the focus calls for it. */
const exitOpacity = (exit: HTMLElement) => Number.parseFloat(getComputedStyle(exit).opacity)

/**
 * The toolbar's Zen mode button covers the page like full page and hides every control: the tabs,
 * the toolbar, the footer, and the drag handle. The text, the floating toolbar over a selection,
 * and the slash menu stay. An exit button at the top end fades in near the top edge and on the
 * keyboard focus, and leaving puts the editor back inline with its text.
 */
export const Zen = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />

// Controlled:
<PortextEditor
  aria-label='Chapter'
  preset='full'
  zen={zen}
  onZenChange={setZen}
/>`
      }
    }
  },
  render: () => <ZenEditor />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    typeText(editor, '!')
    const text = editor.textContent
    await expect(canvas.getByRole('tab', { name: 'Write' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Zen mode' }))
    const region = await screen.findByRole('region', { name: zenName })
    await waitFor(() => expect(coversViewport(region)).toBe(true))
    await expect(document.body.style.overflow).toBe('hidden')
    await expect(editor.isConnected).toBe(true)
    await expect(editor.textContent).toBe(text)
    await expect(getComputedStyle(editor).maxWidth).toBe('none')

    // Every control is gone: the tabs, the toolbar, the footer, and the drag handle.
    await expect(within(region).queryByRole('tab')).toBeNull()
    await expect(within(region).queryByRole('toolbar', { name: 'Formatting' })).toBeNull()
    await expect(within(region).queryByText(/min read/)).toBeNull()
    editor.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    await expect(region.querySelector('[data-portext-handle]')).toBeNull()
    await expect(screen.queryByRole('button', { name: 'Zen mode' })).toBeNull()

    // The floating toolbar over a selection still works.
    editor.focus()
    selectContents(editor, editor.querySelector('strong')!)
    await screen.findByRole('toolbar', { name: 'Format selection' })
    await userEvent.click(screen.getByRole('button', { name: 'Italic' }))
    await waitFor(() => expect(editor.querySelector('strong em, em strong')).not.toBeNull())

    // So does the slash menu.
    placeCursor(editor, editor.querySelector('p')!, 1)
    typeText(editor, ' /')
    const list = await slashList()
    await waitFor(() => expect(list).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('listbox', { name: 'Blocks' }))
    await expect(screen.getByRole('region', { name: zenName })).toBeVisible()

    // The exit button leaves for the inline editor, with its toolbar, tabs, and the same text.
    await userEvent.click(within(region).getByRole('button', { name: 'Exit zen mode' }))
    await untilGone(() => screen.queryByRole('region', { name: zenName }))
    await expect(document.body.style.overflow).not.toBe('hidden')
    await expect(editor.isConnected).toBe(true)
    await expect(canvas.getByRole('toolbar', { name: 'Formatting' })).toBeVisible()
    await expect(canvas.getByRole('tab', { name: 'Write' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Zen mode' })).toBeVisible()
  }
})

/**
 * Zen starts open. The column follows `contentWidth` (the whole width by default, here the wide 64rem), the
 * exit button stays inside the viewport, and its fade is a transition that reduced motion drops.
 */
export const ZenOpen = meta.story({
  globals: desktop,
  render: () => <ZenEditor defaultZen contentWidth='wide' />,
  play: async ({ canvasElement }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const region = await screen.findByRole('region', { name: zenName })
    await waitFor(() => expect(coversViewport(region)).toBe(true))
    await expect(getComputedStyle(editor).maxWidth).toBe('1024px')
    const exit = within(region).getByRole('button', { name: 'Exit zen mode' })
    const box = exit.getBoundingClientRect()
    await expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth)
    await expect(box.top).toBeGreaterThanOrEqual(0)
    // Where there is no hover to find the button with it is always drawn; otherwise it is faded out.
    const hoverless = matchMedia('(hover: none)').matches
    await expect(exitOpacity(exit)).toBe(hoverless ? 1 : 0)
    // A pointer near the top edge brings it up, and a pointer lower down puts it away.
    const move = (clientY: number) =>
      region.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientY }))
    move(20)
    await waitFor(() => expect(exitOpacity(exit)).toBe(1))
    move(400)
    await waitFor(() => expect(exitOpacity(exit)).toBe(hoverless ? 1 : 0))
    // The fade is a transition of opacity, and reduced motion sets it to zero seconds.
    const reduced = mediaRules(exit, 'prefers-reduced-motion').map((rule) => rule.style.cssText)
    await expect(reduced.join(' ')).toContain('transition-duration: 0s')
    await expect(getComputedStyle(exit).transitionProperty).toContain('opacity')
  }
})

/**
 * Tab from the text reaches the exit button and shows it. `Escape` closes a menu first and then
 * leaves; it returns to inline, or to full page when zen was entered from there. The undo history
 * is the same across the switches.
 */
export const ZenKeyboard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />`
      }
    }
  },
  render: () => <ZenEditor />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    editor.focus()
    window.getSelection()?.collapse(firstTextNode(editor.querySelector('p')!), 0)
    typeText(editor, 'Harry')
    await waitFor(() => expect(editor.querySelector('p')).toHaveTextContent(/^Harry/))

    await userEvent.click(canvas.getByRole('button', { name: 'Zen mode' }))
    const region = await screen.findByRole('region', { name: zenName })
    await waitFor(() => expect(editor).toHaveFocus())
    // The typing and the history came through the switch.
    await userEvent.keyboard(chord('z'))
    await waitFor(() => expect(editor.querySelector('p')).not.toHaveTextContent(/^Harry/))
    await userEvent.keyboard(chord('{Shift>}z{/Shift}'))
    await waitFor(() => expect(editor.querySelector('p')).toHaveTextContent(/^Harry/))

    // The exit button is the next tab stop after the text and shows itself for the keyboard. (The
    // user-event Tab also lands on the links inside the text, which a browser's Tab never does, so
    // the order is read from the page and the focus is placed on the button.)
    const exit = within(region).getByRole('button', { name: 'Exit zen mode' })
    const stops = [...region.querySelectorAll<HTMLElement>('button, [tabindex]')].filter(
      (item) =>
        item.tabIndex >= 0 && item.checkVisibility() && (item === editor || !editor.contains(item))
    )
    await expect(stops[stops.indexOf(exit) - 1]).toBe(editor)
    await expect(stops.at(-1)).toBe(exit)
    exit.focus()
    await expect(exit).toHaveFocus()
    await waitFor(() => expect(exitOpacity(exit)).toBe(1))

    // A context menu answers Escape first; the next one leaves zen for the inline editor.
    editor.focus()
    openContextMenu(editor.querySelector('p')!)
    await screen.findByRole('menu', { name: 'Editor actions' })
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('menu', { name: 'Editor actions' }))
    await expect(screen.getByRole('region', { name: zenName })).toBeVisible()
    await waitFor(() => expect(editor).toHaveFocus())
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('region', { name: zenName }))
    await expect(editor.querySelector('p')).toHaveTextContent(/^Harry/)
    await expect(document.body.style.overflow).not.toBe('hidden')

    // From full page, zen leaves for full page and a second Escape leaves that.
    await userEvent.click(canvas.getByRole('button', { name: 'Full page' }))
    await screen.findByRole('region', { name: regionName })
    await userEvent.click(screen.getByRole('button', { name: 'Zen mode' }))
    await screen.findByRole('region', { name: zenName })
    await expect(screen.queryByRole('region', { name: regionName })).toBeNull()
    await waitFor(() => expect(editor).toHaveFocus())
    await userEvent.keyboard('{Escape}')
    await screen.findByRole('region', { name: regionName })
    await expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await untilGone(() => screen.queryByRole('region', { name: regionName }))
  }
})

function ControlledZen({ onChange }: { onChange: (zen: boolean) => void }) {
  const [zen, setZen] = React.useState(false)
  return (
    <div {...stylex.props(styles.column)}>
      <ZenEditor
        zen={zen}
        onZenChange={(next) => {
          onChange(next)
          setZen(next)
        }}
        defaultValue={shortLetter}
      />
      <Button variant='outline' size='small' onClick={() => setZen(true)}>
        Write in zen
      </Button>
    </div>
  )
}

const zenChanged = fn()

/** The parent can own `zen`: a button of its own enters it, and the editor reports each change it makes. */
export const ZenControlled = meta.story({
  parameters: {
    docs: {
      source: {
        code: `const [zen, setZen] = React.useState(false)

<PortextEditor
  aria-label='Chapter'
  preset='full'
  zen={zen}
  onZenChange={setZen}
  defaultValue={value}
/>
<Button onClick={() => setZen(true)}>Write in zen</Button>`
      }
    }
  },
  beforeEach: () => zenChanged.mockClear(),
  render: () => <ControlledZen onChange={zenChanged} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Write in zen' }))
    const region = await screen.findByRole('region', { name: zenName })
    // The parent set it: the editor did not report that.
    await expect(zenChanged).not.toHaveBeenCalled()
    await userEvent.click(within(region).getByRole('button', { name: 'Exit zen mode' }))
    await waitFor(() => expect(zenChanged).toHaveBeenCalledWith(false))
    await untilGone(() => screen.queryByRole('region', { name: zenName }))
  }
})

/** A read only editor has no toolbar, so zen only starts from the host, and still has its exit button. */
export const ZenReadOnly = meta.story({
  render: () => <ZenEditor readOnly defaultZen />,
  play: async ({ canvasElement }) => {
    await editorIn(canvasElement, 'Chapter')
    const region = await screen.findByRole('region', { name: zenName })
    await expect(within(region).getByRole('button', { name: 'Exit zen mode' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(within(region).getByRole('button', { name: 'Exit zen mode' }))
    await untilGone(() => screen.queryByRole('region', { name: zenName }))
  }
})

/** The key caps the Zen mode button's tooltip shows for `Mod-Shift-Enter` on this platform. */
const zenCaps = mod === 'Meta' ? ['⌘', '⇧', 'Enter'] : ['Ctrl', 'Shift', 'Enter']

/** The key caps of the tooltip the Zen mode button opens. */
async function zenTipCaps(canvas: ReturnType<typeof within>) {
  const button = canvas.getByRole('button', { name: 'Zen mode' })
  await expect(button).toHaveAttribute(
    'aria-keyshortcuts',
    mod === 'Meta' ? 'Meta+Shift+Enter' : 'Control+Shift+Enter'
  )
  await userEvent.hover(button)
  const label = await screen.findByText('Zen mode')
  await waitFor(() => expect(label).toBeVisible())
  const caps = [...label.querySelectorAll('kbd kbd')].map((cap) => cap.textContent)
  await userEvent.unhover(button)
  await untilGone(() => screen.queryByText('Zen mode'))
  return caps
}

/**
 * The default key, Mod+Shift+Enter, enters and leaves zen mode from the text and from inside a code
 * block, whose CodeMirror editor keeps its own keys. No browser binds the chord in the page, it
 * avoids Ctrl+Alt (AltGr on many layouts), and the toolbar button's tooltip shows it.
 */
export const ZenShortcut = meta.story({
  render: () => <ZenEditor tooltipDelay={0} defaultValue={[...acceptanceLetter, cryptex]} />,
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' defaultValue={value} />

// A different key, or none:
<PortextEditor aria-label='Chapter' preset='full' zenShortcut='Mod-Shift-j' />
<PortextEditor aria-label='Chapter' preset='full' zenShortcut={false} />`
      }
    }
  },
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    await expect(await zenTipCaps(canvas)).toEqual(zenCaps)

    // From the text.
    editor.focus()
    await userEvent.keyboard(chord('{Shift>}{Enter}{/Shift}'))
    await screen.findByRole('region', { name: zenName })
    await userEvent.keyboard(chord('{Shift>}{Enter}{/Shift}'))
    await untilGone(() => screen.queryByRole('region', { name: zenName }))

    // From a code block.
    const code = EditorView.findFromDOM(canvasElement.querySelector<HTMLElement>('.cm-editor')!)!
    code.focus()
    await expect(code.contentDOM).toHaveFocus()
    await userEvent.keyboard(chord('{Shift>}{Enter}{/Shift}'))
    await screen.findByRole('region', { name: zenName })
    await expect(code.state.doc.toString()).toContain('const cryptex')
    await userEvent.keyboard(chord('{Shift>}{Enter}{/Shift}'))
    await untilGone(() => screen.queryByRole('region', { name: zenName }))

    // The plain chords stay with their own meaning: nothing enters zen.
    editor.focus()
    await userEvent.keyboard(chord('{Enter}'))
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}')
    await expect(screen.queryByRole('region', { name: zenName })).toBeNull()
  }
})

/** `zenShortcut` takes any key in ProseMirror's notation; the default no longer does anything, and the tooltip follows. */
export const ZenShortcutCustom = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' zenShortcut='Mod-Shift-j' defaultValue={value} />`
      }
    }
  },
  render: () => <ZenEditor zenShortcut='Mod-Shift-j' tooltipDelay={0} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const button = canvas.getByRole('button', { name: 'Zen mode' })
    await userEvent.hover(button)
    const label = await screen.findByText('Zen mode')
    await waitFor(() => expect(label).toBeVisible())
    const caps = [...label.querySelectorAll('kbd kbd')].map((cap) => cap.textContent)
    await expect(caps).toEqual([...zenCaps.slice(0, 2), 'J'])
    await userEvent.unhover(button)

    editor.focus()
    await userEvent.keyboard(chord('{Shift>}{Enter}{/Shift}'))
    await expect(screen.queryByRole('region', { name: zenName })).toBeNull()
    await userEvent.keyboard(chord('{Shift>}j{/Shift}'))
    await screen.findByRole('region', { name: zenName })
    await userEvent.keyboard(chord('{Shift>}j{/Shift}'))
    await untilGone(() => screen.queryByRole('region', { name: zenName }))
  }
})

/** `zenShortcut={false}` turns the key off: it does nothing and the tooltip shows no caps. */
export const ZenShortcutOff = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' preset='full' zenShortcut={false} defaultValue={value} />`
      }
    }
  },
  render: () => <ZenEditor zenShortcut={false} tooltipDelay={0} />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Chapter')
    const button = canvas.getByRole('button', { name: 'Zen mode' })
    await expect(button).not.toHaveAttribute('aria-keyshortcuts')
    await userEvent.hover(button)
    const label = await screen.findByText('Zen mode')
    await waitFor(() => expect(label).toBeVisible())
    await expect(label.querySelector('kbd')).toBeNull()
    await userEvent.unhover(button)

    editor.focus()
    await userEvent.keyboard(chord('{Shift>}{Enter}{/Shift}'))
    await expect(screen.queryByRole('region', { name: zenName })).toBeNull()
  }
})

// ── Controlled ────────────────────────────────────────────────────────────────────────────────

function ControlledLetter() {
  const [value, setValue] = React.useState<PortextValue>(shortLetter)
  const [changes, setChanges] = React.useState(0)
  return (
    <div {...stylex.props(styles.column)}>
      <PortextEditor
        aria-label='Controlled letter'
        value={value}
        onChange={(next) => {
          setValue(next)
          setChanges((count) => count + 1)
        }}
      />
      <div {...stylex.props(styles.row)}>
        <Button variant='outline' size='small' onClick={() => setValue(secondLetter)}>
          Replace with the second letter
        </Button>
        <output {...stylex.props(styles.output)}>
          {value.length} block(s), {changes} change(s)
        </output>
      </div>
    </div>
  )
}

/**
 * The parent owns the value. What the editor emits comes straight back as `value` and is ignored,
 * so typing never moves the cursor; a value the editor did not emit replaces the document.
 */
export const Controlled = meta.story({
  parameters: {
    docs: {
      source: {
        code: `const [value, setValue] = useState(letter)

<PortextEditor aria-label='Letter' value={value} onChange={setValue} />
<Button onClick={() => setValue(secondLetter)}>Replace with the second letter</Button>`
      }
    }
  },
  render: () => <ControlledLetter />,
  play: async ({ canvasElement, canvas }) => {
    const editor = await editorIn(canvasElement, 'Controlled letter')
    editor.focus()
    // The cursor goes after "The", then two edits: if each one moved it, the letters would come
    // out in the wrong order.
    window.getSelection()?.collapse(firstTextNode(editor.querySelector('p')!), 3)
    document.execCommand('insertText', false, 'X')
    await waitFor(() =>
      expect(canvasElement.querySelector('output')!).toHaveTextContent('1 change(s)')
    )
    document.execCommand('insertText', false, 'Y')
    await waitFor(() =>
      expect(canvasElement.querySelector('output')!).toHaveTextContent('2 change(s)')
    )
    await expect(editor.querySelector('p')).toHaveTextContent(/^TheXY Louvre, midnight\./)

    // A value the parent sets replaces the document.
    await userEvent.click(canvas.getByRole('button', { name: 'Replace with the second letter' }))
    await waitFor(() =>
      expect(editor.querySelector('h2')).toHaveTextContent('Message from the Priory')
    )
    await expect(canvasElement.querySelector('output')!).toHaveTextContent('2 block(s)')
  }
})

// ── Views ─────────────────────────────────────────────────────────────────────────────────────

/** The text of the source view of the editor named `name`: the CodeMirror document. */
const sourceOf = (root: HTMLElement, name: string) => {
  const content = within(root).getByRole('textbox', { name })
  return { content, view: EditorView.findFromDOM(content.closest<HTMLElement>('.cm-editor')!)! }
}

/** Types `text` at the end of the CodeMirror document, as the keyboard would. */
function typeAtEnd(view: EditorView, text: string) {
  view.focus()
  view.dispatch({ selection: { anchor: view.state.doc.length } })
  document.execCommand('insertText', false, text)
}

/**
 * The same content in three views. `minimal` has Write and Preview tabs and a button that swaps
 * the writing area for the markdown; `full` has a Write, Preview, and Source tab. An edit made in
 * the source reaches the rich text when you come back, and the paragraphs it left alone are the
 * same blocks as before.
 */
export const Views = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor aria-label='Chapter' defaultValue={chapter} />

<PortextEditor aria-label='Chapter' preset='full' defaultValue={chapter} />

<PortextEditor aria-label='Chapter' defaultView='source' defaultValue={chapter} />`
      }
    }
  },
  render: () => (
    <Axis axis='preset' rows={viewPresets} wide>
      {(preset) => (
        <PortextEditor
          aria-label={`Chapter ${preset}`}
          preset={preset}
          defaultValue={priorySource}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const minimal = within(cellOf(canvasElement, 'preset', 'minimal'))
    const full = within(cellOf(canvasElement, 'preset', 'full'))

    // Minimal: the rich text, then the preview, then the markdown text.
    expectInsideFrame(frameOf(await minimal.findByRole('textbox', { name: 'Chapter minimal' })))
    await expect(minimal.queryByRole('tab', { name: 'Source' })).toBeNull()
    await userEvent.click(minimal.getByRole('tab', { name: 'Preview' }))
    const panel = await minimal.findByRole('tabpanel', { name: 'Preview' })
    await expect(within(panel).getByRole('heading', { level: 2 })).toHaveTextContent(
      'The Priory of Sion'
    )
    await expect(within(panel).getAllByRole('listitem')).toHaveLength(2)
    await userEvent.click(minimal.getByRole('tab', { name: 'Write' }))

    await userEvent.click(minimal.getByRole('button', { name: 'Switch to plain text editing' }))
    const { content, view } = await waitFor(() =>
      sourceOf(cellOf(canvasElement, 'preset', 'minimal'), 'Chapter minimal')
    )
    await expect(view.state.doc.toString()).toBe(
      '## The Priory of Sion\n\n**Sophie Neveu** followed the cryptex to the Temple Church.\n\n- Robert Langdon\n- Sophie Neveu'
    )
    await expect(content).toHaveAccessibleName('Chapter minimal')
    typeAtEnd(view, '\n\nThe Teacher waits in the Temple.')
    await userEvent.click(minimal.getByRole('button', { name: 'Switch to rich text editing' }))

    // Back in the rich text: the new paragraph is there, and the heading is still a heading.
    const rich = await minimal.findByRole('textbox', { name: 'Chapter minimal' })
    await waitFor(() => expect(rich).toHaveTextContent('The Teacher waits in the Temple.'))
    await expect(rich.querySelector('h2')).toHaveTextContent('The Priory of Sion')
    await expect(listItems(rich)).toHaveLength(2)
    await waitFor(() => expect(rich).toHaveFocus())

    // Full: the tabs are the views.
    expectInsideFrame(frameOf(await full.findByRole('textbox', { name: 'Chapter full' })))
    await userEvent.click(full.getByRole('tab', { name: 'Source' }))
    const fullSource = await waitFor(() =>
      sourceOf(cellOf(canvasElement, 'preset', 'full'), 'Chapter full')
    )
    await expect(fullSource.view.state.doc.toString()).toContain('## The Priory of Sion')
    await expect(full.queryByRole('button', { name: /plain text editing/ })).toBeNull()
    await userEvent.click(full.getByRole('tab', { name: 'Preview' }))
    await expect(await full.findByRole('tabpanel', { name: 'Preview' })).toHaveTextContent(
      'The Priory of Sion'
    )
  }
})

/** The source view on content markdown cannot hold in full: a notice says what is left out. */
export const Source = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PortextEditor
  aria-label='Chapter'
  defaultView='source'
  defaultValue={centeredChapter}
  onDegradation={(found) => console.log(found.map(({ type }) => type))}
/>`
      }
    }
  },
  render: () => (
    <PortextEditor aria-label='Chapter source' defaultView='source' defaultValue={alignedValue} />
  ),
  play: async ({ canvasElement, canvas }) => {
    await canvas.findByRole('textbox', { name: 'Chapter source' })
    // The notice is a live region; the editor's own announcements are empty ones.
    const notice = await canvas.findByText(
      'Markdown cannot hold text alignment, so it is left out of this text.'
    )
    await expect(notice.closest('[role="status"]')).not.toBeNull()
    const { view } = sourceOf(canvasElement, 'Chapter source')
    await expect(view.state.doc.toString()).toBe(
      'The Louvre, midnight.\n\nRobert Langdon found the curator on the floor of the Grand Gallery.'
    )
    // The source is a textbox named as the editor is, and the frame is not read-only.
    await expect(canvas.getByRole('textbox', { name: 'Chapter source' })).toHaveAttribute(
      'aria-multiline',
      'true'
    )
  }
})

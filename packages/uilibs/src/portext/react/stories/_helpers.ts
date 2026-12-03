import { expect, screen, waitFor, within } from 'storybook/test'

// Play helpers the stories of the editor share.

/** The key `Mod` is on this platform, as user-event names it. */
export const mod = /Mac|iP(hone|[oa]d)/.test(navigator.platform) ? 'Meta' : 'Control'

/** A chord with `Mod`, as `userEvent.keyboard` spells it. */
export const chord = (key: string) => `{${mod}>}${key}{/${mod}}`

/** Alt and Shift held over an arrow: the keys that move a block. */
export const moveKey = (arrow: 'ArrowUp' | 'ArrowDown') => `{Alt>}{Shift>}{${arrow}}{/Shift}{/Alt}`

export const editorIn = (root: HTMLElement, name: string) =>
  within(root).findByRole('textbox', { name })

/** The frame around the writing area. */
export const frameOf = (editor: HTMLElement) =>
  editor.closest<HTMLElement>('[data-portext="editor"]')!

/**
 * Types `text` at the cursor the way the browser's own input does, so ProseMirror reads it as it
 * reads the keyboard. The editor is focused first.
 */
export function typeText(editor: HTMLElement, text: string) {
  editor.focus()
  document.execCommand('insertText', false, text)
}

/** Puts the cursor at `offset` in the first text node under `element`. */
export function placeCursor(editor: HTMLElement, element: Element, offset: number) {
  editor.focus()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()
  if (!(node instanceof Text)) throw new Error('No text in the element')
  window.getSelection()?.collapse(node, offset)
}

/** The text of each top-level block of the writing area, in order. */
export const blockTexts = (editor: HTMLElement) =>
  [...editor.children]
    .filter((child) => !child.classList.contains('ProseMirror-gapcursor'))
    .map((child) => child.textContent ?? '')

/** The slash menu's list of blocks, once it has opened. */
export const slashList = () => screen.findByRole('listbox', { name: 'Blocks' })

/** The names of the options in the open slash menu. */
export const slashOptions = () =>
  screen.queryAllByRole('option').map((option) => option.textContent ?? '')

/** The highlighted option's name, read from `aria-activedescendant` of the editor. */
export async function expectActiveOption(editor: HTMLElement, name: string | RegExp) {
  await waitFor(async () => {
    const id = editor.getAttribute('aria-activedescendant')
    await expect(id).not.toBeNull()
    const option = document.getElementById(id!)
    await expect(option).not.toBeNull()
    await expect(option).toHaveRole('option')
    await expect(option).toHaveTextContent(name)
    await expect(option).toHaveAttribute('data-highlighted')
  })
}

/** Selects everything in `element` (a span of the writing area) with the editor focused. */
export function selectContents(editor: HTMLElement, element: Element) {
  editor.focus()
  const range = document.createRange()
  range.selectNodeContents(element)
  const selection = window.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
}

/** Puts the cursor in an empty block, which holds no text node to place it in. */
export function placeCursorInEmpty(editor: HTMLElement, element: Element) {
  editor.focus()
  window.getSelection()?.collapse(element, 0)
}

/**
 * Opens the context menu on `element` the way a right click inside a selection does: the browser
 * fires `contextmenu` and leaves the selection alone, which a simulated press would not.
 */
export function openContextMenu(element: Element) {
  const { left, top } = element.getBoundingClientRect()
  element.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: left + 4,
      clientY: top + 4
    })
  )
}

/**
 * What the three search headers (the slash menu, the mention menu, and the language picker) share
 * at the editor's `medium` size: a 36 px control row, 14 px type, a 16 px glyph 20 px in from the
 * popup's edge, and a 1 px divider under it.
 */
export const mediumSearchHeader = {
  height: 36,
  fontSize: 14,
  glyph: 16,
  inset: 20,
  divider: 1
}

/**
 * The header's measures, in the same shape as `mediumSearchHeader`. Layout sizes, not client
 * rects: a popup that is still scaling in would skew a rect. The glyph is the row's first child, so
 * the row's own inline padding is its inset.
 */
export function searchHeaderOf(row: HTMLElement) {
  const divider = row.nextElementSibling
  const text = row.querySelector('input') ?? row
  return {
    height: row.offsetHeight,
    fontSize: Number.parseFloat(getComputedStyle(text).fontSize),
    glyph: row.querySelector('svg')!.width.baseVal.value,
    inset: Number.parseFloat(getComputedStyle(row).paddingInlineStart),
    divider:
      divider instanceof HTMLElement && divider.getAttribute('role') === 'separator'
        ? divider.offsetHeight
        : 0
  }
}

const clipsInline = (overflow: string) => overflow !== 'visible'

/** The visible parts of `frame` that cross its inline edges and no ancestor below the frame clips. */
export function partsOutsideFrame(frame: HTMLElement) {
  const edge = frame.getBoundingClientRect()
  const found: string[] = []
  for (const element of frame.querySelectorAll<HTMLElement>('*')) {
    const box = element.getBoundingClientRect()
    // A hidden control (a 1 px input, a `display: none` view) paints nothing.
    if (box.width < 2 || box.height < 2 || !element.checkVisibility()) continue
    let clipped = false
    for (let up = element.parentElement; up && up !== frame; up = up.parentElement) {
      if (clipsInline(getComputedStyle(up).overflowX)) {
        clipped = true
        break
      }
    }
    if (clipped) continue
    if (box.right > edge.right + 1 || box.left < edge.left - 1) {
      const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 24)
      found.push(
        `<${element.localName}${name ? ` "${name}"` : ''}> ${Math.round(box.left)}..${Math.round(box.right)} outside the frame ${Math.round(edge.left)}..${Math.round(edge.right)}`
      )
    }
  }
  return found
}

/**
 * Fails when a part of the editor is drawn past the frame's inline edges. A part inside a box that
 * scrolls or clips (the toolbar row, the writing surface) is that box's to contain, and the box is
 * checked itself. The page-width gate cannot see this: the frame does not clip, so a button that
 * leaves it still ends inside a wide window.
 */
export function expectInsideFrame(frame: HTMLElement) {
  const outside = partsOutsideFrame(frame)
  if (outside.length > 0) {
    throw new Error(
      `${outside.length} part(s) leave the editor frame:\n${outside.slice(0, 5).join('\n')}`
    )
  }
}

/**
 * Checks a toolbar whose row scrolls sideways, which `expectInsideFrame` leaves to the row itself:
 * the sticky end group (when there is one) lies inside the frame's padding box, and with the row
 * scrolled to its end the last button is whole and clear, `room` px from the row's edge when
 * nothing follows it, or clear of the end group when something does.
 */
export function expectToolbarReachable(frame: HTMLElement, toolbar: HTMLElement, room = 12) {
  const edge = frame.getBoundingClientRect()
  const border = Number.parseFloat(getComputedStyle(frame).borderRightWidth) || 0
  const last = toolbar.lastElementChild
  const end = last && getComputedStyle(last).position === 'sticky' ? last : null
  const problems: string[] = []
  if (end) {
    const box = end.getBoundingClientRect()
    if (box.right > edge.right - border + 0.5) {
      problems.push(
        `the end group ends at ${Math.round(box.right)}, past the frame's padding box at ${Math.round(edge.right - border)}`
      )
    }
  }
  toolbar.scrollTo({ left: toolbar.scrollWidth })
  const buttons = [...toolbar.querySelectorAll<HTMLElement>('button, [role="combobox"]')].filter(
    (button) => !end?.contains(button) && button.checkVisibility()
  )
  const final = buttons.at(-1)
  if (final) {
    const box = final.getBoundingClientRect()
    const limit = end
      ? end.getBoundingClientRect().left
      : toolbar.getBoundingClientRect().right - room
    if (box.right > limit + 0.5) {
      problems.push(
        `the last button ends at ${Math.round(box.right)} when scrolled to the end, past ${Math.round(limit)}`
      )
    }
  }
  toolbar.scrollTo({ left: 0 })
  if (problems.length > 0) throw new Error(problems.join('\n'))
}

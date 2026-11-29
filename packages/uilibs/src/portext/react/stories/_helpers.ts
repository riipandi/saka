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

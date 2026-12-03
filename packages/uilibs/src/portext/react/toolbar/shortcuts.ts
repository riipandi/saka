// The keys a toolbar button advertises. The binding itself is core's (`core/keymap.ts`); this only
// spells it for the platform: `Mod` is Command on a Mac and Control elsewhere, as in ProseMirror.

export type Shortcut = readonly string[]

const isMac = () =>
  typeof navigator !== 'undefined' && /Mac|iP(hone|[oa]d)/.test(navigator.platform)

const symbols: Record<string, { mac: string; other: string }> = {
  Mod: { mac: '⌘', other: 'Ctrl' },
  Meta: { mac: '⌘', other: 'Win' },
  Ctrl: { mac: '⌃', other: 'Ctrl' },
  Shift: { mac: '⇧', other: 'Shift' },
  Alt: { mac: '⌥', other: 'Alt' }
}

/** The key caps of a shortcut, such as `['Mod', 'B']` as `⌘` `B` on a Mac and `Ctrl` `B` elsewhere. */
export const keyCaps = (shortcut: Shortcut) =>
  shortcut.map((key) => (symbols[key] ? symbols[key][isMac() ? 'mac' : 'other'] : key))

/** The same as an `aria-keyshortcuts` value: `Meta+B` or `Control+B`. */
export const ariaKeyShortcuts = (shortcut: Shortcut) =>
  shortcut
    .map((key) => {
      if (key === 'Mod') return isMac() ? 'Meta' : 'Control'
      return key === 'Ctrl' ? 'Control' : key
    })
    .join('+')

const modifierNames: Record<string, string> = {
  mod: 'Mod',
  cmd: 'Meta',
  meta: 'Meta',
  m: 'Meta',
  ctrl: 'Ctrl',
  control: 'Ctrl',
  c: 'Ctrl',
  alt: 'Alt',
  a: 'Alt',
  shift: 'Shift',
  s: 'Shift'
}

/**
 * A key in ProseMirror's notation (`Mod-Shift-Enter`) as the parts a tooltip draws. The modifiers
 * come first, in the order the toolbar uses, and a letter is shown in capitals.
 */
export function shortcutOf(name: string): Shortcut {
  const parts = name.split(/-(?!$)/)
  const key = parts.pop() ?? ''
  const held = new Set(parts.map((part) => modifierNames[part.toLowerCase()] ?? part))
  const order = ['Mod', 'Ctrl', 'Alt', 'Shift', 'Meta'].filter((part) => held.has(part))
  return [...order, key.length === 1 ? key.toUpperCase() : key === ' ' ? 'Space' : key]
}

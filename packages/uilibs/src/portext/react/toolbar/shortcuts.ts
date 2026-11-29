// The keys a toolbar button advertises. The binding itself is core's (`core/keymap.ts`); this only
// spells it for the platform: `Mod` is Command on a Mac and Control elsewhere, as in ProseMirror.

export type Shortcut = readonly string[]

const isMac = () =>
  typeof navigator !== 'undefined' && /Mac|iP(hone|[oa]d)/.test(navigator.platform)

const symbols: Record<string, { mac: string; other: string }> = {
  Mod: { mac: '⌘', other: 'Ctrl' },
  Shift: { mac: '⇧', other: 'Shift' },
  Alt: { mac: '⌥', other: 'Alt' }
}

/** The key caps of a shortcut, such as `['Mod', 'B']` as `⌘` `B` on a Mac and `Ctrl` `B` elsewhere. */
export const keyCaps = (shortcut: Shortcut) =>
  shortcut.map((key) => (symbols[key] ? symbols[key][isMac() ? 'mac' : 'other'] : key))

/** The same as an `aria-keyshortcuts` value: `Meta+B` or `Control+B`. */
export const ariaKeyShortcuts = (shortcut: Shortcut) =>
  shortcut.map((key) => (key === 'Mod' ? (isMac() ? 'Meta' : 'Control') : key)).join('+')

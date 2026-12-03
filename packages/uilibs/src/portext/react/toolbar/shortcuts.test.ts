import { describe, expect, it } from 'vitest'
import { shortcutOf } from './shortcuts'

describe('shortcutOf', () => {
  it('spells a ProseMirror key as the parts a tooltip draws', () => {
    expect(shortcutOf('Mod-Shift-Enter')).toEqual(['Mod', 'Shift', 'Enter'])
    expect(shortcutOf('Shift-Mod-z')).toEqual(['Mod', 'Shift', 'Z'])
    expect(shortcutOf('Ctrl-Alt-j')).toEqual(['Ctrl', 'Alt', 'J'])
    expect(shortcutOf('Cmd-Space')).toEqual(['Meta', 'Space'])
  })

  it('keeps a trailing minus as the key', () => {
    expect(shortcutOf('Mod--')).toEqual(['Mod', '-'])
  })
})

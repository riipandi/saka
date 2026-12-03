import { describe, expect, it } from 'vitest'
import { canonicalLanguage, findLanguage, languageId, listLanguages } from '../languages'

describe('canonicalLanguage', () => {
  it.each([
    // The name lowercased, and the aliases of `@codemirror/language-data` that point to it.
    ['JavaScript', 'javascript'],
    ['javascript', 'javascript'],
    ['js', 'javascript'],
    ['JS', 'javascript'],
    ['node', 'javascript'],
    ['ts', 'typescript'],
    ['TypeScript', 'typescript'],
    ['bash', 'shell'],
    ['sh', 'shell'],
    ['zsh', 'shell'],
    ['rust', 'rust'],
    ['Rust', 'rust'],
    ['sql', 'sql'],
    ['json', 'json'],
    ['html', 'html'],
    ['css', 'css'],
    ['markdown', 'markdown'],
    // A name with a symbol keeps it; the alias `cpp` reaches C++.
    ['c++', 'c++'],
    ['cpp', 'c++'],
    // A file extension that is no alias (`rs` is Rust's), as a fence often says it.
    ['rs', 'rust'],
    ['md', 'markdown']
  ])('%s is %s', (name, id) => {
    expect(canonicalLanguage(name)).toBe(id)
  })

  it('keeps a name that matches nothing as written', () => {
    expect(canonicalLanguage('parseltongue')).toBe('parseltongue')
    expect(canonicalLanguage('Parseltongue')).toBe('Parseltongue')
    expect(canonicalLanguage('')).toBe('')
    expect(canonicalLanguage('  ')).toBe('  ')
  })

  it('does not match a name that only contains an alias', () => {
    // Fuzzy matching would take `my-bash-notes` for Shell and `rust-and-more` for Rust.
    expect(canonicalLanguage('my-bash-notes')).toBe('my-bash-notes')
    expect(canonicalLanguage('rust-and-more')).toBe('rust-and-more')
    expect(canonicalLanguage('file.rs')).toBe('file.rs')
  })

  it('writes the spaces of a name as dashes, and reads them back', () => {
    const spaced = listLanguages()
      .slice(1)
      .find(({ name }) => name.includes(' '))
    expect(spaced).toBeDefined()
    expect(spaced!.id).toBe(spaced!.name.toLowerCase().replaceAll(' ', '-'))
    expect(canonicalLanguage(spaced!.id)).toBe(spaced!.id)
    expect(canonicalLanguage(spaced!.name)).toBe(spaced!.id)
  })
})

describe('findLanguage', () => {
  it('finds the language by name, alias, identifier, or extension, and nothing else', () => {
    expect(findLanguage('js')?.name).toBe('JavaScript')
    expect(findLanguage('JavaScript')?.name).toBe('JavaScript')
    expect(findLanguage('rs')?.name).toBe('Rust')
    expect(findLanguage('nothing-here')).toBeNull()
    expect(findLanguage(' ')).toBeNull()
  })

  it('names the identifier of a description', () => {
    expect(languageId(findLanguage('c++')!)).toBe('c++')
    expect(languageId(findLanguage('Shell')!)).toBe('shell')
  })
})

describe('listLanguages', () => {
  const list = listLanguages()

  it('puts Plain text first, with the empty identifier, then every language by name', () => {
    expect(list[0]).toEqual({ id: '', name: 'Plain text', aliases: [] })
    const names = list.slice(1).map(({ name }) => name)
    expect(names).toEqual(
      names.toSorted((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    )
    expect(names.length).toBeGreaterThan(90)
  })

  it('names the label of the first entry as told', () => {
    expect(listLanguages('Texte brut')[0]!.name).toBe('Texte brut')
  })

  it('has the languages of the plan, each reachable by its identifier', () => {
    const ids = list.map(({ id }) => id)
    for (const id of [
      'javascript',
      'typescript',
      'json',
      'html',
      'css',
      'rust',
      'sql',
      'shell',
      'markdown'
    ]) {
      expect(ids, id).toContain(id)
    }
  })

  it('lists aliases and extensions to search by, and resolves every identifier to itself', () => {
    expect(list.find(({ id }) => id === 'javascript')!.aliases).toEqual(
      expect.arrayContaining(['js', 'ecmascript', 'mjs'])
    )
    expect(list.find(({ id }) => id === 'rust')!.aliases).toContain('rs')
    for (const { id, name } of list.slice(1)) {
      expect(canonicalLanguage(id), name).toBe(id)
    }
  })
})

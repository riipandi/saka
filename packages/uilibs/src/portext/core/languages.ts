import { LanguageDescription } from '@codemirror/language'
import { languages } from '@codemirror/language-data'

// Code block languages. `@codemirror/language-data` is the one list: each entry carries a
// name, aliases, and a lazy `load()`. Importing it loads no parser: every `load()` is a dynamic
// `import()` that runs only when a language is asked for, so this module costs the list of
// names and the `LanguageDescription` class.
//
// `code.language` stores a canonical identifier: the language's name lowercased with its spaces
// as `-` (`javascript`, `c++`, `shell`). A fence name or alias (`js`, `sh`, `rs`, `bash`) resolves
// to it, and a name that matches nothing is kept as written. Matching is exact (not fuzzy): a
// stored `my-bash-notes` must not become Shell because it contains `bash`.
//
// A fence name is also read as a file extension when no name or alias matches (`rs` is Rust's
// extension, not an alias), as `LanguageDescription.matchFilename` reads it.

/** The identifier stored for `description`. Since v0.3.0. */
export const languageId = ({ name }: LanguageDescription): string =>
  name.toLowerCase().replaceAll(' ', '-')

/** The language a fence name, an alias, or a stored identifier names, or `null`. Since v0.3.0. */
export function findLanguage(name: string): LanguageDescription | null {
  const wanted = name.trim()
  if (wanted === '') return null
  return (
    LanguageDescription.matchLanguageName(languages, wanted, false) ??
    // A stored identifier writes the spaces of a name as `-`.
    LanguageDescription.matchLanguageName(languages, wanted.replaceAll('-', ' '), false) ??
    (/^[\w+#]+$/.test(wanted)
      ? LanguageDescription.matchFilename(languages, `file.${wanted.toLowerCase()}`)
      : null)
  )
}

/**
 * The canonical identifier of `name`, or `name` as written when no language matches.
 * Since v0.3.0.
 */
export function canonicalLanguage(name: string): string {
  const found = findLanguage(name)
  return found ? languageId(found) : name
}

/** Since v0.3.0. */
export interface PortextLanguage {
  /** What `code.language` stores; `''` is plain text. */
  id: string
  /** What the picker shows. */
  name: string
  /** The names a search matches besides `name`: aliases and file extensions (`rs`), lower case. */
  aliases: readonly string[]
}

/** Every language of the picker, alphabetically by name, with `Plain text` first. Since v0.3.0. */
export function listLanguages(plainText = 'Plain text'): PortextLanguage[] {
  const entries = languages
    .map((description) => ({
      id: languageId(description),
      name: description.name,
      aliases: [...description.alias, ...description.extensions]
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
  return [{ id: '', name: plainText, aliases: [] }, ...entries]
}

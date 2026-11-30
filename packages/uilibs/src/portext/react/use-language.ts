import type { LanguageSupport } from '@codemirror/language'
import * as React from 'react'
import { findLanguage } from '../core/languages'

/** The language `name` names (a stored identifier, a name, an alias), loaded; `null` when there is none. */
export async function loadLanguage(
  name: string | null | undefined
): Promise<LanguageSupport | null> {
  const found = name ? findLanguage(name) : null
  if (!found) return null
  try {
    return await found.load()
  } catch {
    return null
  }
}

/**
 * The language `name` names, loaded on demand: `null` until it arrives, and for a name that matches
 * nothing. Each language is its own chunk (`@codemirror/language-data` loads it with `import()`),
 * so a page pays only for the languages its code blocks use.
 */
export function useLanguage(name: string | null | undefined) {
  const [loaded, setLoaded] = React.useState<{ name: string; support: LanguageSupport } | null>(
    null
  )
  React.useEffect(() => {
    let current = true
    if (!name) return undefined
    void loadLanguage(name).then((support) => {
      if (current && support) setLoaded({ name, support })
    })
    return () => {
      current = false
    }
  }, [name])
  return name && loaded?.name === name ? loaded.support : null
}

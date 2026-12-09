import { darkThemeClass } from '../styles/themes'
import type { Attribute, ThemeStorage } from './types'

/** What `ThemeProvider` and the shell's boot script both fall back to for an option left out. */
export const themeDefaults = {
  themes: ['light', 'dark'],
  enableSystem: true,
  enableColorScheme: true,
  defaultTheme: 'system',
  attribute: 'data-theme',
  storageKey: 'theme'
} as const

const colorSchemes = ['light', 'dark']

export const MEDIA = '(prefers-color-scheme: dark)'
export const isServer = typeof window === 'undefined'

export const disableAnimation = () => {
  const css = document.createElement('style')
  css.appendChild(document.createTextNode(`*,*::before,*::after{transition:none!important}`))
  document.head.appendChild(css)

  return () => {
    // Force restyle
    ;(() => window.getComputedStyle(document.body))()

    // Wait for next tick before removing
    setTimeout(() => {
      document.head.removeChild(css)
    }, 1)
  }
}

export const getSystemTheme = (e?: MediaQueryList | MediaQueryListEvent) => {
  if (isServer) return 'light'
  if (!e) e = window.matchMedia(MEDIA)
  return e.matches ? 'dark' : 'light'
}

export const handleAttribute = (
  attr: Attribute,
  el: HTMLElement,
  attrs: string[],
  name: string | undefined
) => {
  if (attr === 'class') {
    el.classList.remove(...attrs)
    if (name) el.classList.add(name)
  } else if (attr.startsWith('data-')) {
    if (name) {
      el.setAttribute(attr, name)
    } else {
      el.removeAttribute(attr)
    }
  }
}

/** A stored value names a theme in `themes`, or `system` while it is enabled; anything else is stale. */
export const isKnownTheme = (
  name: string | null | undefined,
  themes: readonly string[],
  enableSystem: boolean
): name is string =>
  typeof name === 'string' &&
  name !== '' &&
  (themes.includes(name) || (enableSystem && name === 'system'))

/** The stored theme when it is known, else `defaultTheme`. */
export const readStoredTheme = (
  adapter: ThemeStorage,
  storageKey: string,
  themes: readonly string[],
  enableSystem: boolean,
  defaultTheme: string
) => {
  const stored = adapter.getItem(storageKey)
  return isKnownTheme(stored, themes, enableSystem) ? stored : defaultTheme
}

export interface RootThemeOptions {
  attribute: Attribute | Attribute[]
  /** Every attribute value the themes can take, so the previous one is removed from `class`. */
  attrs: string[]
  value?: Record<string, string> | undefined
  enableColorScheme: boolean
  defaultTheme: string
}

/**
 * Writes a resolved theme (`light`, `dark`, or a custom name) on `el`: the attribute, the compiled
 * dark classes, and `color-scheme`. The provider and the shell's boot script both call it, so the
 * first frame and the mounted app cannot disagree. Themes are applied to the root element, not a
 * wrapper: dialogs and popovers portal out and would escape a subtree theme. Light values are the
 * `defineVars` defaults, so the dark class is only needed when dark.
 */
export const writeRootTheme = (
  el: HTMLElement,
  resolved: string,
  { attribute, attrs, value, enableColorScheme, defaultTheme }: RootThemeOptions
) => {
  const name = value ? value[resolved] : resolved
  for (const attr of Array.isArray(attribute) ? attribute : [attribute]) {
    handleAttribute(attr, el, attrs, name)
  }

  for (const cls of darkThemeClass.split(' ')) {
    if (cls) el.classList.toggle(cls, resolved === 'dark')
  }

  if (enableColorScheme) {
    const fallback = colorSchemes.includes(defaultTheme) ? defaultTheme : null
    // `''` for a custom theme, which hands the choice back to the browser.
    el.style.colorScheme = colorSchemes.includes(resolved) ? resolved : (fallback ?? '')
  }
}

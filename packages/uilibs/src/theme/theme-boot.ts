import { getStorageAdapter } from './theme-storage'
import { getSystemTheme, readStoredTheme, themeDefaults, writeRootTheme } from './theme-utils'
import type { BuiltInStorage, ThemeProviderProps } from './types'

export interface ThemeBootOptions extends Omit<
  ThemeProviderProps,
  'children' | 'disableTransitionOnChange' | 'storage'
> {
  /** A custom adapter cannot be built into a script, so only the two built-in stores boot. */
  storage?: BuiltInStorage | undefined
}

/**
 * Applies the stored theme to `<html>` before the first paint: the attribute, the dark classes, and
 * `color-scheme`, the same writes `ThemeProvider` makes once React mounts. The app bundles it into
 * a classic script the server inlines in the document head ahead of every stylesheet, with the
 * compiled dark class names resolved at build time. Options it leaves out take `ThemeProvider`'s
 * defaults, so pass the provider's own options. Since v0.12.0.
 */
export function bootTheme({
  themes = [...themeDefaults.themes],
  enableSystem = themeDefaults.enableSystem,
  enableColorScheme = themeDefaults.enableColorScheme,
  defaultTheme = themeDefaults.defaultTheme,
  attribute = themeDefaults.attribute,
  storageKey = themeDefaults.storageKey,
  storage = 'localStorage',
  forcedTheme,
  value
}: ThemeBootOptions = {}) {
  const theme =
    forcedTheme ??
    readStoredTheme(getStorageAdapter(storage), storageKey, themes, enableSystem, defaultTheme)
  writeRootTheme(
    document.documentElement,
    theme === 'system' && enableSystem ? getSystemTheme() : theme,
    {
      attribute,
      attrs: value ? Object.values(value) : themes,
      value,
      enableColorScheme,
      defaultTheme
    }
  )
}

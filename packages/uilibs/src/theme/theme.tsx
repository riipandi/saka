import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getStorageAdapter } from './theme-storage'
import {
  disableAnimation,
  getSystemTheme,
  isKnownTheme,
  isServer,
  MEDIA,
  readStoredTheme,
  themeDefaults,
  writeRootTheme
} from './theme-utils'
import type { ThemeProviderProps, UseThemeProps } from './types'

// One array, so the options below stay referentially stable between renders.
const defaultThemes = [...themeDefaults.themes]

/** Resolve the active system preference to a concrete color scheme. */
function resolveSystemTheme(value: string): 'dark' | 'light' | undefined {
  if (value === 'dark' || value === 'light') {
    return value
  }
  return undefined
}

const ThemeContext = createContext<UseThemeProps | undefined>(undefined)
const defaultContext: UseThemeProps = { setTheme: () => {}, themes: [] }

export const useTheme = () => useContext(ThemeContext) ?? defaultContext

export const ThemeProvider = ({
  themes = defaultThemes,
  disableTransitionOnChange = false,
  enableColorScheme = themeDefaults.enableColorScheme,
  enableSystem = themeDefaults.enableSystem,
  defaultTheme = themeDefaults.defaultTheme,
  attribute = themeDefaults.attribute,
  storage = 'localStorage',
  children,
  forcedTheme,
  storageKey,
  value
}: ThemeProviderProps) => {
  const context = useContext(ThemeContext)

  // Ignore nested context providers, just passthrough children
  if (context) return <>{children}</>

  return (
    <Theme
      themes={themes}
      forcedTheme={forcedTheme}
      enableSystem={enableSystem}
      disableTransitionOnChange={disableTransitionOnChange}
      enableColorScheme={enableColorScheme}
      storageKey={storageKey}
      defaultTheme={defaultTheme}
      attribute={attribute}
      value={value}
      storage={storage}
    >
      {children}
    </Theme>
  )
}

const Theme = ({
  forcedTheme,
  disableTransitionOnChange = false,
  enableSystem = true,
  enableColorScheme = true,
  storageKey = 'theme',
  themes = defaultThemes,
  defaultTheme = enableSystem ? 'system' : 'light',
  attribute = 'class',
  value,
  children,
  storage = 'localStorage'
}: ThemeProviderProps) => {
  const storageAdapter = useMemo(() => getStorageAdapter(storage), [storage])

  const [theme, setThemeState] = useState(() => {
    if (isServer) return defaultTheme
    return readStoredTheme(storageAdapter, storageKey, themes, enableSystem, defaultTheme)
  })
  const [resolvedTheme, setResolvedTheme] = useState(() =>
    theme === 'system' ? getSystemTheme() : theme
  )
  const attrs = useMemo(() => (!value ? themes : Object.values(value)), [themes, value])

  const applyTheme = useCallback(
    (rawTheme: string) => {
      let resolved = rawTheme
      if (!resolved) return

      // If theme is system, resolve it before setting theme
      if (rawTheme === 'system' && enableSystem) {
        resolved = getSystemTheme()
      }

      const enable = disableTransitionOnChange ? disableAnimation() : null

      writeRootTheme(document.documentElement, resolved, {
        attribute,
        attrs,
        value,
        enableColorScheme,
        defaultTheme
      })

      enable?.()
    },
    [
      enableSystem,
      value,
      disableTransitionOnChange,
      attribute,
      attrs,
      enableColorScheme,
      defaultTheme
    ]
  )

  const setTheme = useCallback((nextTheme: string | ((prev: string) => string)) => {
    setThemeState((prevTheme) =>
      typeof nextTheme === 'function' ? nextTheme(prevTheme) : nextTheme
    )
  }, [])

  // Persist on every theme change — also covers values arriving through the
  // cross-tab sync below. Writing the just-read value on mount is a no-op.
  useEffect(() => {
    storageAdapter.setItem(storageKey, theme)
  }, [theme, storageAdapter, storageKey])

  const handleMediaQuery = useCallback(
    (e: MediaQueryListEvent | MediaQueryList) => {
      const resolved = getSystemTheme(e)
      setResolvedTheme(resolved)

      if (theme === 'system' && enableSystem && !forcedTheme) {
        applyTheme('system')
      }
    },
    [theme, forcedTheme, enableSystem, applyTheme]
  )

  // Always listen to System preference
  useEffect(() => {
    const media = window.matchMedia(MEDIA)

    media.addEventListener('change', handleMediaQuery)

    return () => media.removeEventListener('change', handleMediaQuery)
  }, [handleMediaQuery])

  // Cross-tab sync via storage adapter's subscribe method
  useEffect(() => {
    if (!storageAdapter.subscribe) return undefined

    return storageAdapter.subscribe(storageKey, (newValue) => {
      // If default theme set, use it if storage === null (happens on storage manual deletion)
      if (!isKnownTheme(newValue, themes, enableSystem)) {
        setTheme(defaultTheme)
      } else {
        setThemeState(newValue) // Direct state update to avoid loops
      }
    })
  }, [storageAdapter, storageKey, defaultTheme, setTheme, themes, enableSystem])

  // Whenever theme or forcedTheme changes, apply it
  useEffect(() => {
    applyTheme(forcedTheme ?? theme)
  }, [forcedTheme, theme, applyTheme])

  const providerValue = useMemo(
    () => ({
      theme,
      setTheme,
      forcedTheme,
      resolvedTheme: theme === 'system' ? resolvedTheme : theme,
      themes: enableSystem ? [...themes, 'system'] : themes,
      systemTheme: enableSystem ? resolveSystemTheme(resolvedTheme) : undefined
    }),
    [theme, setTheme, forcedTheme, resolvedTheme, enableSystem, themes]
  )

  return <ThemeContext.Provider value={providerValue}>{children}</ThemeContext.Provider>
}

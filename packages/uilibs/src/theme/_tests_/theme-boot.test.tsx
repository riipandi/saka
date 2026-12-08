import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { darkThemeClass } from '../../styles/themes'
import { ThemeProvider } from '../theme'
import { bootTheme, type ThemeBootOptions } from '../theme-boot'
import { MEDIA } from '../theme-utils'

// The shell runs `bootTheme` before React exists and `ThemeProvider` takes over on mount. They must
// leave `<html>` the same, or the page repaints at first render.

const root = document.documentElement
const config = {
  attribute: 'data-theme',
  defaultTheme: 'system'
} as const satisfies ThemeBootOptions
const key = 'theme'

const snapshot = () => ({
  theme: root.getAttribute('data-theme'),
  classes: [...root.classList].toSorted(),
  colorScheme: root.style.colorScheme
})

const reset = () => {
  root.removeAttribute('data-theme')
  root.removeAttribute('class')
  root.removeAttribute('style')
  localStorage.removeItem(key)
  document.cookie = `${key}=;path=/;max-age=0`
}

const mediaList = (matches: boolean, media: string): MediaQueryList => ({
  matches,
  media,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false
})

const systemPrefers = (dark: boolean) =>
  vi
    .spyOn(window, 'matchMedia')
    .mockImplementation((query) => mediaList(dark && query === MEDIA, query))

const mounted = (options: ThemeBootOptions) => {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createRoot(host)
  // `act` flushes the provider's effect, which is where it writes `<html>`.
  React.act(() => app.render(<ThemeProvider {...options}>content</ThemeProvider>))
  return () => {
    React.act(() => app.unmount())
    host.remove()
  }
}

/** The `<html>` state the boot script leaves, then the one the provider leaves from the same storage. */
const both = (options: ThemeBootOptions, seed: () => void) => {
  seed()
  bootTheme(options)
  const booted = snapshot()
  root.removeAttribute('data-theme')
  root.removeAttribute('class')
  root.removeAttribute('style')
  const unmount = mounted(options)
  const provided = snapshot()
  unmount()
  return { booted, provided }
}

const dark = { theme: 'dark', classes: darkThemeClass.split(' ').toSorted(), colorScheme: 'dark' }
const light = { theme: 'light', classes: [], colorScheme: 'light' }

beforeEach(reset)
afterEach(() => {
  vi.restoreAllMocks()
  reset()
})

describe('theme boot and ThemeProvider', () => {
  it.each([
    ['stored light', 'light', true, light],
    ['stored dark', 'dark', false, dark],
    ['stored system, system dark', 'system', true, dark],
    ['stored system, system light', 'system', false, light],
    ['nothing stored, system dark', null, true, dark],
    ['nothing stored, system light', null, false, light],
    ['a stored value no theme has', 'sepia', true, dark],
    ['a stored value with a space', 'dark mode', false, light]
  ])('write the same root for %s', (_name, stored, systemDark, expected) => {
    systemPrefers(systemDark)
    const { booted, provided } = both(config, () => {
      if (stored) localStorage.setItem(key, stored)
    })
    expect(booted).toEqual(expected)
    expect(provided).toEqual(booted)
  })

  it('reads the cookie when that is the storage', () => {
    systemPrefers(false)
    const options = { ...config, storage: 'cookie' } as const
    const { booted, provided } = both(options, () => {
      document.cookie = `${key}=dark;path=/`
      localStorage.setItem(key, 'light')
    })
    expect(booted).toEqual(dark)
    expect(provided).toEqual(booted)
  })

  it('ignores the cookie when localStorage is the storage', () => {
    systemPrefers(false)
    const { booted, provided } = both(config, () => {
      document.cookie = `${key}=dark;path=/`
    })
    expect(booted).toEqual(light)
    expect(provided).toEqual(booted)
  })

  it('finds a storage key that holds regular expression characters', () => {
    systemPrefers(false)
    const options = { ...config, storageKey: 'saka.theme+x', storage: 'cookie' } as const
    const { booted, provided } = both(options, () => {
      document.cookie = 'saka.theme+x=dark;path=/'
      document.cookie = 'sakaXtheme+x=light;path=/'
    })
    document.cookie = 'saka.theme+x=;path=/;max-age=0'
    document.cookie = 'sakaXtheme+x=;path=/;max-age=0'
    expect(booted).toEqual(dark)
    expect(provided).toEqual(booted)
  })

  it('mounts without a router', () => {
    systemPrefers(false)
    const unmount = mounted(config)
    expect(snapshot()).toEqual(light)
    unmount()
  })

  it('does not trust a stale theme written by another tab', () => {
    systemPrefers(false)
    localStorage.setItem(key, 'dark')
    const unmount = mounted(config)
    expect(snapshot()).toEqual(dark)
    React.act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key, newValue: 'sepia' }))
    })
    // A name no theme has falls back to the default, which follows the system (light here).
    expect(snapshot()).toEqual(light)
    unmount()
  })
})

import { use, useCallback, useSyncExternalStore } from 'react'
import { browser } from 'react-dom'

/**
 * Viewport breakpoints, aligned with `viewport` in `styles/tokens.stylex.ts` (medium 660, large 900,
 * xlarge 1280; `breakpoints` are the same widths as min-width queries). Values are restated here
 * because hooks run at runtime and cannot import StyleX compiled constants. `small` is the base
 * below `medium`, so it is an upper bound only (`max-small` is `<660px`): as a lower bound it would
 * equal `medium`.
 */
export const BREAKPOINTS = {
  small: 660,
  medium: 660,
  large: 900,
  xlarge: 1280
} as const

type Breakpoint = keyof typeof BREAKPOINTS

const isBreakpoint = (value: string): value is Breakpoint => Object.hasOwn(BREAKPOINTS, value)

/**
 - `"medium"`       → `(min-width: 660px)`
 - `"max-medium"`   → `(max-width: 659px)`
 - `"medium:max-large"` → min medium AND max large
 - object input     → `{ min, max, pointer }` combined with `and`
 - raw string       → passed to `matchMedia` as-is when it starts with `(`
 */
type BreakpointQuery = Breakpoint | `max-${Breakpoint}` | `${Breakpoint}:max-${Breakpoint}`

function resolveMin(value: Breakpoint | number): string {
  const px = typeof value === 'number' ? value : BREAKPOINTS[value]
  return `(min-width: ${px}px)`
}

function resolveMax(value: Breakpoint | number): string {
  const px = typeof value === 'number' ? value : BREAKPOINTS[value]
  return `(max-width: ${px - 1}px)`
}

export function parseQuery(query: BreakpointQuery | MediaQueryInput | (string & {})): string {
  if (typeof query !== 'string') {
    const parts: string[] = []
    if (query.min != null) parts.push(resolveMin(query.min))
    if (query.max != null) parts.push(resolveMax(query.max))
    if (query.pointer === 'coarse') parts.push('(pointer: coarse)')
    if (query.pointer === 'fine') parts.push('(pointer: fine)')
    if (parts.length === 0) return '(min-width: 0px)'
    return parts.join(' and ')
  }

  if (query.startsWith('(')) return query

  const parts: string[] = []
  for (const segment of query.split(':')) {
    if (segment.startsWith('max-')) {
      const bp = segment.slice(4)
      if (isBreakpoint(bp)) parts.push(resolveMax(bp))
    } else if (isBreakpoint(segment)) {
      // Named breakpoints are lower bounds in this system, like the `breakpoints` tokens; the bare
      // form is `min-width` (`small` is the base below `medium`, so "small" as a min resolves to 660).
      parts.push(resolveMin(segment))
    }
  }
  return parts.length > 0 ? parts.join(' and ') : query
}

function getServerSnapshot(): boolean {
  return false
}

export interface MediaQueryInput {
  min?: Breakpoint | number
  max?: Breakpoint | number
  /** Touch-like input (finger). Use "fine" for mouse/trackpad. */
  pointer?: 'coarse' | 'fine'
}

/** Cache MediaQueryList instances — `matchMedia` allocates a fresh object on every call. */
const mqlCache = new Map<string, MediaQueryList>()

function getMql(query: string): MediaQueryList | null {
  use(browser()) // opt out of server-side rendering
  let mql = mqlCache.get(query)
  if (!mql) {
    mql = window.matchMedia(query)
    mqlCache.set(query, mql)
  }
  return mql
}

/**
 * Whether the viewport matches `query`: a breakpoint name, a `{ min, max, pointer }` object, or a
 * raw media query. It needs React 19.3 or later, which ships `browser()` in `react-dom`: the hook
 * passes it to `use` so a server render defers the subtree to the browser. It calls `use` from the
 * `useSyncExternalStore` callbacks, which React 19.3 allows but does not document, so a React
 * upgrade must keep `use-media-query.test.ts` green.
 */
export function useMediaQuery(query: BreakpointQuery | MediaQueryInput | (string & {})): boolean {
  const mediaQuery = parseQuery(query)

  const subscribe = useCallback(
    (callback: () => void) => {
      const mql = getMql(mediaQuery)
      if (!mql) return () => {}
      mql.addEventListener('change', callback)
      return () => mql.removeEventListener('change', callback)
    },
    [mediaQuery]
  )

  const getSnapshot = useCallback(() => {
    return getMql(mediaQuery)?.matches ?? false
  }, [mediaQuery])

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** Viewport is below the `small`/`medium` boundary (660px). */
export function useIsMobile(): boolean {
  return useMediaQuery('max-small')
}

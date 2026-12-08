import { describe, expect, it } from 'vitest'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import buttonSource from '../../base/button/button.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import progressSource from '../../base/progress/progress.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import sliderSource from '../../base/slider/slider.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import toggleSource from '../../base/toggle/toggle.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import calendarSource from '../../extra/calendar/calendar.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import lightSource from '../colors.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import darkSource from '../themes.ts?raw'

// The token values live in StyleX source: `stylex.defineVars` compiles them into `var(--x…)`, so a
// test reads the source text, where the OKLCH strings are. Each pair below is a WCAG 2.2 contrast
// bar the library promises: 4.5:1 for text (1.4.3) and 3:1 for the parts that identify a control
// (1.4.11). Alpha colors are blended over the surface they sit on, the way the browser draws them.

type Rgb = readonly [number, number, number]

const toLinear = (value: number) =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
const toGamma = (value: number) =>
  value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** `oklch(L C H / A)` to gamma-encoded sRGB (out-of-gamut channels clamp) and alpha. */
function oklchToSrgb(color: string): { rgb: Rgb; alpha: number } {
  const match = color.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/)
  if (!match) throw new Error(`Not an oklch() color: ${color}`)
  const [, l = '0', c = '0', h = '0', a = '1'] = match
  const hue = (Number(h) * Math.PI) / 180
  const A = Number(c) * Math.cos(hue)
  const B = Number(c) * Math.sin(hue)
  const L = Number(l)
  const lp = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3
  const mp = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3
  const sp = (L - 0.0894841775 * A - 1.291485548 * B) ** 3
  const linear = [
    4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp,
    -1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp,
    -0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp
  ] as const
  return {
    rgb: [toGamma(clamp(linear[0])), toGamma(clamp(linear[1])), toGamma(clamp(linear[2]))],
    alpha: Number(a)
  }
}

/** WCAG relative luminance of a gamma-encoded sRGB color. */
const luminance = ([r, g, b]: Rgb) =>
  0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)

const ratioOf = (a: Rgb, b: Rgb) => {
  const [la, lb] = [luminance(a), luminance(b)]
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** OKLab distance of two sRGB colors, times 100: about 2 is just noticeable, 10 is plainly another color. */
function deltaE(a: Rgb, b: Rgb): number {
  const lab = ([r, g, bl]: Rgb) => {
    const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(bl)]
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ] as const
  }
  const [x, y] = [lab(a), lab(b)]
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

type Tokens = Record<string, string>

/** The text between `start` and the next `})`. */
function blockOf(source: string, start: string): string {
  const from = source.indexOf(start)
  if (from === -1) throw new Error(`No "${start}" block`)
  return source.slice(from, source.indexOf('})', from))
}

/** The `name: 'value'` lines between `start` and the next `})`. */
function readTokens(source: string, start: string): Tokens {
  return Object.fromEntries(
    Array.from(blockOf(source, start).matchAll(/^\s+(\w+):\s*'([^']+)'/gm), (m) => [m[1], m[2]])
  )
}

const blocks = [
  [lightSource, 'export const fixedColors = stylex.defineConsts({'],
  [lightSource, 'export const colors = stylex.defineVars({'],
  [darkSource, 'const darkColors = stylex.createTheme(colors, {'],
  [darkSource, 'const lightColors = stylex.createTheme(colors, {']
] as const

// `fixedColors` are constants: the same in both themes, never overridden, so both themes read them.
const fixed = readTokens(...blocks[0])
const lightVars = readTokens(...blocks[1])
const light = { ...fixed, ...lightVars }
const dark = { ...light, ...readTokens(...blocks[2]) }
const lightRestated = readTokens(...blocks[3])
const themes = { light, dark } as const

// Every token a pair below reads as its foreground: the last test checks that none is left out.
const paired = new Set<string>()

function paint(theme: Tokens, name: string, over: Rgb): Rgb {
  const value = theme[name]
  if (!value) throw new Error(`No token ${name}`)
  const { rgb, alpha } = oklchToSrgb(value)
  const blend = (index: 0 | 1 | 2) => rgb[index] * alpha + over[index] * (1 - alpha)
  return [blend(0), blend(1), blend(2)]
}

/** Contrast of token `fg` drawn on token `bg`, itself drawn on the page (or on `surface`). */
function contrast(theme: Tokens, fg: string, bg: string, surface = 'backgroundPage') {
  paired.add(fg)
  const base = paint(theme, surface, [1, 1, 1])
  const back = paint(theme, bg, base)
  return ratioOf(paint(theme, fg, back), back)
}

// Neutral is not here on purpose. Its control edge is `borderControl` (below); the neutral edge of an
// Alert or an outline Badge (`borderNeutralFaded`, about 1.2:1) is a divider round text that is
// itself 4.5:1, not what identifies a control or a state (WCAG 1.4.11 asks for the parts a user needs
// to find or operate, and a Badge or an Alert is neither), so its pair is the text on its surface.
const roles = ['Primary', 'Critical', 'Positive', 'Warning'] as const

describe('the token reader', () => {
  // A line the reader's regex skips (a double-quoted value, a template string, a computed value)
  // would drop a token from every pair below and leave the test green, so every `name:` line of a
  // block must be read.
  it.each(blocks.map(([source, start]) => [start, source] as const))(
    'reads every token line of %s',
    (start, source) => {
      const lines = blockOf(source, start).match(/^\s+\w+:/gm) ?? []
      expect(lines.length).toBeGreaterThan(0)
      expect(Object.keys(readTokens(source, start))).toHaveLength(lines.length)
    }
  )
})

describe('the contrast converter', () => {
  it('matches known colors', () => {
    // Neutral OKLCH lightness cubes into luminance: L 0.6 on white is 1.05 / (0.6³ + 0.05).
    expect(ratioOf(oklchToSrgb('oklch(0.6 0 0)').rgb, [1, 1, 1])).toBeCloseTo(
      1.05 / (0.216 + 0.05),
      2
    )
    expect(ratioOf(oklchToSrgb('oklch(0 0 0)').rgb, oklchToSrgb('oklch(1 0 0)').rgb)).toBeCloseTo(
      21,
      5
    )
    // CSS Color 4's oklch() for sRGB red is 62.8% 0.2577 29.23; pure red has luminance 0.2126.
    expect(luminance(oklchToSrgb('oklch(0.628 0.2577 29.23)').rgb)).toBeCloseTo(0.2126, 2)
  })
})

describe.each(Object.entries(themes))('%s theme', (_name, theme) => {
  describe('text, 4.5:1', () => {
    it('neutral text on the page', () => {
      expect(contrast(theme, 'foregroundNeutral', 'backgroundPage')).toBeGreaterThanOrEqual(4.5)
    })

    it('faded neutral text on the page and on a neutral fill', () => {
      expect(contrast(theme, 'foregroundNeutralFaded', 'backgroundPage')).toBeGreaterThanOrEqual(
        4.5
      )
      expect(contrast(theme, 'foregroundNeutralFaded', 'backgroundNeutral')).toBeGreaterThanOrEqual(
        4.5
      )
    })

    it.each(roles)('%s text on the page and on its faded fill', (role) => {
      expect(contrast(theme, `foreground${role}`, 'backgroundPage')).toBeGreaterThanOrEqual(4.5)
      expect(contrast(theme, `foreground${role}`, `background${role}Faded`)).toBeGreaterThanOrEqual(
        4.5
      )
    })

    it.each(roles)('text on a solid %s fill, at rest and highlighted', (role) => {
      expect(contrast(theme, `onBackground${role}`, `background${role}`)).toBeGreaterThanOrEqual(
        4.5
      )
      expect(
        contrast(theme, `onBackground${role}`, `background${role}Highlighted`)
      ).toBeGreaterThanOrEqual(4.5)
    })
  })

  describe('controls, 3:1', () => {
    it.each(['backgroundPage', 'backgroundElevationOverlay'])(
      'the control edge on %s',
      (surface) => {
        expect(contrast(theme, 'borderControl', surface, surface)).toBeGreaterThanOrEqual(3)
      }
    )

    it.each(['backgroundPage', 'backgroundElevationOverlay'])('the focus ring on %s', (surface) => {
      expect(contrast(theme, 'foregroundPrimary', surface, surface)).toBeGreaterThanOrEqual(3)
    })

    // The edge of an outline Button, Badge, Alert, Toast, or Toggle in a role.
    it.each(roles)('the %s edge on the page and on its faded fill', (role) => {
      expect(contrast(theme, `border${role}`, 'backgroundPage')).toBeGreaterThanOrEqual(3)
      expect(contrast(theme, `border${role}`, `background${role}Faded`)).toBeGreaterThanOrEqual(3)
    })
  })
})

describe.each(Object.entries(themes))('%s theme, highlighted option and tracks', (_name, theme) => {
  // X-01: the highlight fill alone was 1.07:1 against the popup. The state is the 2px `foregroundPrimary`
  // bar on the start edge (`highlightedItem` in popup.stylex.ts), so the bar and the text on the fill
  // are what must pass.
  it('the highlighted option: its bar against the fill, and its text on the fill (X-01)', () => {
    const popup = 'backgroundElevationOverlay'
    expect(contrast(theme, 'foregroundPrimary', 'backgroundNeutral', popup)).toBeGreaterThanOrEqual(
      3
    )
    expect(contrast(theme, 'foregroundNeutral', 'backgroundNeutral', popup)).toBeGreaterThanOrEqual(
      4.5
    )
  })

  it.each([
    ['Critical', 'backgroundCriticalHighlightedFaded'],
    ['Primary', 'backgroundPrimaryHighlightedFaded']
  ])('a highlighted %s menu item: its bar and text on its tint', (role, tint) => {
    const popup = 'backgroundElevationOverlay'
    expect(contrast(theme, `foreground${role}`, tint, popup)).toBeGreaterThanOrEqual(4.5)
  })

  // X-04: the primary indicator on `backgroundNeutral` was 4.32:1 in light and 2.46:1 in dark.
  it('the primary indicator against the track (X-04)', () => {
    expect(contrast(theme, 'backgroundPrimary', 'backgroundTrack')).toBeGreaterThanOrEqual(3)
  })
})

describe.each(Object.entries(themes))('%s theme, neutral notices and the range', (_name, theme) => {
  // The neutral Alert draws its text on `backgroundElevationBase`, whose edge is a quiet divider.
  it('neutral Alert text on its surface', () => {
    expect(
      contrast(theme, 'foregroundNeutral', 'backgroundElevationBase', 'backgroundPage')
    ).toBeGreaterThanOrEqual(4.5)
  })

  // The faded fill of a Calendar range's middle days is about 1.07:1 against the page, so each of
  // those days also draws a `borderPrimary` edge above and below, which carries the state (1.4.11).
  it('the Calendar range-middle edge on its day and on the Calendar surface', () => {
    const surface = 'backgroundElevationBase'
    expect(
      contrast(theme, 'borderPrimary', 'backgroundNeutralFaded', surface)
    ).toBeGreaterThanOrEqual(3)
    expect(contrast(theme, 'borderPrimary', surface, 'backgroundPage')).toBeGreaterThanOrEqual(3)
    const middle = styleOf(calendarSource, '  dayBtnRangeMiddle: {')
    expect(middle).toMatch(/borderTopColor: \{\s*default: colors\.borderPrimary/)
    expect(middle).toMatch(/borderBottomColor: \{\s*default: colors\.borderPrimary/)
  })
})

describe.each(Object.entries(themes))('%s theme, chart palette', (_name, theme) => {
  const names = Array.from({ length: 8 }, (_, index) => `chart${index + 1}`)

  // A series is a mark that carries meaning, so it needs 3:1 against the page (WCAG 1.4.11).
  it.each(names)('%s against the page', (name) => {
    expect(contrast(theme, name, 'backgroundPage')).toBeGreaterThanOrEqual(3)
  })

  it('has eight distinct colors', () => {
    expect(new Set(names.map((name) => theme[name])).size).toBe(8)
  })
})

/** The text of the style that starts at `from`, up to the `},` that closes it. */
function styleOf(source: string, from: string): string {
  const start = source.indexOf(from)
  if (start === -1) throw new Error(`No "${from}" style`)
  return source.slice(start, source.indexOf('\n  },', start))
}

describe.each(Object.entries(themes))('%s theme, tracks', (_name, theme) => {
  // A track is a part that carries meaning at 0% and 30% (1.4.11): either its fill is 3:1 against the
  // page, or Progress, Meter, and Slider draw a `borderControl` hairline around it, which the pair
  // above holds at 3:1.
  it('a track is 3:1 against the page, or its stylesheets draw the hairline', () => {
    const hairline = [progressSource, sliderSource].every((source) =>
      styleOf(source, '  track: {').includes('colors.borderControl')
    )
    expect(contrast(theme, 'backgroundTrack', 'backgroundPage') >= 3 || hairline).toBe(true)
  })
})

describe('the dark scrim', () => {
  // Dark pages are near black, so a half-black scrim barely dims what is behind a dialog. The text
  // of the page under the scrim must sit well apart from the text of the dialog drawn over it.
  it('sets the dimmed page text 6:1 apart from the dialog text', () => {
    const text = paint(dark, 'foregroundNeutral', [0, 0, 0])
    const keep = 1 - oklchToSrgb(dark.scrim ?? '').alpha
    const dimmed: Rgb = [text[0] * keep, text[1] * keep, text[2] * keep]
    expect(ratioOf(text, dimmed)).toBeGreaterThanOrEqual(6)
  })

  it('is its own value, not the light one', () => {
    expect(readTokens(...blocks[2]).scrim).toBeDefined()
  })
})

describe('the edges that identify a control', () => {
  it('an outline Button and an outline Toggle draw their neutral edge in borderControl', () => {
    expect(
      styleOf(buttonSource, '  neutral: {\n    backgroundColor: { default: colors.backgroundPage')
    ).toContain('borderColor: { default: colors.borderControl')
    expect(styleOf(toggleSource, '  outline: {\n    borderColor')).toContain(
      'default: colors.borderControl'
    )
    expect(styleOf(toggleSource, '  neutral: {\n    tint')).toContain('edge: colors.borderControl')
  })
})

describe('the warning hue', () => {
  // Warning text beside primary text read as one color (OKLab 2.9 in light): status leaned on the
  // icon alone. The distance is of the colors as drawn on the page.
  it('light warning text is plainly another color than primary text', () => {
    const warning = paint(light, 'foregroundWarning', [1, 1, 1])
    const primary = paint(light, 'foregroundPrimary', [1, 1, 1])
    expect(deltaE(warning, primary)).toBeGreaterThanOrEqual(10)
  })
})

describe('the restated light theme', () => {
  // `lightColors` repeats every default of `colors.stylex.ts` for a light subtree inside a dark page.
  it('repeats every light token with its light value', () => {
    expect(lightRestated).toEqual(lightVars)
  })

  it('leaves no token that the dark theme sets and the light theme does not', () => {
    const darkOnly = Object.keys(readTokens(...blocks[2]))
    expect(darkOnly.filter((name) => !(name in lightRestated))).toEqual([])
  })
})

describe('the pairs', () => {
  // Runs last: it reads what the pairs above recorded. A text token that no pair checks is a token
  // whose contrast nothing guards. `foregroundDisabled` is exempt: WCAG 1.4.3 excludes inactive
  // components.
  it('check every foreground and on-background text token', () => {
    const exempt = new Set(['foregroundDisabled'])
    const text = Object.keys(light).filter((name) => /^(foreground|onBackground)/.test(name))
    expect(text.length).toBeGreaterThan(0)
    expect(text.filter((name) => !exempt.has(name) && !paired.has(name))).toEqual([])
  })
})

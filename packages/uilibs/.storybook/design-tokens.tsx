import * as React from 'react'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import colorSource from '../src/styles/colors.stylex.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import darkSource from '../src/styles/themes.ts?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import tokenSource from '../src/styles/tokens.stylex.ts?raw'
import { fontCode } from './fonts'

/**
 * The tables of the Design System page. A `defineVars` token compiles to a hashed `var(--x…)`, so
 * its value is only in the StyleX source; each table reads that source text (as
 * `src/styles/_tests_/contrast.test.ts` does), so a value on the page is never typed twice and cannot drift
 * from the token it names.
 */

type Tokens = Array<readonly [name: string, value: string]>

/** The `name: 'value'` (or `name: 12`) entries between `start` and the next `})`. */
function read(source: string, start: string): Tokens {
  const from = source.indexOf(start)
  if (from === -1) throw new Error(`Design tokens: no "${start}" block`)
  const block = source.slice(from, source.indexOf('})', from))
  return Array.from(
    block.matchAll(/^\s+(\w+):\s*(?:'([^']+)'|(\d+(?:\.\d+)?)|([A-Za-z_][\w.]*))\s*,?\s*$/gm),
    (m) => [m[1] ?? '', m[2] ?? m[3] ?? m[4] ?? ''] as const
  )
}

const lightColors = read(colorSource, 'export const colors = stylex.defineVars({')
const darkColors = new Map(read(darkSource, 'const darkColors = stylex.createTheme(colors, {'))
const fixedColors = read(colorSource, 'export const fixedColors = stylex.defineConsts({')
const lightShadows = read(colorSource, 'export const shadow = stylex.defineVars({')
const darkShadows = new Map(read(darkSource, 'const darkShadows = stylex.createTheme(shadow, {'))

const fromTokens = (start: string) => read(tokenSource, start)

const hairline = '1px solid rgba(128, 128, 128, 0.28)'

const cell: React.CSSProperties = {
  borderBottom: hairline,
  fontSize: 14,
  lineHeight: 1.5,
  padding: '8px 12px',
  textAlign: 'start',
  verticalAlign: 'middle'
}

const code: React.CSSProperties = {
  fontFamily: fontCode,
  fontSize: 13,
  overflowWrap: 'anywhere'
}

const frame: React.CSSProperties = {
  border: hairline,
  borderRadius: 8,
  margin: '16px 0 24px',
  overflowX: 'auto'
}

function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div style={frame}>
      <table style={{ borderCollapse: 'collapse', display: 'table', margin: 0, width: '100%' }}>
        <thead>
          <tr>
            {head.map((name) => (
              <th key={name} scope='col' style={{ ...cell, fontWeight: 600 }}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

const Name = ({ children }: { children: React.ReactNode }) => (
  <td style={{ ...cell, whiteSpace: 'nowrap' }}>
    <code style={code}>{children}</code>
  </td>
)

const Value = ({ children }: { children: React.ReactNode }) => (
  <td style={cell}>
    <code style={code}>{children}</code>
  </td>
)

// A checkerboard under the swatch, so a translucent token shows as translucent.
const checker =
  'repeating-conic-gradient(rgba(128, 128, 128, 0.25) 0% 25%, transparent 0% 50%) 50% / 12px 12px'

function Swatch({ color, page }: { color: string; page: string }) {
  return (
    <div
      aria-hidden
      style={{
        background: checker,
        border: hairline,
        borderRadius: 6,
        flex: 'none',
        height: 24,
        overflow: 'hidden',
        width: 40
      }}
    >
      <div style={{ background: page, height: '100%', width: '100%' }}>
        <div style={{ background: color, height: '100%', width: '100%' }} />
      </div>
    </div>
  )
}

function ColorCell({ color, page }: { color: string; page: string }) {
  return (
    <td style={cell}>
      <div style={{ alignItems: 'center', display: 'flex', gap: 10 }}>
        <Swatch color={color} page={page} />
        <code style={code}>{color}</code>
      </div>
    </td>
  )
}

const lightPage = lightColors.find(([name]) => name === 'backgroundPage')?.[1] ?? 'transparent'
const darkPage = darkColors.get('backgroundPage') ?? 'transparent'

const colorGroups = {
  background: /^background/,
  border: /^border/,
  foreground: /^foreground/,
  other: /^(scrim|chart)/
} as const

/** The themed color tokens of one group, each with its light and its dark value. */
export function ColorTokens({ group }: { group: keyof typeof colorGroups }) {
  const rows = lightColors.filter(([name]) => colorGroups[group].test(name))
  return (
    <Table head={['Token', 'Light', 'Dark']}>
      {rows.map(([name, light]) => (
        <tr key={name}>
          <Name>{name}</Name>
          {/* The page the swatch sits on, so a translucent token reads as it does in the product. */}
          <ColorCell color={light} page={lightPage} />
          <ColorCell color={darkColors.get(name) ?? light} page={darkPage} />
        </tr>
      ))}
    </Table>
  )
}

/** The colors that are the same in both themes (`fixedColors`). */
export function FixedColorTokens() {
  return (
    <Table head={['Token', 'Value']}>
      {fixedColors.map(([name, value]) => (
        <tr key={name}>
          <Name>{name}</Name>
          <ColorCell color={value} page='transparent' />
        </tr>
      ))}
    </Table>
  )
}

const scales = {
  unit: 'export const unit = stylex.defineConsts({',
  stroke: 'export const stroke = stylex.defineConsts({',
  container: 'export const container = stylex.defineConsts({',
  radius: 'export const radius = stylex.defineVars({',
  zIndex: 'export const zIndex = stylex.defineConsts({',
  viewport: 'export const viewport = stylex.defineConsts({',
  duration: 'export const duration = stylex.defineVars({',
  easing: 'export const easing = stylex.defineVars({',
  motionLoop: 'export const motionLoop = stylex.defineConsts({',
  fontWeight: 'export const fontWeight = stylex.defineConsts({'
} as const

type Scale = keyof typeof scales

const pixels = (value: string) => {
  const match = value.match(/^(\d+(?:\.\d+)?)(px|rem)$/)
  return match ? Number(match[1]) * (match[2] === 'rem' ? 16 : 1) : undefined
}

/** A scale of plain values: the token name, its value, and for a length a bar drawn at that length. */
export function ScaleTokens({ scale, bar = false }: { scale: Scale; bar?: boolean }) {
  const rows = fromTokens(scales[scale])
  return (
    <Table head={bar ? ['Token', 'Value', 'Drawn'] : ['Token', 'Value']}>
      {rows.map(([name, value]) => {
        const px = bar ? pixels(value) : undefined
        return (
          <tr key={name}>
            <Name>{name}</Name>
            <Value>{value}</Value>
            {bar ? (
              <td style={cell}>
                {px === undefined ? null : (
                  <div
                    aria-hidden
                    style={{
                      background: 'rgba(128, 128, 128, 0.55)',
                      borderRadius: 2,
                      height: 12,
                      maxWidth: '100%',
                      width: px
                    }}
                  />
                )}
              </td>
            ) : null}
          </tr>
        )
      })}
    </Table>
  )
}

/** The radius scale, each step drawn as a corner. */
export function RadiusTokens() {
  return (
    <Table head={['Token', 'Value', 'Drawn']}>
      {fromTokens(scales.radius).map(([name, value]) => (
        <tr key={name}>
          <Name>{name}</Name>
          <Value>{value}</Value>
          <td style={cell}>
            <div
              aria-hidden
              style={{
                background: 'rgba(128, 128, 128, 0.2)',
                border: '1px solid rgba(128, 128, 128, 0.6)',
                borderRadius: value,
                height: 32,
                width: 48
              }}
            />
          </td>
        </tr>
      ))}
    </Table>
  )
}

const roles = [
  'headline1',
  'headline2',
  'headline3',
  'featured1',
  'featured2',
  'featured3',
  'featured4',
  'featured5',
  'featured6',
  'body1',
  'body2',
  'caption1',
  'caption2'
] as const

const kebab = (role: string) => role.replace(/(\d)/, '-$1')

function byName(start: string) {
  return new Map(fromTokens(start))
}

/** Every typography role: its size, line height, weight, and tracking, set in its own specimen. */
export function TypeScale() {
  const size = byName('export const fontSize = stylex.defineVars({')
  const lineHeight = byName('export const fontLineHeight = stylex.defineVars({')
  const spacing = byName('export const fontLetterSpacing = stylex.defineVars({')
  const weightName = byName('export const fontWeight = stylex.defineConsts({')
  const weightOf = byName('export const fontWeightVar = stylex.defineVars({')
  const family = byName('export const fontFamilyVar = stylex.defineVars({')
  const stackOf = byName('export const fontFamily = stylex.defineVars({')

  const weightLabel = (role: string) => {
    const reference = (weightOf.get(role) ?? '').replace('fontWeight.', '')
    return reference ? `${reference} ${weightName.get(reference) ?? ''}` : ''
  }

  return (
    <Table head={['Variant', 'Size / line', 'Weight', 'Tracking', 'Specimen']}>
      {roles.map((role) => {
        const stack = stackOf.get((family.get(role) ?? '').replace('fontFamily.', ''))
        return (
          <tr key={role}>
            <Name>{kebab(role)}</Name>
            <Value>
              {size.get(role)} / {lineHeight.get(role)}
            </Value>
            <Value>{weightLabel(role)}</Value>
            <Value>{spacing.get(role)}</Value>
            <td style={cell}>
              <div
                style={{
                  fontFamily: stack,
                  fontSize: size.get(role),
                  fontWeight: Number(
                    weightName.get((weightOf.get(role) ?? '').replace('fontWeight.', ''))
                  ),
                  letterSpacing: spacing.get(role),
                  lineHeight: lineHeight.get(role),
                  whiteSpace: 'nowrap'
                }}
              >
                Lumos
              </div>
            </td>
          </tr>
        )
      })}
    </Table>
  )
}

/** The font stacks (`fontFamily`), each set in itself. */
export function FontFamilies() {
  return (
    <Table head={['Token', 'Stack', 'Specimen']}>
      {fromTokens('export const fontFamily = stylex.defineVars({').map(([name, value]) => (
        <tr key={name}>
          <Name>{name}</Name>
          <Value>{value}</Value>
          <td style={{ ...cell, fontFamily: value, fontSize: 18, whiteSpace: 'nowrap' }}>
            Hermione Granger 0123
          </td>
        </tr>
      ))}
    </Table>
  )
}

// A card takes the background its elevation pairs with, as the elevation table on the page lists.
const surface = (name: string) =>
  name === 'overlay' ? 'backgroundElevationOverlay' : 'backgroundElevationBase'

function ShadowCell({
  value,
  page,
  background
}: {
  value: string
  page: string
  background: string
}) {
  return (
    <td style={{ ...cell, minWidth: 200 }}>
      {/* A stage in the theme's own page color, so the shadow reads as it does in the product. */}
      <div aria-hidden style={{ background: page, borderRadius: 8, padding: 16 }}>
        <div style={{ background, borderRadius: 8, boxShadow: value, height: 48 }} />
      </div>
      <code style={{ ...code, display: 'block', fontSize: 11, marginTop: 8, opacity: 0.8 }}>
        {value}
      </code>
    </td>
  )
}

/** The elevation shadows, each drawn on a card in both themes. */
export function ShadowTokens() {
  const light = new Map(lightColors)
  return (
    <Table head={['Token', 'Light', 'Dark']}>
      {lightShadows.map(([name, lightValue]) => (
        <tr key={name}>
          <Name>{name}</Name>
          <ShadowCell
            value={lightValue}
            page={lightPage}
            background={light.get(surface(name)) ?? 'transparent'}
          />
          <ShadowCell
            value={darkShadows.get(name) ?? lightValue}
            page={darkPage}
            background={darkColors.get(surface(name)) ?? 'transparent'}
          />
        </tr>
      ))}
    </Table>
  )
}

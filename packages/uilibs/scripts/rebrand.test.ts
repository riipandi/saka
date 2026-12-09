import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, it } from 'node:test'
import { fileURLToPath } from 'node:url'

// `rebrand.ts` rewrites the token files in place, so each case runs it over a fixture folder
// (`node rebrand.ts <hue> <dir>`) and reads the result back. The fixture holds the shapes the
// script must handle: every primary group, an alpha, a constant, and the other roles it only reads.
const script = join(dirname(fileURLToPath(import.meta.url)), 'rebrand.ts')
const roots: string[] = []

const colors = `export const lightColors = {
  backgroundPrimary: 'oklch(0.58 0.2 255)',
  backgroundPrimaryFaded: 'oklch(0.97 0.02 250)',
  borderPrimary: 'oklch(0.6 0.18 255)',
  foregroundPrimary: 'oklch(0.5 0.2 255)',
  onBackgroundPrimary: 'oklch(1 0 0)',
  backgroundCritical: 'oklch(0.6 0.2 25)',
  foregroundCritical: 'oklch(0.5 0.2 25)',
  backgroundWarning: 'oklch(0.8 0.15 78)',
  foregroundWarning: 'oklch(0.5 0.105 95)',
  backgroundPositive: 'oklch(0.6 0.15 150)',
  foregroundPositive: 'oklch(0.5 0.15 150)'
}
`
const themes = `export const darkColors = {
  backgroundPrimary: 'oklch(0.62 0.2 260)',
  borderPrimary: 'oklch(0.7 0.1 270 / 0.5)',
  foregroundPositive: 'oklch(0.8 0.15 150)'
}
`

function rebrand(hue: string | undefined, files = { colors, themes }) {
  const root = mkdtempSync(join(tmpdir(), 'rebrand-'))
  roots.push(root)
  mkdirSync(root, { recursive: true })
  writeFileSync(join(root, 'colors.stylex.ts'), files.colors)
  writeFileSync(join(root, 'themes.ts'), files.themes)
  const run = (value: string | undefined) =>
    spawnSync(process.execPath, [script, ...(value === undefined ? [] : [value, root])], {
      encoding: 'utf8'
    })
  const first = run(hue)
  return {
    root,
    status: first.status,
    stdout: first.stdout,
    stderr: first.stderr,
    run,
    read: (name: 'colors.stylex.ts' | 'themes.ts') => readFileSync(join(root, name), 'utf8')
  }
}

after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

/** `[lightness, chroma, hue]` of the `oklch(...)` value of `token`. */
function valueOf(source: string, token: string) {
  const match = new RegExp(
    `${token}: 'oklch\\(\\s*([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*/\\s*[\\d.]+)?\\)'`
  ).exec(source)
  assert.ok(match, `no ${token} in\n${source}`)
  return [Number(match[1]), Number(match[2]), Number(match[3])] as const
}

await it('rejects a missing, non-numeric, or out-of-range hue and writes nothing', () => {
  for (const hue of [undefined, 'blue', '-1', '361']) {
    const result = rebrand(hue)
    assert.equal(result.status, 1, `hue ${String(hue)}`)
    assert.match(result.stderr, /Usage: node scripts\/rebrand\.ts <hue>/)
    assert.equal(result.read('colors.stylex.ts'), colors)
    assert.equal(result.read('themes.ts'), themes)
  }
})

await it('moves every primary token by the same offset and leaves the rest as written', () => {
  const result = rebrand('200')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Primary hue 255 -> 200: 6 tokens in 2 files\./)
  const light = result.read('colors.stylex.ts')
  const dark = result.read('themes.ts')
  // Each token keeps its own offset from the base hue (255 moved by -55).
  assert.equal(valueOf(light, 'backgroundPrimary')[2], 200)
  assert.equal(valueOf(light, 'backgroundPrimaryFaded')[2], 195)
  assert.equal(valueOf(light, 'borderPrimary')[2], 200)
  assert.equal(valueOf(dark, 'backgroundPrimary')[2], 205)
  assert.equal(valueOf(dark, 'borderPrimary')[2], 215)
  // Chroma is untouched, and so is the alpha of the dark border.
  assert.equal(valueOf(light, 'backgroundPrimary')[1], 0.2)
  assert.match(dark, /borderPrimary: 'oklch\([\d.]+ 0\.1 215 \/ 0\.5\)'/)
  // The text on a solid primary is a constant, and the other roles are read, never written.
  assert.match(light, /onBackgroundPrimary: 'oklch\(1 0 0\)'/)
  for (const line of colors.split('\n').filter((entry) => /Critical|Warning|Positive/.test(entry)))
    assert.ok(light.includes(line), `changed: ${line}`)
  assert.match(dark, /foregroundPositive: 'oklch\(0\.8 0\.15 150\)'/)
})

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** WCAG relative luminance of `oklch(l c h)`, clamped to the sRGB gamut. */
const luminance = (l: number, c: number, h: number) => {
  const radians = (h * Math.PI) / 180
  const a = c * Math.cos(radians)
  const b = c * Math.sin(radians)
  const lp = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mp = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sp = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return (
    0.2126 * clamp(4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp) +
    0.7152 * clamp(-1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp) +
    0.0722 * clamp(-0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp)
  )
}

await it('keeps each color as bright as it was, so the contrast ratios hold', () => {
  const result = rebrand('330')
  const light = result.read('colors.stylex.ts')
  for (const token of ['backgroundPrimary', 'borderPrimary', 'foregroundPrimary']) {
    const [l0, c0, h0] = valueOf(colors, token)
    const [l1, c1, h1] = valueOf(light, token)
    assert.notEqual(h1, h0)
    assert.notEqual(l1, l0, `${token} kept its lightness across a 75 degree move`)
    assert.ok(Math.abs(luminance(l1, c1, h1) - luminance(l0, c0, h0)) < 0.002, token)
  }
})

await it('a second run measures from the base again, so the group moves together', () => {
  const result = rebrand('200')
  assert.equal(result.run('300').status, 0)
  const light = result.read('colors.stylex.ts')
  const dark = result.read('themes.ts')
  assert.equal(valueOf(light, 'backgroundPrimary')[2], 300)
  assert.equal(valueOf(light, 'backgroundPrimaryFaded')[2], 295)
  assert.equal(valueOf(dark, 'borderPrimary')[2], 315)
})

await it('wraps a hue past the end of the wheel', () => {
  const result = rebrand('10')
  // 255 -> 10 is +115; the faded token (250) lands on 5, and a dark token (270) on 25.
  assert.equal(valueOf(result.read('colors.stylex.ts'), 'backgroundPrimaryFaded')[2], 5)
  assert.equal(valueOf(result.read('themes.ts'), 'borderPrimary')[2], 25)
})

await it('warns near a status hue and still writes, and says nothing far from all of them', () => {
  const near = rebrand('150')
  assert.equal(near.status, 0)
  assert.match(near.stderr, /Warning: hue 150 is 0 degrees from the positive hue/)
  assert.equal(valueOf(near.read('colors.stylex.ts'), 'backgroundPrimary')[2], 150)

  // The edge is 15 degrees from the critical hue (25): inside at 40 and 10, outside at 41 and 9.
  assert.match(rebrand('40').stderr, /Warning: hue 40 is 15 degrees from the critical hue/)
  assert.match(rebrand('10').stderr, /Warning: hue 10 is 15 degrees from the critical hue/)
  assert.equal(rebrand('41').stderr, '')
  assert.equal(rebrand('9').stderr, '')
  // The gap is measured around the wheel: a critical hue of 350 is 15 degrees from 5.
  const wrapped = rebrand('5', { colors: colors.replaceAll('0.2 25)', '0.2 350)'), themes })
  assert.match(wrapped.stderr, /Warning: hue 5 is 15 degrees from the critical hue/)

  const far = rebrand('300')
  assert.equal(far.stderr, '')
})

await it('stops when the files have no backgroundPrimary token', () => {
  const result = rebrand('200', { colors: 'export const lightColors = {}\n', themes })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Found no `backgroundPrimary` oklch token in colors\.stylex\.ts\./)
})

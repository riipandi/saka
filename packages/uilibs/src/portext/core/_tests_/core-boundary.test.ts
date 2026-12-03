import { describe, expect, it } from 'vitest'

// `core/` is plain TypeScript so a SolidJS app or a server can use it; one import of React or
// StyleX would tie it to this package's React build.
const sources = import.meta.glob<string>('../**/*.{ts,tsx}', {
  eager: true,
  import: 'default',
  query: '?raw'
})

const specifierPatterns = [
  /^\s*(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"]+)['"]/gm,
  /^\s*import\s*['"]([^'"]+)['"]/gm,
  /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g
]

const isForbidden = (specifier: string) =>
  /^react(?:-dom)?(?:\/|$)/.test(specifier) ||
  specifier.startsWith('@stylexjs/') ||
  (specifier.startsWith('.') && /(?:^|\/)react(?:\/|$)/.test(specifier))

const offenders = Object.entries(sources).flatMap(([path, text]) =>
  specifierPatterns
    .flatMap((pattern) => [...text.matchAll(pattern)].map((match) => match[1]!))
    .filter(isForbidden)
    .map((specifier) => `${path} imports ${specifier}`)
)

describe('portext core boundary', () => {
  it('reads the core sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThanOrEqual(3)
  })

  it('imports no React, no StyleX, and nothing from ../react', () => {
    expect(offenders).toEqual([])
  })

  it('recognizes every forbidden import form', () => {
    const forbidden = [
      'react',
      'react/jsx-runtime',
      'react-dom',
      'react-dom/client',
      '@stylexjs/stylex',
      '@stylexjs/atoms',
      '../react',
      '../react/portext-editor.component'
    ]
    const allowed = ['@portabletext/schema', './schema', 'react-resizable-panels', '../reactive']
    expect(forbidden.filter((specifier) => !isForbidden(specifier))).toEqual([])
    expect(allowed.filter(isForbidden)).toEqual([])
  })
})

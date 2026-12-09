import { describe, expect, it } from 'vitest'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import globals from '../globals.css?raw'
// oxlint-disable-next-line import/default -- Vite's `?raw` query: the file's text, as the default export
import reset from '../reset.css?raw'

/** The declarations of the first rule whose selector is `selector`, in `css`. */
function ruleOf(css: string, selector: string) {
  const match = css.match(new RegExp(`(?:^|\\n)\\s*${selector}\\s*\\{([^}]*)\\}`))
  if (!match) throw new Error(`No ${selector} rule`)
  return match[1] ?? ''
}

describe('reset.css', () => {
  // A pseudo-element cannot sit inside `:where()`: the entry is dropped, and a rule that has only
  // that entry compiles to `:where(){…}` and never applies. The `*::before` and `*::after` entries
  // of the two universal rules are dropped the same way and left alone: `globals.css` sets
  // `box-sizing` on the pseudo-elements itself, and a border style on them would draw a border for
  // any pseudo-element that sets only a width.
  it('has no rule that selects a pseudo-element inside :where()', () => {
    const dead = [...reset.matchAll(/:where\(([^)]*)\)/g)]
      .flatMap((match) => (match[1] ?? '').split(','))
      .map((entry) => entry.trim())
      .filter((entry) => /::[\w-]+/.test(entry) && !/^\*::(before|after)$/.test(entry))
    expect(dead).toEqual([])
  })

  it('names no custom property that no stylesheet defines', () => {
    expect(reset).not.toContain('--color-text-secondary')
  })
})

describe('globals.css', () => {
  const body = ruleOf(globals, 'body')

  it('sizes the page by the dynamic viewport, so a phone toolbar does not overflow it', () => {
    expect(body).toMatch(/min-height:\s*100dvh/)
    expect(globals).not.toMatch(/\b100vh\b/)
  })

  it('paints the body with the page and text colors of the theme', () => {
    expect(body).toMatch(/background-color:\s*var\(--color-page\)/)
    expect(body).toMatch(/color:\s*var\(--color-text\)/)
  })
})

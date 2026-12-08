import { getCountries } from 'react-phone-number-input'
import { describe, expect, it } from 'vitest'
import { hasFlag, titled } from './phone-flags'

describe('phone flags', () => {
  it('has a flag for every country the field offers', () => {
    expect(getCountries().filter((country) => !hasFlag(country))).toStrictEqual([])
  })

  it('puts the country name in the flag as its title, escaped', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><path d="M0 0"/></svg>'
    expect(titled(svg, 'Åland Islands')).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><title>Åland Islands</title><path d="M0 0"/></svg>'
    )
    expect(titled(svg, '<img src=x onerror=alert(1)> & Co')).toContain(
      '<title>&lt;img src=x onerror=alert(1)&gt; &amp; Co</title>'
    )
    expect(titled(svg, '')).toBe(svg)
  })
})

describe('a hostile country name', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><path d="M0 0"/></svg>'

  it.each([
    '<img src=x onerror=alert(1)>',
    '</title><script>alert(1)</script>',
    '"><svg onload=alert(1)>',
    "$&$'$`"
  ])('is drawn as the flag title, not as markup: %s', (name) => {
    const host = document.createElement('div')
    host.innerHTML = titled(svg, name)
    // One SVG, one title with the name as text, and nothing else the name could have opened.
    expect(host.querySelectorAll('*')).toHaveLength(3)
    expect(host.querySelector('svg > title')?.textContent).toBe(name)
    expect(host.querySelector('img, script, [onload], [onerror]')).toBeNull()
    expect(host.querySelectorAll('path')).toHaveLength(1)
  })
})

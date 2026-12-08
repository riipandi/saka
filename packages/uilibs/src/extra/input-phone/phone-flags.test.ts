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

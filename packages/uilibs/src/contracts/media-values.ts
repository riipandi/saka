import { expect } from 'storybook/test'
import { mediaRules } from './motion'

/**
 * Asserts what a media query sets on `element` without turning the query on, which a play cannot
 * do for `(pointer: coarse)` or `(hover: none)`: a rule of that query that matches the element
 * holds `property` and, taken as a length beside the element (so a token variable resolves as it
 * does there), computes to `expected`.
 */
export async function expectMediaValue(
  element: Element,
  query: string,
  property: string,
  expected: string
) {
  const probe = document.createElement('div')
  element.parentElement!.append(probe)
  try {
    const resolved = mediaRules(element, query)
      .map((rule) => rule.style.getPropertyValue(property))
      .filter(Boolean)
      .map((value) => {
        probe.style.setProperty(property, value)
        return getComputedStyle(probe).getPropertyValue(property)
      })
    await expect(resolved, `${property} under ${query}`).toContain(expected)
  } finally {
    probe.remove()
  }
}

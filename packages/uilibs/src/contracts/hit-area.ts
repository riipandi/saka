import { expect } from 'storybook/test'

/** The WCAG 2.5.8 minimum target, in px. */
export const minTarget = 24

const used = (value: string) => Number.parseFloat(value) || 0

/**
 * The box a control answers a pointer in: the element, or its `::after` hit area when that is
 * larger. A hit area is a positioned pseudo-element, so its used size reads from computed style.
 */
export function hitSize(element: Element) {
  const own = element.getBoundingClientRect()
  const after = getComputedStyle(element, '::after')
  return {
    width: Math.max(own.width, used(after.width)),
    height: Math.max(own.height, used(after.height))
  }
}

/** The control reaches `min` px in both directions, counting its `::after` hit area. */
export async function expectHitArea(element: Element, min = minTarget) {
  const { width, height } = hitSize(element)
  await expect(width).toBeGreaterThanOrEqual(min)
  await expect(height).toBeGreaterThanOrEqual(min)
}

/**
 * The gap between two neighboring items of a list belongs to one of them: a pointer at its middle
 * resolves to an item (so the hover holds and a click lands) rather than to the list behind. The
 * boxes must leave a real gap to test; the items' own boxes are measured, so a hit area that grew
 * the layout would show up in the gap itself.
 */
export async function expectGapOwned(first: Element, second: Element) {
  const [a, b] = [first.getBoundingClientRect(), second.getBoundingClientRect()]
  // Items of a row sit side by side; items of a column sit one under the other.
  const along = Math.abs(a.left - b.left) > Math.abs(a.top - b.top) ? 'x' : 'y'
  const [near, far] = (along === 'x' ? a.left < b.left : a.top < b.top) ? [a, b] : [b, a]
  const gap = along === 'x' ? far.left - near.right : far.top - near.bottom
  await expect(gap).toBeGreaterThan(0)
  const point =
    along === 'x'
      ? [near.right + gap / 2, (near.top + near.bottom) / 2]
      : [(near.left + near.right) / 2, near.bottom + gap / 2]
  const hit = document.elementFromPoint(point[0] ?? 0, point[1] ?? 0)
  await expect(hit === first || hit === second).toBe(true)
}

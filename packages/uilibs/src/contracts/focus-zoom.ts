import { mediaRules } from './motion'

const COARSE = '(pointer: coarse)'
const MIN_PX = 16
const NON_TEXT_INPUTS = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
  'date',
  'datetime-local',
  'month',
  'time',
  'week'
])
const FIELDS =
  'input, textarea, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]'

function takesText(element: Element) {
  return !(element instanceof HTMLInputElement) || !NON_TEXT_INPUTS.has(element.type)
}

// Base UI's hidden select input is 1 px and aria-hidden: nothing focuses it by touch.
function isHidden(element: Element) {
  if (element.closest('[aria-hidden="true"], [inert]')) return true
  const { width, height } = element.getBoundingClientRect()
  return width < 2 || height < 2
}

// A coarse pointer rule is not on in the desktop engine the tests run in, so its value is read from
// the rule and resolved beside the field (a token variable and a rem resolve as they do there). A
// field whose size is inherited (`font-size: inherit`, so the same as its parent's) takes the size
// its parent has on a touch screen. shortcut: an own size that happens to equal the parent's
// computed size is read as inherited; a false pass, never a false failure.
function touchFontSize(element: Element): number {
  const sizes = mediaRules(element, COARSE)
    .map((rule) => rule.style.getPropertyValue('font-size'))
    .filter(Boolean)
  const rule = sizes.at(-1)
  const computed = Number.parseFloat(getComputedStyle(element).fontSize)
  if (!rule) {
    const parent = element.parentElement
    const inherited = parent && Number.parseFloat(getComputedStyle(parent).fontSize) === computed
    return inherited ? touchFontSize(parent) : computed
  }
  const probe = document.createElement('div')
  element.parentElement!.append(probe)
  try {
    probe.style.fontSize = rule
    return Number.parseFloat(getComputedStyle(probe).fontSize)
  } finally {
    probe.remove()
  }
}

/**
 * Describes each visible text field under `root` whose font size on a touch screen is under 16 px:
 * iOS Safari zooms the page when such a field takes the focus, and the zoom stays after the focus
 * leaves. The size is the one a `(pointer: coarse)` rule sets, else the computed size. Since v0.11.0.
 */
export function focusZoomOffenders(root: ParentNode) {
  return Array.from(root.querySelectorAll(FIELDS))
    .filter((element) => takesText(element) && !isHidden(element))
    .map((element) => ({ element, size: touchFontSize(element) }))
    .filter(({ size }) => size < MIN_PX)
    .map(({ element, size }) => {
      const slot = element.getAttribute('data-slot') ?? element.getAttribute('role')
      const name = element.getAttribute('aria-label') ?? element.getAttribute('name')
      return `<${element.localName}${slot ? ` ${slot}` : ''}${name ? ` "${name}"` : ''}> is ${size}px`
    })
}

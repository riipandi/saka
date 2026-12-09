import { embedFrame } from './embed'
import { isSafeImageSrc, isSafeLinkHref } from './safe-url'

// HTML an author wrote, made safe to show, in two ways. Both are pure: no DOM of the page is
// touched, and the results are strings.
//
// 1. `sanitizeInlineHtml` is the `inline` mode: the HTML goes into the page itself, so everything
//    that can run or load is removed (an allowlist, not a blocklist).
// 2. `buildSnippetSrcdoc` is the `isolated` mode: the author's HTML, CSS, and JavaScript run in a
//    sandboxed frame the page never trusts. The frame is the boundary, so this only builds the
//    document; the host sets `sandbox='allow-scripts'` (never `allow-same-origin`).
//
// A `DOMPurify` dependency was considered and not added; the allowlist is narrow on purpose.

const htmlNamespace = 'http://www.w3.org/1999/xhtml'

/** Tags kept, with their children. Text-level and block tags only. */
const allowedTags = new Set([
  'a',
  'abbr',
  'address',
  'article',
  'aside',
  'b',
  'blockquote',
  'br',
  'caption',
  'cite',
  'code',
  'dd',
  'del',
  'details',
  'div',
  'dl',
  'dt',
  'em',
  'figcaption',
  'figure',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'i',
  'img',
  'ins',
  'kbd',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  'q',
  's',
  'samp',
  'section',
  'small',
  'span',
  'strong',
  'sub',
  'summary',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'time',
  'tr',
  'u',
  'ul',
  'var',
  'wbr'
])

/**
 * Tags removed together with everything in them: their content is code, markup of another
 * language, or text the page must not show. Any other tag that is not allowed is unwrapped (its
 * children stay), so `<form><b>x</b></form>` keeps its text.
 */
const droppedTags = new Set([
  'applet',
  'base',
  'embed',
  'frame',
  'frameset',
  'head',
  'link',
  'math',
  'meta',
  'noembed',
  'noframes',
  'noscript',
  'object',
  'plaintext',
  'script',
  'select',
  'style',
  'svg',
  'template',
  'textarea',
  'title',
  'xmp'
])

const digits = /^\d{1,5}$/
const keepDigits = (value: string) => (digits.test(value.trim()) ? value.trim() : null)
const keepText = (value: string) => value

/** The attributes kept by name, with what each is allowed to hold (`null` drops it). */
const globalAttributes: Record<string, (value: string) => string | null> = {
  title: keepText,
  lang: (value) => (/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/.test(value) ? value : null),
  dir: (value) => (['ltr', 'rtl', 'auto'].includes(value) ? value : null)
}
const tagAttributes: Record<string, Record<string, (value: string) => string | null>> = {
  a: { href: (value) => (isSafeLinkHref(value) ? value.trim() : null) },
  img: {
    src: (value) => (isSafeImageSrc(value) ? value.trim() : null),
    alt: keepText,
    width: keepDigits,
    height: keepDigits
  },
  td: { colspan: keepDigits, rowspan: keepDigits },
  th: {
    colspan: keepDigits,
    rowspan: keepDigits,
    scope: (v) => (/^(?:row|col)(?:group)?$/.test(v) ? v : null)
  },
  ol: { start: keepDigits },
  details: { open: () => '' }
}

/** Walks the inert `source` tree into `target`, a tree of the same document `clean` makes. */
function copyChildren(source: Node, target: Element, clean: Document) {
  for (const child of source.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      target.append(clean.createTextNode(child.nodeValue ?? ''))
      continue
    }
    if (!(child instanceof Element)) continue // comments, instructions, CDATA
    const tag = child.localName
    // An element of another namespace (SVG, MathML) is never one of ours, whatever its name.
    if (child.namespaceURI !== htmlNamespace || droppedTags.has(tag)) continue
    if (tag === 'iframe') {
      const frame = embedFrame(child.getAttribute('src') ?? '')
      if (frame?.provider !== 'youtube' && frame?.provider !== 'vimeo') continue
      // The sandbox is set on the next lines, from the embed frame; the lint rule reads only the call.
      // oxlint-disable-next-line react/iframe-missing-sandbox
      const iframe = clean.createElement('iframe')
      iframe.setAttribute('src', frame.src)
      iframe.setAttribute('sandbox', frame.sandbox)
      iframe.setAttribute('referrerpolicy', frame.referrerPolicy)
      iframe.setAttribute('loading', 'lazy')
      iframe.setAttribute('title', child.getAttribute('title') ?? 'Embedded video')
      iframe.setAttribute('allowfullscreen', '')
      target.append(iframe)
      continue
    }
    if (!allowedTags.has(tag)) {
      copyChildren(child, target, clean)
      continue
    }
    const element = clean.createElement(tag)
    const rules = { ...globalAttributes, ...tagAttributes[tag] }
    for (const { name, value } of child.attributes) {
      const kept = Object.hasOwn(rules, name) ? rules[name]!(value) : null
      if (kept !== null) element.setAttribute(name, kept)
    }
    if (tag === 'a' && child.getAttribute('target')?.trim().toLowerCase() === '_blank') {
      element.setAttribute('target', '_blank')
      element.setAttribute('rel', 'noopener noreferrer')
    }
    if (tag === 'img') {
      element.setAttribute('loading', 'lazy')
      // A remote image must not learn which page, or which draft, the reader is on.
      element.setAttribute('referrerpolicy', 'no-referrer')
    }
    copyChildren(child, element, clean)
    target.append(element)
  }
}

/** One pass: parse `html` inertly and write out only what the allowlist keeps. */
function sanitizeOnce(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  const clean = document.implementation.createHTMLDocument('')
  copyChildren(parsed.body, clean.body, clean)
  return clean.body.innerHTML
}

const escapeText = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/**
 * `html` with only the allowlist kept: text-level and block tags, `href` and `src` that
 * `safe-url.ts` accepts, and a few harmless attributes. Everything that can run or load is gone:
 * scripts, styles, event handlers, `style` and `class`, forms, objects, SVG and MathML, and every
 * `iframe` that is not a YouTube or Vimeo player (which is rebuilt, with the embed sandbox and
 * referrer policy). The result is safe to set as `innerHTML`. The empty string without a
 * `DOMParser` (server rendering).
 *
 * Mutation XSS is closed two ways: the tags whose parsing differs between an inert document and a
 * live one (`noscript`, `style`, `template`, SVG, MathML, `form`) never reach the output, and the
 * output must survive being parsed and written again unchanged, or it is replaced by its text.
 * Since v0.3.0.
 */
export function sanitizeInlineHtml(html: string): string {
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') return ''
  const once = sanitizeOnce(html)
  if (sanitizeOnce(once) === once) return once
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  return escapeText(parsed.body.textContent ?? '')
}

// ── Isolated mode ────────────────────────────────────────────────────────────────────────────

/**
 * What the frame may load: no network, inline code and style, and images and fonts over
 * `https`. The first five directives are the rule; `base-uri` and `form-action` are added because
 * `default-src` does not cover them, so a `<base>` or a `<form>`
 * of the author's cannot redirect what the frame resolves or submits. Since v0.3.0.
 */
export const snippetContentSecurityPolicy =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src https: data:; font-src https: data:; base-uri 'none'; form-action 'none'"

/**
 * The tallest a frame is made, in CSS pixels: the host never trusts the number the frame sends.
 * Since v0.3.0.
 */
export const snippetMaxHeight = 2000

/** Since v0.3.0. */
export const snippetHeightMessage = 'portext-snippet-height'

/**
 * The height a `message` from a snippet frame asks for, whole CSS pixels from 0 to
 * `snippetMaxHeight`, or `null` when it is not that message. The host also has to check that
 * `event.source` is the frame's own `contentWindow`: the frame can send anything. Since v0.3.0.
 */
export function readSnippetHeight(data: unknown): number | null {
  if (typeof data !== 'object' || data === null) return null
  const message = data as { type?: unknown; height?: unknown }
  if (message.type !== snippetHeightMessage) return null
  const { height } = message
  if (typeof height !== 'number' || !Number.isFinite(height)) return null
  return Math.min(Math.max(Math.ceil(height), 0), snippetMaxHeight)
}

// Runs before the author's script, so an error there does not stop the reports. It measures the
// `<html>` box, not `scrollHeight`, which never goes below the height of the frame.
const heightScript = `(function(){var send=function(){parent.postMessage({type:${JSON.stringify(snippetHeightMessage)},height:Math.ceil(document.documentElement.getBoundingClientRect().height)},'*')};addEventListener('load',send);if(typeof ResizeObserver==='function')new ResizeObserver(send).observe(document.documentElement);send()})()`

/** `text` as the body of an element that ends at `closing`: the author cannot close it early. */
const inElement = (text: string, closing: 'script' | 'style') =>
  text.replaceAll(new RegExp(`</(${closing})`, 'gi'), '<\\/$1')

/** Since v0.3.0. */
export interface PortextSnippetCode {
  html: string
  css: string
  js: string
}

/**
 * The `srcdoc` of the sandboxed frame of an `isolated` snippet: the content security policy first
 * (a policy applies to what comes after it), then the height reporter, a light color scheme, the
 * author's CSS and HTML,
 * and the author's JavaScript last. The frame must be `sandbox='allow-scripts'` and never
 * `allow-same-origin`, so the code has an opaque origin and cannot reach the page, its cookies, or
 * its storage. Since v0.3.0.
 */
export function buildSnippetSrcdoc({ html, css, js }: PortextSnippetCode): string {
  return [
    '<!doctype html>',
    '<html><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${snippetContentSecurityPolicy}">`,
    `<script>${heightScript}</script>`,
    // A light canvas whatever the page's theme, so HTML that names no colors stays readable; the
    // author's CSS comes after and can still choose otherwise.
    '<meta name="color-scheme" content="light">',
    `<style>${inElement(css, 'style')}</style>`,
    '</head><body>',
    html,
    `<script>${inElement(js, 'script')}</script>`,
    '</body></html>'
  ].join('')
}

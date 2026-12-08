import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { embedFrame } from '../core/embed'
import { isSafeImageSrc, isSafeLinkHref } from '../core/safe-url'
import { sanitizeInlineHtml } from '../core/sanitize'
import { PortextEmbed } from './embed-frame'
import type { PortextViewerLabels } from './labels'
import { isStyle, styleRoles, styleStyles } from './prose-maps'
import { prose } from './prose.stylex'

// The `inline` mode of a snippet: the author's HTML, sanitized by `core/sanitize.ts`, drawn in
// the page with the prose styles. A StyleX sheet cannot select a tag, so the sanitized markup is
// not set as `innerHTML`: it is read into elements and each tag takes the class of its prose
// style, as the viewer's own components do. The sanitizer already kept only an allowlist; the
// `href`, `src`, and iframe checks here are a second line, so a change to either does not open a hole.

const voidTags = new Set(['br', 'hr', 'img', 'wbr'])
const headings = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const bullets = [prose.bullet1, prose.bullet2, prose.bullet3] as const

interface Context {
  /** How deep in lists the node is: 0 outside one. */
  depth: number
  /** The list the node's parent is, for an item's marker. */
  list: 'ul' | 'ol' | null
  /** Whether the node is inside a `pre`: its `code` is the block's own text, not inline code. */
  inPre: boolean
  labels: Pick<PortextViewerLabels, 'embedProvider' | 'embedTitle'>
}

function attributesOf(element: Element, tag: string) {
  const props: Record<string, unknown> = {}
  for (const { name, value } of element.attributes) {
    switch (name) {
      case 'href':
        if (tag === 'a' && isSafeLinkHref(value)) props.href = value
        break
      case 'src':
        if (tag === 'img' && isSafeImageSrc(value)) props.src = value
        break
      case 'target':
        if (tag === 'a' && value === '_blank') props.target = '_blank'
        break
      case 'rel':
        if (tag === 'a') props.rel = 'noopener noreferrer'
        break
      case 'colspan':
        props.colSpan = Number(value)
        break
      case 'rowspan':
        props.rowSpan = Number(value)
        break
      case 'open':
        props.open = true
        break
      case 'alt':
      case 'title':
      case 'lang':
      case 'dir':
      case 'scope':
        props[name] = value
        break
      case 'start':
      case 'width':
      case 'height':
        props[name] = Number(value)
        break
      default:
    }
  }
  if (tag === 'img') {
    props.loading = 'lazy'
    props.referrerPolicy = 'no-referrer'
  }
  return props
}

function styleOf(tag: string, { depth, list, inPre }: Context, index: number) {
  if (tag === 'p') return stylex.props(prose.block)
  if (headings.has(tag) && isStyle(tag))
    return stylex.props(prose.block, styleRoles[tag], styleStyles[tag])
  switch (tag) {
    case 'blockquote':
      return stylex.props(prose.block, prose.blockquote)
    case 'ul':
    case 'ol':
      return stylex.props(depth === 0 ? prose.viewerList : prose.viewerListNested)
    case 'li':
      return stylex.props(
        prose.viewerItem,
        index === 0 && prose.viewerItemFirst,
        prose.marker,
        list === 'ul' && bullets[Math.min(Math.max(depth, 1), 3) - 1],
        list === 'ol' && prose.number
      )
    case 'code':
      return inPre ? {} : stylex.props(prose.inlineCode)
    case 'pre':
      return stylex.props(prose.codeBlock)
    case 'a':
      return stylex.props(prose.link)
    case 'hr':
      return stylex.props(prose.divider)
    case 'img':
      return stylex.props(prose.image)
    case 'table':
      return stylex.props(prose.table)
    case 'td':
      return stylex.props(prose.cell)
    case 'th':
      return stylex.props(prose.cell, prose.headerCell)
    default:
      return {}
  }
}

function renderChildren(parent: Node, context: Context): React.ReactNode[] {
  let item = 0
  return [...parent.childNodes].map((child, position) => {
    const index = child instanceof Element && child.localName === 'li' ? item++ : 0
    return renderNode(child, position, context, index)
  })
}

function renderNode(node: Node, key: number, context: Context, index: number): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue
  if (!(node instanceof Element)) return null
  const tag = node.localName
  if (tag === 'iframe') {
    // The sanitizer rebuilt it from `embedFrame`; build it once more from the same function.
    const frame = embedFrame(node.getAttribute('src') ?? '')
    return frame ? <PortextEmbed key={key} url={frame.src} labels={context.labels} /> : null
  }
  const nested: Context = {
    ...context,
    depth: tag === 'ul' || tag === 'ol' ? context.depth + 1 : context.depth,
    list: tag === 'ul' || tag === 'ol' ? tag : context.list,
    inPre: context.inPre || tag === 'pre'
  }
  const props = {
    key,
    ...attributesOf(node, tag),
    ...styleOf(tag, tag === 'ul' || tag === 'ol' ? context : nested, index),
    ...(tag === 'li' && context.list === 'ol' ? { 'data-number': index + 1 } : null)
  }
  if (tag === 'table') {
    return (
      <div key={key} {...stylex.props(prose.viewerTableBox)}>
        {React.createElement(tag, { ...props, key: undefined }, ...renderChildren(node, nested))}
      </div>
    )
  }
  return voidTags.has(tag)
    ? React.createElement(tag, props)
    : React.createElement(tag, props, ...renderChildren(node, nested))
}

export interface PortextInlineHtmlProps {
  /** The author's HTML: it is sanitized here, so pass it as it was written. */
  html: string
  labels: Pick<PortextViewerLabels, 'embedProvider' | 'embedTitle'>
}

/** `html` sanitized and drawn with the prose styles; nothing without a `DOMParser` (server rendering). */
export function PortextInlineHtml({ html, labels }: PortextInlineHtmlProps) {
  const body = React.useMemo(() => {
    const clean = sanitizeInlineHtml(html)
    if (clean === '' || typeof DOMParser === 'undefined') return null
    return new DOMParser().parseFromString(clean, 'text/html').body
  }, [html])
  if (!body) return null
  return <>{renderChildren(body, { depth: 0, list: null, inPre: false, labels })}</>
}

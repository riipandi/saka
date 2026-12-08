import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { buildSnippetSrcdoc, readSnippetHeight } from '../core/sanitize'
import { snippetStyles as s } from './node-views/node-views.stylex'
import { prose } from './prose.stylex'

/** The height of a frame before it has said how tall its content is. */
const startHeight = 96

function useDebounced<T>(value: T, wait: number): T {
  const [settled, setSettled] = React.useState(value)
  React.useEffect(() => {
    if (wait <= 0) return undefined
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return wait <= 0 ? value : settled
}

export interface PortextSnippetFrameProps {
  html: string
  css: string
  js: string
  /** The name of the frame. */
  title: string
  /** What shows when there is no code to run. */
  empty: string
  /** Milliseconds of quiet before a change of code reaches the frame; the editor waits, the viewer does not. */
  debounce?: number
}

/**
 * The `isolated` mode of a snippet, in the editor and in the viewer: the author's HTML, CSS,
 * and JavaScript run in `<iframe sandbox='allow-scripts' srcdoc>`. The frame never gets
 * `allow-same-origin`, so its code has an opaque origin and cannot reach this page, its cookies, or
 * its storage. The frame says how tall it is by `postMessage`; a message counts only when its
 * `event.source` is this frame's own `contentWindow` (any page, or another frame, can post to this
 * one), and `readSnippetHeight` clamps the number.
 */
export function PortextSnippetFrame({
  html,
  css,
  js,
  title,
  empty,
  debounce = 0
}: PortextSnippetFrameProps) {
  const code = React.useMemo(() => ({ html, css, js }), [html, css, js])
  const settled = useDebounced(code, debounce)
  const srcDoc = React.useMemo(() => buildSnippetSrcdoc(settled), [settled])
  const frame = React.useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = React.useState(startHeight)

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source === null || event.source !== frame.current?.contentWindow) return
      const next = readSnippetHeight(event.data)
      if (next !== null) setHeight(next)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  if (html.trim() === '' && css.trim() === '' && js.trim() === '') {
    return <div {...stylex.props(prose.empty)}>{empty}</div>
  }
  return (
    <iframe
      ref={frame}
      title={title}
      sandbox='allow-scripts'
      loading='lazy'
      srcDoc={srcDoc}
      {...stylex.props(s.iframe(height))}
    />
  )
}

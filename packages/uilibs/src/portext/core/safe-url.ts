// The protocol rule for URLs the editor keeps and renders: one place, shared by paste, the link and
// image commands, and the DOM output of the ProseMirror schema.

// The same protocol list as `uriLooksSafe` of `@portabletext/toolkit` (the viewer uses that one); a relative reference has no protocol and is safe.
export const linkProtocols: readonly string[] = ['http:', 'https:', 'mailto:', 'tel:']
export const imageProtocols: readonly string[] = ['http:', 'https:']

/** Whether `url` is relative or its protocol is one of `protocols`. Since v0.3.0. */
export function hasSafeProtocol(url: string, protocols: readonly string[]): boolean {
  const trimmed = url.trim()
  // A colon that comes after `/`, `?`, or `#` is part of a path, not a protocol.
  if (!/^[^/?#]*:/.test(trimmed)) return true
  const parsed = URL.parse(trimmed)
  return parsed !== null && protocols.includes(parsed.protocol)
}

/**
 * A link `href` that may become an `<a href>`: `http`, `https`, `mailto`, `tel`, or relative.
 * Since v0.3.0.
 */
export const isSafeLinkHref = (href: string) => hasSafeProtocol(href, linkProtocols)

/** An image `src` that may load: `http`, `https`, or relative. Since v0.3.0. */
export const isSafeImageSrc = (src: string) => hasSafeProtocol(src, imageProtocols)

/** An absolute `http` or `https` URL, the only kind an embed keeps. Since v0.3.0. */
export function isHttpUrl(url: string): boolean {
  const parsed = URL.parse(url.trim())
  return parsed !== null && (parsed.protocol === 'https:' || parsed.protocol === 'http:')
}

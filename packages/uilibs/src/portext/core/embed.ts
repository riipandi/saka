// The embed provider allowlist. A URL either belongs to a provider whose pages can be
// embedded, or it does not; every URL that matches nothing stays a link. `embedFrame` builds what
// an iframe for a match is made of; rendering it is the React layer's and the
// sanitizer's (`./sanitize`).

/** Since v0.3.0. */
export const portextEmbedProviders = ['youtube', 'vimeo', 'twitter', 'codepen', 'figma'] as const

/** Since v0.3.0. */
export type PortextEmbedProvider = (typeof portextEmbedProviders)[number]

/** Since v0.3.0. */
export interface PortextEmbedMatch {
  provider: PortextEmbedProvider
  /** The URL as given, trimmed: an embed exports as this exact string, so the text round-trips. */
  url: string
}

interface ProviderRule {
  provider: PortextEmbedProvider
  hosts: readonly string[]
  /** True when the path (and query) of a URL on one of the `hosts` is an embeddable page. */
  accepts: (url: URL) => boolean
}

const id = '[\\w-]+'
const pathMatches = (pattern: RegExp) => (url: URL) => pattern.test(url.pathname)

// A profile, a channel, or a site root is not an embeddable page, so each rule names the paths of
// one piece of content. `x.com` is Twitter's current host; the provider keeps its old name.
const rules: readonly ProviderRule[] = [
  {
    provider: 'youtube',
    hosts: ['youtube.com', 'www.youtube.com', 'm.youtube.com'],
    accepts: (url) =>
      (url.pathname === '/watch' && /^[\w-]+$/.test(url.searchParams.get('v') ?? '')) ||
      pathMatches(new RegExp(`^/(?:shorts|embed|live)/${id}/?$`))(url)
  },
  { provider: 'youtube', hosts: ['youtu.be'], accepts: pathMatches(new RegExp(`^/${id}/?$`)) },
  {
    provider: 'vimeo',
    hosts: ['vimeo.com', 'www.vimeo.com'],
    // `/<id>` and an unlisted video's `/<id>/<hash>`.
    accepts: pathMatches(/^\/\d+(?:\/[0-9a-f]+)?\/?$/)
  },
  { provider: 'vimeo', hosts: ['player.vimeo.com'], accepts: pathMatches(/^\/video\/\d+\/?$/) },
  {
    provider: 'twitter',
    hosts: ['twitter.com', 'www.twitter.com', 'mobile.twitter.com', 'x.com', 'www.x.com'],
    accepts: pathMatches(new RegExp(`^/${id}/status/\\d+/?$`))
  },
  {
    provider: 'codepen',
    hosts: ['codepen.io', 'www.codepen.io'],
    accepts: pathMatches(new RegExp(`^/${id}/(?:pen|full|details|embed)/${id}/?$`))
  },
  {
    provider: 'figma',
    hosts: ['figma.com', 'www.figma.com'],
    accepts: pathMatches(new RegExp(`^/(?:file|design|proto|board)/${id}(?:/[^/]*)?/?$`))
  }
]

/**
 * The provider of an embeddable URL, or `null`. Only `http` and `https` URLs without credentials
 * match, so a `javascript:` or `data:` URL never does. Since v0.3.0.
 */
export function matchEmbed(input: string | URL): PortextEmbedMatch | null {
  const text = typeof input === 'string' ? input.trim() : input.href
  const url = URL.parse(text)
  if (!url) return null
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password) return null
  const rule = rules.find((candidate) => candidate.hosts.includes(url.hostname))
  return rule?.accepts(url) ? { provider: rule.provider, url: text } : null
}

/**
 * The `sandbox` of every embed iframe: the provider's scripts run, on the provider's own origin.
 * Since v0.3.0.
 */
export const embedSandbox = 'allow-scripts allow-same-origin allow-popups'
/** Since v0.3.0. */
export const embedReferrerPolicy = 'strict-origin-when-cross-origin'

/** Since v0.3.0. */
export interface PortextEmbedFrame {
  provider: PortextEmbedProvider
  /** The iframe `src`: the provider's player or embed page, never the URL that was matched. */
  src: string
  sandbox: typeof embedSandbox
  referrerPolicy: typeof embedReferrerPolicy
}

const segments = (url: URL) => url.pathname.split('/').filter(Boolean)

// Every id below was already checked against `[\w-]+` (or digits) by `matchEmbed`'s rules.
function frameSrc({ provider, url: text }: PortextEmbedMatch): string | null {
  const url = URL.parse(text)
  if (!url) return null
  const [first, second, third] = segments(url)
  switch (provider) {
    case 'youtube': {
      const video =
        url.hostname === 'youtu.be'
          ? first
          : url.pathname === '/watch'
            ? url.searchParams.get('v')
            : second
      return video ? `https://www.youtube.com/embed/${encodeURIComponent(video)}` : null
    }
    case 'vimeo': {
      const [video, hash] =
        url.hostname === 'player.vimeo.com' ? [second, undefined] : [first, second]
      if (!video) return null
      return `https://player.vimeo.com/video/${video}${hash ? `?h=${hash}` : ''}`
    }
    case 'twitter':
      return third ? `https://platform.twitter.com/embed/Tweet.html?id=${third}` : null
    case 'codepen':
      return first && third ? `https://codepen.io/${first}/embed/${third}` : null
    case 'figma':
      return `https://www.figma.com/embed?embed_host=portext&url=${encodeURIComponent(url.href)}`
    default:
      return null
  }
}

/** What an iframe for `input` is made of, or `null` when no provider embeds it. Since v0.3.0. */
export function embedFrame(input: string | URL): PortextEmbedFrame | null {
  const match = matchEmbed(input)
  const src = match && frameSrc(match)
  return match && src
    ? { provider: match.provider, src, sandbox: embedSandbox, referrerPolicy: embedReferrerPolicy }
    : null
}

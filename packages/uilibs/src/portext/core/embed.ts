// The embed provider allowlist (D11). Only matching lives here: a URL either belongs to a provider
// whose pages can be embedded, or it does not. Building the iframe `src` and rendering it are
// phase 9; every URL that matches nothing stays a link.

export const portextEmbedProviders = ['youtube', 'vimeo', 'twitter', 'codepen', 'figma'] as const

export type PortextEmbedProvider = (typeof portextEmbedProviders)[number]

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
 * match, so a `javascript:` or `data:` URL never does.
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

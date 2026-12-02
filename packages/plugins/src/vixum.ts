import type { IncomingMessage } from 'node:http'
import { createServer, type Plugin, type PluginOption, type ViteDevServer } from 'vite'

export interface VixumOptions {
  /** The route tree TanStack Router generates (`generatedRouteTree` in tsr.config.json), from the root. */
  routeTree: string
  /**
   * Plugins for the throwaway server that reads the route table at build time. The routes import
   * modules that need a transform to run at all (StyleX throws when called uncompiled), so the app's
   * transforms go here. A factory: each server needs its own plugin instances.
   */
  plugins?: () => PluginOption[]
}

/** One navigable route: its full path and the page meta its `staticData` declares. */
interface RouteEntry {
  path: string
  title?: string
  description?: string
}

/** The slice of `@tanstack/react-router` this plugin calls, loaded through Vite's SSR graph. */
interface RouterModule {
  createRouter: (options: { routeTree: unknown; history: unknown }) => {
    routesByPath: Record<string, RouteNode>
  }
  createMemoryHistory: () => unknown
}

const isRouterModule = (
  mod: Record<string, unknown>
): mod is Record<string, unknown> & RouterModule =>
  typeof mod['createRouter'] === 'function' && typeof mod['createMemoryHistory'] === 'function'

/** A route's text is a string or a function returning one (the webapp's messages are functions). */
function text(value: unknown): string | undefined {
  const resolved = typeof value === 'function' ? Reflect.apply(value, undefined, []) : value
  return typeof resolved === 'string' ? resolved : undefined
}

interface RouteNode {
  parentRoute?: RouteNode
  options: { staticData?: { pageTitle?: unknown; pageDescription?: unknown } }
}

/**
 * The route table from the route tree itself: a router built over it lists exactly the full paths
 * TanStack Router can navigate to, and each route's title and description are the nearest ones
 * up its parent chain, the way `__root.tsx` picks the title from the deepest match.
 */
async function readRoutes(server: ViteDevServer, routeTree: string): Promise<RouteEntry[]> {
  const tree = await server.ssrLoadModule(routeTree)
  const lib = await server.ssrLoadModule('@tanstack/react-router')
  if (!isRouterModule(lib)) throw new Error('@tanstack/react-router has no createRouter')
  const router = lib.createRouter({
    routeTree: tree['routeTree'],
    history: lib.createMemoryHistory()
  })
  return Object.entries(router.routesByPath).map(([path, route]) => {
    const entry: RouteEntry = { path }
    for (let node: RouteNode | undefined = route; node; node = node.parentRoute) {
      const { pageTitle, pageDescription } = node.options.staticData ?? {}
      if (entry.title === undefined) entry.title = text(pageTitle)
      if (entry.description === undefined) entry.description = text(pageDescription)
    }
    return entry
  })
}

const readBody = (req: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => (body += chunk))
    req.on('end', () => resolve(body))
    req.on('error', reject)
  })

/**
 * The Vite side of vixum (`crates/vixum`): the Rust server renders every document, so Vite has
 * no index.html. In dev it runs the server's document through `transformIndexHtml` (the HMR
 * client, the React preamble, other plugins' tags) and answers the route table; a build writes
 * the route table to `routes.json`, beside the manifest the server reads its entry tags from.
 */
export function vixum(opts: VixumOptions): Plugin {
  let root = process.cwd()
  return {
    name: 'vixum',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use('/__vixum/transform', (req, res, next) => {
        if (req.method !== 'POST') {
          next()
          return
        }
        const url = new URL(req.url ?? '/', 'http://vixum').searchParams.get('url') ?? '/'
        readBody(req)
          .then((html) => server.transformIndexHtml(url, html))
          .then((html) => {
            res.setHeader('content-type', 'text/html; charset=utf-8')
            res.end(html)
          })
          .catch(next)
      })
      // Read per request through the SSR module graph, so a route file edit shows up at once.
      server.middlewares.use('/__vixum/routes.json', (_req, res, next) => {
        readRoutes(server, opts.routeTree)
          .then((routes) => {
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify(routes))
          })
          .catch(next)
      })
    },
    async generateBundle() {
      // A throwaway SSR server with no config file, so this plugin (and the Rust one) stay out of it.
      const server = await createServer({
        configFile: false,
        root,
        logLevel: 'silent',
        appType: 'custom',
        plugins: opts.plugins?.(),
        resolve: { tsconfigPaths: true },
        server: { middlewareMode: true, hmr: false, ws: false }
      })
      try {
        const routes = await readRoutes(server, opts.routeTree)
        this.emitFile({ type: 'asset', fileName: 'routes.json', source: JSON.stringify(routes) })
      } finally {
        await server.close()
      }
    }
  }
}

import { defineMain } from '@storybook/tanstack-react/node'
import react from '@vitejs/plugin-react'
import { stylexPlugin } from 'plugins/stylex'
import remarkGfm from 'remark-gfm'
import { mergeConfig } from 'vite'

// `STORYBOOK_COMPILER=1` runs the dev server, the build, and the story projects of the test run through
// the React Compiler, as the webapp ships the library (`react({ compiler: true })`). It is off by
// default: the plain run is the fast gate, and the nightly compiler leg (`ci-ui-library.yml`) reports every
// component the compiler bails out of (`reportDiagnostics`), which the webapp build prints nowhere.
const compiler = process.env.STORYBOOK_COMPILER === '1'

const chartsDocsId = 'visualizations-charts--docs'

export default defineMain({
  stories: ['./stories/**/*.mdx', '../src/**/*.mdx', '../src/**/*.stories.@(jsx|tsx)'],
  addons: [
    '@storybook/addon-a11y',
    {
      name: '@storybook/addon-docs',
      options: {
        mdxPluginOptions: {
          mdxCompileOptions: {
            remarkPlugins: [remarkGfm]
          }
        }
      }
    },
    '@storybook/addon-vitest',
    '@github-ui/storybook-addon-performance-panel/react'
  ],
  framework: '@storybook/tanstack-react',
  // The manager's Allo and Reddit Mono faces (`manager-head.html`); the preview gets them through
  // `assets/fontface.css`.
  staticDirs: [
    { from: '../node_modules/allo-font/fonts/webfonts', to: '/allo-font' },
    { from: '../node_modules/@fontsource-variable/reddit-mono/files', to: '/reddit-mono' }
  ],
  core: {
    allowedHosts: ['localhost', '127.0.0.1'],
    disableTelemetry: true,
    disableWhatsNewNotifications: true,
    enableCrashReports: false
  },
  // The component manifests feed the headless `storybook tools` CLI (`storybook dev`), not the static
  // site: left in a build they add 3.5 MB of JSON with the builder's absolute file paths.
  features: {
    backgrounds: false,
    componentsManifest: process.env.STORYBOOK_BUILD !== '1',
    sidebarOnboardingChecklist: false,
    menuOnboardingChecklist: false
  },
  async viteFinal(viteConfig) {
    return mergeConfig(viteConfig, {
      build: {
        chunkSizeWarningLimit: 1024 * 4,
        rolldownOptions: {
          checks: {
            bundlerTimings: false
          }
        }
      },
      plugins: [
        stylexPlugin({}),
        ...(compiler ? react({ compiler: { reportDiagnostics: true } }) : [])
      ]
    })
  },
  // Top-level groups, in the order the sidebar shows them (the guide pages lead, in `Documentation`); inside a group stories keep file order,
  // except Data Components, which lists the data grid's docs page and each of its story files by name (they are separate files), then Table. Foundations lists its flat pages before the ones with subgroups.
  storySorts: [
    // Runs before the order below, which always puts a shorter title ('Visualizations', the chart
    // stories) ahead of a deeper one ('Visualizations/Charts'): the Charts docs page leads its group.
    (a: { id: string; title: string }, b: { id: string; title: string }) => {
      if (!a.title.startsWith('Visualizations') || !b.title.startsWith('Visualizations')) return 0
      return Number(b.id === chartsDocsId) - Number(a.id === chartsDocsId)
    },
    {
      order: [
        'Documentation',
        [
          'Introduction',
          'Components',
          'Design Principle',
          'Design System',
          'Styling',
          'Theming',
          'Browser Support'
        ],
        'Base Components',
        'Extra Components',
        'Data Components',
        [
          'Data Grid',
          'DataGrid Playground',
          'DataGrid Basics',
          'DataGrid Columns',
          'DataGrid Editing',
          'DataGrid Footers',
          'DataGrid Infinite',
          'DataGrid Rows',
          'DataGrid States',
          'Table'
        ],
        'Visualizations',
        'Rich Text Editor',
        'Foundations',
        ['*', 'Focus is visible', 'Right to left']
      ]
    }
  ]
})

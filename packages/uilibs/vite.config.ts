import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { stylexPlugin, stylexVitestCleanup } from 'plugins/stylex'
import { browserProject } from 'plugins/vitest'
import { defineConfig, type Plugin } from 'vitest/config'

// `STORYBOOK_TEST_BROWSER=firefox|webkit` runs the same stories and unit tests in another engine: CI
// runs the stories in all three on every library change, and it is the local check too (the default
// run is Chromium).
const browser: 'chromium' | 'firefox' | 'webkit' =
  process.env.STORYBOOK_TEST_BROWSER === 'firefox' ||
  process.env.STORYBOOK_TEST_BROWSER === 'webkit'
    ? process.env.STORYBOOK_TEST_BROWSER
    : 'chromium'

// One Storybook vitest plugin per project, each awaited once.
// The config factory re-runs on every mode change.
// A story tagged `skip-webkit` is skipped in WebKit only: Base UI's focus guards are role=button
// spans there (aria-hidden in Chromium), which fails axe on the Menubar, F-12 in audit-00002.
// Upstream behavior; every other story runs in all three engines.
const configDir = resolve(import.meta.dirname, '.storybook')
const tags = { skip: browser === 'webkit' ? ['skip-webkit'] : [] }
// Under the Storybook CLI (`VITEST_STORYBOOK`) the plugin names every project it builds
// `storybook:<configDir>`, and the CLI runs the project with that name; Vitest refuses two with one
// name. The dark project takes a later plugin's own name, so the CLI runs the light project
// and `vitest run` runs both.
const storybookLight = await storybookTest({ configDir, tags })
const storybookDark = [
  ...(await storybookTest({ configDir, tags })),
  {
    name: 'storybook:dark-project-name',
    config: { order: 'post', handler: () => ({ test: { name: 'storybook-dark' } }) }
  } satisfies Plugin
]

// The decorator's theme global defaults to `system`, which follows `prefers-color-scheme`:
// the browser context's `colorScheme` is what puts a project in light or dark, so each
// project runs every story and its axe check in one theme.
const storybookInstance = (colorScheme: 'light' | 'dark') => ({
  exclude: ['./**/*.{test,spec}.{ts,tsx}', '**/node_modules/**'],
  // Vitest's browser default (15 s) is shorter than a play with two failing 10 s waits, and it
  // reports "Test timed out" instead of the assertion that failed.
  testTimeout: 30_000,
  browser: browserProject({ browser, colorScheme })
})

// The library's pipeline: StyleX compiles in place (source-sharing)
// and the storybook vitest project tests the stories that live in this
// package. Consumers compile the same sources through their own pipelines.
export default defineConfig(({ mode }) => ({
  plugins: [
    stylexVitestCleanup(),
    react(),
    stylexPlugin({
      enableDevClassNames: mode === 'development',
      test: Boolean(process.env.VITEST)
    })
  ],
  envPrefix: ['VITE_', 'PUBLIC_'],
  test: {
    // A gap finder over all three projects, with no threshold: `just test-ui-coverage` lists which
    // files no story and no unit test reaches (v8 coverage needs Chromium, the default engine).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,stories}.{ts,tsx}', 'src/**/*.stylex.ts'],
      reportsDirectory: '.vitest/coverage',
      reporter: ['text', 'html']
    },
    projects: [
      {
        extends: false,
        plugins: [storybookLight],
        test: { name: 'storybook', ...storybookInstance('light') }
      },
      {
        extends: false,
        plugins: [storybookDark],
        test: { name: 'storybook-dark', ...storybookInstance('dark') }
      },
      {
        // Logic that no story exercises (storage adapters, announcements, token contrast), in a real
        // browser like the webapp's tests: `document.cookie` and `localStorage` are the thing under test.
        // `VITEST_HEADED=1` opens the window, to watch or debug one of them.
        // `extends: true` inherits the root `stylexPlugin`, whose options carry `test: true`
        // (stable `file__key` class names); the story projects above use `extends: false` and
        // compile through Storybook's `viteFinal`, where the StyleX options have no `test`.
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.{ts,tsx}'],
          browser: browserProject({ browser, headless: !process.env.VITEST_HEADED })
        }
      }
    ]
  }
}))

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, it } from 'node:test'
import { fileURLToPath } from 'node:url'

// Runs the real script over a copy of the built Storybook with a stale story index, so it needs
// `pnpm --filter uilibs storybook:build` and Chromium first (CI runs it after the build).
const here = dirname(fileURLToPath(import.meta.url))
const script = join(here, 'check-docs-render.ts')
const built = join(here, '../../../apps/server/storybook')
const copies: string[] = []

after(() => {
  for (const copy of copies) rmSync(copy, { recursive: true, force: true })
})

// A browser that kept an `index.json` from before a story moved asks the new bundle for a file it
// no longer has: Storybook fails with `FJ[e] is not a function` on the pages that import it. The
// copy reproduces that index; the story itself is a page no docs entry opens.
await it(
  'fails a story the index lists from a file the bundle does not have',
  { skip: !existsSync(join(built, 'index.json')) && 'run storybook:build first' },
  () => {
    const copy = mkdtempSync(join(tmpdir(), 'check-docs-render-'))
    copies.push(copy)
    cpSync(built, copy, { recursive: true })

    const file = join(copy, 'index.json')
    const index = JSON.parse(readFileSync(file, 'utf8'))
    const stale = 'base-components-uiprovider--right-to-left'
    index.entries[stale] = {
      ...index.entries['foundations-right-to-left--provider-direction'],
      id: stale,
      title: 'Base Components/UIProvider',
      importPath: './src/base/provider/provider.stories.tsx'
    }
    writeFileSync(file, JSON.stringify(index))

    const run = spawnSync(process.execPath, [script, copy], { encoding: 'utf8' })
    const output = run.stdout + run.stderr
    assert.equal(run.status, 1, output)
    assert.match(output, new RegExp(`^${stale}: `, 'm'))
    assert.match(output, /1 problem\(s\)/)
  }
)

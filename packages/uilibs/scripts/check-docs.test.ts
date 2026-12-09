import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, it } from 'node:test'
import { fileURLToPath } from 'node:url'

// The checker reads source text and has no browser, so this runs under `node --test` (the `unit`
// project is browser mode and has no `fs`). Each case writes a small component folder to a temp
// tree and runs the real script over it.
const script = join(dirname(fileURLToPath(import.meta.url)), 'check-docs.ts')
const roots: string[] = []

function check(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'check-docs-'))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), text)
  }
  const run = spawnSync(process.execPath, [script, root], { encoding: 'utf8' })
  return { status: run.status, output: run.stdout + run.stderr }
}

after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

const page = (rows: string[]) => `# Widget

\`Widget\` is a fixture.

## API reference

### Widget

| Prop | Description |
| ---- | ----------- |
${rows.join('\n')}
`

const consistent = {
  'extra/widget/widget.tsx': `export interface WidgetProps {
  tone?: 'calm' | 'loud'
}

export function Widget({ tone }: WidgetProps) {
  return <span data-tone={tone} />
}
`,
  'extra/widget/widget.mdx': page(['| `tone` | `calm`, `loud` <br /> The mood. |']),
  'extra/widget/widget.stories.tsx': `const meta = preview.meta({ title: 'Extra Components/Widget', component: Widget })

export const Playground = meta.story({
  parameters: { controls: { include: ['tone'] } },
  argTypes: { tone: { control: 'radio' } },
  render: (args) => <Widget tone={args.tone} />
})
`
}

await it('passes a folder whose page and Playground match the code', () => {
  const { status, output } = check(consistent)
  assert.equal(status, 0, output)
  assert.match(output, /clean/)
})

await it('reports each way the page and the Playground drift from the code', () => {
  const { status, output } = check({
    // `dense` and `compact` are props of the code; `Gadget` is an exported part.
    'extra/widget/widget.tsx': `export interface WidgetProps {
tone?: 'calm' | 'loud'
dense?: boolean
compact?: boolean
}

export function Widget({ tone, dense, compact }: WidgetProps) {
return <span data-tone={tone} data-dense={dense} data-compact={compact} />
}

export function Gadget() {
return <span />
}
`,
    // No row for `dense`, and a row for `ghost`, which no source declares.
    'extra/widget/widget.mdx': page([
      '| `tone` | `calm`, `loud` <br /> The mood. |',
      '| `compact` | `boolean` <br /> Tighter. |',
      '| `ghost` | `Ghost` <br /> Removed from the code. |'
    ]),
    // `dense` and `size` are listed and never read, `size` and `hidden` have no counterpart in
    // `include` or `argTypes`, and `compact` is a documented scalar that `include` omits.
    'extra/widget/widget.stories.tsx': `const meta = preview.meta({ title: 'Extra Components/Widget', component: Widget })

export const Playground = meta.type<{ args: { size: number } }>().story({
parameters: { controls: { include: ['tone', 'dense', 'size'] } },
argTypes: {
  tone: { control: 'radio' },
  dense: { control: 'boolean' },
  hidden: { control: 'text' }
},
render: (args) => <Widget tone={args.tone} />
})
`
  })
  assert.equal(status, 1)
  const reported = [
    'Widget: `dense` is a prop of the code with no row',
    'Widget: row `ghost` is in no source of the folder',
    'Gadget: an exported component the page never names',
    'Playground: `dense` is listed in `include` but `render` never reads it',
    'Playground: `size` is listed in `include` but `render` never reads it',
    'Playground: `size` has no `argTypes` or `args` entry',
    'Playground: `argTypes.hidden` is defined but `include` does not list it',
    'Playground: `Widget` documents `compact` and `include` does not offer it'
  ]
  for (const finding of reported)
    assert.ok(output.includes(finding), `missing: ${finding}\n${output}`)
  // The prop that is documented, read, and controlled is not reported.
  assert.doesNotMatch(output, /`tone`/)
  assert.match(output, /8 finding\(s\)/)
})

// `ahead` goes before the API reference, where a page keeps its Accessibility section; `behind`
// goes after it, where Caveats sit.
const withText = (ahead: string, behind = '') =>
  page(['| `tone` | `calm`, `loud` <br /> The mood. |']).replace(
    '## API reference',
    `${ahead}\n## API reference`
  ) + behind

// A folder in the shape of an overlay: a `PopupShell`, so the folder needs an `Open` story, and a
// page with keys, so it needs a `Keyboard` story.
const popup = {
  'extra/widget/widget.tsx': `import { PopupShell } from '../../base/popup-shell'

export interface WidgetProps {
  tone?: 'calm' | 'loud'
}

export function Widget({ tone }: WidgetProps) {
  return <PopupShell data-tone={tone} />
}
`
}

const accessibility = `## Accessibility

| Key      | Action        |
| -------- | ------------- |
| \`Enter\`  | Opens it.     |
`

await it('passes a page whose section, keys, and stories agree', () => {
  const { status, output } = check({
    ...popup,
    'base/popup-shell/popup-shell.tsx': 'export const PopupShell = () => <div />\n',
    'extra/widget/widget.mdx': withText(accessibility),
    'extra/widget/widget.stories.tsx': `const meta = preview.meta({ title: 'Extra Components/Widget' })

export const Open = meta.story({ render: () => <Widget /> })

export const Keyboard = meta.story({ render: () => <Widget /> })
`
  })
  assert.equal(status, 0, output)
})

await it('reports a page that keeps keys and naming rules out of an Accessibility section', () => {
  const { status, output } = check({
    ...consistent,
    // A `Key` table and a naming rule in Caveats, and no `## Accessibility` section.
    'extra/widget/widget.mdx': withText(
      `| Key     | Action    |
| ------- | --------- |
| \`Enter\` | Opens it. |
`,
      `
## Caveats

- Name it with an \`aria-label\`; a screen reader has nothing else to read.
`
    )
  })
  assert.equal(status, 1)
  for (const finding of [
    'Accessibility: the page has a `Key` table and no `## Accessibility` section',
    'is an accessibility note and the page has no `## Accessibility` section'
  ])
    assert.ok(output.includes(finding), `missing: ${finding}\n${output}`)
  assert.match(output, /2 finding\(s\)/)
})

await it('reports keys without a Keyboard story and a popup without an Open story', () => {
  const { status, output } = check({
    ...popup,
    'base/popup-shell/popup-shell.tsx': 'export const PopupShell = () => <div />\n',
    'extra/widget/widget.mdx': withText(accessibility),
    'extra/widget/widget.stories.tsx': `const meta = preview.meta({ title: 'Extra Components/Widget' })

export const Variants = meta.story({ render: () => <Widget /> })
`
  })
  assert.equal(status, 1)
  for (const finding of [
    'Accessibility: the section lists keys and the folder has no `Keyboard` story',
    'Accessibility: the folder draws a popup and has no `Open` story'
  ])
    assert.ok(output.includes(finding), `missing: ${finding}\n${output}`)
  assert.match(output, /2 finding\(s\)/)
})

await it('finds the stories of a page in its stories folder, and a popup through a base import', () => {
  const { status, output } = check({
    // The widget draws no popup of its own: it imports a base component that does.
    'extra/widget/widget.tsx': `import { Picker } from '../../base/picker'

export interface WidgetProps {
  tone?: 'calm' | 'loud'
}

export function Widget({ tone }: WidgetProps) {
  return <Picker data-tone={tone} />
}
`,
    'base/picker/picker.tsx': `import { PopupShell } from '../popup-shell'

export const Picker = () => <PopupShell />
`,
    'base/popup-shell/popup-shell.tsx': 'export const PopupShell = () => <div />\n',
    'extra/widget/widget.mdx': withText(accessibility),
    'extra/widget/stories/widget.stories.tsx': `export const Keyboard = meta.story({ render: () => <Widget /> })
`
  })
  assert.equal(status, 1)
  // The keys are proved from `stories/`; only the missing `Open` story is reported.
  assert.ok(
    output.includes('Accessibility: the folder draws a popup and has no `Open` story'),
    output
  )
  assert.doesNotMatch(output, /Keyboard/)
  assert.match(output, /1 finding\(s\)/)
})

// Fails when the entry load of the built SPA passes its budget: the entry chunk plus every chunk
// it imports statically, and the stylesheets those chunks name, which is what a first visit
// downloads before anything renders (the sheet blocks rendering), plus the fonts the server document
// preloads (`preload_fonts` in `apps/server/src/transport/spa.rs`, read from there so the two cannot
// drift), which every first visit fetches too. Reads the
// manifest `vite build` writes (`pnpm --filter webapp build` first). Raise a limit on purpose, with
// the reason in the commit, never to make a failing build pass.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

// Measured after the tooltip left the root provider (plan 00005, phase 2): 458 KB raw, 146 KB gzip,
// plus about 5%. The CSS limits are the minified production sheet on 2026-12-08 (67.6 KB raw, 18.5
// KB gzip) plus about 10%, which leaves room for the forced-colors and token work. The font limit is
// the preloaded Allo friendly cut and Reddit Mono latin (384.6 + 30.5 = 415.1 KB) plus about 10%.
const limits = { rawKB: 480, gzipKB: 152, cssRawKB: 74.4, cssGzipKB: 20.4, fontKB: 457 }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const outDir = resolve(root, 'apps/server/frontend')
const manifest = JSON.parse(readFileSync(resolve(outDir, '.vite/manifest.json'), 'utf8'))

const entry = Object.keys(manifest).find((key) => manifest[key].isEntry)
if (!entry) throw new Error('No entry in the manifest.')

const seen = new Set()
const styles = new Set()
const walk = (key) => {
  if (seen.has(key)) return
  seen.add(key)
  for (const css of manifest[key].css ?? []) styles.add(css)
  for (const imported of manifest[key].imports ?? []) walk(imported)
}
walk(entry)

let raw = 0
let gzip = 0
for (const key of [...seen].toSorted((a, b) => a.localeCompare(b))) {
  const bytes = readFileSync(resolve(outDir, manifest[key].file))
  const zipped = gzipSync(bytes, { level: 9 }).length
  raw += bytes.length
  gzip += zipped
  console.info(
    `${(bytes.length / 1000).toFixed(1).padStart(8)} KB ${(zipped / 1000).toFixed(1).padStart(7)} KB gz  ${manifest[key].file}`
  )
}

let cssRaw = 0
let cssGzip = 0
for (const file of [...styles].toSorted((a, b) => a.localeCompare(b))) {
  const bytes = readFileSync(resolve(outDir, file))
  const zipped = gzipSync(bytes, { level: 9 }).length
  cssRaw += bytes.length
  cssGzip += zipped
  console.info(
    `${(bytes.length / 1000).toFixed(1).padStart(8)} KB ${(zipped / 1000).toFixed(1).padStart(7)} KB gz  ${file}`
  )
}

const spa = readFileSync(resolve(root, 'apps/server/src/transport/spa.rs'), 'utf8')
const preload = spa.match(/preload_fonts\(&\[([^\]]*)\]/)
if (!preload) throw new Error('No preload_fonts list in spa.rs.')
let fontBytes = 0
for (const [, source] of preload[1].matchAll(/"([^"]+)"/g)) {
  const key = Object.keys(manifest).find((name) => name.endsWith(`/${source}`) || name === source)
  if (!key) throw new Error(`No manifest key ends with the preloaded font ${source}.`)
  const bytes = readFileSync(resolve(outDir, manifest[key].file)).length
  fontBytes += bytes
  console.info(`${(bytes / 1000).toFixed(1).padStart(8)} KB          ${manifest[key].file}`)
}

const rawKB = raw / 1000
const gzipKB = gzip / 1000
const cssRawKB = cssRaw / 1000
const cssGzipKB = cssGzip / 1000
const fontKB = fontBytes / 1000
console.info(
  `entry load: ${rawKB.toFixed(1)} KB (limit ${limits.rawKB}), ${gzipKB.toFixed(1)} KB gzip (limit ${limits.gzipKB}), ${seen.size} chunks`
)
console.info(
  `entry css: ${cssRawKB.toFixed(1)} KB (limit ${limits.cssRawKB}), ${cssGzipKB.toFixed(1)} KB gzip (limit ${limits.cssGzipKB}), ${styles.size} files`
)
console.info(`preloaded fonts: ${fontKB.toFixed(1)} KB (limit ${limits.fontKB})`)
if (rawKB > limits.rawKB || gzipKB > limits.gzipKB) {
  console.error('The entry load is over its budget.')
  process.exit(1)
}
if (cssRawKB > limits.cssRawKB || cssGzipKB > limits.cssGzipKB) {
  console.error('The entry CSS is over its budget.')
  process.exit(1)
}
if (fontKB > limits.fontKB) {
  console.error('The preloaded fonts are over their budget.')
  process.exit(1)
}

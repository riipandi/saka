import * as React from 'react'
import type { Country } from 'react-phone-number-input'

// One module per country, so a build gives each flag its own tiny chunk and a page that uses the
// field downloads the flags it shows, not all 250. The React flags of `country-flag-icons` cannot
// do this: they are one module that holds every flag, so any one of them pulls in all (229 KB raw).
// The glob names the files because the package's export map cannot take a computed specifier; two
// letters leave out the subdivision files (`GB_ENG`), which `Country` does not name.
const loaders = import.meta.glob<string>(
  '../../../node_modules/country-flag-icons/string/3x2/[A-Z][A-Z].js',
  {
    import: 'default'
  }
)

const loaderOf = new Map<string, () => Promise<string>>(
  Object.entries(loaders).map(([path, load]) => [path.split('/').at(-1)!.slice(0, 2), load])
)

// At most one entry per country the package has, so it cannot grow past that.
const loaded = new Map<string, string>()

/** Whether a flag exists for `country`. */
export const hasFlag = (country: Country | undefined): country is Country =>
  country !== undefined && loaderOf.has(country)

const escapeText = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/**
 * `svg` with `name` as its `<title>`, so a reader finds the country in the flag. The trust boundary
 * of the flag markup: the SVG is the package's own file and `name` is escaped here, so no other
 * string reaches `innerHTML`. The replacer is a function so a `$&` in the name stays text.
 */
export const titled = (svg: string, name: string) =>
  name ? svg.replace('>', () => `><title>${escapeText(name)}</title>`) : svg

/**
 * The SVG markup of the flag of `country` once its chunk has loaded, and `undefined` until then. A
 * chunk is fetched only while `enabled`, so a list can hold back the rows nobody sees.
 * Since v0.12.0.
 */
export function useFlag(country: Country | undefined, enabled = true): string | undefined {
  const [, rerender] = React.useReducer((count: number) => count + 1, 0)
  React.useEffect(() => {
    const load = country ? loaderOf.get(country) : undefined
    if (!country || !load || !enabled || loaded.has(country)) return undefined
    let current = true
    load()
      .then((svg) => {
        loaded.set(country, svg)
        if (current) rerender()
      })
      // A chunk that fails to load leaves the flag box empty; the country name is text beside it.
      .catch(() => {})
    return () => {
      current = false
    }
  }, [country, enabled])
  return country ? loaded.get(country) : undefined
}

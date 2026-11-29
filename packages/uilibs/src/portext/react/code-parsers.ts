import { markdownLanguage } from '@codemirror/lang-markdown'
import type { PortextCodeParser } from '../core/highlight'

// The languages the viewer can highlight in a code block. Only the grammars this package already
// reaches are here: Markdown, which `@codemirror/lang-markdown` brings. A block in any other
// language renders as plain text; phase 9 adds the languages of `@codemirror/language-data`
// (JS/TS, JSON, HTML, CSS, Rust, SQL, Bash) behind this same function, loaded lazily.
const markdown: PortextCodeParser = markdownLanguage.parser

const parsers: Readonly<Record<string, PortextCodeParser>> = {
  markdown,
  md: markdown
}

/** The grammar for a code block's `language`, or `undefined` when there is none (the block stays plain). */
export function codeParserFor(language: string | undefined): PortextCodeParser | undefined {
  const name = language?.trim().toLowerCase()
  return name !== undefined && Object.hasOwn(parsers, name) ? parsers[name] : undefined
}

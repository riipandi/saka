// Constants only: the manager bundle imports this file, so it must not pull preview code.
// The stacks repeat `fontFamily.body` and `fontFamily.monospace` from `src/styles/tokens.stylex.ts`
// (a `.stylex` token cannot be read outside the StyleX compiler), so docs and manager chrome set
// text in the same faces as the components.
export const fontBase = '"Allo", system-ui, -apple-system, Roboto, Aptos, Helvetica, sans-serif'
export const fontCode =
  '"JetBrains Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

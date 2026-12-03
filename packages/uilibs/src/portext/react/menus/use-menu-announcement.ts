import * as React from 'react'

/**
 * What a suggestion menu says to a screen reader while the focus stays in the text: `results`
 * (how many options) when the menu opens or its results change, then `option` (the highlighted
 * one) when the highlight moves. Closing the menu empties the message, so the next opening is
 * said again. Pass `results` as an empty string while there is nothing to say yet (a search that
 * has not answered). Since v0.6.0.
 */
export function useMenuAnnouncement(open: boolean, results: string, option: string) {
  const [said, setSaid] = React.useState({ results: '', option: '', text: '' })
  const next = open ? { results, option } : { results: '', option: '' }
  if (said.results !== next.results || said.option !== next.option) {
    // Derived during render: the message follows what changed last, without an effect and a flash.
    setSaid({
      ...next,
      text: !open ? '' : said.results !== results ? results : option
    })
  }
  return said.text
}

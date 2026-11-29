import type { EditorState } from 'prosemirror-state'
import { Text } from '../../../extra/text'
import { getStats } from '../../core/plugins/stats'
import type { PortextEditorLabels } from '../labels'
import { portextMenuStyles as s } from '../portext-menus.stylex'

export interface PortextStatsFooterProps {
  state: EditorState
  labels: PortextEditorLabels
}

/** Characters, words, and reading time of the text, from the stats plugin; no live region, so typing does not speak. */
export function PortextStatsFooter({ state, labels }: PortextStatsFooterProps) {
  const { characters, words, readingTimeMinutes } = getStats(state)
  const parts = [
    labels.statsCharacters(characters),
    labels.statsWords(words),
    labels.statsReadingTime(readingTimeMinutes)
  ]
  return (
    <Text variant='caption-1' color='neutral-faded' numeric style={s.footer} data-portext='stats'>
      {parts.join(' · ')}
    </Text>
  )
}

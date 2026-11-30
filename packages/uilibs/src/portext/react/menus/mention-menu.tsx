import { At } from '@keyline-icons/react'
import type { EditorView } from 'prosemirror-view'
import { dismissSuggestion } from '../../core/plugins/suggest'
import type { PortextEditorLabels } from '../labels'
import type { PortextEditorSize } from '../portext-editor.component'
import { PortextSuggestMenu } from './suggest-menu'
import type { PortextMentionMenu } from './use-mention-menu'

export interface PortextMentionMenuProps {
  view: EditorView | null
  menu: PortextMentionMenu
  labels: PortextEditorLabels
  size: PortextEditorSize
}

/**
 * The mention menu (D25): the slash menu's popup over the people the consumer's search returned,
 * with a loading and an empty state. A row is the label, its description, and an `@` glyph.
 */
export function PortextMentionMenu({ view, menu, labels, size }: PortextMentionMenuProps) {
  return (
    <PortextSuggestMenu
      view={view}
      open={menu.open}
      from={menu.from}
      query={menu.query}
      sections={[
        {
          key: 'mentions',
          entries: menu.items.map((item) => ({
            id: item.id,
            title: item.label,
            description: item.description,
            icon: At
          }))
        }
      ]}
      index={menu.index}
      listId={menu.listId}
      optionId={(id) => `${menu.listId}-${id}`}
      searchLabel={labels.mentionSearch}
      menuLabel={labels.mentionMenu}
      listLabel={labels.mentionList}
      emptyLabel={labels.mentionEmpty}
      loadingLabel={menu.status === 'loading' ? labels.mentionLoading : undefined}
      errorLabel={menu.status === 'failed' ? labels.mentionFailed : undefined}
      size={size}
      onMove={menu.move}
      onChoose={(id) => {
        const item = menu.items.find((candidate) => candidate.id === id)
        if (item) menu.choose(item)
      }}
      onDismiss={(target) => dismissSuggestion('@')(target.state, target.dispatch)}
    />
  )
}

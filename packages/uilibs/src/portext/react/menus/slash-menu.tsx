import type { EditorView } from 'prosemirror-view'
import { dismissSlash } from '../../core/plugins/slash'
import { portextSlashCategories } from '../../core/slash-items'
import type { PortextEditorLabels } from '../labels'
import type { PortextEditorSize } from '../portext-editor.component'
import { slashIcons } from '../toolbar/glyphs'
import { PortextSuggestMenu, type SuggestSection } from './suggest-menu'
import type { PortextSlashMenu } from './use-slash-menu'

export interface PortextSlashMenuProps {
  view: EditorView | null
  menu: PortextSlashMenu
  labels: PortextEditorLabels
  /** The editor's `size`: the type, rows, icons, and width of the menu follow it. */
  size: PortextEditorSize
}

/**
 * The slash menu: the blocks the features allow, grouped by category, in the shared suggestion
 * popup (`suggest-menu.tsx`). The state of the menu is core's (`slashKey`) and its keys are
 * `menu.handleKeyDown`.
 */
export function PortextSlashMenu({ view, menu, labels, size }: PortextSlashMenuProps) {
  const sections = portextSlashCategories
    .map<SuggestSection>((category) => ({
      key: category,
      label: labels.slashCategory(category),
      entries: menu.items
        .filter((item) => item.category === category)
        .map((item) => ({
          id: item.id,
          title: labels.slashTitle(item.id),
          description: labels.slashDescription(item.id),
          icon: slashIcons[item.id],
          shortcut: item.shortcut
        }))
    }))
    .filter((section) => section.entries.length > 0)
  return (
    <PortextSuggestMenu
      view={view}
      open={menu.open}
      from={menu.from}
      query={menu.query}
      sections={sections}
      index={menu.index}
      listId={menu.listId}
      optionId={(id) => `${menu.listId}-${id}`}
      searchLabel={labels.slashSearch}
      menuLabel={labels.slashMenu}
      listLabel={labels.slashList}
      emptyLabel={labels.slashEmpty}
      size={size}
      onMove={menu.move}
      onChoose={(id) => {
        const item = menu.items.find((candidate) => candidate.id === id)
        if (item) menu.choose(item)
      }}
      onDismiss={(target) => dismissSlash(target.state, target.dispatch)}
    />
  )
}

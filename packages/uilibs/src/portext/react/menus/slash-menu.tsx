import { Search } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Popover, PopoverContent } from '../../../base/popover'
import { Separator } from '../../../base/separator'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandShortcut
} from '../../../extra/command'
import { glyphSize } from '../../../styles/glyph'
import { dismissSlash } from '../../core/plugins/slash'
import {
  portextSlashCategories,
  type PortextSlashCategory,
  type PortextSlashItem
} from '../../core/slash-items'
import type { PortextEditorLabels } from '../labels'
import type { PortextEditorSize } from '../portext-editor.component'
import {
  portextMenuStyles as s,
  slashDescriptionSizes,
  slashHeaderSizes,
  slashGroupSizes,
  slashIconSizes,
  slashPopupSizes,
  slashShortcutSizes,
  slashSizes,
  slashTitleSizes
} from '../portext-menus.stylex'
import { slashIcons } from '../toolbar/glyphs'
import { textAnchor } from './caret-anchor'
import type { PortextSlashMenu } from './use-slash-menu'

interface Entry {
  value: string
  label: string
}

interface Section {
  value: PortextSlashCategory
  label: string
  items: Entry[]
}

export interface PortextSlashMenuProps {
  view: EditorView | null
  menu: PortextSlashMenu
  labels: PortextEditorLabels
  /** The editor's `size`: the type, rows, icons, and width of the menu follow it. */
  size: PortextEditorSize
}

/** The glyph beside a block: as tall as the title's line (16 px, 20 px at `large`). */
const iconSizes = { small: glyphSize.xsmall, medium: glyphSize.xsmall, large: glyphSize.small }

/**
 * The slash menu: a `Command` list in a `Popover` anchored to the `/` the user typed. It searches
 * like a command dialog, but focus stays in the writing area (the popup takes none): the query is
 * the text after the `/`, which core reads and the header shows ("Type to search" while it is
 * empty), and the arrows, Enter, and Tab come through `menu.handleKeyDown`. The highlight is
 * drawn from `menu.index`, so a pointer and the keys move one highlight. The sizes follow `size`.
 */
export function PortextSlashMenu({ view, menu, labels, size }: PortextSlashMenuProps) {
  const { items, index, from } = menu
  const fromRef = React.useRef(from)
  React.useEffect(() => {
    fromRef.current = from
  })
  const anchor = React.useMemo(
    () =>
      view
        ? textAnchor(view, () => ({ from: fromRef.current, to: fromRef.current + 1 }))
        : undefined,
    [view]
  )

  const sections = portextSlashCategories
    .map<Section>((category) => ({
      value: category,
      label: labels.slashCategory(category),
      items: items
        .filter((item) => item.category === category)
        .map((item) => ({ value: item.id, label: labels.slashTitle(item.id) }))
    }))
    .filter((section) => section.items.length > 0)
  const byId = new Map<string, PortextSlashItem>(items.map((item) => [item.id, item]))

  return (
    <Popover
      open={menu.open}
      onOpenChange={(open) => {
        if (!open && view) dismissSlash(view.state, view.dispatch)
      }}
    >
      <PopoverContent
        anchor={anchor}
        side='bottom'
        align='start'
        sideOffset={4}
        collisionPadding={8}
        padding={0}
        borderRadius='large'
        aria-label={labels.slashMenu}
        initialFocus={false}
        finalFocus={false}
        style={[s.slashPopup, slashPopupSizes[size]]}
      >
        <Command items={sections} mode='none' highlightItemOnHover={false} style={s.slashCommand}>
          <div {...stylex.props(s.slashHeader, slashHeaderSizes[size])} data-portext='slash-query'>
            <Search size={iconSizes[size]} aria-hidden {...stylex.props(s.slashHeaderIcon)} />
            <span {...stylex.props(s.slashQuery, menu.query === '' && s.slashQueryEmpty)}>
              {menu.query === '' ? labels.slashSearch : menu.query}
            </span>
          </div>
          <Separator />
          <CommandEmpty>{labels.slashEmpty}</CommandEmpty>
          <CommandList id={menu.listId} aria-label={labels.slashList}>
            {(section: Section) => (
              <CommandGroup
                key={section.value}
                heading={<span {...stylex.props(slashGroupSizes[size])}>{section.label}</span>}
              >
                {section.items.map((entry) => {
                  const item = byId.get(entry.value)!
                  const Icon = slashIcons[item.id]
                  const active = items[index] === item
                  return (
                    <CommandItem
                      key={item.id}
                      // Base UI names the option by its index; the editor's `aria-activedescendant`
                      // needs a name it knows, and a prop spread is how an own `id` gets through.
                      {...{ id: menu.optionId(item) }}
                      value={entry}
                      data-highlighted={active ? '' : undefined}
                      style={[s.slashItem, slashSizes[size]]}
                      onClick={() => menu.choose(item)}
                      onMouseMove={() => {
                        if (!active) menu.move(items.indexOf(item))
                      }}
                    >
                      <span {...stylex.props(s.slashIcon, slashIconSizes[size])}>
                        <Icon size={iconSizes[size]} aria-hidden />
                      </span>
                      <span {...stylex.props(s.slashText)}>
                        <span {...stylex.props(s.slashTitle, slashTitleSizes[size])}>
                          {labels.slashTitle(item.id)}
                        </span>
                        <span {...stylex.props(s.slashDescription, slashDescriptionSizes[size])}>
                          {labels.slashDescription(item.id)}
                        </span>
                      </span>
                      {item.shortcut ? (
                        <CommandShortcut
                          aria-hidden
                          style={[s.slashShortcut, slashShortcutSizes[size]]}
                        >
                          {item.shortcut}
                        </CommandShortcut>
                      ) : null}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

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
import type { Glyph } from '../../../styles/types'
import { popupCollisionPadding } from '../popup'
import type { PortextEditorSize } from '../portext-editor'
import {
  portextMenuStyles as s,
  searchHeaderSizes,
  slashDescriptionSizes,
  slashGroupSizes,
  slashIconSizes,
  slashPopupSizes,
  slashShortcutSizes,
  slashSizes,
  slashTitleSizes
} from '../portext-menus.stylex'
import { textAnchor } from './caret-anchor'

export interface SuggestEntry {
  /** Unique among the entries; the option's id and its `Command` value. */
  id: string
  title: string
  description?: string
  icon?: Glyph
  /** A muted hint on the end of the row (the markdown that makes the same block). */
  shortcut?: string | null
}

export interface SuggestSection {
  key: string
  /** The heading of the group; none for a flat list. */
  label?: string
  entries: SuggestEntry[]
}

interface Group {
  value: string
  label?: string
  items: Array<{ value: string; label: string }>
}

/** The glyph beside an entry: as tall as the title's line (16 px, 20 px at `large`). */
const iconSizes = { small: glyphSize.xsmall, medium: glyphSize.xsmall, large: glyphSize.small }

export interface PortextSuggestMenuProps {
  view: EditorView | null
  open: boolean
  /** The trigger character the menu is anchored to. */
  from: number
  /** What was typed after the trigger: the header shows it. */
  query: string
  sections: SuggestSection[]
  /** The index of the highlighted entry, counted across the sections. */
  index: number
  listId: string
  optionId: (id: string) => string
  /** The header while nothing is typed. */
  searchLabel: string
  /** The name of the popup. */
  menuLabel: string
  /** The name of the list. */
  listLabel: string
  emptyLabel: string
  /** Shown in place of the list while a source is answering; the list is not drawn. */
  loadingLabel?: string
  /** Shown in place of the list when the source failed. */
  errorLabel?: string
  /** The editor's `size`: the type, rows, icons, and width follow it. */
  size: PortextEditorSize
  onMove: (index: number) => void
  onChoose: (id: string) => void
  onDismiss: (view: EditorView) => void
}

/**
 * The suggestion popup the slash menu and the mention menu share: a `Command` list in a `Popover`
 * anchored to the trigger the user typed. It searches like a command dialog, but focus stays in the
 * writing area: the query is the text after the trigger, which core reads and the header shows, and
 * the arrows, Enter, and Tab come from the host's `handleKeyDown`. The highlight is drawn from
 * `index`, so a pointer and the keys move one highlight. A source that answers later shows
 * `loadingLabel` or `errorLabel` where the list would be.
 */
export function PortextSuggestMenu({
  view,
  open,
  from,
  query,
  sections,
  index,
  listId,
  optionId,
  searchLabel,
  menuLabel,
  listLabel,
  emptyLabel,
  loadingLabel,
  errorLabel,
  size,
  onMove,
  onChoose,
  onDismiss
}: PortextSuggestMenuProps) {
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

  const flat = sections.flatMap((section) => section.entries)
  const groups = sections
    .filter((section) => section.entries.length > 0)
    .map<Group>((section) => ({
      value: section.key,
      label: section.label,
      items: section.entries.map((entry) => ({ value: entry.id, label: entry.title }))
    }))
  const byId = new Map(flat.map((entry) => [entry.id, entry]))
  const status = loadingLabel ?? errorLabel
  const highlighted = flat[index]

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next && view) onDismiss(view)
      }}
    >
      <PopoverContent
        anchor={anchor}
        side='bottom'
        align='start'
        sideOffset={4}
        collisionPadding={popupCollisionPadding}
        padding={0}
        borderRadius='large'
        aria-label={menuLabel}
        initialFocus={false}
        finalFocus={false}
        style={[s.slashPopup, slashPopupSizes[size]]}
      >
        <Command items={groups} mode='none' highlightItemOnHover={false} style={s.slashCommand}>
          <div
            {...stylex.props(s.searchHeader, searchHeaderSizes[size])}
            data-portext='slash-query'
          >
            <Search
              size={glyphSize.medium}
              strokeWidth={1.5}
              aria-hidden
              {...stylex.props(s.searchHeaderIcon)}
            />
            {/* The query is typed in the editor, which owns it for assistive technology; the caret
                only shows the eye where the typing goes. */}
            <span {...stylex.props(s.searchQueryRow)}>
              {query === '' ? null : <span {...stylex.props(s.searchQuery)}>{query}</span>}
              <span aria-hidden {...stylex.props(s.searchCaret)} />
              {query === '' ? (
                <span {...stylex.props(s.searchPlaceholder)}>{searchLabel}</span>
              ) : null}
            </span>
          </div>
          <Separator />
          {status ? (
            <div role='status' {...stylex.props(s.suggestStatus, slashTitleSizes[size])}>
              {status}
            </div>
          ) : (
            <>
              <CommandEmpty>{emptyLabel}</CommandEmpty>
              <CommandList id={listId} aria-label={listLabel}>
                {(group: Group) => (
                  <CommandGroup
                    key={group.value}
                    heading={
                      group.label ? (
                        <span {...stylex.props(slashGroupSizes[size])}>{group.label}</span>
                      ) : undefined
                    }
                  >
                    {group.items.map((item) => {
                      const entry = byId.get(item.value)!
                      const Icon = entry.icon
                      const active = highlighted === entry
                      return (
                        <CommandItem
                          key={entry.id}
                          // Base UI names the option by its index; the editor's `aria-activedescendant`
                          // needs a name it knows, and a prop spread is how an own `id` gets through.
                          {...{ id: optionId(entry.id) }}
                          value={item}
                          data-highlighted={active ? '' : undefined}
                          data-plain-highlight=''
                          style={[s.slashItem, slashSizes[size]]}
                          onClick={() => onChoose(entry.id)}
                          onMouseMove={() => {
                            if (!active) onMove(flat.indexOf(entry))
                          }}
                        >
                          <span {...stylex.props(s.slashIcon, slashIconSizes[size])}>
                            {Icon ? <Icon size={iconSizes[size]} aria-hidden /> : null}
                          </span>
                          <span {...stylex.props(s.slashText)}>
                            <span {...stylex.props(s.slashTitle, slashTitleSizes[size])}>
                              {entry.title}
                            </span>
                            {entry.description ? (
                              <span
                                {...stylex.props(s.slashDescription, slashDescriptionSizes[size])}
                              >
                                {entry.description}
                              </span>
                            ) : null}
                          </span>
                          {entry.shortcut ? (
                            <CommandShortcut
                              aria-hidden
                              style={[s.slashShortcut, slashShortcutSizes[size]]}
                            >
                              {entry.shortcut}
                            </CommandShortcut>
                          ) : null}
                        </CommandItem>
                      )
                    })}
                  </CommandGroup>
                )}
              </CommandList>
            </>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}

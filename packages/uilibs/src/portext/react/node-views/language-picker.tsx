import { Check, ChevronsUpDown } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Button } from '../../../base/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '../../../base/popover'
import { Separator } from '../../../base/separator'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList
} from '../../../extra/command'
import { glyphSize } from '../../../styles/glyph'
import { visuallyHidden } from '../../../styles/utils.stylex'
import { findLanguage, languageId, listLanguages, type PortextLanguage } from '../../core/languages'
import type { PortextEditorLabels } from '../labels'
import { popupCollisionPadding } from '../popup'
import { portextMenuStyles as menus, searchHeaderSizes } from '../portext-menus.stylex'
import { pickerStyles as s } from './node-views.stylex'

/** Lower case, with accents taken off, so "c++" and "C++" are one search. */
const fold = (text: string) => text.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()

/** The name a stored `language` is shown by: the language's own name, or the text as written. */
export function languageName(language: string | null | undefined, plainText: string): string {
  if (!language) return plainText
  return findLanguage(language)?.name ?? language
}

/** The id that `language` is stored as when it names a known language; unknown names stay as written. */
const storedId = (language: string | null | undefined) => {
  if (!language) return ''
  const found = findLanguage(language)
  return found ? languageId(found) : language
}

// Base UI erases the item type, so narrow with a guard before reading it.
const isLanguage = (item: unknown): item is PortextLanguage =>
  typeof item === 'object' && item !== null && 'id' in item && 'name' in item

/** Whether a language matches a search: its name or an alias contains it. `js` finds JavaScript. */
function matches(entry: PortextLanguage, query: string) {
  const needle = fold(query.trim())
  if (needle === '') return true
  return [entry.name, ...entry.aliases].some((name) => fold(name).includes(needle))
}

export interface PortextLanguagePickerProps {
  /** The stored language of the block: a canonical id, a name, an alias, or `null` for plain text. */
  language: string | null
  labels: PortextEditorLabels
  /** The button's fill; `ghost` by default. */
  variant?: 'ghost' | 'faded'
  /** Called with the canonical id the user chose; `null` for plain text. */
  onValueChange: (language: string | null) => void
  /** Where the focus goes when the popup closes: the code the block holds. */
  onClose: () => void
}

/**
 * The language button of a code block and the popup it opens: a `Command` with a search field and
 * the languages of `@codemirror/language-data` ("Plain text" first, then alphabetical), the
 * current one checked. A search matches the name and the aliases. The languages are only names
 * here: a parser is loaded when a block asks for one.
 */
export function PortextLanguagePicker({
  language,
  labels,
  variant = 'ghost',
  onValueChange,
  onClose
}: PortextLanguagePickerProps) {
  const [open, setOpen] = React.useState(false)
  const entries = React.useMemo(() => listLanguages(labels.plainText), [labels.plainText])
  const current = storedId(language)
  const name = languageName(language, labels.plainText)
  const popup = React.useRef<HTMLDivElement>(null)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      // The list is long and alphabetical. The checked language is highlighted on open (`selected`)
      // and Base UI scrolls it just into view, against the popup's bottom edge under the fade; once
      // the popup has opened it is centered, so the user sees where they are.
      onOpenChangeComplete={(opened) => {
        if (opened)
          popup.current?.querySelector('[data-current]')?.scrollIntoView({ block: 'center' })
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant={variant}
            size='xsmall'
            endIcon={ChevronsUpDown}
            aria-label={labels.languageButton(name)}
            style={s.trigger}
          />
        }
      >
        <span {...stylex.props(s.name)}>{name}</span>
      </PopoverTrigger>
      <PopoverContent
        ref={popup}
        align='end'
        collisionPadding={popupCollisionPadding}
        padding={0}
        borderRadius='large'
        finalFocus={() => {
          // Closing returns to the code, which owns the cursor.
          onClose()
          return false
        }}
        style={[menus.slashPopup, menus.formPopup]}
      >
        <PopoverTitle style={visuallyHidden.root}>{labels.language}</PopoverTitle>
        <Command
          items={entries}
          selected={entries.find((entry) => entry.id === current) ?? null}
          itemToStringValue={(entry) => (isLanguage(entry) ? entry.name : '')}
          filter={(entry, query) => isLanguage(entry) && matches(entry, query)}
          style={menus.slashCommand}
        >
          <CommandInput
            placeholder={labels.searchLanguage}
            aria-label={labels.searchLanguage}
            style={searchHeaderSizes.medium}
          />
          <Separator />
          <CommandEmpty>{labels.noLanguage}</CommandEmpty>
          <CommandList aria-label={labels.language}>
            {(entry: PortextLanguage) => (
              <CommandItem
                key={entry.id || 'plain'}
                value={entry}
                style={s.item}
                data-current={entry.id === current ? '' : undefined}
                onClick={() => {
                  onValueChange(entry.id === '' ? null : entry.id)
                  setOpen(false)
                }}
              >
                {entry.name}
                {entry.id === current ? (
                  <Check size={glyphSize.medium} aria-hidden {...stylex.props(s.check)} />
                ) : null}
              </CommandItem>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

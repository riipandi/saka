import { Autocomplete as BaseAutocomplete } from '@base-ui/react/autocomplete'
import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { Search } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../base/dialog'
import { ScrollArea } from '../../base/scroll-area'
import { Separator } from '../../base/separator'
import { glyphSize } from '../../styles/glyph'
import { highlightedItem } from '../../styles/popup.stylex'
import type { PartProps, StyleProp } from '../../styles/types'
import { visuallyHidden } from '../../styles/utils.stylex'
import { commandStyles as s } from './command.stylex'

/** True inside a `CommandDialog`, whose own ring is the palette's edge. */
const InDialogContext = React.createContext(false)

export interface CommandProps extends PartProps<
  React.ComponentProps<typeof BaseAutocomplete.Root>,
  'inline' | 'open'
> {
  children?: React.ReactNode
  /**
   * The selected item, for a list that stands for a choice (a language picker): the list opens with
   * that item highlighted and scrolled into view, so `Enter` keeps it and the arrows move from it.
   * `null` is a choice that is not in the list. Leave it out for a list of commands, where nothing
   * is highlighted until the arrows or typing set it. Decide it once, never moving it between
   * `undefined` and a value: that swaps the root and remounts the list. Since v0.6.1.
   */
  selected?: unknown
}

/**
 * Command palette built on Base UI Autocomplete in `inline open` mode: the
 * filtered list renders in place (no popup), like cmdk. Pass `items` to the
 * root; `CommandList` accepts a render function over the filtered items. With `selected` it is a
 * single-selection Combobox in the same mode, which is what lets the list open on a chosen item.
 */
export function Command({ style, children, selected, ...props }: CommandProps) {
  const inDialog = React.useContext(InDialogContext)
  const box = <div {...stylex.props(s.root, !inDialog && s.edge, style)}>{children}</div>
  if (selected === undefined) {
    return (
      <BaseAutocomplete.Root inline open autoHighlight keepHighlight {...props}>
        {box}
      </BaseAutocomplete.Root>
    )
  }
  // `value` and `onValueChange` are the search text in an Autocomplete; a Combobox calls it the input.
  const { value, defaultValue, onValueChange, ...rest } = props
  return (
    <BaseCombobox.Root<unknown>
      inline
      open
      {...rest}
      autoHighlight={props.autoHighlight !== false}
      inputValue={value}
      defaultInputValue={defaultValue}
      onInputValueChange={onValueChange}
      value={selected}
    >
      {box}
    </BaseCombobox.Root>
  )
}

export interface CommandDialogLabels {
  /** Name of the dialog, read but not shown. Defaults to `Command Palette`. */
  title: string
  /** Description of the dialog, read but not shown. Defaults to `Search for a command to run…`. */
  description: string
}

const defaultLabels: CommandDialogLabels = {
  title: 'Command Palette',
  description: 'Search for a command to run…'
}

export function CommandDialog({
  labels,
  children,
  style,
  initialFocus,
  finalFocus,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, 'children'> &
  StyleProp & {
    /** Accessible name and description of the dialog; English by default. */
    labels?: Partial<CommandDialogLabels>
    children: React.ReactNode
    /**
     * Where focus goes when the dialog closes: the element that opened it by default, `false` to
     * leave it where it is (for a palette opened by a hotkey, so a trigger does not keep a ring).
     */
    finalFocus?: React.ComponentProps<typeof DialogContent>['finalFocus']
    /**
     * Where focus goes when the dialog opens: the first focusable element by default. A panel with
     * no field to type in passes its own container, so no button takes a ring on open.
     */
    initialFocus?: React.ComponentProps<typeof DialogContent>['initialFocus']
  }) {
  const names = { ...defaultLabels, ...labels }
  return (
    <Dialog {...props}>
      <DialogContent
        showCloseButton={false}
        initialFocus={initialFocus}
        finalFocus={finalFocus}
        style={[s.dialogContent, style]}
      >
        <DialogTitle style={visuallyHidden.root}>{names.title}</DialogTitle>
        <DialogDescription style={visuallyHidden.root}>{names.description}</DialogDescription>
        <div {...stylex.props(s.inner)}>
          <InDialogContext.Provider value>{children}</InDialogContext.Provider>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export interface CommandInputLabels {
  /** Name of the search field; a placeholder is not a name. Defaults to `Search`. Since v0.12.0. */
  search: string
}

const defaultInputLabels: CommandInputLabels = { search: 'Search' }

export function CommandInput({
  style,
  labels,
  ...props
}: PartProps<React.ComponentProps<typeof BaseAutocomplete.Input>> & {
  /** Accessible name of the search field; English by default. `aria-label` or `aria-labelledby` replaces it. */
  labels?: Partial<CommandInputLabels>
}) {
  return (
    <>
      <div {...stylex.props(s.inputWrap, style)}>
        <Search
          size={glyphSize.medium}
          strokeWidth={1.5}
          aria-hidden
          {...stylex.props(s.inputIcon)}
        />
        <BaseAutocomplete.Input
          aria-label={{ ...defaultInputLabels, ...labels }.search}
          {...props}
          {...stylex.props(s.input)}
        />
      </div>
      <Separator />
    </>
  )
}

/**
 * The results, in a `ScrollArea` so a long list scrolls under a fade instead of a native bar. Base
 * UI's list is the scrolling element's child: the area owns the height, the list only pads.
 */
export function CommandList({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseAutocomplete.List>, 'children'> & {
  /** Static items, or a render function over the filtered items. */
  children?: React.ComponentProps<typeof BaseAutocomplete.List>['children']
}) {
  return (
    <ScrollArea fade style={s.scroll}>
      <BaseAutocomplete.List {...props} {...stylex.props(s.list, style)} />
    </ScrollArea>
  )
}

export function CommandEmpty({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseAutocomplete.Empty>>) {
  return <BaseAutocomplete.Empty {...props} {...stylex.props(s.empty, style)} />
}

export function CommandGroup({
  heading,
  style,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseAutocomplete.Group>> & { heading?: React.ReactNode }) {
  return (
    <BaseAutocomplete.Group {...props} {...stylex.props(style)}>
      {heading && (
        <BaseAutocomplete.GroupLabel {...stylex.props(s.groupLabel)}>
          {heading}
        </BaseAutocomplete.GroupLabel>
      )}
      {children}
    </BaseAutocomplete.Group>
  )
}

export function CommandItem({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseAutocomplete.Item>>) {
  return <BaseAutocomplete.Item {...props} {...stylex.props(highlightedItem.root, s.item, style)} />
}

export function CommandSeparator({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseAutocomplete.Separator>>) {
  // Base UI's separator is a `role='presentation'` element inside the list, which allows no
  // `aria-orientation`; the shared `Separator` adds one, so it is dropped here and the line keeps
  // the library's one divider look.
  return (
    <BaseAutocomplete.Separator
      {...props}
      render={<Separator aria-orientation={undefined} style={[s.separator, style]} />}
    />
  )
}

export function CommandShortcut({ style, ...props }: PartProps<React.ComponentProps<'span'>>) {
  return <span {...props} {...stylex.props(s.shortcut, style)} />
}

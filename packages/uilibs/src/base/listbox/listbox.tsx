/**
 * A list that is always in view, for picking one or several options.
 *
 * @see: https://base-ui.com/react/components/listbox
 *
 * BaseUI Anatomy:
 * <Listbox.Root>
 *   <Listbox.Label />
 *   <Listbox.List>
 *     <Listbox.Item>
 *       <Listbox.ItemIndicator />
 *     </Listbox.Item>
 *     <Listbox.Group>
 *       <Listbox.GroupLabel />
 *       <Listbox.Item />
 *     </Listbox.Group>
 *   </Listbox.List>
 * </Listbox.Root>
 */

import { ListboxPreview as BaseListbox } from '@base-ui/react/listbox'
import { Check } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { markSize } from '../../styles/glyph'
import { highlightedItem, popupList } from '../../styles/popup.stylex'
import { type } from '../../styles/type.stylex'
import type { PartProps } from '../../styles/types'
import { fieldLabelStyles } from '../field/field.stylex'
import { listboxStyles as s } from './listbox.stylex'

/** The root: it holds the value and draws nothing. Since v0.16.0. */
export const Listbox = BaseListbox.Root
/** A set of options under one `ListboxGroupLabel`. Since v0.16.0. */
export const ListboxGroup = BaseListbox.Group

/** The visible name of the list; a press on it moves the focus to the list. Since v0.16.0. */
export function ListboxLabel({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseListbox.Label>>) {
  return (
    <BaseListbox.Label
      {...props}
      {...stylex.props(type.body2, fieldLabelStyles.base, s.label, style)}
    />
  )
}

/**
 * The bordered box of options. Name it with a `ListboxLabel`, or with `aria-label` when nothing
 * visible does. Since v0.16.0.
 */
export function ListboxList({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseListbox.List>>) {
  return <BaseListbox.List {...props} {...stylex.props(s.list, style)} />
}

/** One option, with a check mark while it is selected. Since v0.16.0. */
export function ListboxItem({
  style,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseListbox.Item>>) {
  return (
    <BaseListbox.Item {...props} {...stylex.props(highlightedItem.root, s.item, style)}>
      <span {...stylex.props(s.itemText)}>{children}</span>
      <BaseListbox.ItemIndicator {...stylex.props(s.itemIndicator)}>
        <Check size={markSize.medium} strokeWidth={2} aria-hidden />
      </BaseListbox.ItemIndicator>
    </BaseListbox.Item>
  )
}

/** The heading of a `ListboxGroup`. Since v0.16.0. */
export function ListboxGroupLabel({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseListbox.GroupLabel>>) {
  return (
    <BaseListbox.GroupLabel {...props} {...stylex.props(popupList.label, s.groupLabel, style)} />
  )
}

/**
 * Displays a list of options for the user to choose from.
 *
 * @see: https://base-ui.com/react/components/select
 *
 * BaseUI Anatomy:
 * <Select.FilterProvider> (optional: makes the select filterable)
 * <Select.Root>
 *   <Select.Trigger>
 *     <Select.Value />
 *     <Select.Icon />
 *   </Select.Trigger>
 *   <Select.Portal>
 *     <Select.Backdrop />
 *     <Select.Positioner>
 *       <Select.ScrollUpArrow />
 *       <Select.Popup>
 *         <Select.Arrow />
 *         <Select.Input /> (filterable only, with Clear and Empty)
 *         <Select.Clear />
 *         <Select.Empty />
 *         <Select.List>
 *           <Select.Item>
 *             <Select.ItemText />
 *             <Select.ItemIndicator />
 *           </Select.Item>
 *           <Select.Separator />
 *           <Select.Group>
 *             <Select.GroupLabel />
 *           </Select.Group>
 *         </Select.List>
 *       </Select.Popup>
 *       <Select.ScrollDownArrow />
 *     </Select.Positioner>
 *   </Select.Portal>
 * </Select.Root>
 * </Select.FilterProvider>
 */

import { Select as BaseSelect } from '@base-ui/react/select'
import { Check, ChevronDown, ChevronUp, ChevronsUpDown, Search, X } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import {
  type ControlVariant,
  controlBase,
  controlSizes,
  controlVariants
} from '../../styles/control.stylex'
import { glyphSize, markSize } from '../../styles/glyph'
import { highlightedItem, popupList } from '../../styles/popup.stylex'
import type { AccessibleName, ControlSize, Glyph, PartProps } from '../../styles/types'
import { buttonGroupMember, useButtonGroup } from '../button/button-group.context'
import { PopupShell, type PositionerProps } from '../popup-shell'
import { selectStyles as s } from './select.stylex'

export const Select = BaseSelect.Root
export const SelectValue = BaseSelect.Value
export const SelectGroup = BaseSelect.Group

/**
 * Makes the `Select` directly inside it filterable: give its `SelectContent` a `SelectInput` through
 * `input`. It renders no element. Since v0.16.0.
 */
export const SelectFilterProvider = BaseSelect.FilterProvider

/**
 * The button that opens the list. Inside a `Field` it is named by the `FieldLabel`; on its own it
 * shows only the value or placeholder, so give it an `aria-label` (or `aria-labelledby`).
 */
export function SelectTrigger({
  size: sizeProp,
  variant = 'outline',
  icon: Icon,
  style,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseSelect.Trigger>> & {
  /** Control height and type; the `ButtonGroup`'s size, else `medium` (36px). */
  size?: ControlSize
  /** The box: `outline` (default), `faded`, `ghost`, or `headless`. */
  variant?: ControlVariant
  /** A glyph before the value; it is decoration, so the name still comes from the label. */
  icon?: Glyph
}) {
  const group = useButtonGroup()
  const size = sizeProp ?? group?.size ?? 'medium'
  return (
    <BaseSelect.Trigger
      {...props}
      {...stylex.props(
        controlBase.root,
        controlSizes[size],
        controlVariants[variant],
        s.trigger,
        buttonGroupMember(group, false),
        style
      )}
    >
      {Icon ? (
        <span {...stylex.props(s.lead)}>
          <Icon size={glyphSize[size]} aria-hidden {...stylex.props(s.glyph)} />
          {children}
        </span>
      ) : (
        children
      )}
      <BaseSelect.Icon {...stylex.props(s.icon)}>
        <ChevronsUpDown size={glyphSize[size]} strokeWidth={1.5} aria-hidden />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  )
}

// Base UI names a filterable list only from a `Field` label, so a standalone select would leave its
// listbox anonymous. The list takes the name of the search field, whose id travels through here.
const FilterInputIdContext = React.createContext<string | undefined>(undefined)

function ScrollArrow({ direction }: { direction: 'up' | 'down' }) {
  const Arrow = direction === 'up' ? BaseSelect.ScrollUpArrow : BaseSelect.ScrollDownArrow
  return (
    <Arrow
      {...stylex.props(s.scrollArrow, direction === 'up' ? s.scrollArrowUp : s.scrollArrowDown)}
    >
      {direction === 'up' ? (
        <ChevronUp size={markSize.medium} strokeWidth={2} aria-hidden />
      ) : (
        <ChevronDown size={markSize.medium} strokeWidth={2} aria-hidden />
      )}
    </Arrow>
  )
}

export interface SelectContentProps
  extends PartProps<React.ComponentProps<typeof BaseSelect.Popup>>, PositionerProps {
  /**
   * Lays the open list over its trigger so the selected item sits on the value. A filterable list
   * always opens beside its trigger.
   */
  alignItemWithTrigger?: boolean
  /**
   * The `SelectInput` that filters the list. It stays above the options while they scroll. The
   * `Select` needs a `SelectFilterProvider` around it. Since v0.16.0.
   */
  input?: React.ReactNode
  /** What a filterable list shows when no option matches. Since v0.16.0. */
  empty?: React.ReactNode
}

export function SelectContent({
  style,
  children,
  side = 'bottom',
  sideOffset = 4,
  align = 'center',
  alignOffset = 0,
  collisionAvoidance,
  collisionPadding,
  anchor,
  alignItemWithTrigger: alignItemWithTriggerProp = false,
  input,
  empty,
  ...props
}: SelectContentProps) {
  const filterable = input != null
  const filterInputId = React.useId()
  const alignItemWithTrigger = alignItemWithTriggerProp && !filterable
  return (
    <PopupShell
      parts={BaseSelect}
      positioner={{
        side,
        sideOffset,
        align,
        alignOffset,
        collisionAvoidance,
        collisionPadding,
        anchor,
        alignItemWithTrigger
      }}
      // The align-with-trigger overlay repositions on open; a scale-in animation fights that, so it
      // only fades out. Anchored mode gets the full closed pose on entry and exit.
      pose={!alignItemWithTrigger}
      // The edge is a ring, not a border: Base UI's align-item-with-trigger math ignores borders
      // and would shift the aligned text.
      popupStyle={[
        s.popup,
        alignItemWithTrigger ? s.popupAligned : s.popupAnchored,
        filterable && s.popupFilterable
      ]}
      style={style}
      {...props}
    >
      {filterable ? (
        <FilterInputIdContext value={filterInputId}>
          {input}
          <BaseSelect.Empty {...stylex.props(popupList.empty)}>{empty}</BaseSelect.Empty>
          <BaseSelect.List
            aria-labelledby={filterInputId}
            {...stylex.props(s.list, s.listFilterable)}
          >
            {children}
          </BaseSelect.List>
        </FilterInputIdContext>
      ) : (
        <>
          <ScrollArrow direction='up' />
          <BaseSelect.List {...stylex.props(s.list)}>{children}</BaseSelect.List>
          <ScrollArrow direction='down' />
        </>
      )}
    </PopupShell>
  )
}

/**
 * The search field of a filterable `Select`, for the `input` of its `SelectContent`. A placeholder
 * is not a name, so it takes an `aria-label` or `aria-labelledby`. `style` styles the bar; the rest
 * goes to the input. Since v0.16.0.
 */
export function SelectInput({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseSelect.Input>, 'id'> & AccessibleName) {
  const id = React.useContext(FilterInputIdContext)
  return (
    <div {...stylex.props(s.filter, style)}>
      <Search size={glyphSize.medium} aria-hidden {...stylex.props(s.glyph)} />
      <BaseSelect.Input {...props} id={id} {...stylex.props(s.filterInput)} />
      <BaseSelect.Clear {...stylex.props(s.filterClear)}>
        <X size={markSize.medium} aria-hidden />
      </BaseSelect.Clear>
    </div>
  )
}

export function SelectItem({
  style,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseSelect.Item>>) {
  return (
    <BaseSelect.Item {...props} {...stylex.props(highlightedItem.root, s.item, style)}>
      <BaseSelect.ItemText {...stylex.props(s.itemText)}>{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator {...stylex.props(s.itemIndicator)}>
        <Check size={markSize.medium} strokeWidth={2} aria-hidden />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  )
}

export function SelectLabel({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseSelect.GroupLabel>>) {
  return <BaseSelect.GroupLabel {...props} {...stylex.props(popupList.label, style)} />
}

export function SelectSeparator({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseSelect.Separator>>) {
  return <BaseSelect.Separator {...props} {...stylex.props(popupList.separator, style)} />
}

/**
 * An input that suggests options as you type.
 *
 * @see: https://base-ui.com/react/components/combobox
 *
 * BaseUI Anatomy:
 * <Combobox.Root>
 *   <Combobox.Trigger>
 *     <Combobox.Value />
 *   </Combobox.Trigger>
 *   <Combobox.Portal>
 *     <Combobox.Backdrop />
 *     <Combobox.Positioner>
 *       <Combobox.Popup>
 *         <Combobox.Arrow />
 *         <Combobox.List>
 *           <Combobox.Item />
 *           <Combobox.Group>
 *             <Combobox.GroupLabel />
 *           </Combobox.Group>
 *         </Combobox.List>
 *       </Combobox.Popup>
 *     </Combobox.Positioner>
 *   </Combobox.Portal>
 * </Combobox.Root>
 */

import {
  Combobox as BaseCombobox,
  Combobox as BaseComboboxNamespace
} from '@base-ui/react/combobox'
import { Check, ChevronDown, X } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import {
  type ControlVariant,
  controlBase,
  controlSizes,
  inputSizes,
  controlVariants,
  controlVariantsWithin
} from '../../styles/control.stylex'
import { glyphSize, markSize } from '../../styles/glyph'
import { highlightedItem, popupList } from '../../styles/popup.stylex'
import type { ControlSize, PartProps } from '../../styles/types'
import { focusRing } from '../../styles/utils.stylex'
import { PopupShell, type PositionerProps } from '../popup-shell'
import { comboboxChipsSizes, comboboxStyles as s } from './combobox.stylex'

export const Combobox = BaseCombobox.Root
export const ComboboxValue = BaseCombobox.Value
export const ComboboxCollection = BaseCombobox.Collection
export const comboboxCreateItems = BaseComboboxNamespace.createItems

function TriggerChevron() {
  return <ChevronDown size={glyphSize.medium} strokeWidth={1.5} aria-hidden />
}

// Select-like trigger button — anchors the popup when the input lives inside
// ComboboxContent instead of the default input+trigger row (see ComboboxInput
// `showTrigger`). Inside a `Field` the `FieldLabel` names it; on its own, give it
// an `aria-label`, since the value or placeholder is its only text.
export function ComboboxTrigger({
  size = 'medium',
  variant = 'outline',
  style,
  children,
  showIcon = true,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Trigger>> & {
  /** Control height and type; `medium` (36px) by default. */
  size?: ControlSize
  /** The box: `outline` (default), `faded`, `ghost`, or `headless`. */
  variant?: ControlVariant
  /** Render the chevron icon. Set `false` for icon-only triggers (e.g. the
   * InputPhone country flag). Defaults to `true`. */
  showIcon?: boolean
}) {
  return (
    <BaseCombobox.Trigger
      {...props}
      {...stylex.props(
        controlBase.root,
        controlSizes[size],
        controlVariants[variant],
        s.trigger,
        style
      )}
    >
      {children}
      {showIcon ? (
        <BaseCombobox.Icon {...stylex.props(s.triggerIcon)}>
          <TriggerChevron />
        </BaseCombobox.Icon>
      ) : null}
    </BaseCombobox.Trigger>
  )
}

export interface ComboboxInputLabels {
  /** Name of the clear button. Defaults to `Clear value`. */
  clear: string
  /** Name of the dropdown trigger button. Defaults to `Open list`. */
  open: string
}

/**
 * Input with a dropdown trigger and an optional clear button. Inside a `Field` the `FieldLabel`
 * names it; on its own, give it an `aria-label`: a placeholder is not a name.
 */
export function ComboboxInput({
  size = 'medium',
  variant = 'outline',
  style,
  inputStyle,
  showTrigger = true,
  showClear = false,
  labels,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Input>, 'size'> & {
  /** Control height and type; `medium` (36px) by default. */
  size?: ControlSize
  /** The box: `outline` (default), `faded`, `ghost`, or `headless`. */
  variant?: ControlVariant
  /** Accessible names of the built-in buttons. */
  labels?: Partial<ComboboxInputLabels>
  /** Style applied directly to the inner input element. */
  inputStyle?: stylex.StyleXStyles
  /** Render the built-in dropdown trigger button. Set `false` when the
   * input is placed inside `ComboboxContent` and a `ComboboxTrigger`
   * elsewhere anchors the popup. */
  showTrigger?: boolean
  /** Render a clear button (`BaseCombobox.Clear`) before the trigger. */
  showClear?: boolean
}) {
  return (
    <BaseCombobox.InputGroup {...stylex.props(s.inputWrap, style)}>
      <BaseCombobox.Input
        {...props}
        {...stylex.props(
          controlBase.root,
          controlSizes[size],
          inputSizes[size],
          controlVariants[variant],
          s.input,
          showTrigger && showClear
            ? s.inputPaddingButtons2
            : (showTrigger || showClear) && s.inputPaddingButtons1,
          inputStyle
        )}
      />
      {showClear && (
        <BaseCombobox.Clear
          aria-label={labels?.clear ?? 'Clear value'}
          {...stylex.props(
            focusRing.root,
            s.iconButton,
            showTrigger ? s.inputClearWithTrigger : s.inputClearAlone
          )}
        >
          <X size={glyphSize.medium} strokeWidth={1.5} aria-hidden />
        </BaseCombobox.Clear>
      )}
      {showTrigger && (
        <BaseCombobox.Trigger
          aria-label={labels?.open ?? 'Open list'}
          {...stylex.props(focusRing.root, s.iconButton, s.inputTrigger)}
        >
          <TriggerChevron />
        </BaseCombobox.Trigger>
      )}
    </BaseCombobox.InputGroup>
  )
}

// Container for chips in a multi-select combobox. It is also Base UI's input group, so the popup
// anchors to the whole box and not to the small inline input inside it.
export function ComboboxChips({
  size = 'medium',
  variant = 'outline',
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Chips>> & {
  /** Minimum height and type; `medium` (36px) by default. */
  size?: ControlSize
  /** The box: `outline` (default), `faded`, `ghost`, or `headless`. */
  variant?: ControlVariant
}) {
  return (
    <BaseCombobox.Chips
      render={<BaseCombobox.InputGroup />}
      {...props}
      {...stylex.props(
        controlBase.root,
        controlBase.within,
        controlVariantsWithin[variant],
        comboboxChipsSizes[size],
        s.chips,
        style
      )}
    />
  )
}

export interface ComboboxChipLabels {
  /** Name of the remove button, given the chip's text when it is a string. Defaults to `Remove <text>`, else `Remove`. */
  remove: (text: string | undefined) => string
}

const defaultChipLabels: ComboboxChipLabels = {
  remove: (text) => (text ? `Remove ${text}` : 'Remove')
}

export function ComboboxChip({
  style,
  children,
  labels,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Chip>> & {
  /** Accessible name of the remove button; English by default. */
  labels?: Partial<ComboboxChipLabels>
}) {
  return (
    <BaseCombobox.Chip {...props} {...stylex.props(s.chip, style)}>
      {children}
      <BaseCombobox.ChipRemove
        aria-label={{ ...defaultChipLabels, ...labels }.remove(
          typeof children === 'string' ? children : undefined
        )}
        {...stylex.props(focusRing.root, s.chipRemove)}
      >
        <X size={markSize.small} strokeWidth={1.5} aria-hidden />
      </BaseCombobox.ChipRemove>
    </BaseCombobox.Chip>
  )
}

// Inline input rendered inside `ComboboxChips` — no border/background of its
// own, since the chips container already provides them.
export function ComboboxChipsInput({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Input>>) {
  return <BaseCombobox.Input {...props} {...stylex.props(s.chipsInput, style)} />
}

export interface ComboboxContentProps
  extends PartProps<React.ComponentProps<typeof BaseCombobox.Popup>>, PositionerProps {}

export function ComboboxContent({
  style,
  side = 'bottom',
  sideOffset = 6,
  align = 'start',
  alignOffset = 0,
  collisionAvoidance,
  collisionPadding,
  anchor,
  ...props
}: ComboboxContentProps) {
  return (
    <PopupShell
      parts={BaseCombobox}
      positioner={{
        side,
        sideOffset,
        align,
        alignOffset,
        collisionAvoidance,
        collisionPadding,
        anchor
      }}
      popupStyle={s.popup}
      style={style}
      {...props}
    />
  )
}

export function ComboboxList({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.List>>) {
  return <BaseCombobox.List {...props} {...stylex.props(s.list, style)} />
}

export function ComboboxItem({
  style,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Item>>) {
  return (
    <BaseCombobox.Item {...props} {...stylex.props(highlightedItem.root, s.item, style)}>
      {children}
      <BaseCombobox.ItemIndicator render={<span {...stylex.props(s.indicator)} />}>
        <Check size={glyphSize.medium} strokeWidth={1.5} aria-hidden />
      </BaseCombobox.ItemIndicator>
    </BaseCombobox.Item>
  )
}

export function ComboboxGroup({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Group>>) {
  return <BaseCombobox.Group {...props} {...stylex.props(style)} />
}

export function ComboboxLabel({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.GroupLabel>>) {
  return <BaseCombobox.GroupLabel {...props} {...stylex.props(popupList.label, style)} />
}

export function ComboboxEmpty({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Empty>>) {
  return <BaseCombobox.Empty {...props} {...stylex.props(popupList.empty, style)} />
}

export function ComboboxSeparator({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseCombobox.Separator>>) {
  return <BaseCombobox.Separator {...props} {...stylex.props(popupList.separator, style)} />
}

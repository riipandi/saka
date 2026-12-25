/**
 * A password input with a button that shows or hides the value.
 *
 * @see: https://base-ui.com/react/components/password-field
 *
 * BaseUI Anatomy:
 * <PasswordField.Root>
 *   <PasswordField.Group>
 *     <PasswordField.Input />
 *     <PasswordField.Toggle>
 *       <PasswordField.ToggleIndicator />
 *     </PasswordField.Toggle>
 *   </PasswordField.Group>
 * </PasswordField.Root>
 */

import { PasswordFieldPreview as BasePasswordField } from '@base-ui/react/password-field'
import { Eye, EyeOff } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import {
  type ControlVariant,
  controlBase,
  controlSizes,
  controlVariantsWithin,
  inputSizes
} from '../../styles/control.stylex'
import { glyphSize } from '../../styles/glyph'
import type { ControlSize, PartProps } from '../../styles/types'
import { focusRing } from '../../styles/utils.stylex'
import { buttonGroupMember, useButtonGroup } from '../button/button-group.context'
import { passwordFieldInputSizes, passwordFieldStyles as s } from './password-field.stylex'

type RootProps = React.ComponentProps<typeof BasePasswordField.Root>

export interface PasswordFieldLabels {
  /**
   * Name of the toggle. It stays the same in both states, and `aria-pressed` says which one it is
   * in, so a screen reader reads "Show password, pressed" and never "Hide password, pressed".
   * Defaults to `Show password`.
   */
  toggle: string
}

/** The props of `PasswordField`; what is not listed goes to the input, `ref` included. */
export interface PasswordFieldProps extends PartProps<
  React.ComponentProps<typeof BasePasswordField.Input>,
  'type' | 'size'
> {
  /** Control height and type; the `ButtonGroup`'s size, else `medium` (36px). */
  size?: ControlSize
  /** The box: `outline` (default), `faded`, `ghost`, or `headless`. */
  variant?: ControlVariant
  /** Whether the value shows as plain text. Makes the visibility controlled. */
  revealed?: boolean
  /** Whether the value shows as plain text at first, when uncontrolled. Defaults to `false`. */
  defaultRevealed?: boolean
  /**
   * Called when the visibility is asked to change: by the toggle, by a submit of the owning form
   * (which hides the value), or by its reset. `details.reason` says which; `details.cancel()`
   * keeps the visibility as it is.
   */
  onRevealedChange?: RootProps['onRevealedChange']
  /** Turns off the input and the toggle. */
  disabled?: boolean
  /** Accessible name of the toggle; English by default. */
  labels?: Partial<PasswordFieldLabels>
  /**
   * Browser autofill hint. Defaults to `current-password`, for a sign-in form; a sign-up or reset
   * form sets `new-password`. It is `off` while the value shows.
   */
  autoComplete?: React.ComponentProps<typeof BasePasswordField.Input>['autoComplete']
}

/**
 * A password input with a button that shows or hides the value. Inside a `Field` the `FieldLabel`
 * names it; on its own, give it an `aria-label`: `labels.toggle` names only the button.
 * Since v0.16.0.
 */
export function PasswordField({
  size: sizeProp,
  variant = 'outline',
  style,
  revealed,
  defaultRevealed,
  onRevealedChange,
  labels,
  id,
  disabled,
  autoComplete = 'current-password',
  ...props
}: PasswordFieldProps) {
  const group = useButtonGroup()
  const size = sizeProp ?? group?.size ?? 'medium'
  return (
    <BasePasswordField.Root
      id={id}
      revealed={revealed}
      defaultRevealed={defaultRevealed}
      onRevealedChange={onRevealedChange}
      disabled={disabled}
    >
      <BasePasswordField.Group
        {...stylex.props(
          controlBase.root,
          controlBase.within,
          controlSizes[size],
          inputSizes[size],
          controlVariantsWithin[variant],
          s.group,
          buttonGroupMember(group, false),
          style
        )}
      >
        <BasePasswordField.Input
          {...props}
          autoComplete={autoComplete}
          {...stylex.props(s.input, passwordFieldInputSizes[size])}
        />
        <BasePasswordField.Toggle
          aria-label={labels?.toggle ?? 'Show password'}
          {...stylex.props(focusRing.root, s.toggle)}
        >
          <BasePasswordField.ToggleIndicator match='off' {...stylex.props(s.indicator)}>
            <Eye size={glyphSize.small} />
          </BasePasswordField.ToggleIndicator>
          <BasePasswordField.ToggleIndicator match='on' {...stylex.props(s.indicator)}>
            <EyeOff size={glyphSize.small} />
          </BasePasswordField.ToggleIndicator>
        </BasePasswordField.Toggle>
      </BasePasswordField.Group>
    </BasePasswordField.Root>
  )
}

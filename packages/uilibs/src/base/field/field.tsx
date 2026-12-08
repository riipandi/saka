/**
 * A component that provides labeling and validation for form controls.
 *
 * @see: https://base-ui.com/react/components/field
 * @see: https://base-ui.com/react/components/fieldset
 *
 * Field Anatomy:
 * <Field.Root>
 *   <Field.Label />
 *   <Field.Control />
 *   <Field.Description />
 *   <Field.Error />
 *   <Field.Validity />
 * </Field.Root>
 *
 * Fieldset Anatomy:
 * <Fieldset.Root>
 *   <Fieldset.Legend />
 * </Fieldset.Root>
 */

import { Field as BaseField } from '@base-ui/react/field'
import { Fieldset as BaseFieldset } from '@base-ui/react/fieldset'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { type } from '../../styles/type.stylex'
import type { PartProps } from '../../styles/types'
import { Separator } from '../separator'
import { fieldStyles as s, fieldOrientations as orientations } from './field.stylex'
import { fieldLabelStyles as labelStyles, fieldLegendKinds as legendKinds } from './field.stylex'

type DivProps = PartProps<React.ComponentProps<'div'>>

export function FieldSet({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseFieldset.Root>>) {
  return <BaseFieldset.Root {...props} {...stylex.props(s.set, style)} />
}

export type FieldLegendKind = 'legend' | 'label'

export function FieldLegend({
  kind = 'legend',
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseFieldset.Legend>> & {
  /** `legend` is a heading; `label` sizes the legend like a field label. */
  kind?: FieldLegendKind
}) {
  return <BaseFieldset.Legend {...props} {...stylex.props(s.legend, legendKinds[kind], style)} />
}

export function FieldGroup({ style, ...props }: DivProps) {
  return <div {...props} {...stylex.props(s.group, style)} />
}

export type FieldOrientation = 'vertical' | 'horizontal'

/**
 * Built on Base UI Field: wires label/description/error accessibility
 * automatically and adds validation (`name`, `validate`, `validationMode`,
 * `invalid`, …). Base UI form controls placed inside (Input, Checkbox,
 * Select, …) join the field automatically.
 */
export function Field({
  orientation = 'vertical',
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseField.Root>> & { orientation?: FieldOrientation }) {
  return <BaseField.Root {...props} {...stylex.props(s.field, orientations[orientation], style)} />
}

export function FieldContent({ style, ...props }: DivProps) {
  return <div {...props} {...stylex.props(s.content, style)} />
}

export function FieldLabel({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseField.Label>>) {
  return (
    <BaseField.Label
      {...props}
      {...stylex.props(type.body2, labelStyles.base, labelStyles.invalid, s.label, style)}
    />
  )
}

export function FieldTitle({ style, ...props }: DivProps) {
  return <div {...props} {...stylex.props(type.body2, s.title, style)} />
}

export function FieldDescription({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseField.Description>>) {
  return <BaseField.Description {...props} {...stylex.props(s.description, style)} />
}

export function FieldSeparator({ children, style, ...props }: DivProps) {
  return (
    <div {...props} {...stylex.props(s.separator, style)}>
      <Separator style={s.separatorLine} />
      {children && <span {...stylex.props(s.separatorContent)}>{children}</span>}
    </div>
  )
}

export interface FieldErrorProps extends PartProps<React.ComponentProps<typeof BaseField.Error>> {
  /**
   * External errors to render directly (e.g. from react-hook-form or TanStack
   * Form). When set, the message renders unconditionally; otherwise the error
   * comes from the surrounding Field's own validation.
   */
  errors?: Array<{ message?: string } | undefined>
}

export function FieldError({ children, errors, style, ...props }: FieldErrorProps) {
  const external = React.useMemo(() => {
    if (!errors?.length) return null
    const unique = [...new Map(errors.map((error) => [error?.message, error])).values()].filter(
      (error): error is { message: string } => !!error?.message
    )
    if (unique.length === 0) return null
    if (unique.length === 1) return unique[0]?.message
    return (
      <ul {...stylex.props(s.errorList)}>
        {unique.map((error, index) => (
          <li key={index}>{error.message}</li>
        ))}
      </ul>
    )
  }, [errors])

  if (errors) {
    if (!external) return null
    // `match` forces the Base UI error to render, so it registers its id with the surrounding
    // Field and the control's `aria-describedby` points at the message.
    return (
      <BaseField.Error match role='alert' {...props} {...stylex.props(s.error, style)}>
        {external}
      </BaseField.Error>
    )
  }

  // No external errors: Base UI renders the field's own validation message
  // (or `children` when `match` allows it). Only pass children when actually
  // given — an explicit `children: undefined` would override Base UI's
  // auto-filled message.
  // Polite, so a message that appears on blur or on change is read out: focus is not on the
  // field then, and the control's `aria-describedby` is read only when it takes focus.
  return (
    <BaseField.Error
      aria-live='polite'
      {...(children !== undefined && { children })}
      {...props}
      {...stylex.props(s.error, style)}
    />
  )
}

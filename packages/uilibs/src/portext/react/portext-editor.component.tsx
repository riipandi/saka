/**
 * A rich text editor that stores Portable Text, on ProseMirror and assembled from this library's
 * own components.
 *
 * @see: https://prosemirror.net
 * @see: https://www.portabletext.org
 *
 * Anatomy:
 * <PortextEditor>          the frame (a Field control)
 *   <Toolbar />            the formatting toolbar (not while read only)
 *   <div role='textbox' /> the ProseMirror editable, drawn by `prose.stylex.ts`
 * </PortextEditor>
 */

import { Field as BaseField } from '@base-ui/react/field'
import { ProsemirrorAdapterProvider } from '@prosemirror-adapter/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { controlBase } from '../../styles/control.stylex'
import type { StyleProp } from '../../styles/types'
import { resolveFeatures, type PortextFeatures, type PortextPreset } from '../core/presets'
import type { PortextValue } from '../core/types'
import { defaultPortextEditorLabels, type PortextEditorLabels } from './labels'
import {
  portextEditorSizes,
  portextEditorStyles as s,
  portextSurfaceSizes
} from './portext-editor.stylex'
import { editableMarker } from './portext-marker.stylex'
import { prose } from './prose.stylex'
import { PortextLinkControl } from './toolbar/link-popover'
import { PortextToolbar } from './toolbar/portext-toolbar'
import { usePortextView } from './use-portext-view'

/** The editor is always named: one of `aria-label` or `aria-labelledby` is required by type. */
export type PortextEditorName =
  | { 'aria-label': string; 'aria-labelledby'?: string }
  | { 'aria-label'?: string; 'aria-labelledby': string }

export type PortextEditorSize = 'small' | 'medium' | 'large'

export type PortextEditorProps = PortextEditorName &
  StyleProp & {
    /** The Portable Text, when the parent owns it. Pair it with `onChange`. */
    value?: PortextValue
    /** The Portable Text the editor starts from, when it owns it. */
    defaultValue?: PortextValue
    /** Called once per edit with the Portable Text of the result, every block and span keyed. */
    onChange?: (value: PortextValue) => void
    /** `minimal` (default), `compact`, or `full`: the features switched on. */
    preset?: PortextPreset
    /** Overrides the preset one feature at a time. */
    features?: Partial<PortextFeatures>
    /** Shown in the empty first paragraph. */
    placeholder?: string
    /** Shows the content and hides the toolbar; the text can still be selected and copied. */
    readOnly?: boolean
    /** Dims the editor and takes it out of the tab order. A `Field` that is disabled does the same. */
    disabled?: boolean
    /** The type and padding of the writing area; the toolbar stays dense. */
    size?: PortextEditorSize
    /** Every string the editor renders or names, in English by default. */
    labels?: Partial<PortextEditorLabels>
  }

type FieldRender = Extract<
  NonNullable<React.ComponentProps<typeof BaseField.Control>['render']>,
  (...args: never[]) => unknown
>

type FieldProps = Parameters<FieldRender>[0]
type FieldState = Parameters<FieldRender>[1]

interface BodyProps extends Omit<PortextEditorProps, 'disabled'> {
  fieldProps: FieldProps
  fieldState: FieldState
}

function PortextEditorBody({
  fieldProps,
  fieldState,
  value,
  defaultValue,
  onChange,
  preset = 'minimal',
  features: featureOverrides,
  placeholder,
  readOnly = false,
  size = 'medium',
  labels: labelOverrides,
  style,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby
}: BodyProps) {
  const labels = { ...defaultPortextEditorLabels, ...labelOverrides }
  const features = resolveFeatures(preset, featureOverrides)
  const disabled = fieldState.disabled
  const editable = !readOnly && !disabled
  const [linkOpen, setLinkOpen] = React.useState(false)

  const className = stylex.props(
    editableMarker,
    prose.root,
    s.editable,
    portextEditorSizes[size]
  ).className

  // The name, description, and invalid state come from the surrounding `Field` when there is one
  // (its `FieldLabel`, `FieldDescription`, and `FieldError`); they belong on the textbox, not the frame.
  const labelledBy = fieldProps['aria-labelledby'] ?? ariaLabelledby
  const describedBy = fieldProps['aria-describedby']
  const invalid = fieldProps['aria-invalid']
  const attributes = React.useMemo(() => {
    const entries: Array<[string, string | undefined]> = [
      ['role', 'textbox'],
      ['aria-multiline', 'true'],
      ['aria-label', ariaLabel],
      ['aria-labelledby', labelledBy],
      ['aria-describedby', describedBy],
      ['aria-invalid', invalid === undefined ? undefined : String(invalid)],
      ['aria-placeholder', placeholder],
      ['aria-readonly', readOnly ? 'true' : undefined],
      ['aria-disabled', disabled ? 'true' : undefined],
      // A read only editor is still a place to read and select, so it keeps its tab stop.
      ['tabindex', readOnly && !disabled ? '0' : undefined],
      ['id', fieldProps.id],
      ['class', className]
    ]
    return Object.fromEntries(
      entries.filter((entry): entry is [string, string] => entry[1] !== undefined)
    )
  }, [
    ariaLabel,
    labelledBy,
    describedBy,
    invalid,
    placeholder,
    readOnly,
    disabled,
    fieldProps.id,
    className
  ])

  const { hostRef, view, state } = usePortextView({
    value,
    defaultValue,
    onChange,
    preset,
    features,
    placeholder,
    editable,
    attributes,
    onLink: () => {
      if (editable) setLinkOpen(true)
    },
    taskLabel: labels.taskCheckbox
  })

  const dataAttributes = Object.fromEntries(
    Object.entries(fieldProps).filter(([name]) => name.startsWith('data-'))
  )

  return (
    <div
      {...dataAttributes}
      onFocus={fieldProps.onFocus as React.FocusEventHandler<HTMLDivElement> | undefined}
      onBlur={fieldProps.onBlur as React.FocusEventHandler<HTMLDivElement> | undefined}
      {...stylex.props(controlBase.root, s.frame, style)}
    >
      {readOnly ? null : (
        <PortextToolbar
          view={view}
          state={state}
          features={features}
          labels={labels}
          disabled={disabled}
          link={
            <PortextLinkControl
              view={view}
              state={state}
              labels={labels}
              disabled={disabled}
              open={linkOpen}
              onOpenChange={setLinkOpen}
            />
          }
        />
      )}
      <div
        ref={hostRef}
        // A click below the last line, or in the padding, still lands in the writing area.
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && editable) {
            event.preventDefault()
            view?.focus()
          }
        }}
        role='presentation'
        {...stylex.props(s.surface, preset === 'minimal' && s.resizable, portextSurfaceSizes[size])}
      />
    </div>
  )
}

/**
 * Renders as a `Field` control: inside a `Field` the label names the textbox, the description and
 * error describe it, and `invalid` and `disabled` draw the frame as they do for an `Input`.
 */
export function PortextEditor({ disabled, ...props }: PortextEditorProps) {
  return (
    <ProsemirrorAdapterProvider>
      <BaseField.Control
        disabled={disabled}
        render={(fieldProps, fieldState) => (
          <PortextEditorBody {...props} fieldProps={fieldProps} fieldState={fieldState} />
        )}
      />
    </ProsemirrorAdapterProvider>
  )
}

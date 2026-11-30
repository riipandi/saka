import type * as React from 'react'
import { Field } from '../../../base/field'
import { portextEditorStyles as s } from '../portext-editor.stylex'

/**
 * A node view is rendered by the adapter inside the host's own `Field` (if there is one), so a
 * `Select` or a search field in it would join that field as its control and take its label. A
 * `Field` of its own, with no box (`display: contents`), keeps them apart, as the toolbar does.
 */
export function FieldReset({ children }: { children: React.ReactNode }) {
  return (
    <Field invalid={false} style={s.pickerField}>
      {children}
    </Field>
  )
}

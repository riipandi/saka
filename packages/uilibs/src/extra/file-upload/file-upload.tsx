import { Field as BaseField } from '@base-ui/react/field'
import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import type { PartProps } from '../../styles/types'
import { visuallyHidden } from '../../styles/utils.stylex'
import { fileUploadStyles as styles } from './file-upload.stylex'

/** What `onValueChange` receives after the files: the field `name` and the event that brought them. Since v0.12.0. */
export interface FileUploadChangeDetails {
  name: string
  event: React.ChangeEvent<HTMLInputElement> | React.DragEvent<HTMLDivElement>
}

export interface FileUploadLabels {
  /** Read out when files are turned away, from how many. Defaults to `1 file was not accepted.` or `<n> files were not accepted.` */
  rejected: (count: number) => string
}

const defaultLabels: FileUploadLabels = {
  rejected: (count) =>
    count === 1 ? '1 file was not accepted.' : `${count} files were not accepted.`
}

export interface FileUploadProps extends PartProps<
  useRender.ComponentProps<'div'>,
  'children' | 'onChange'
> {
  /** Name of the input element */
  name: string
  /** Disable the file upload input */
  disabled?: boolean
  /** Node for inserting children, can be a render function that receives component state */
  children?: React.ReactNode | ((props: { highlighted?: boolean }) => React.ReactNode)
  /**
   * Callback when files are chosen or dropped. A picked file also stays in the native input, so a
   * form submit sends it; a dropped file reaches the app only here. Since v0.12.0.
   */
  onValueChange?: (files: File[], details: FileUploadChangeDetails) => void
  /** Callback with the files turned away by `accept`, or beyond the first without `multiple`. Since v0.12.0. */
  onReject?: (files: File[]) => void
  /** Strings the component reads out; English by default. Since v0.12.0. */
  labels?: Partial<FileUploadLabels>
  /** Component height, literal css value or px number */
  height?: string | number
  /** Headless variant is useful for rendering custom triggers like a Button */
  variant?: 'outline' | 'headless'
  /** Render inline making the component more compact */
  inline?: boolean
  /** Additional attributes for the input element */
  inputAttributes?: React.ComponentProps<'input'>
}

/** Whether `file` matches an `accept` list the way the native picker reads it: `.ext`, `type/*`, `type/subtype`. */
export function acceptsFile(file: File, accept: string | undefined) {
  const tokens = accept
    ?.split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens?.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((token) =>
    token.startsWith('.')
      ? name.endsWith(token)
      : token.endsWith('/*')
        ? type.startsWith(token.slice(0, -1))
        : type === token
  )
}

const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => event.preventDefault()

/** A file input and drop area that is a `Field` control: inside a `Field` it takes the label, error, and invalid state. */
export function FileUpload({
  name,
  children,
  height,
  variant = 'outline',
  inline = false,
  disabled = false,
  onValueChange,
  onReject,
  labels,
  inputAttributes,
  style,
  render,
  onDragOver,
  onDragEnter,
  onDragLeave,
  onDrop,
  ...otherProps
}: FileUploadProps) {
  const [highlighted, setHighlighted] = React.useState(false)
  const [status, setStatus] = React.useState('')
  const names = { ...defaultLabels, ...labels }

  // A drop and a pick share one path: the native picker's `accept` can be overridden ("All files")
  // and a drop bypasses it, so `accept` and `multiple` are applied here for both.
  const receive = (
    picked: File[],
    event: React.ChangeEvent<HTMLInputElement> | React.DragEvent<HTMLDivElement>
  ) => {
    const accepted = picked.filter((file) => acceptsFile(file, inputAttributes?.accept))
    const files = inputAttributes?.multiple ? accepted : accepted.slice(0, 1)
    const rejected = picked.filter((file) => !files.includes(file))
    setStatus(rejected.length > 0 ? names.rejected(rejected.length) : '')
    if (rejected.length > 0) onReject?.(rejected)
    if (files.length > 0) onValueChange?.(files, { name, event })
  }

  const handleDragEnter = () => {
    if (disabled) return
    setHighlighted(true)
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    // Ignore elements inside the field
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return
    }
    setHighlighted(false)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (disabled) return
    setHighlighted(false)
    receive(Array.from(event.dataTransfer.files), event)
  }

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    inputAttributes?.onChange?.(event)
    const nextValue = event.target.files
    if (!nextValue) return
    receive(Array.from(nextValue), event)
  }

  // Emptied as the picker opens, not after the read: a form submit keeps the picked files, and
  // choosing the same file again still fires a change.
  const handleClick = (event: React.MouseEvent<HTMLInputElement>) => {
    inputAttributes?.onClick?.(event)
    event.currentTarget.value = ''
  }

  const inputNode = (
    <BaseField.Control
      {...inputAttributes}
      {...stylex.props(visuallyHidden.root)}
      type='file'
      name={name}
      disabled={disabled}
      onClick={handleClick}
      onChange={handleChange}
    />
  )

  const childrenNode = typeof children === 'function' ? children({ highlighted }) : children

  const layerClass = variant === 'outline' ? styles.outline : styles.headless

  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps<'div'>(
      {
        ...stylex.props(
          styles.root,
          inline && styles.inline,
          highlighted && styles.highlighted,
          disabled && styles.disabled,
          height != null && styles.height(height),
          style
        ),
        onDragOver: handleDragOver,
        onDragEnter: handleDragEnter,
        onDragLeave: handleDragLeave,
        onDrop: handleDrop,
        children: (
          <>
            <label
              {...stylex.props(
                styles.layer,
                inline && styles.layerCompact,
                layerClass,
                highlighted && styles.highlighted,
                highlighted && styles.dragOver,
                disabled && styles.disabled
              )}
            >
              {inputNode}
              <span {...stylex.props(styles.content)}>{childrenNode}</span>
            </label>
            {/* Always mounted: a live region has to exist before it has text to read out. */}
            <span role='status' {...stylex.props(visuallyHidden.root)}>
              {status}
            </span>
          </>
        )
      },
      otherProps,
      // `mergeProps` runs these once, before the handlers above; a disabled upload reports no drag.
      disabled ? undefined : { onDragOver, onDragEnter, onDragLeave, onDrop }
    )
  })
}

/**
 * Marks a nested element as the visually expected trigger. The whole
 * FileUpload area stays clickable through its label; this only keeps the
 * composition in the text flow.
 */
export function FileUploadTrigger({
  children,
  style,
  ...props
}: PartProps<React.ComponentProps<'span'>>) {
  return (
    <span {...props} {...stylex.props(styles.trigger, style)}>
      {children}
    </span>
  )
}

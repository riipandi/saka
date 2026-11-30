import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Button } from '../../../base/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../../../base/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '../../../base/field'
import { Input } from '../../../base/input'
import { FileUpload } from '../../../extra/file-upload'
import { isSafeImageSrc } from '../../core/safe-url'
import type { PortextEditorLabels } from '../labels'
import { dialogStyles as s, imageStyles } from '../node-views/node-views.stylex'

/** What the image dialog hands back: a file to upload, or an address; always with its alt text. */
export type PortextImageChoice =
  | { kind: 'file'; file: File; alt: string }
  | { kind: 'url'; src: string; alt: string }

export interface PortextImageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  labels: PortextEditorLabels
  /** Without an upload callback the dialog takes an address only (D10). */
  canUpload: boolean
  /** A file the editor already has (a drop or a paste): the dialog opens with it chosen. */
  file: File | null
  onChoose: (choice: PortextImageChoice) => void
  /** Where the focus goes when the dialog closes: the writing area. */
  restoreFocus: () => HTMLElement | null
}

const isImageFile = (file: File) => file.type.startsWith('image/')

interface FormProps extends Omit<
  PortextImageDialogProps,
  'open' | 'onOpenChange' | 'restoreFocus'
> {
  /** Closes the dialog. */
  onClose: () => void
}

function ImageForm({ labels, canUpload, file: initial, onChoose, onClose }: FormProps) {
  const [file, setFile] = React.useState<File | null>(initial)
  const [src, setSrc] = React.useState('')
  const [alt, setAlt] = React.useState('')
  const [errors, setErrors] = React.useState<{ source?: string; alt?: string; file?: string }>({})

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const next: typeof errors = {}
    const address = src.trim()
    if (file === null && address === '') next.source = labels.imageSourceRequired
    else if (file === null && !isSafeImageSrc(address)) next.source = labels.imageUrlInvalid
    if (alt.trim() === '') next.alt = labels.imageAltRequired
    setErrors(next)
    if (next.source !== undefined || next.alt !== undefined) return
    onChoose(
      file
        ? { kind: 'file', file, alt: alt.trim() }
        : { kind: 'url', src: address, alt: alt.trim() }
    )
    onClose()
  }

  return (
    <form onSubmit={submit} noValidate {...stylex.props(s.form)}>
      <DialogHeader>
        <DialogTitle>{labels.imageDialogTitle}</DialogTitle>
        <DialogDescription>{labels.imageDialogDescription}</DialogDescription>
      </DialogHeader>
      {canUpload ? (
        <Field invalid={errors.file !== undefined}>
          <FieldLabel>{labels.imageFile}</FieldLabel>
          <FileUpload
            name='portext-image-file'
            inputAttributes={{ accept: 'image/*' }}
            onChange={({ value }) => {
              const chosen = value[0]
              if (!chosen) return
              if (!isImageFile(chosen)) {
                setErrors((previous) => ({ ...previous, file: labels.imageNotAnImage }))
                return
              }
              setFile(chosen)
              setErrors((previous) => ({ ...previous, file: undefined, source: undefined }))
            }}
          >
            <span {...stylex.props(file ? imageStyles.chosen : null)}>
              {file ? labels.imageChosen(file.name) : labels.imageDrop}
            </span>
          </FileUpload>
          <FieldError errors={errors.file ? [{ message: errors.file }] : undefined} />
        </Field>
      ) : null}
      <Field invalid={errors.source !== undefined} disabled={file !== null}>
        <FieldLabel>{labels.imageUrl}</FieldLabel>
        <Input
          inputMode='url'
          autoComplete='off'
          placeholder='https://hogwarts.edu/owl.png'
          value={src}
          onChange={(event) => {
            setSrc(event.target.value)
            setErrors((previous) => ({ ...previous, source: undefined }))
          }}
        />
        <FieldError errors={errors.source ? [{ message: errors.source }] : undefined} />
      </Field>
      <Field invalid={errors.alt !== undefined}>
        <FieldLabel>{labels.imageAlt}</FieldLabel>
        <Input
          autoComplete='off'
          placeholder='Robert Langdon in the Louvre'
          value={alt}
          onChange={(event) => {
            setAlt(event.target.value)
            setErrors((previous) => ({ ...previous, alt: undefined }))
          }}
        />
        <FieldDescription>{labels.imageAltHelp}</FieldDescription>
        <FieldError errors={errors.alt ? [{ message: errors.alt }] : undefined} />
      </Field>
      <DialogFooter style={s.footer}>
        <Button type='button' variant='ghost' color='neutral' onClick={onClose}>
          {labels.cancel}
        </Button>
        <Button type='submit'>{labels.imageInsert}</Button>
      </DialogFooter>
    </form>
  )
}

/**
 * The image dialog (D10): an address, or a file when the host can upload, and the alt text, which is
 * required. It does not insert anything: it says what the user chose and the editor does the rest
 * (an upload placeholder for a file, `insertImage` for an address).
 */
export function PortextImageDialog({
  open,
  onOpenChange,
  restoreFocus,
  ...form
}: PortextImageDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size='small' finalFocus={() => restoreFocus() ?? true}>
        <ImageForm {...form} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

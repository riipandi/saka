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
import { Field, FieldError, FieldLabel } from '../../../base/field'
import { Input } from '../../../base/input'
import { isHttpUrl } from '../../core/safe-url'
import type { PortextEditorLabels } from '../labels'
import { dialogStyles as s } from '../node-views/node-views.stylex'

export interface PortextEmbedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  labels: PortextEditorLabels
  /** Called with a trimmed `http(s)` address. */
  onChoose: (url: string) => void
  restoreFocus: () => HTMLElement | null
}

function EmbedForm({
  labels,
  onChoose,
  onClose
}: Pick<PortextEmbedDialogProps, 'labels' | 'onChoose'> & { onClose: () => void }) {
  const [url, setUrl] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const target = url.trim()
    if (!isHttpUrl(target)) {
      setError(labels.embedUrlInvalid)
      return
    }
    onChoose(target)
    onClose()
  }
  return (
    <form onSubmit={submit} noValidate {...stylex.props(s.form)}>
      <DialogHeader>
        <DialogTitle>{labels.embedDialogTitle}</DialogTitle>
        <DialogDescription>{labels.embedDialogDescription}</DialogDescription>
      </DialogHeader>
      <Field invalid={error !== null}>
        <FieldLabel>{labels.embedUrl}</FieldLabel>
        <Input
          inputMode='url'
          autoComplete='off'
          placeholder='https://www.youtube.com/watch?v=…'
          value={url}
          onChange={(event) => {
            setUrl(event.target.value)
            setError(null)
          }}
        />
        <FieldError errors={error ? [{ message: error }] : undefined} />
      </Field>
      <DialogFooter style={s.footer}>
        <Button type='button' variant='ghost' color='neutral' onClick={onClose}>
          {labels.cancel}
        </Button>
        <Button type='submit'>{labels.embedInsert}</Button>
      </DialogFooter>
    </form>
  )
}

/** The embed dialog (D11): an address; the editor decides whether it is a frame or a link card. */
export function PortextEmbedDialog({
  open,
  onOpenChange,
  restoreFocus,
  ...form
}: PortextEmbedDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size='small' finalFocus={() => restoreFocus() ?? true}>
        <EmbedForm {...form} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

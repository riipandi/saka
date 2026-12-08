import { Link } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../../base/button'
import { Field, FieldError, FieldLabel } from '../../../base/field'
import { Input } from '../../../base/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '../../../base/popover'
import { Toggle } from '../../../base/toggle'
import { ToolbarButton } from '../../../base/toolbar'
import { glyphSize } from '../../../styles/glyph'
import { setLink, unsetLink } from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import { isSafeLinkHref } from '../../core/safe-url'
import { activeLink, canRun } from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { portextEditorStyles as s } from '../portext-editor.stylex'
import { portextMenuStyles as menus } from '../portext-menus.stylex'
import { keepEditorFocus } from './portext-toolbar'
import { ariaKeyShortcuts } from './shortcuts'
import { Tip } from './tips'

const linkShortcut = ['Mod', 'K'] as const

export interface LinkFormProps {
  view: EditorView
  initialHref: string
  labels: PortextEditorLabels
  keys?: PortextKeyOptions
  onDone: () => void
}

/**
 * The body of a link popover: the toolbar's and the bubble's. It mounts on open, so `initialHref`
 * seeds the field once, and it takes the focus into the field when it mounts.
 */
export function LinkForm({ view, initialHref, labels, keys, onDone }: LinkFormProps) {
  const [href, setHref] = React.useState(initialHref)
  const [error, setError] = React.useState<string | null>(null)
  const linked = canRun(view.state, unsetLink, view)
  const input = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => input.current?.focus(), [])

  const apply = (event: React.FormEvent) => {
    event.preventDefault()
    const target = href.trim()
    if (!isSafeLinkHref(target) || target === '') {
      setError(labels.linkInvalid)
      return
    }
    if (!setLink({ href: target }, keys)(view.state, view.dispatch, view)) {
      setError(labels.linkNeedsText)
      return
    }
    onDone()
  }

  const remove = () => {
    unsetLink(view.state, view.dispatch, view)
    onDone()
  }

  return (
    <form onSubmit={apply} noValidate {...stylex.props(s.linkForm)}>
      <PopoverTitle>{labels.linkTitle}</PopoverTitle>
      <Field invalid={error !== null}>
        <FieldLabel>{labels.linkAddress}</FieldLabel>
        <Input
          ref={input}
          inputMode='url'
          autoComplete='off'
          placeholder={labels.linkPlaceholder}
          value={href}
          onChange={(event) => {
            setHref(event.target.value)
            setError(null)
          }}
        />
        <FieldError errors={error ? [{ message: error }] : undefined} />
      </Field>
      <div {...stylex.props(s.linkActions)}>
        {linked ? (
          <Button type='button' variant='ghost' color='critical' size='small' onClick={remove}>
            {labels.linkRemove}
          </Button>
        ) : null}
        <Button type='submit' size='small'>
          {labels.linkApply}
        </Button>
      </div>
    </form>
  )
}

export interface PortextLinkControlProps {
  view: EditorView | null
  state: EditorState
  labels: PortextEditorLabels
  disabled: boolean
  keys?: PortextKeyOptions
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * The link button of the toolbar and the popover it opens: the address, Apply, and Remove. Mod-K
 * opens the same popover (`open` is the host's), and Escape or a finished edit closes it and puts
 * the focus back in the writing area.
 */
export function PortextLinkControl({
  view,
  state,
  labels,
  disabled,
  keys,
  open,
  onOpenChange
}: PortextLinkControlProps) {
  const pressed = activeLink(state) !== null
  return (
    <Popover open={open && !disabled} onOpenChange={onOpenChange}>
      <Tip
        label={labels.link}
        shortcut={linkShortcut}
        render={
          <PopoverTrigger
            render={
              <ToolbarButton
                disabled={disabled}
                render={
                  <Toggle
                    size='xsmall'
                    style={s.touchToggle}
                    pressed={pressed}
                    disabled={disabled}
                    aria-label={labels.link}
                    aria-keyshortcuts={ariaKeyShortcuts(linkShortcut)}
                    onMouseDown={keepEditorFocus}
                  />
                }
              />
            }
          />
        }
      >
        <Link size={glyphSize.xsmall} aria-hidden />
      </Tip>
      <PopoverContent align='start' style={menus.formPopup} finalFocus={() => view?.dom ?? true}>
        {view ? (
          <LinkForm
            view={view}
            initialHref={String(activeLink(view.state)?.mark.attrs.href ?? '')}
            labels={labels}
            keys={keys}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

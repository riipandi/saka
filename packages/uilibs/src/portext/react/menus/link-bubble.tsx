import { Pen, SquareArrowOutUpRight, Unlink } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import type { EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../../base/button'
import { Popover, PopoverContent } from '../../../base/popover'
import { Link } from '../../../extra/link'
import { unsetLink } from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import { isSafeLinkHref } from '../../core/safe-url'
import { activeLink } from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { popupCollisionPadding } from '../popup'
import { portextEditorStyles as e } from '../portext-editor.stylex'
import { portextMenuStyles as s } from '../portext-menus.stylex'
import { LinkForm } from '../toolbar/link-popover'
import { keepEditorFocus } from '../toolbar/portext-toolbar'
import { textAnchor } from './caret-anchor'

export interface PortextLinkBubbleProps {
  view: EditorView | null
  state: EditorState
  labels: PortextEditorLabels
  keys?: PortextKeyOptions
  /** Whether the editor holds the focus: the bubble is not shown for an editor the user left. */
  focused: boolean
  /** True while the toolbar's own link popover is open, so two popovers never show at once. */
  toolbarOpen: boolean
  /** The floating toolbar is over the selection: the bubble leaves the link under it to the toolbar. */
  selectionToolbar: boolean
  /** The host opened the editor (Mod-K) and the toolbar has no link button to hold it. */
  formOpen: boolean
  onFormOpenChange: (open: boolean) => void
}

/**
 * The link bubble: a popover over the link the cursor is in, with its address (opening it in a new
 * tab), Edit, and Remove. Edit turns it into the same form the toolbar's link button opens. It is
 * help for the pointer: the keyboard path to the same form is Mod-K, which opens it for the link
 * under the cursor, so the bubble takes no focus and no tab stop while it only shows the link.
 * When the toolbar is hidden (the compact preset) Mod-K opens the form here, on the text.
 */
export function PortextLinkBubble({
  view,
  state,
  labels,
  keys,
  focused,
  toolbarOpen,
  selectionToolbar,
  formOpen,
  onFormOpenChange
}: PortextLinkBubbleProps) {
  const link = activeLink(state)
  const [editing, setEditing] = React.useState(false)
  const showForm = editing || formOpen
  const open =
    view !== null && !toolbarOpen && (showForm || (focused && link !== null && !selectionToolbar))

  // The box of the link, or of the selection when the form opens on text that is not a link yet.
  const range = React.useRef({ from: 0, to: 0 })
  const { selection } = state
  range.current = link
    ? { from: link.from, to: link.to }
    : { from: selection.from, to: selection.to }
  const anchor = React.useMemo(
    () => (view ? textAnchor(view, () => range.current) : undefined),
    [view]
  )

  const close = () => {
    setEditing(false)
    onFormOpenChange(false)
  }
  const href = String(link?.mark.attrs.href ?? '')
  // The last link seen keeps the popup's content while it fades out.
  const shownHref = React.useRef(href)
  if (href !== '') shownHref.current = href
  const address = href || shownHref.current

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <PopoverContent
        anchor={anchor}
        side='bottom'
        align='start'
        sideOffset={4}
        collisionPadding={popupCollisionPadding}
        padding={showForm ? 4 : 1}
        aria-label={labels.linkBubble}
        initialFocus={showForm}
        finalFocus={() => view?.dom ?? true}
        style={showForm ? s.formPopup : s.fitPopup}
      >
        {view && showForm ? (
          <LinkForm view={view} initialHref={href} labels={labels} keys={keys} onDone={close} />
        ) : (
          <div {...stylex.props(s.bubble)}>
            {isSafeLinkHref(address) ? (
              <Link
                href={address}
                target='_blank'
                rel='noopener noreferrer'
                endIcon={SquareArrowOutUpRight}
                style={s.bubbleHref}
              >
                {labels.linkOpen(address)}
              </Link>
            ) : (
              <span {...stylex.props(s.bubbleHref)}>{address}</span>
            )}
            <Button
              variant='ghost'
              size='xsmall'
              icon={Pen}
              style={e.touchSquare}
              aria-label={labels.linkEdit}
              onMouseDown={keepEditorFocus}
              onClick={() => setEditing(true)}
            />
            <Button
              variant='ghost'
              size='xsmall'
              color='critical'
              icon={Unlink}
              style={e.touchSquare}
              aria-label={labels.linkRemove}
              onMouseDown={keepEditorFocus}
              onClick={() => {
                if (view) unsetLink(view.state, view.dispatch, view)
                close()
              }}
            />
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

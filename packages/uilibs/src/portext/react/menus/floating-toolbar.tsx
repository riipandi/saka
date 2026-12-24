import {
  Bold,
  ChevronDown,
  Code,
  Italic,
  Link,
  Strikethrough,
  Type,
  Underline
} from '@keyline-icons/react'
import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../../base/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '../../../base/dropdown-menu'
import { Popover, PopoverContent } from '../../../base/popover'
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from '../../../base/toolbar'
import { setStyle, toggleDecorator } from '../../core/commands'
import type { PortextPreset } from '../../core/presets'
import { portextStyles, type PortextDecorator, type PortextStyle } from '../../core/schema'
import { activeLink, activeStyle, canRun, isMarkActive } from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { popupCollisionPadding } from '../popup'
import { portextEditorStyles as e } from '../portext-editor.stylex'
import { portextMenuStyles as s } from '../portext-menus.stylex'
import { keepEditorFocus } from '../toolbar/keep-focus'
import { PortextToolbarToggle } from '../toolbar/portext-toolbar'
import type { Shortcut } from '../toolbar/shortcuts'
import { Tip } from '../toolbar/tips'
import { textAnchor } from './caret-anchor'
import type { PortextFloatingToolbarState } from './use-floating-toolbar'

export interface PortextFloatingToolbarProps {
  view: EditorView | null
  state: EditorState
  preset: PortextPreset
  labels: PortextEditorLabels
  /** `useFloatingToolbar`: whether it shows, and the hooks that keep it showing while it has the focus. */
  floating: PortextFloatingToolbarState
  /** The toolbar element, for `Alt+F10` to move the focus into. */
  toolbarRef: React.RefObject<HTMLDivElement | null>
  /** The Link button: the host opens its link form on the selection. */
  onLink: () => void
}

/**
 * The format toolbar over a text selection: the text style menu, Bold, Italic, Underline (not in
 * `minimal`), Strikethrough, Code, and Link, each running the command the top toolbar runs. It sits
 * above the selection (below when there is no room), takes no focus when it appears, and a pointer
 * press on a button keeps the selection in the text. With the keyboard, `Alt+F10` moves the focus
 * in and `Escape` gives it back. Since v0.6.0.
 */
export function PortextFloatingToolbar({
  view,
  state,
  preset,
  labels,
  floating,
  toolbarRef,
  onLink
}: PortextFloatingToolbarProps) {
  const { shown, key, range, setWithin, setHolding } = floating
  // The last range keeps the anchor while the popup fades out; a new key is a new anchor, which
  // moves the popup when the selection grows or shrinks.
  const last = React.useRef({ from: 0, to: 0 })
  if (range) last.current = range
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- `key` is what moves the anchor
  const anchor = React.useMemo(
    () => (view ? textAnchor(view, () => last.current) : undefined),
    [view, key]
  )

  const run = (command: Command) => {
    if (view) command(view.state, view.dispatch, view)
  }
  const mark = (
    decorator: PortextDecorator,
    icon: typeof Bold,
    label: string,
    shortcut: Shortcut
  ) => (
    <PortextToolbarToggle
      icon={icon}
      label={label}
      shortcut={shortcut}
      pressed={isMarkActive(state, decorator)}
      disabled={!canRun(state, toggleDecorator(decorator), view ?? undefined)}
      onPress={() => run(toggleDecorator(decorator))}
    />
  )

  return (
    <Popover open={shown}>
      <PopoverContent
        anchor={anchor}
        side='top'
        align='center'
        sideOffset={8}
        collisionPadding={popupCollisionPadding}
        padding={1}
        initialFocus={false}
        // The focus goes back to the text only when it was in the bar: a bar that closes because the
        // selection moved into a code editor must not pull the focus out of it.
        finalFocus={() =>
          toolbarRef.current?.contains(document.activeElement) ? (view?.dom ?? true) : false
        }
        role='presentation'
        style={s.fitPopup}
      >
        <Toolbar
          ref={toolbarRef}
          aria-label={labels.floatingToolbar}
          style={s.floatingBar}
          onFocus={() => setWithin(true)}
          // Captured: Base UI takes Escape for its popup before a bubbling handler would see it. The
          // bar stays (the selection is still there); the text gets the focus back. A key from a
          // popup that portals out of the toolbar is not the toolbar's to answer.
          onKeyDownCapture={(event) => {
            if (
              event.key !== 'Escape' ||
              !(event.target instanceof Node && event.currentTarget.contains(event.target))
            )
              return
            event.preventDefault()
            event.stopPropagation()
            view?.focus()
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setWithin(false)
          }}
        >
          <ToolbarGroup style={s.floatingGroup}>
            <DropdownMenu onOpenChange={setHolding}>
              <Tip
                label={labels.styleSelect}
                render={
                  <DropdownMenuTrigger
                    render={
                      <ToolbarButton
                        render={
                          <Button
                            variant='ghost'
                            size='xsmall'
                            icon={Type}
                            endIcon={ChevronDown}
                            aria-label={labels.styleSelect}
                            style={e.chevronTrigger}
                            onMouseDown={keepEditorFocus}
                          />
                        }
                      />
                    }
                  />
                }
              />
              <DropdownMenuContent
                align='start'
                collisionPadding={popupCollisionPadding}
                finalFocus={() => view?.dom ?? true}
              >
                <DropdownMenuRadioGroup<PortextStyle | null>
                  value={activeStyle(state)}
                  onValueChange={(next) => next && run(setStyle(next))}
                >
                  {portextStyles.map((value) => (
                    <DropdownMenuRadioItem key={value} value={value}>
                      {labels.styleName(value)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup style={s.floatingGroup}>
            {mark('strong', Bold, labels.bold, ['Mod', 'B'])}
            {mark('em', Italic, labels.italic, ['Mod', 'I'])}
            {preset !== 'minimal'
              ? mark('underline', Underline, labels.underline, ['Mod', 'U'])
              : null}
            {mark('strike-through', Strikethrough, labels.strike, ['Mod', 'Shift', 'X'])}
            {mark('code', Code, labels.code, ['Mod', 'E'])}
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup style={s.floatingGroup}>
            <PortextToolbarToggle
              icon={Link}
              label={labels.link}
              shortcut={['Mod', 'K']}
              pressed={activeLink(state) !== null}
              disabled={false}
              onPress={onLink}
            />
          </ToolbarGroup>
        </Toolbar>
      </PopoverContent>
    </Popover>
  )
}

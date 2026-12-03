import { MoreHorizontal, SendHorizontal, Slash } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Button } from '../../../base/button'
import { Toggle } from '../../../base/toggle'
import { Toolbar, ToolbarButton, ToolbarGroup } from '../../../base/toolbar'
import { glyphSize } from '../../../styles/glyph'
import type { PortextEditorLabels } from '../labels'
import { portextEditorStyles as e } from '../portext-editor.stylex'
import { portextMenuStyles as s } from '../portext-menus.stylex'
import { FormattingGlyph } from '../toolbar/glyphs'
import { PortextToolbarAction, keepEditorFocus } from '../toolbar/portext-toolbar'
import { ariaKeyShortcuts } from '../toolbar/shortcuts'
import { Tip } from '../toolbar/tips'

export interface PortextActionBarProps {
  labels: PortextEditorLabels
  disabled: boolean
  /** Whether the formatting toolbar on top is shown. */
  formattingVisible: boolean
  onFormattingVisibleChange: (visible: boolean) => void
  /** The consumer's buttons: attachments, emoji, mentions. */
  actions: React.ReactNode
  /** Types a `/` and opens the slash menu. */
  onSlash: () => void
  /** Opens the context menu at the caret; the button shows where there is no hover. */
  onMoreActions: () => void
  /** Whether there is nothing to send. */
  empty: boolean
  onSend: () => void
}

const sendShortcut = ['Enter'] as const

/**
 * The row under the writing area of the compact preset: the Aa toggle that shows and
 * hides the formatting toolbar, the consumer's `actions`, the slash button, the More actions button
 * (only where there is no hover), and Send. The editor owns only these; every other button is the
 * consumer's. A pointer press on any of them
 * keeps the focus in the writing area.
 */
export function PortextActionBar({
  labels,
  disabled,
  formattingVisible,
  onFormattingVisibleChange,
  actions,
  onSlash,
  onMoreActions,
  empty,
  onSend
}: PortextActionBarProps) {
  return (
    <Toolbar aria-label={labels.actions} disabled={disabled} style={s.actionBar}>
      <ToolbarGroup style={s.actionGroup}>
        <Tip
          label={labels.formatting}
          render={
            <ToolbarButton
              disabled={disabled}
              render={
                <Toggle
                  size='xsmall'
                  style={e.touchToggle}
                  pressed={formattingVisible}
                  onPressedChange={onFormattingVisibleChange}
                  disabled={disabled}
                  aria-label={labels.formatting}
                  onMouseDown={keepEditorFocus}
                />
              }
            />
          }
        >
          <FormattingGlyph size={glyphSize.xsmall} aria-hidden />
        </Tip>
        {actions}
        <PortextToolbarAction
          icon={Slash}
          label={labels.slashButton}
          disabled={disabled}
          onPress={onSlash}
        />
      </ToolbarGroup>
      <div aria-hidden {...stylex.props(s.actionSpacer)} />
      <ToolbarGroup style={e.moreActions}>
        <PortextToolbarAction
          icon={MoreHorizontal}
          label={labels.moreActions}
          disabled={disabled}
          onPress={onMoreActions}
        />
      </ToolbarGroup>
      <Tip
        label={labels.send}
        shortcut={sendShortcut}
        render={
          <ToolbarButton
            disabled={disabled || empty}
            render={
              <Button
                size='xsmall'
                color='primary'
                icon={SendHorizontal}
                style={e.touchSquare}
                disabled={disabled || empty}
                aria-label={labels.send}
                aria-keyshortcuts={ariaKeyShortcuts(sendShortcut)}
                onMouseDown={keepEditorFocus}
                onClick={onSend}
              />
            }
          />
        }
      />
    </Toolbar>
  )
}

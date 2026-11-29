import {
  Bold,
  Code,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Strikethrough,
  Terminal
} from '@keyline-icons/react'
import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../../base/button'
import { Field } from '../../../base/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../base/select'
import { Toggle } from '../../../base/toggle'
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from '../../../base/toolbar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../base/tooltip'
import { Kbd, KbdGroup } from '../../../extra/kbd'
import { glyphSize } from '../../../styles/glyph'
import type { Glyph, StyleProp } from '../../../styles/types'
import {
  insertCodeBlock,
  setStyle,
  toggleDecorator,
  toggleList,
  toggleStyle
} from '../../core/commands'
import type { PortextFeatures } from '../../core/presets'
import { portextStyles, type PortextStyle } from '../../core/schema'
import { activeList, activeStyle, canRun, isMarkActive } from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { portextEditorStyles as s } from '../portext-editor.stylex'
import { ariaKeyShortcuts, keyCaps, type Shortcut } from './shortcuts'

interface ToolbarItemProps {
  icon: Glyph
  label: string
  shortcut?: Shortcut
  pressed?: boolean
  disabled: boolean
  onPress: () => void
}

/** What a pointer press on a toolbar control must not do: take the focus, and with it the selection, out of the editor. */
export const keepEditorFocus = (event: React.MouseEvent) => event.preventDefault()

export function ItemTooltip({ label, shortcut }: { label: string; shortcut?: Shortcut }) {
  return (
    <TooltipContent>
      {label}
      {shortcut ? (
        <>
          {' '}
          <KbdGroup aria-hidden>
            {keyCaps(shortcut).map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </KbdGroup>
        </>
      ) : null}
    </TooltipContent>
  )
}

/** A toggle in the toolbar: named by `label`, with the tooltip and the shortcut it advertises. */
export function PortextToolbarToggle({
  icon: Icon,
  label,
  shortcut,
  pressed = false,
  disabled,
  onPress
}: ToolbarItemProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToolbarButton
            render={
              <Toggle
                size='xsmall'
                pressed={pressed}
                onPressedChange={onPress}
                disabled={disabled}
                aria-label={label}
                aria-keyshortcuts={shortcut ? ariaKeyShortcuts(shortcut) : undefined}
                onMouseDown={keepEditorFocus}
              />
            }
          />
        }
      >
        <Icon size={glyphSize.xsmall} aria-hidden />
      </TooltipTrigger>
      <ItemTooltip label={label} shortcut={shortcut} />
    </Tooltip>
  )
}

function ToolbarAction({ icon, label, disabled, onPress }: ToolbarItemProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToolbarButton
            render={
              <Button
                variant='ghost'
                size='xsmall'
                icon={icon}
                disabled={disabled}
                aria-label={label}
                onClick={onPress}
                onMouseDown={keepEditorFocus}
              />
            }
          />
        }
      />
      <ItemTooltip label={label} />
    </Tooltip>
  )
}

export interface PortextToolbarProps extends StyleProp {
  view: EditorView | null
  /** The state the view holds, so the pressed and disabled looks follow every transaction. */
  state: EditorState
  features: PortextFeatures
  labels: PortextEditorLabels
  disabled: boolean
  /** The link control: the popover that Mod-K also opens. */
  link: React.ReactNode
}

const styleItems = portextStyles.map((value) => ({ value }))

/**
 * The toolbar of the minimal preset: style, bold, italic, strike, code, link, the three lists,
 * quote, and code block. Every button runs the same core command a key does and reads its look
 * from `toolbar-state.ts`: pressed from the selection, disabled from a dry run (`canRun`).
 */
export function PortextToolbar({
  view,
  state,
  features,
  labels,
  disabled,
  link,
  style
}: PortextToolbarProps) {
  const run = (command: Command) => {
    if (view) command(view.state, view.dispatch, view)
  }
  const unavailable = (command: Command) => disabled || !canRun(state, command, view ?? undefined)
  const list = activeList(state)
  const activeBlock = activeStyle(state)

  const mark = (
    decorator: 'strong' | 'em' | 'strike-through' | 'code',
    icon: Glyph,
    label: string,
    shortcut: Shortcut
  ) => (
    <PortextToolbarToggle
      icon={icon}
      label={label}
      shortcut={shortcut}
      pressed={isMarkActive(state, decorator)}
      disabled={unavailable(toggleDecorator(decorator))}
      onPress={() => run(toggleDecorator(decorator))}
    />
  )

  const listToggle = (
    kind: 'bullet' | 'number' | 'task',
    icon: Glyph,
    label: string,
    shortcut: Shortcut
  ) => (
    <PortextToolbarToggle
      icon={icon}
      label={label}
      shortcut={shortcut}
      pressed={list === kind}
      disabled={unavailable(toggleList(kind))}
      onPress={() => run(toggleList(kind))}
    />
  )

  return (
    <TooltipProvider>
      <Toolbar aria-label={labels.toolbar} disabled={disabled} style={[s.toolbar, style]}>
        <ToolbarGroup>
          <Field invalid={false} disabled={disabled} style={s.pickerField}>
            <Select
              items={styleItems.map(({ value }) => ({ value, label: labels.styleName(value) }))}
              value={activeBlock}
              onValueChange={(value: PortextStyle | null) => {
                if (value) run(setStyle(value))
              }}
              disabled={disabled}
            >
              <SelectTrigger
                size='small'
                variant='ghost'
                aria-label={labels.styleSelect}
                render={<ToolbarButton />}
                style={s.styleSelect}
                onMouseDown={keepEditorFocus}
              >
                <SelectValue placeholder={labels.styleSelect} />
              </SelectTrigger>
              <SelectContent>
                {styleItems.map(({ value }) => (
                  <SelectItem key={value} value={value}>
                    {labels.styleName(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          {mark('strong', Bold, labels.bold, ['Mod', 'B'])}
          {mark('em', Italic, labels.italic, ['Mod', 'I'])}
          {mark('strike-through', Strikethrough, labels.strike, ['Mod', 'Shift', 'X'])}
          {mark('code', Code, labels.code, ['Mod', 'E'])}
          {link}
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          {listToggle('bullet', List, labels.bulletList, ['Mod', 'Shift', '8'])}
          {listToggle('number', ListOrdered, labels.numberList, ['Mod', 'Shift', '7'])}
          {features.taskLists
            ? listToggle('task', ListChecks, labels.taskList, ['Mod', 'Shift', '9'])
            : null}
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          <PortextToolbarToggle
            icon={Quote}
            label={labels.quote}
            pressed={activeBlock === 'blockquote'}
            disabled={unavailable(toggleStyle('blockquote'))}
            onPress={() => run(toggleStyle('blockquote'))}
          />
          {features.codeBlocks ? (
            <ToolbarAction
              icon={Terminal}
              label={labels.codeBlock}
              disabled={unavailable(insertCodeBlock())}
              onPress={() => run(insertCodeBlock())}
            />
          ) : null}
        </ToolbarGroup>
      </Toolbar>
    </TooltipProvider>
  )
}

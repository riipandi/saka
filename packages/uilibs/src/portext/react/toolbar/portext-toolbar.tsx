import {
  Bold,
  ChevronDown,
  Code,
  CodeXml,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Plus,
  Quote,
  Redo,
  Strikethrough,
  Terminal,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Underline,
  Undo
} from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import type { Command, EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../../base/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '../../../base/dropdown-menu'
import { Field } from '../../../base/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../base/select'
import { Toggle } from '../../../base/toggle'
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarSeparator } from '../../../base/toolbar'
import { glyphSize } from '../../../styles/glyph'
import type { Glyph, StyleProp } from '../../../styles/types'
import {
  insertCodeBlock,
  insertDivider,
  insertSnippet,
  redo,
  setAlign,
  setStyle,
  toggleDecorator,
  toggleList,
  toggleStyle,
  undo
} from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import type { PortextFeatures, PortextPreset } from '../../core/presets'
import {
  portextStyles,
  type PortextDecorator,
  type PortextStyle,
  type PortextTextAlign
} from '../../core/schema'
import { slashItemsFor, type PortextSlashItemId } from '../../core/slash-items'
import {
  activeAlign,
  activeList,
  activeStyle,
  canRun,
  isMarkActive
} from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { popupCollisionPadding } from '../popup'
import { portextEditorStyles as s, stylePreviews } from '../portext-editor.stylex'
import { SubscriptGlyph, SuperscriptGlyph, slashIcons } from './glyphs'
import { keepEditorFocus } from './keep-focus'
import { ariaKeyShortcuts, type Shortcut } from './shortcuts'
import { PortextTableGrid } from './table-grid'
import { Tip } from './tips'

interface ToolbarItemProps {
  icon: Glyph
  label: string
  shortcut?: Shortcut
  pressed?: boolean
  disabled: boolean
  onPress: () => void
}

export { keepEditorFocus }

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
    <Tip
      label={label}
      shortcut={shortcut}
      render={
        <ToolbarButton
          disabled={disabled}
          render={
            <Toggle
              size='xsmall'
              style={s.touchToggle}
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
    </Tip>
  )
}

export function PortextToolbarAction({
  icon,
  label,
  shortcut,
  disabled,
  onPress
}: ToolbarItemProps) {
  return (
    <Tip
      label={label}
      shortcut={shortcut}
      render={
        <ToolbarButton
          disabled={disabled}
          render={
            <Button
              variant='ghost'
              size='xsmall'
              icon={icon}
              style={s.touchSquare}
              disabled={disabled}
              aria-label={label}
              aria-keyshortcuts={shortcut ? ariaKeyShortcuts(shortcut) : undefined}
              onClick={onPress}
              onMouseDown={keepEditorFocus}
            />
          }
        />
      }
    />
  )
}

const middleOf = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect()
  return (top + bottom) / 2
}
const sameLine = (a: Element, b: Element) => Math.abs(middleOf(a) - middleOf(b)) < 8

/**
 * Which separators belong to a group that starts a line when the toolbar wraps, in the order they
 * are drawn. A separator is the first child of the group it precedes and is drawn in the gap before
 * that group, so on a wrapped line start it would hang outside the toolbar. A flex row has no
 * selector for the first item of a line, so this reads whether the group shares its line with the
 * group before it. The toolbar draws such a separator transparent and hidden from assistive
 * technology. A separator takes no room of its own (the toolbar's column gap holds it), so hiding
 * one moves nothing and the measure cannot loop.
 */
function useSeparatorEdges(ref: React.RefObject<HTMLElement | null>) {
  const [edges, setEdges] = React.useState<boolean[]>([])
  React.useLayoutEffect(() => {
    const toolbar = ref.current
    if (!toolbar) return undefined
    const update = () => {
      const next = [...toolbar.querySelectorAll<HTMLElement>('[role="separator"]')].map(
        (separator) => {
          const group = separator.parentElement
          const before = group?.previousElementSibling
          return !before || !sameLine(group, before)
        }
      )
      setEdges((previous) =>
        previous.length === next.length && previous.every((edge, i) => edge === next[i])
          ? previous
          : next
      )
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(toolbar)
    return () => observer.disconnect()
  })
  return edges
}

export interface PortextToolbarProps extends StyleProp {
  view: EditorView | null
  /** The state the view holds, so the pressed and disabled looks follow every transaction. */
  state: EditorState
  preset: PortextPreset
  features: PortextFeatures
  labels: PortextEditorLabels
  disabled: boolean
  /** The link control: the popover that Mod-K also opens. */
  link: React.ReactNode
  /** The key options every node the toolbar inserts is keyed with. */
  keys: PortextKeyOptions
  /** An insert item that needs a dialog (an image, an embed) was chosen: the host opens it. */
  onDialog: (dialog: 'image' | 'embed') => void
  /** Opens the context menu at the caret; the button shows where there is no hover. */
  onMoreActions?: () => void
  /** A control at the end of the toolbar, kept in view when the toolbar scrolls: full page. */
  end?: React.ReactNode
  /** Styles for the group that holds `end`. */
  endStyle?: StyleProp['style']
}

const styleItems = portextStyles.map((value) => ({ value }))

const aligns = [
  ['start', TextAlignStart],
  ['center', TextAlignCenter],
  ['end', TextAlignEnd],
  ['justify', TextAlignJustify]
] as const satisfies ReadonlyArray<readonly [PortextTextAlign, Glyph]>

// The table has its own size grid; the insert menu holds the rest.
const insertIds: readonly PortextSlashItemId[] = ['callout', 'code', 'divider', 'image', 'embed']

/**
 * The formatting toolbar. The `preset` draws it:
 * - `minimal`: style, bold, italic, strike, code, link, lists, quote, code block;
 * - `compact`: style, bold, italic, underline, strike, code, link, bullets and numbers, quote,
 *   code block, divider;
 * - `full`: all of the above, subscript and superscript, alignment, tasks, the insert menu
 *   (callout, code block, divider, image, embed), the table size grid, the HTML snippet button,
 *   and undo and redo.
 * The features of the editor switch single buttons off. Every button runs the same core command a
 * key does and reads its look from `toolbar-state.ts`: pressed from the selection, disabled from
 * a dry run (`canRun`).
 */
export function PortextToolbar({
  view,
  state,
  preset,
  features,
  labels,
  disabled,
  link,
  keys,
  onDialog,
  onMoreActions,
  end,
  endStyle,
  style
}: PortextToolbarProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const edges = useSeparatorEdges(ref)
  let drawn = 0
  const separator = () => {
    const edge = edges[drawn] === true
    drawn += 1
    return (
      <ToolbarSeparator
        aria-hidden={edge || undefined}
        style={[s.toolbarSeparator, edge && s.toolbarSeparatorEdge]}
      />
    )
  }
  const run = (command: Command) => {
    if (view) command(view.state, view.dispatch, view)
  }
  // A dialog opened from the Insert menu takes the focus itself; the menu returning it to the
  // writing area when its exit transition ends (late on a loaded runner) would steal it back.
  const opensDialog = React.useRef(false)
  const unavailable = (command: Command) => disabled || !canRun(state, command, view ?? undefined)
  const list = activeList(state)
  const activeBlock = activeStyle(state)
  const align = activeAlign(state)
  const compact = preset !== 'minimal'
  const full = preset === 'full'

  const mark = (decorator: PortextDecorator, icon: Glyph, label: string, shortcut?: Shortcut) => (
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

  const insertItems = slashItemsFor(features, keys).filter(({ id }) => insertIds.includes(id))

  return (
    <Toolbar
      ref={ref}
      aria-label={labels.toolbar}
      disabled={disabled}
      style={[s.toolbar, end ? s.toolbarHasEnd : s.toolbarFade, style]}
      onKeyDown={(event) => {
        // Escape from a stop of the toolbar gives the focus back to the text; a key from a popup
        // that portals out of the toolbar is not the toolbar's to answer.
        if (event.key !== 'Escape') return
        if (!(event.target instanceof Node && event.currentTarget.contains(event.target))) return
        event.preventDefault()
        view?.focus()
      }}
    >
      <ToolbarGroup style={s.toolbarGroup}>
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
            <SelectContent collisionPadding={popupCollisionPadding} style={s.stylePopup}>
              {styleItems.map(({ value }) => (
                <SelectItem key={value} value={value} style={s.styleItem}>
                  <span {...stylex.props(stylePreviews[value])}>{labels.styleName(value)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </ToolbarGroup>
      <ToolbarGroup style={s.toolbarGroup}>
        {separator()}
        {mark('strong', Bold, labels.bold, ['Mod', 'B'])}
        {mark('em', Italic, labels.italic, ['Mod', 'I'])}
        {compact ? mark('underline', Underline, labels.underline, ['Mod', 'U']) : null}
        {mark('strike-through', Strikethrough, labels.strike, ['Mod', 'Shift', 'X'])}
        {mark('code', Code, labels.code, ['Mod', 'E'])}
        {full && features.subSuperscript ? (
          <>
            {mark('sub', SubscriptGlyph, labels.subscript)}
            {mark('sup', SuperscriptGlyph, labels.superscript)}
          </>
        ) : null}
        {link}
      </ToolbarGroup>
      {full && features.textAlign ? (
        <ToolbarGroup style={s.toolbarGroup}>
          {separator()}
          {aligns.map(([value, icon]) => (
            <PortextToolbarToggle
              key={value}
              icon={icon}
              label={labels.align(value)}
              pressed={align === value}
              disabled={unavailable(setAlign(value))}
              onPress={() => run(setAlign(align === value ? null : value))}
            />
          ))}
        </ToolbarGroup>
      ) : null}
      <ToolbarGroup style={s.toolbarGroup}>
        {separator()}
        {listToggle('bullet', List, labels.bulletList, ['Mod', 'Shift', '8'])}
        {listToggle('number', ListOrdered, labels.numberList, ['Mod', 'Shift', '7'])}
        {features.taskLists
          ? listToggle('task', ListChecks, labels.taskList, ['Mod', 'Shift', '9'])
          : null}
      </ToolbarGroup>
      <ToolbarGroup style={s.toolbarGroup}>
        {separator()}
        <PortextToolbarToggle
          icon={Quote}
          label={labels.quote}
          pressed={activeBlock === 'blockquote'}
          disabled={unavailable(toggleStyle('blockquote'))}
          onPress={() => run(toggleStyle('blockquote'))}
        />
        {features.codeBlocks && !full ? (
          <PortextToolbarAction
            icon={Terminal}
            label={labels.codeBlock}
            disabled={unavailable(insertCodeBlock({}, keys))}
            onPress={() => run(insertCodeBlock({}, keys))}
          />
        ) : null}
        {preset === 'compact' ? (
          <PortextToolbarAction
            icon={Minus}
            label={labels.divider}
            disabled={unavailable(insertDivider(keys))}
            onPress={() => run(insertDivider(keys))}
          />
        ) : null}
        {full && insertItems.length > 0 ? (
          <DropdownMenu
            onOpenChange={(open) => {
              if (open) opensDialog.current = false
            }}
          >
            <Tip
              label={labels.insert}
              render={
                <DropdownMenuTrigger
                  render={
                    <ToolbarButton
                      disabled={disabled}
                      render={
                        <Button
                          variant='ghost'
                          size='xsmall'
                          icon={Plus}
                          endIcon={ChevronDown}
                          disabled={disabled}
                          aria-label={labels.insert}
                          style={s.chevronTrigger}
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
              finalFocus={() => (opensDialog.current ? false : (view?.dom ?? true))}
            >
              {insertItems.map(({ id, command, opens }) => (
                <DropdownMenuItem
                  key={id}
                  icon={slashIcons[id]}
                  disabled={unavailable(command)}
                  onClick={() => {
                    opensDialog.current = opens !== undefined
                    if (opens) onDialog(opens)
                    else run(command)
                  }}
                >
                  {labels.slashTitle(id)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        {full && features.tables ? (
          <PortextTableGrid view={view} labels={labels} keys={keys} disabled={disabled} />
        ) : null}
        {full && features.snippets ? (
          <PortextToolbarAction
            icon={CodeXml}
            label={labels.insertHtml}
            disabled={unavailable(insertSnippet({}, keys))}
            onPress={() => run(insertSnippet({}, keys))}
          />
        ) : null}
      </ToolbarGroup>
      {full ? (
        <ToolbarGroup style={s.toolbarGroup}>
          {separator()}
          <PortextToolbarAction
            icon={Undo}
            label={labels.undo}
            shortcut={['Mod', 'Z']}
            disabled={unavailable(undo)}
            onPress={() => run(undo)}
          />
          <PortextToolbarAction
            icon={Redo}
            label={labels.redo}
            shortcut={['Mod', 'Shift', 'Z']}
            disabled={unavailable(redo)}
            onPress={() => run(redo)}
          />
        </ToolbarGroup>
      ) : null}
      {onMoreActions ? (
        <ToolbarGroup style={[s.toolbarGroup, s.moreActions]}>
          <PortextToolbarAction
            icon={MoreHorizontal}
            label={labels.moreActions}
            disabled={disabled}
            onPress={onMoreActions}
          />
        </ToolbarGroup>
      ) : null}
      {end ? (
        <ToolbarGroup style={[s.toolbarGroup, s.toolbarEnd, endStyle]}>{end}</ToolbarGroup>
      ) : null}
    </Toolbar>
  )
}

import {
  Bin,
  Bold,
  ClipboardPaste,
  Code,
  Copy,
  CopyPlus,
  Eraser,
  Italic,
  Link,
  MoveDown,
  MoveUp,
  Pen,
  Scissors,
  SquareArrowOutUpRight,
  Strikethrough,
  Underline,
  Unlink
} from '@keyline-icons/react'
import { TextSelection, type Command, type EditorState } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger
} from '../../../base/context-menu'
import type { Glyph } from '../../../styles/types'
import {
  clearFormatting,
  deleteBlock,
  duplicateBlock,
  moveBlockDown,
  moveBlockUp,
  setStyle,
  toggleDecorator,
  toggleList,
  unsetLink
} from '../../core/commands'
import type { PortextKeyOptions } from '../../core/keys'
import type { PortextFeatures, PortextPreset } from '../../core/presets'
import { isSafeLinkHref } from '../../core/safe-url'
import { portextStyles, type PortextDecorator, type PortextStyle } from '../../core/schema'
import { headerRowCount } from '../../core/table-shape'
import {
  activeLink,
  activeList,
  activeStyle,
  canRun,
  isMarkActive,
  selectedTextblocks
} from '../../core/toolbar-state'
import type { PortextEditorLabels } from '../labels'
import { pasteFromClipboard } from '../paste-handler'
import { popupCollisionPadding } from '../popup'
import type { PortextEditorSize } from '../portext-editor.component'
import { contextItemSizes, portextMenuStyles as s } from '../portext-menus.stylex'
import { SubscriptGlyph, SuperscriptGlyph } from '../toolbar/glyphs'
import { keyCaps, type Shortcut } from '../toolbar/shortcuts'
import { tableActions, tableAround, type MenuAction } from './table-actions'

/** Where a menu opened from the keyboard sits: the caret, not the pointer. */
export interface ContextAnchor {
  contextElement: Element
  getBoundingClientRect: () => DOMRect
}

export interface PortextContextMenuProps {
  view: EditorView | null
  state: EditorState
  preset: PortextPreset
  features: PortextFeatures
  labels: PortextEditorLabels
  size: PortextEditorSize
  keys: PortextKeyOptions
  /** False for a read only or disabled editor: the browser's own menu stays. */
  editable: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Set while the menu was opened from the keyboard. */
  anchor: ContextAnchor | undefined
  /** Opens the host's link editor (toolbar popover or bubble). */
  onLink: () => void
  /** The browser refused to let the menu read the clipboard. */
  onPasteDenied: () => void
  /** The writing area: the menu is its right click and its Shift+F10. */
  trigger: Omit<React.ComponentProps<typeof ContextMenuTrigger>, 'children'>
}

interface ItemsProps extends Omit<
  PortextContextMenuProps,
  'open' | 'onOpenChange' | 'anchor' | 'trigger' | 'editable'
> {
  view: EditorView
}

const decorators: ReadonlyArray<
  readonly [
    PortextDecorator,
    Glyph,
    'bold' | 'italic' | 'underline' | 'strike' | 'code' | 'subscript' | 'superscript',
    Shortcut?
  ]
> = [
  ['strong', Bold, 'bold', ['Mod', 'B']],
  ['em', Italic, 'italic', ['Mod', 'I']],
  ['underline', Underline, 'underline', ['Mod', 'U']],
  ['strike-through', Strikethrough, 'strike', ['Mod', 'Shift', 'X']],
  ['code', Code, 'code', ['Mod', 'E']],
  ['sub', SubscriptGlyph, 'subscript'],
  ['sup', SuperscriptGlyph, 'superscript']
]

const caps = (shortcut: Shortcut) => keyCaps(shortcut).join(' ')

/**
 * What the menu holds, read from the state each time it is open (so it follows the selection):
 * clipboard; format and link for text; turn into; the table actions inside a table; block actions.
 * An item is shown when the preset's features allow it and is disabled when its command would not
 * apply (`canRun`), so the same commands the toolbar and the keys run are the ones here.
 */
function ContextItems({
  view,
  state,
  preset,
  features,
  labels,
  size,
  keys,
  onLink,
  onPasteDenied
}: ItemsProps) {
  const item = contextItemSizes[size]
  const run = (command: Command) => command(view.state, view.dispatch, view)
  const off = (command: Command) => !canRun(state, command, view)
  const { selection } = state
  const textSelected = selection instanceof TextSelection && !selection.empty
  const copyable = !selection.empty
  const link = activeLink(state)
  const withinText = selectedTextblocks(state).length > 0
  const table = tableAround(state)
  const compact = preset !== 'minimal'
  const clipboard = (command: 'cut' | 'copy') => {
    view.focus()
    document.execCommand(command)
  }

  const groups: React.ReactNode[][] = []

  groups.push([
    <ContextMenuItem
      key='cut'
      icon={Scissors}
      style={item}
      disabled={!copyable}
      onClick={() => clipboard('cut')}
    >
      {labels.cut}
      <ContextMenuShortcut>{caps(['Mod', 'X'])}</ContextMenuShortcut>
    </ContextMenuItem>,
    <ContextMenuItem
      key='copy'
      icon={Copy}
      style={item}
      disabled={!copyable}
      onClick={() => clipboard('copy')}
    >
      {labels.copy}
      <ContextMenuShortcut>{caps(['Mod', 'C'])}</ContextMenuShortcut>
    </ContextMenuItem>,
    <ContextMenuItem
      key='paste'
      icon={ClipboardPaste}
      style={item}
      onClick={() => {
        void pasteFromClipboard(view, keys).then((done) => {
          if (!done) onPasteDenied()
        })
      }}
    >
      {labels.paste}
      <ContextMenuShortcut>{caps(['Mod', 'V'])}</ContextMenuShortcut>
    </ContextMenuItem>
  ])

  if (textSelected) {
    groups.push([
      ...decorators
        .filter(([decorator]) =>
          decorator === 'underline'
            ? compact
            : decorator === 'sub' || decorator === 'sup'
              ? preset === 'full' && features.subSuperscript
              : true
        )
        .map(([decorator, , name, shortcut]) => (
          <ContextMenuCheckboxItem
            key={decorator}
            style={item}
            checked={isMarkActive(state, decorator)}
            disabled={off(toggleDecorator(decorator))}
            onCheckedChange={() => run(toggleDecorator(decorator))}
          >
            {labels[name]}
            {shortcut ? <ContextMenuShortcut>{caps(shortcut)}</ContextMenuShortcut> : null}
          </ContextMenuCheckboxItem>
        )),
      <ContextMenuItem
        key='clear'
        icon={Eraser}
        style={item}
        disabled={off(clearFormatting)}
        onClick={() => run(clearFormatting)}
      >
        {labels.clearFormatting}
      </ContextMenuItem>
    ])
  }

  if (link) {
    const href = String(link.mark.attrs.href ?? '')
    groups.push([
      isSafeLinkHref(href) ? (
        <ContextMenuItem
          key='open'
          icon={SquareArrowOutUpRight}
          style={item}
          onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}
        >
          {labels.linkOpenItem}
        </ContextMenuItem>
      ) : null,
      <ContextMenuItem key='edit' icon={Pen} style={item} onClick={onLink}>
        {labels.linkEdit}
      </ContextMenuItem>,
      <ContextMenuItem
        key='remove'
        icon={Unlink}
        color='critical'
        style={item}
        onClick={() => run(unsetLink)}
      >
        {labels.linkRemove}
      </ContextMenuItem>
    ])
  } else if (textSelected) {
    groups.push([
      <ContextMenuItem key='add' icon={Link} style={item} onClick={onLink}>
        {labels.linkAdd}
        <ContextMenuShortcut>{caps(['Mod', 'K'])}</ContextMenuShortcut>
      </ContextMenuItem>
    ])
  }

  if (withinText) {
    const lists = [
      ['bullet', labels.bulletList],
      ['number', labels.numberList],
      ...(features.taskLists ? [['task', labels.taskList] as const] : [])
    ] as const
    groups.push([
      <ContextMenuSub key='turn'>
        <ContextMenuSubTrigger style={item}>{labels.turnInto}</ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          <ContextMenuRadioGroup
            value={activeStyle(state)}
            onValueChange={(next: PortextStyle) => run(setStyle(next))}
          >
            {portextStyles.map((value) => (
              <ContextMenuRadioItem key={value} value={value} style={item}>
                {labels.styleName(value)}
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
          <ContextMenuSeparator />
          {lists.map(([kind, name]) => (
            <ContextMenuCheckboxItem
              key={kind}
              style={item}
              checked={activeList(state) === kind}
              onCheckedChange={() => run(toggleList(kind))}
            >
              {name}
            </ContextMenuCheckboxItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
    ])
  }

  if (table) {
    const actions = tableActions(labels, keys)
    const entry = (action: MenuAction) => (
      <ContextMenuItem
        key={action.id}
        icon={action.icon}
        color={action.color}
        style={item}
        disabled={off(action.command)}
        onClick={() => run(action.command)}
      >
        {action.label}
      </ContextMenuItem>
    )
    const { header, reset, remove } = actions.table
    groups.push([
      <ContextMenuSub key='row'>
        <ContextMenuSubTrigger style={item}>{labels.tableRow}</ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          {actions.row.map(entry)}
        </ContextMenuSubContent>
      </ContextMenuSub>,
      <ContextMenuSub key='column'>
        <ContextMenuSubTrigger style={item}>{labels.tableColumn}</ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          {actions.column.map(entry)}
        </ContextMenuSubContent>
      </ContextMenuSub>,
      <ContextMenuCheckboxItem
        key='header'
        style={item}
        checked={headerRowCount(table.node) > 0}
        onCheckedChange={() => run(header.command)}
      >
        {header.label}
      </ContextMenuCheckboxItem>,
      entry(reset),
      entry(remove)
    ])
  }

  groups.push([
    <ContextMenuItem
      key='duplicate'
      icon={CopyPlus}
      style={item}
      disabled={off(duplicateBlock)}
      onClick={() => run(duplicateBlock)}
    >
      {labels.duplicate}
    </ContextMenuItem>,
    features.dragHandle ? (
      <ContextMenuItem
        key='up'
        icon={MoveUp}
        style={item}
        disabled={off(moveBlockUp)}
        onClick={() => run(moveBlockUp)}
      >
        {labels.moveUp}
        <ContextMenuShortcut>{caps(['Alt', 'Shift', '↑'])}</ContextMenuShortcut>
      </ContextMenuItem>
    ) : null,
    features.dragHandle ? (
      <ContextMenuItem
        key='down'
        icon={MoveDown}
        style={item}
        disabled={off(moveBlockDown)}
        onClick={() => run(moveBlockDown)}
      >
        {labels.moveDown}
        <ContextMenuShortcut>{caps(['Alt', 'Shift', '↓'])}</ContextMenuShortcut>
      </ContextMenuItem>
    ) : null,
    <ContextMenuItem
      key='delete'
      icon={Bin}
      color='critical'
      style={item}
      disabled={off(deleteBlock(keys))}
      onClick={() => run(deleteBlock(keys))}
    >
      {labels.deleteBlock}
    </ContextMenuItem>
  ])

  return (
    <>
      {groups
        .map((group) => group.filter((node) => node !== null))
        .filter((group) => group.length > 0)
        .map((group, at) => (
          <React.Fragment key={at}>
            {at > 0 ? <ContextMenuSeparator /> : null}
            {group}
          </React.Fragment>
        ))}
    </>
  )
}

/**
 * The context menu of the writing area (D23): right click or long press, and Shift+F10 or the
 * ContextMenu key at the caret. Its contents follow the selection and the preset's features. In a
 * read only or disabled editor, and inside a code editor, the browser's own menu stays.
 */
export function PortextContextMenu({
  open,
  onOpenChange,
  anchor,
  editable,
  trigger,
  ...items
}: PortextContextMenuProps) {
  const { view, labels } = items
  return (
    <ContextMenu open={open} onOpenChange={onOpenChange} disabled={!editable}>
      <ContextMenuTrigger
        {...trigger}
        // A CodeMirror editor and the chrome of a node view keep the browser's menu (its own
        // Copy and Paste are what a person in code expects).
        onContextMenuCapture={(event) => {
          const { target } = event
          if (target instanceof Element && target.closest('.cm-editor, [data-portext-chrome]')) {
            event.stopPropagation()
          }
        }}
      />
      {view ? (
        <ContextMenuContent
          anchor={anchor}
          side={anchor ? 'bottom' : 'right'}
          collisionPadding={popupCollisionPadding}
          aria-label={labels.contextMenu}
          finalFocus={() => view.dom}
          style={s.contextPopup}
        >
          <ContextItems {...items} view={view} />
        </ContextMenuContent>
      ) : null}
    </ContextMenu>
  )
}

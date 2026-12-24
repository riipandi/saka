import {
  Bin,
  Bold,
  ClipboardCode,
  ClipboardPaste,
  ClipboardType,
  Code,
  Copy,
  CopyPlus,
  Eraser,
  Italic,
  Link,
  MoveDown,
  MoveUp,
  Pen,
  Plus,
  Replace,
  Scissors,
  SquareArrowOutUpRight,
  Strikethrough,
  Table,
  Type,
  Underline,
  Unlink
} from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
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
import { glyphSize } from '../../../styles/glyph'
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
import { selectionToMarkdown } from '../../core/markdown'
import type { PortextFeatures, PortextPreset } from '../../core/presets'
import { isSafeLinkHref } from '../../core/safe-url'
import { portextStyles, type PortextDecorator, type PortextStyle } from '../../core/schema'
import { slashItemsFor, type PortextSlashItemId } from '../../core/slash-items'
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
import type { PortextEditorSize } from '../portext-editor'
import { contextItemSizes, portextMenuStyles as s } from '../portext-menus.stylex'
import { SubscriptGlyph, SuperscriptGlyph, slashIcons } from '../toolbar/glyphs'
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
  /** An insert item that needs a dialog (an image, an embed) was chosen: the host opens it. */
  onDialog: (dialog: 'image' | 'embed') => void
  /** The browser refused the clipboard to the menu: the host shows the message. */
  onNotice: (message: string) => void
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

// Headings, lists, and the quote are Turn into; the toolbar's insert menu is the other list of
// blocks that make something new.
const insertIds: readonly PortextSlashItemId[] = [
  'code',
  'divider',
  'image',
  'embed',
  'table',
  'callout',
  'snippet'
]

/** The icon of a row, set as `DropdownMenuItem` sets its own (a submenu trigger takes no `icon`). */
function MenuGlyph({ icon: Icon }: { icon: Glyph }) {
  return <Icon size={glyphSize.medium} aria-hidden {...stylex.props(s.menuIcon)} />
}

/**
 * What the menu holds, read from the state each time it is open (so it follows the selection), in
 * this order: clipboard; link; Format and Turn into for text; Insert; Table inside a table; block
 * actions. An item is shown when the preset's features allow it and is disabled when its command
 * would not apply (`canRun`), so the same commands the toolbar and the keys run are the ones here.
 * Every row of the root has an icon; a shortcut shows only where a key is bound.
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
  onDialog,
  onNotice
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
  const showUnderline = preset !== 'minimal'
  const clipboard = (command: 'cut' | 'copy') => {
    view.focus()
    document.execCommand(command)
  }
  const paste = (plain: boolean) => {
    void pasteFromClipboard(view, keys, plain).then((done) => {
      if (!done) onNotice(labels.pasteDenied)
    })
  }
  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(selectionToMarkdown(view.state))
    } catch {
      onNotice(labels.copyFailed)
    }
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
      <ContextMenuShortcut style={s.menuShortcut}>{caps(['Mod', 'X'])}</ContextMenuShortcut>
    </ContextMenuItem>,
    <ContextMenuItem
      key='copy'
      icon={Copy}
      style={item}
      disabled={!copyable}
      onClick={() => clipboard('copy')}
    >
      {labels.copy}
      <ContextMenuShortcut style={s.menuShortcut}>{caps(['Mod', 'C'])}</ContextMenuShortcut>
    </ContextMenuItem>,
    <ContextMenuItem key='paste' icon={ClipboardPaste} style={item} onClick={() => paste(false)}>
      {labels.paste}
      <ContextMenuShortcut style={s.menuShortcut}>{caps(['Mod', 'V'])}</ContextMenuShortcut>
    </ContextMenuItem>,
    <ContextMenuItem
      key='paste-plain'
      icon={ClipboardType}
      style={item}
      onClick={() => paste(true)}
    >
      {labels.pastePlain}
      <ContextMenuShortcut style={s.menuShortcut}>
        {caps(['Mod', 'Shift', 'V'])}
      </ContextMenuShortcut>
    </ContextMenuItem>,
    <ContextMenuItem
      key='copy-markdown'
      icon={ClipboardCode}
      style={item}
      disabled={!copyable}
      onClick={() => void copyMarkdown()}
    >
      {labels.copyMarkdown}
    </ContextMenuItem>
  ])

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
        <ContextMenuShortcut style={s.menuShortcut}>{caps(['Mod', 'K'])}</ContextMenuShortcut>
      </ContextMenuItem>
    ])
  }

  if (textSelected) {
    groups.push([
      <ContextMenuSub key='format'>
        <ContextMenuSubTrigger style={item}>
          <MenuGlyph icon={Type} />
          {labels.format}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          {decorators
            .filter(([decorator]) =>
              decorator === 'underline'
                ? showUnderline
                : decorator === 'sub' || decorator === 'sup'
                  ? preset === 'full' && features.subSuperscript
                  : true
            )
            .map(([decorator, icon, name, shortcut]) => (
              <ContextMenuCheckboxItem
                key={decorator}
                style={item}
                checked={isMarkActive(state, decorator)}
                disabled={off(toggleDecorator(decorator))}
                onCheckedChange={() => run(toggleDecorator(decorator))}
              >
                <MenuGlyph icon={icon} />
                {labels[name]}
                {shortcut ? (
                  <ContextMenuShortcut style={s.menuShortcut}>{caps(shortcut)}</ContextMenuShortcut>
                ) : null}
              </ContextMenuCheckboxItem>
            ))}
          <ContextMenuSeparator />
          <ContextMenuItem
            icon={Eraser}
            style={item}
            disabled={off(clearFormatting)}
            onClick={() => run(clearFormatting)}
          >
            {labels.clearFormatting}
          </ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuSub>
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
        <ContextMenuSubTrigger style={item}>
          <MenuGlyph icon={Replace} />
          {labels.turnInto}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          <ContextMenuRadioGroup<PortextStyle | null>
            value={activeStyle(state)}
            onValueChange={(next) => next && run(setStyle(next))}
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

  const inserts = slashItemsFor(features, keys).filter(({ id }) => insertIds.includes(id))
  if (inserts.length > 0) {
    groups.push([
      <ContextMenuSub key='insert'>
        <ContextMenuSubTrigger style={item}>
          <MenuGlyph icon={Plus} />
          {labels.insert}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          {inserts.map(({ id, command, opens }) => (
            <ContextMenuItem
              key={id}
              icon={slashIcons[id]}
              style={item}
              disabled={off(command)}
              onClick={() => (opens ? onDialog(opens) : run(command))}
            >
              {labels.slashTitle(id)}
            </ContextMenuItem>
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
      <ContextMenuSub key='table'>
        <ContextMenuSubTrigger style={item}>
          <MenuGlyph icon={Table} />
          {labels.slashTitle('table')}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent collisionPadding={popupCollisionPadding}>
          {actions.row.map(entry)}
          <ContextMenuSeparator />
          {actions.column.map(entry)}
          <ContextMenuSeparator />
          <ContextMenuCheckboxItem
            style={item}
            checked={headerRowCount(table.node) > 0}
            onCheckedChange={() => run(header.command)}
          >
            {header.label}
          </ContextMenuCheckboxItem>
          {entry(reset)}
          {entry(remove)}
        </ContextMenuSubContent>
      </ContextMenuSub>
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
        <ContextMenuShortcut style={s.menuShortcut}>
          {caps(['Alt', 'Shift', '↑'])}
        </ContextMenuShortcut>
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
        <ContextMenuShortcut style={s.menuShortcut}>
          {caps(['Alt', 'Shift', '↓'])}
        </ContextMenuShortcut>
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
 * The context menu of the writing area: right click or long press, and Shift+F10 or the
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
  // A dialog chosen from the menu takes the focus itself; the menu returning it to the writing
  // area when its exit transition ends (late on a loaded runner) would steal it back.
  const opensDialog = React.useRef(false)
  return (
    <ContextMenu
      open={open}
      onOpenChange={(next) => {
        if (next) opensDialog.current = false
        onOpenChange(next)
      }}
      disabled={!editable}
    >
      <ContextMenuTrigger
        {...trigger}
        // A long press in the text belongs to the platform: iOS selects the word and shows its own
        // callout, which Base UI's 500 ms timer would open the menu over, and Android sends a
        // `contextmenu` event that opens the menu once on its own.
        onTouchStart={(event) => event.preventBaseUIHandler()}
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
          finalFocus={() => (opensDialog.current ? false : view.dom)}
          style={s.contextPopup}
        >
          <ContextItems
            {...items}
            view={view}
            onDialog={(dialog) => {
              opensDialog.current = true
              items.onDialog(dialog)
            }}
          />
        </ContextMenuContent>
      ) : null}
    </ContextMenu>
  )
}

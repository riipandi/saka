/**
 * A rich text editor that stores Portable Text, on ProseMirror and assembled from this library's
 * own components.
 *
 * @see: https://prosemirror.net
 * @see: https://www.portabletext.org
 *
 * Anatomy:
 * <PortextEditor>              the frame (a Field control)
 *   <Tabs />                   Write, Preview, and (full preset) Source; or a plain text button
 *     <Toolbar />              the formatting toolbar (not while read only or zen; compact: Aa shows it)
 *     <div role='textbox' />   the ProseMirror editable, drawn by `prose.stylex.ts`
 *     <DragHandle />           the grip beside a block (full)
 *     <StatsFooter />          characters, words, reading time (full)
 *     <ActionBar />            Aa, the `actions` slot, the slash button, Send (compact)
 *     <SlashMenu />            a `Command` list in a `Popover` on the `/` (compact, full)
 *     <LinkBubble />           a popover over the link under the cursor (compact, full)
 *     <FloatingToolbar />      the format bar over a text selection (`features.floatingToolbar`)
 *     <MentionMenu />          the `@` menu over `onMentionSearch` (`features.mentions`)
 *     <TableMenu />            row, column, and header actions while the cursor is in a table (full)
 *     <PortextContextMenu />   the right click and Shift+F10 menu of the writing area
 *     <PortextImageDialog />   insert an image by address or upload (`features.images`)
 *     <PortextOutputView />    the generated Portable Text as JSON (`features.outputView`)
 *     <PortextSourceView />    the markdown text, a CodeMirror editor
 *     <PortextViewer />        the Preview tab
 * </PortextEditor>
 */

import { Field as BaseField } from '@base-ui/react/field'
import { FileText, Focus, Info, Maximize2, Minimize2, X } from '@keyline-icons/react'
import { ProsemirrorAdapterProvider } from '@prosemirror-adapter/react'
import * as stylex from '@stylexjs/stylex'
import { keydownHandler } from 'prosemirror-keymap'
import { TextSelection } from 'prosemirror-state'
import type { EditorView } from 'prosemirror-view'
import * as React from 'react'
import { Button } from '../../base/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../base/tabs'
import { Toolbar } from '../../base/toolbar'
import { Alert, AlertAction, AlertDescription } from '../../extra/alert'
import { controlBase } from '../../styles/control.stylex'
import type { StyleProp } from '../../styles/types'
import { insertEmbed, insertSlash, moveBlockDown, moveBlockUp, submit } from '../core/commands'
import { docToPt } from '../core/convert'
import type { PortextKeyOptions } from '../core/keys'
import type { PortextMarkdownDegradation } from '../core/markdown'
import { resolveFeatures, type PortextFeatures, type PortextPreset } from '../core/presets'
import { isDocEmpty } from '../core/toolbar-state'
import type { PortextValue } from '../core/types'
import { LiveStatus } from './copy-button'
import { PortextEmbedDialog } from './dialogs/embed-dialog'
import { PortextImageDialog, type PortextImageChoice } from './dialogs/image-dialog'
import { insertImageByUrl, uploadImage, type PortextUploadImage } from './dialogs/image-flow'
import { defaultPortextEditorLabels, mergeLabels, type PortextEditorLabels } from './labels'
import { PortextActionBar } from './menus/action-bar'
import { textAnchor } from './menus/caret-anchor'
import { PortextContextMenu, type ContextAnchor } from './menus/context-menu'
import { PortextDragHandle } from './menus/drag-handle'
import { PortextFloatingToolbar } from './menus/floating-toolbar'
import { PortextLinkBubble } from './menus/link-bubble'
import { PortextMentionMenu } from './menus/mention-menu'
import { PortextSlashMenu } from './menus/slash-menu'
import { PortextStatsFooter } from './menus/stats-footer'
import { PortextTableMenu } from './menus/table-menu'
import { focusToolbar, useFloatingToolbar } from './menus/use-floating-toolbar'
import { useMentionMenu, type PortextMentionSearch } from './menus/use-mention-menu'
import { useMenuAnnouncement } from './menus/use-menu-announcement'
import { useEditorFocus, useSlashMenu, type PortextKeyHandler } from './menus/use-slash-menu'
import { EnvContext, createEnvStore, type PortextEnvStore } from './node-views/env'
import { outputStyles } from './node-views/node-views.stylex'
import { useNodeViews } from './node-views/use-node-views'
import { PortextOutputView } from './output-view'
import {
  portextContentWidths,
  portextEditorSizes,
  portextEditorStyles as s,
  portextGutters,
  portextSurfaceSizes
} from './portext-editor.stylex'
import { editableMarker } from './portext-marker.stylex'
import { portextCompactSizes, portextMenuStyles } from './portext-menus.stylex'
import { PortextViewer } from './portext-viewer'
import { prose, proseSizes } from './prose.stylex'
import { PortextSourceView } from './source-view'
import { PortextLinkControl } from './toolbar/link-popover'
import { PortextToolbar, PortextToolbarAction } from './toolbar/portext-toolbar'
import { shortcutOf } from './toolbar/shortcuts'
import { PortextTips, Tip } from './toolbar/tips'
import { useLatest, usePortextView } from './use-portext-view'
import { useSourceSession } from './use-source-session'
import { useVisualViewport } from './use-visual-viewport'

/** How far from the top edge, in pixels, the pointer brings up the exit button of zen mode. */
const zenZone = 96

let scrollLocks = 0
let scrollBefore = ''
/** Stops the page behind a full page editor from scrolling; the returned function gives it back. */
function lockPageScroll() {
  if (scrollLocks === 0) {
    scrollBefore = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  scrollLocks += 1
  return () => {
    scrollLocks -= 1
    if (scrollLocks === 0) document.body.style.overflow = scrollBefore
  }
}

/**
 * The editor is always named: one of `aria-label` or `aria-labelledby` is required by type.
 * Since v0.3.0.
 */
export type PortextEditorName =
  | { 'aria-label': string; 'aria-labelledby'?: string }
  | { 'aria-label'?: string; 'aria-labelledby': string }

/** Since v0.3.0. */
export type PortextEditorSize = 'small' | 'medium' | 'large'

/**
 * How wide the text column of the Write and Preview views is: `narrow` (44rem, about 70 characters
 * at the body size), `wide` (64rem), or `full`, which fills the editor. Since v0.7.0.
 */
export type PortextContentWidth = 'narrow' | 'wide' | 'full'

/**
 * What the editor shows: `rich` the formatted text, `source` its markdown, `preview` the content as
 * `PortextViewer` draws it, `output` the generated Portable Text as JSON (`features.outputView`).
 * Since v0.3.0.
 */
export type PortextView = 'rich' | 'source' | 'preview' | 'output'

/**
 * What `ref` gives a host: `focus()` puts the cursor in the writing area that is in front (the
 * rich text, or the markdown in the source view). It does nothing in the Preview and Output views,
 * which have no text to type in, or while the editor is disabled. Since v0.6.0.
 */
export interface PortextEditorHandle {
  focus: () => void
}

/** Since v0.3.0. */
export type PortextEditorProps = PortextEditorName &
  StyleProp & {
    /** A handle for the host: `focus()` returns the cursor to the writing area. Since v0.6.0. */
    ref?: React.Ref<PortextEditorHandle>
    /** The Portable Text, when the parent owns it. Pair it with `onChange`. */
    value?: PortextValue
    /** The Portable Text the editor starts from, when it owns it. */
    defaultValue?: PortextValue
    /**
     * Called once per edit with the Portable Text of the result, every block and span keyed. In
     * the source view the markdown is converted and reported 150 ms after the last keystroke, and at
     * once when the view switches or the editor unmounts.
     */
    onChange?: (value: PortextValue) => void
    /** The view in front, when the parent owns it. Pair it with `onViewChange`. */
    view?: PortextView
    /** The view the editor starts in, when it owns it. Default `rich`. */
    defaultView?: PortextView
    /** Called when the user switches view. */
    onViewChange?: (view: PortextView) => void
    /**
     * Called when the source view opens on content that markdown cannot hold in full (text
     * alignment, subscript and superscript, link targets, image sizes). The notice above the text
     * says so as well; this is for a host that wants to act on it.
     */
    onDegradation?: (degradations: PortextMarkdownDegradation[]) => void
    /** `minimal` (default), `compact`, or `full`: the features switched on. */
    preset?: PortextPreset
    /** Overrides the preset one feature at a time. */
    features?: Partial<PortextFeatures>
    /**
     * Makes every `_key` the editor creates (a split, a paste, a block you insert, markdown you
     * type in the source view). Must return a non-empty string that is not in use among siblings;
     * a key that is already taken, or empty, is asked for again and after 100 tries the editor
     * throws. Keys already in the value are never regenerated. Read through a ref, so a new
     * function each render changes nothing. Default 12 random hex characters.
     */
    keyGenerator?: () => string
    /**
     * Stores an image file and says where it is: `{ url, alt?, width?, height? }`. Without it the
     * image dialog takes an address only and a dropped or pasted file is ignored. A rejection
     * shows a notice and inserts no image. The alt text the user wrote wins over `alt`.
     */
    onUploadImage?: PortextUploadImage
    /**
     * Answers an `@` search: the people (or anything else) to mention, by what was typed after the
     * `@`. The latest request wins. Needed for `features.mentions`; without it that feature is off.
     */
    onMentionSearch?: PortextMentionSearch
    /**
     * Compact only: called with the Portable Text when the user sends, by Enter (in a list item or
     * a code block Enter is a new line), Mod+Enter, or the Send button. Nothing is sent while the
     * text is empty. The editor does not clear itself: set `value` to `[]` to start the next message.
     */
    onSubmit?: (value: PortextValue) => void
    /** Compact only: the consumer's buttons in the action bar, after the Aa toggle. */
    actions?: React.ReactNode
    /** Compact only: whether the formatting toolbar is shown, when the parent owns it. Pair it with `onFormattingVisibleChange`. */
    formattingVisible?: boolean
    /** Compact only: whether the formatting toolbar starts shown, when the editor owns it. Default `true`. */
    defaultFormattingVisible?: boolean
    /** Compact only: called when the Aa toggle shows or hides the formatting toolbar. */
    onFormattingVisibleChange?: (visible: boolean) => void
    /**
     * Whether the editor covers the page for focused writing, when the parent owns it. Pair it with
     * `onFullPageChange`. Needs `features.fullPage` (the `full` preset has it); ignored without it.
     * Since v0.6.0.
     */
    fullPage?: boolean
    /** Whether the editor starts covering the page, when the editor owns it. Default `false`. Since v0.6.0. */
    defaultFullPage?: boolean
    /** Called when the user enters or leaves full page mode, by the toolbar button or `Escape`. Since v0.6.0. */
    onFullPageChange?: (fullPage: boolean) => void
    /**
     * Whether zen mode is on, when the parent owns it. Pair it with `onZenChange`. Zen is full page
     * with every control hidden (tabs, toolbar, footer, drag handle) and an exit button that fades
     * in near the top; the floating toolbar, the slash and mention menus, and the context menu keep
     * working, and leaving it returns to the view and the page state it was entered from. Needs
     * `features.zenMode` (the `full` preset has it); ignored without it and while the editor is
     * disabled. Since v0.7.0.
     */
    zen?: boolean
    /** Whether the editor starts in zen mode, when the editor owns it. Default `false`. Since v0.7.0. */
    defaultZen?: boolean
    /** Called when the user enters or leaves zen mode, by the toolbar button, the exit button, or `Escape`. Since v0.7.0. */
    onZenChange?: (zen: boolean) => void
    /**
     * The key that enters and leaves zen mode, in ProseMirror's notation (`Mod-Shift-Enter`:
     * Command on a Mac, Control elsewhere). It works from anywhere in the editor, a code block
     * included, and the Zen mode button's tooltip shows it. `false` turns the key off. Needs
     * `features.zenMode`; does nothing while the editor is disabled. An unknown modifier name
     * throws, as `prosemirror-keymap` does. The default is the chord no browser binds in the page
     * on Chrome, Edge, Firefox, or Safari, and it avoids `Ctrl+Alt` (AltGr on many layouts) and
     * `Option` letters (they type a character). Since v0.8.0.
     */
    zenShortcut?: string | false
    /** Shown in the empty first paragraph. */
    placeholder?: string
    /** Shows the content and hides the toolbar; the text can still be selected and copied. */
    readOnly?: boolean
    /** Dims the editor and takes it out of the tab order. A `Field` that is disabled does the same. */
    disabled?: boolean
    /** The type and padding of the writing area; the toolbar stays dense. */
    size?: PortextEditorSize
    /**
     * The width of the text column in the Write and Preview views, in full page mode, and in zen:
     * `full` (default, the whole editor), `wide` (64rem), or `narrow` (44rem). A capped column is
     * centered; the Source and Output views always fill the editor. Since v0.7.0.
     */
    contentWidth?: PortextContentWidth
    /** Every string the editor renders or names, in English by default. */
    labels?: Partial<PortextEditorLabels>
    /**
     * Whether the buttons show a tooltip with their name and shortcut. `false` draws none; every
     * button keeps its `aria-label`. There are never tooltips on touch input. Default `true`.
     */
    tooltips?: boolean
    /** Milliseconds before the first tooltip opens; its neighbors then open at once. Default `700`. */
    tooltipDelay?: number
  }

type FieldRender = Extract<
  NonNullable<React.ComponentProps<typeof BaseField.Control>['render']>,
  (...args: never[]) => unknown
>

type FieldProps = Parameters<FieldRender>[0]
type FieldState = Parameters<FieldRender>[1]

interface BodyProps extends Omit<PortextEditorProps, 'disabled' | 'tooltips' | 'tooltipDelay'> {
  fieldProps: FieldProps
  fieldState: FieldState
  /** What the node views read: they render in a portal of the adapter, outside this component's tree. */
  envStore: PortextEnvStore
}

function PortextEditorBody({
  fieldProps,
  fieldState,
  envStore,
  ref,
  keyGenerator,
  onUploadImage,
  onMentionSearch,
  value,
  defaultValue,
  onChange,
  view: viewProp,
  defaultView = 'rich',
  onViewChange,
  onDegradation,
  preset = 'minimal',
  features: featureOverrides,
  onSubmit,
  actions,
  formattingVisible: formattingProp,
  defaultFormattingVisible = true,
  onFormattingVisibleChange,
  fullPage: fullPageProp,
  defaultFullPage = false,
  onFullPageChange,
  zen: zenProp,
  defaultZen = false,
  onZenChange,
  zenShortcut = 'Mod-Shift-Enter',
  placeholder,
  readOnly = false,
  size = 'medium',
  contentWidth = 'full',
  labels: labelOverrides,
  style,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby
}: BodyProps) {
  const labels = mergeLabels(defaultPortextEditorLabels, labelOverrides)
  const resolvedFeatures = resolveFeatures(preset, featureOverrides)
  // Mentions need a source: without `onMentionSearch` the feature is off.
  const features = {
    ...resolvedFeatures,
    mentions: resolvedFeatures.mentions && onMentionSearch !== undefined
  }
  const disabled = fieldState.disabled
  const editable = !readOnly && !disabled
  const [linkOpen, setLinkOpen] = React.useState(false)
  const compact = preset === 'compact'

  // The Aa toggle of the compact preset shows and hides the formatting toolbar. Every other preset
  // always shows it (a read only editor shows none).
  const [ownFormatting, setOwnFormatting] = React.useState(defaultFormattingVisible)
  const formattingVisible = formattingProp ?? ownFormatting
  const changeFormatting = (next: boolean) => {
    if (formattingProp === undefined) setOwnFormatting(next)
    onFormattingVisibleChange?.(next)
  }

  // Full page: the editor restyled in place (no remount, so the selection, the history, and the
  // focus stay), a column of body1 text, and the page behind it does not scroll.
  const [ownFullPage, setOwnFullPage] = React.useState(defaultFullPage)
  const fullPageOn = features.fullPage && !disabled && (fullPageProp ?? ownFullPage)
  const changeFullPage = (next: boolean) => {
    if (fullPageProp === undefined) setOwnFullPage(next)
    onFullPageChange?.(next)
  }

  // Zen mode sits on top of full page: the same restyle in place, with every control hidden. It
  // never writes the full page or view state, so leaving it lands where the editor came from.
  const [ownZen, setOwnZen] = React.useState(defaultZen)
  const zen = features.zenMode && !disabled && (zenProp ?? ownZen)
  const changeZen = (next: boolean) => {
    if (zenProp === undefined) setOwnZen(next)
    onZenChange?.(next)
  }
  // The key is matched the way `prosemirror-keymap` matches its own (modifier order, the shifted
  // character, and the key code fallback).
  const zenKeys = React.useMemo(
    () =>
      features.zenMode && !disabled && zenShortcut
        ? keydownHandler({ [zenShortcut]: () => true })
        : null,
    [features.zenMode, disabled, zenShortcut]
  )
  // The pointer is near the top edge, where the exit button shows.
  const [zenNear, setZenNear] = React.useState(false)

  // From here `fullPage` is the layout: the editor covers the page and the page behind is still.
  const fullPage = fullPageOn || zen
  React.useEffect(() => (fullPage ? lockPageScroll() : undefined), [fullPage])
  const toolbarShown = !readOnly && !zen && (!compact || formattingVisible)

  const className = stylex.props(
    editableMarker,
    prose.root,
    s.editable,
    fullPage ? proseSizes.large : proseSizes[size],
    fullPage ? s.fullPageColumn : portextEditorSizes[size],
    portextContentWidths[contentWidth],
    features.dragHandle && !fullPage && portextGutters[size]
  ).className

  // The slash menu keeps the focus in the writing area, so it names its highlighted option on the
  // textbox: `aria-activedescendant`, and `aria-controls` for the list it points into.
  const [slashAria, setSlashAria] = React.useState<{ active?: string; controls?: string }>({})

  // The name, description, and invalid state come from the surrounding `Field` when there is one
  // (its `FieldLabel`, `FieldDescription`, and `FieldError`); they belong on the textbox, not the frame.
  const labelledBy = fieldProps['aria-labelledby'] ?? ariaLabelledby
  const describedBy = fieldProps['aria-describedby']
  const invalid = fieldProps['aria-invalid']
  const attributes = React.useMemo(() => {
    const entries: Array<[string, string | undefined]> = [
      ['role', 'textbox'],
      ['aria-multiline', 'true'],
      ['aria-label', ariaLabel],
      ['aria-labelledby', labelledBy],
      ['aria-describedby', describedBy],
      ['aria-invalid', invalid === undefined ? undefined : String(invalid)],
      ['aria-placeholder', placeholder],
      ['aria-activedescendant', slashAria.active],
      ['aria-controls', slashAria.controls],
      ['aria-readonly', readOnly ? 'true' : undefined],
      ['aria-disabled', disabled ? 'true' : undefined],
      // The tab stop is explicit: a read only editor is still a place to read and select, and a
      // writing area that scrolls (a table wider than the column) must hold a tabbable element
      // for axe's `scrollable-region-focusable`, which does not count `contenteditable`.
      ['tabindex', disabled ? undefined : '0'],
      ['id', fieldProps.id],
      ['class', className]
    ]
    return Object.fromEntries(
      entries.filter((entry): entry is [string, string] => entry[1] !== undefined)
    )
  }, [
    ariaLabel,
    labelledBy,
    describedBy,
    invalid,
    placeholder,
    readOnly,
    disabled,
    fieldProps.id,
    className,
    slashAria.active,
    slashAria.controls
  ])

  // ── Views ────────────────────────────────────────────────────────────────────────────────
  // The full preset has a tab for each view; every other preset has Write and Preview, and plain
  // text editing is a button that swaps the writing area for the markdown (the way GitLab does).
  const fullTabs = preset === 'full'
  const hasPreview = features.previewView
  const hasSource = features.sourceView
  const hasOutput = features.outputView
  const sourceTab = fullTabs && hasSource
  const sourceButton = !fullTabs && hasSource
  const tabbed = hasPreview || sourceTab || hasOutput

  const [ownView, setOwnView] = React.useState<PortextView>(defaultView)
  const requested = viewProp ?? ownView
  // Zen shows the writing area and nothing else; the view the editor was in comes back with it.
  const current: PortextView =
    zen ||
    (requested === 'source' && !hasSource) ||
    (requested === 'preview' && !hasPreview) ||
    (requested === 'output' && !hasOutput)
      ? 'rich'
      : requested
  // What the Write tab goes back to: the writing area the user was last in.
  const lastWrite = React.useRef<'rich' | 'source'>(current === 'source' ? 'source' : 'rich')
  if (current === 'rich' || current === 'source') lastWrite.current = current
  // A switch made with the plain text button moves focus into the view it opens.
  const [handoff, setHandoff] = React.useState<PortextView | null>(null)

  const changeView = (next: PortextView) => {
    if (viewProp === undefined) setOwnView(next)
    onViewChange?.(next)
  }

  // The keys of the slash menu are decided from the view and the state that `usePortextView`
  // returns, and the view needs them to exist: a ref the menu fills in after each render.
  const menuKeys = React.useRef<PortextKeyHandler>(() => false)
  const writeArea = React.useRef<HTMLDivElement>(null)

  const keyOptions: PortextKeyOptions = { keyGenerator }

  // Images: a file that was dropped or pasted opens the dialog with it chosen (alt text is required).
  const [imageDialog, setImageDialog] = React.useState<{ open: boolean; file: File | null }>({
    open: false,
    file: null
  })
  const [embedOpen, setEmbedOpen] = React.useState(false)
  const [notice, setNotice] = React.useState<string | null>(null)
  const openDialog = (dialog: 'image' | 'embed') => {
    if (dialog === 'image') setImageDialog({ open: true, file: null })
    else setEmbedOpen(true)
  }
  const onFiles = (files: File[]) => {
    if (!editable || !features.images || !onUploadImage) return false
    const image = files.find((file) => file.type.startsWith('image/'))
    if (!image) return false
    setImageDialog({ open: true, file: image })
    return true
  }
  const nodeViews = useNodeViews()

  const { hostRef, view, state, replace, keys } = usePortextView({
    value,
    defaultValue,
    onChange,
    preset,
    features,
    placeholder,
    editable,
    attributes,
    onLink: () => {
      if (editable) setLinkOpen(true)
    },
    taskLabel: labels.taskCheckbox,
    uploadLabel: labels.imageUploading,
    paused: current === 'source',
    onSubmit: compact && onSubmit ? (submitted) => onSubmit(docToPt(submitted.doc)) : undefined,
    onKeyDown: (target, event) => menuKeys.current(target, event),
    keys: keyOptions,
    nodeViews,
    onFiles
  })

  const viewRef = useLatest(view)
  const onSubmitRef = useLatest(onSubmit)
  // The command of the Enter key, so an empty document is never sent.
  const submitFromNode = React.useCallback(
    () =>
      viewRef.current
        ? submit((submitted) => onSubmitRef.current?.(docToPt(submitted.doc)))(
            viewRef.current.state,
            viewRef.current.dispatch
          )
        : false,
    [viewRef, onSubmitRef]
  )
  const hasSubmit = compact && onSubmit !== undefined
  React.useLayoutEffect(() => {
    envStore.set({
      labels,
      editable,
      disabled,
      codeLineNumbers: features.codeLineNumbers,
      keys,
      submit: hasSubmit ? submitFromNode : null
    })
  })

  const focused = useEditorFocus(view)
  const slash = useSlashMenu({
    view,
    state,
    features,
    labels,
    editable,
    focused,
    keys,
    onOpen: openDialog
  })
  const mention = useMentionMenu({
    view,
    state,
    search: features.mentions ? onMentionSearch : undefined,
    editable,
    focused,
    keys
  })

  // What a keyboard move of a block said last, for the polite live region.
  const [moved, setMoved] = React.useState('')
  const menuAnnouncement = useMenuAnnouncement(
    slash.open || mention.open,
    slash.open
      ? labels.slashResults(slash.items.length)
      : mention.status === 'loading'
        ? ''
        : mention.status === 'failed'
          ? labels.mentionFailed
          : labels.mentionResults(mention.items.length),
    slash.open
      ? slash.items.length > 0
        ? labels.menuOption(
            labels.slashTitle(slash.items[slash.index]!.id),
            slash.index + 1,
            slash.items.length
          )
        : ''
      : mention.items.length > 0
        ? labels.menuOption(
            mention.items[mention.index]!.label,
            mention.index + 1,
            mention.items.length
          )
        : ''
  )

  // Shift+F10 and the ContextMenu key open the context menu at the caret.
  const [context, setContext] = React.useState<{ open: boolean; anchor?: ContextAnchor }>({
    open: false
  })
  const floatingBar = React.useRef<HTMLDivElement>(null)
  // A menu, a dialog, or the link form is open: they answer Escape themselves.
  const overlayOpen =
    context.open || slash.open || mention.open || linkOpen || imageDialog.open || embedOpen
  const floating = useFloatingToolbar({
    view,
    state,
    enabled: features.floatingToolbar && editable,
    focused,
    blocked: overlayOpen || current !== 'rich'
  })
  const openContextAtCaret = (target: EditorView) =>
    setContext({
      open: true,
      anchor: textAnchor(target, () => {
        const { head } = target.state.selection
        return { from: head, to: head }
      })
    })
  React.useLayoutEffect(() => {
    menuKeys.current = (target, event) => {
      if (slash.handleKeyDown(target, event) || mention.handleKeyDown(target, event)) return true
      const bare = !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.isComposing
      if (event.key === 'F10' && event.altKey && bare) {
        const bar = floating.shown
          ? floatingBar.current
          : writeArea.current?.querySelector('[role="toolbar"]')
        if (!focusToolbar(bar)) return false
        event.preventDefault()
        return true
      }
      if (event.key === 'Escape' && !event.altKey && bare && floating.shown) {
        // The first Escape puts the bar away for this selection; the text keeps the focus.
        floating.dismiss()
        event.preventDefault()
        return true
      }
      const up = event.key === 'ArrowUp'
      if (
        features.dragHandle &&
        editable &&
        !event.isComposing &&
        event.altKey &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (up || event.key === 'ArrowDown')
      ) {
        // The keymap binds the same keys; running the move here is what lets the move be said.
        if (!(up ? moveBlockUp : moveBlockDown)(target.state, target.dispatch, target)) return false
        event.preventDefault()
        const { doc, selection } = target.state
        setMoved(
          labels.blockMoved(up ? 'up' : 'down', selection.$from.index(0) + 1, doc.childCount)
        )
        return true
      }
      const key = event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)
      if (!key || !editable || event.isComposing) return false
      event.preventDefault()
      openContextAtCaret(target)
      return true
    }
  })
  const slashActive = slash.activeId ?? mention.activeId
  const slashControls = slash.open ? slash.listId : mention.activeId ? mention.listId : undefined
  React.useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setSlashAria((previous) =>
      previous.active === slashActive && previous.controls === slashControls
        ? previous
        : { active: slashActive, controls: slashControls }
    )
  }, [slashActive, slashControls])

  const empty = isDocEmpty(state.doc)
  const send = () => {
    if (view && !isDocEmpty(view.state.doc)) onSubmit?.(docToPt(view.state.doc))
    view?.focus()
  }
  const openSlash = () => {
    if (!view) return
    view.focus()
    insertSlash(view.state, view.dispatch, view)
  }

  const { session, edit } = useSourceSession({
    active: current === 'source',
    current: () => docToPt(state.doc),
    value,
    onChange,
    onDegradation,
    replace,
    keys
  })

  React.useEffect(() => {
    if (handoff === 'rich' && current === 'rich') {
      view?.focus()
      // oxlint-disable-next-line react/set-state-in-effect
      setHandoff(null)
    }
  }, [handoff, current, view])

  // The textbox of the source text is named and described as the rich one is. The `id` stays with
  // the rich textbox, which a `FieldLabel` points at; the role and multiline state are CodeMirror's own.
  const sourceAttributes = React.useMemo(() => {
    const own = new Set(['id', 'class', 'role', 'aria-multiline', 'aria-placeholder', 'tabindex'])
    return Object.fromEntries(Object.entries(attributes).filter(([name]) => !own.has(name)))
  }, [attributes])

  const preview = React.useMemo(
    () => (current === 'preview' ? docToPt(state.doc) : null),
    // The document follows `state`; it cannot change while the preview is the view in front.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [current, state]
  )

  const output = React.useMemo(
    () => (current === 'output' ? docToPt(state.doc, keys) : null),
    // The document follows `state`; it cannot change while the Output view is in front.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [current, state]
  )

  const chooseImage = (choice: PortextImageChoice) => {
    if (!view) return
    if (choice.kind === 'url') insertImageByUrl(view, choice, keys)
    else if (onUploadImage) {
      void uploadImage({
        view,
        file: choice.file,
        alt: choice.alt,
        upload: onUploadImage,
        keys,
        onFail: (file) => setNotice(labels.imageUploadFailed(file.name))
      })
    }
  }

  const frameRef = React.useRef<HTMLDivElement>(null)
  // Native listener on the frame (re-bound when `tabbed` swaps the frame element), not `onKeyDown`: a code block's or a snippet's CodeMirror editor
  // is drawn in a portal outside this component's React tree, so React never bubbles its keys to
  // the frame. `defaultPrevented` is no guard for the zen key: ProseMirror prevents every Enter
  // before it gets here. For Escape it is the guard: a menu, the floating toolbar (its Escape puts
  // it away first), or CodeMirror (collapsing a selection) has answered it already.
  const frameKey = useLatest((event: KeyboardEvent) => {
    if (event.repeat || event.isComposing) return
    if (zenKeys && view && !overlayOpen && zenKeys(view, event)) {
      event.preventDefault()
      changeZen(!zen)
      return
    }
    if (
      !fullPage ||
      event.key !== 'Escape' ||
      event.defaultPrevented ||
      overlayOpen ||
      floating.shown
    ) {
      return
    }
    event.preventDefault()
    if (zen) changeZen(false)
    else changeFullPage(false)
  })
  React.useEffect(() => {
    const frame = frameRef.current
    if (!frame) return undefined
    const onKey = (event: KeyboardEvent) => frameKey.current(event)
    frame.addEventListener('keydown', onKey)
    return () => frame.removeEventListener('keydown', onKey)
  }, [frameKey, tabbed])
  // The frame fits above the keyboard, but the line being typed can still sit at its bottom edge.
  useVisualViewport(frameRef, fullPage, tabbed, (height, previous) => {
    const editorView = viewRef.current
    if (height < previous && editorView?.hasFocus()) {
      editorView.dispatch(editorView.state.tr.scrollIntoView())
    }
  })
  React.useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        if (disabled) return
        if (current === 'rich') view?.focus()
        else if (current === 'source') {
          frameRef.current
            ?.querySelector<HTMLElement>('[data-portext="source"] .cm-content')
            ?.focus()
        }
      }
    }),
    [disabled, current, view]
  )

  const dataAttributes = Object.fromEntries(
    Object.entries(fieldProps).filter(([name]) => name.startsWith('data-'))
  )

  const degradationNames = session
    ? [...new Set(session.degradations.map(({ type }) => labels.degradationName(type)))]
    : []

  const surfaceProps = {
    size,
    resizable: preset === 'minimal'
  } as const

  const source =
    session && current === 'source' ? (
      <>
        {degradationNames.length > 0 ? (
          <div {...stylex.props(s.notice)}>
            <Alert color='warning' icon={Info} announce>
              <AlertDescription>{labels.degradationNotice(degradationNames)}</AlertDescription>
            </Alert>
          </div>
        ) : null}
        <PortextSourceView
          key={session.id}
          text={session.markdown}
          onChange={edit}
          editable={editable}
          attributes={sourceAttributes}
          focusOnOpen={handoff === 'source'}
          {...surfaceProps}
        />
      </>
    ) : null

  // The link form opens on the selected text when the floating toolbar is over it, and where the
  // top toolbar is hidden; otherwise it opens from the top toolbar's Link button.
  const textSelected = state.selection instanceof TextSelection && !state.selection.empty
  const linkOnText =
    !toolbarShown || (features.bubbleMenu && features.floatingToolbar && textSelected)

  const fullPageButton = features.fullPage ? (
    <PortextToolbarAction
      icon={fullPageOn ? Minimize2 : Maximize2}
      label={fullPageOn ? labels.fullPageExit : labels.fullPageEnter}
      disabled={disabled}
      onPress={() => changeFullPage(!fullPageOn)}
    />
  ) : null
  const zenButton = features.zenMode ? (
    <PortextToolbarAction
      icon={Focus}
      label={labels.zenEnter}
      shortcut={zenShortcut ? shortcutOf(zenShortcut) : undefined}
      disabled={disabled}
      onPress={() => changeZen(true)}
    />
  ) : null
  const endButtons =
    zenButton || fullPageButton ? (
      <>
        {zenButton}
        {fullPageButton}
      </>
    ) : null

  const write = (
    <>
      <div
        ref={writeArea}
        {...stylex.props(
          s.writeArea,
          fullPage && s.fullPageWrite,
          current !== 'rich' && s.offscreen
        )}
      >
        {toolbarShown ? (
          <PortextToolbar
            view={view}
            state={state}
            preset={preset}
            features={features}
            labels={labels}
            disabled={disabled}
            link={
              <PortextLinkControl
                view={view}
                state={state}
                labels={labels}
                disabled={disabled}
                keys={keys}
                open={linkOpen && !linkOnText}
                onOpenChange={setLinkOpen}
              />
            }
            keys={keys}
            onDialog={openDialog}
            // The compact preset has the button in its action bar, which stays when this bar is hidden.
            onMoreActions={
              editable && view && !compact ? () => openContextAtCaret(view) : undefined
            }
            end={endButtons}
            endStyle={fullPage ? s.fullPageEnd : undefined}
            style={fullPage ? s.fullPageBar : undefined}
          />
        ) : fullPage && !zen ? (
          // A read only editor has no toolbar; leaving full page by pointer or touch still needs a button.
          <Toolbar aria-label={labels.toolbar} style={[s.toolbar, s.fullPageBar]}>
            <div {...stylex.props(s.toolbarEnd, s.fullPageEnd)}>{endButtons}</div>
          </Toolbar>
        ) : null}
        {notice ? (
          <div {...stylex.props(s.notice)}>
            <Alert color='critical' icon={Info} announce inline>
              <AlertDescription>{notice}</AlertDescription>
              <AlertAction>
                <Button variant='ghost' size='xsmall' onClick={() => setNotice(null)}>
                  {labels.dismiss}
                </Button>
              </AlertAction>
            </Alert>
          </div>
        ) : null}
        <PortextContextMenu
          view={view}
          state={state}
          preset={preset}
          features={features}
          labels={labels}
          size={size}
          keys={keys}
          editable={editable}
          open={context.open}
          onOpenChange={(open) =>
            setContext((previous) => (open ? { ...previous, open } : { open }))
          }
          anchor={context.anchor}
          onLink={() => setLinkOpen(true)}
          onDialog={openDialog}
          onNotice={setNotice}
          trigger={{
            ref: hostRef,
            // A click below the last line, or in the padding, still lands in the writing area.
            onMouseDown: (event) => {
              if (event.target === event.currentTarget && editable) {
                event.preventDefault()
                view?.focus()
              }
            },
            role: 'presentation',
            style: [
              s.surface,
              surfaceProps.resizable ? s.resizable : null,
              compact ? portextCompactSizes[size] : portextSurfaceSizes[size],
              fullPage ? s.fullPageSurface : null,
              portextMenuStyles.contextTrigger
            ]
          }}
        />
        {features.dragHandle && editable && !fullPage ? (
          <PortextDragHandle view={view} state={state} area={writeArea} />
        ) : null}
        {features.stats && !zen ? <PortextStatsFooter state={state} labels={labels} /> : null}
        {compact && !readOnly && !zen ? (
          <PortextActionBar
            labels={labels}
            disabled={disabled}
            formattingVisible={formattingVisible}
            onFormattingVisibleChange={changeFormatting}
            actions={actions}
            onSlash={openSlash}
            onMoreActions={() => view && openContextAtCaret(view)}
            empty={empty}
            onSend={send}
          />
        ) : null}
      </div>
      {!sourceTab && current === 'source' ? source : null}
    </>
  )

  const menus = (
    <>
      <LiveStatus status={menuAnnouncement} announce='menu' />
      <LiveStatus status={moved} announce='move' />
      {features.slashMenu ? (
        <PortextSlashMenu view={view} menu={slash} labels={labels} size={size} />
      ) : null}
      {features.mentions ? (
        <PortextMentionMenu view={view} menu={mention} labels={labels} size={size} />
      ) : null}
      {features.tables && editable ? (
        <PortextTableMenu view={view} state={state} labels={labels} keys={keys} focused={focused} />
      ) : null}
      {features.images && editable ? (
        <PortextImageDialog
          open={imageDialog.open}
          onOpenChange={(open) => setImageDialog((previous) => ({ ...previous, open }))}
          labels={labels}
          canUpload={onUploadImage !== undefined}
          file={imageDialog.file}
          onChoose={chooseImage}
          restoreFocus={() => view?.dom ?? null}
        />
      ) : null}
      {features.embeds && editable ? (
        <PortextEmbedDialog
          open={embedOpen}
          onOpenChange={setEmbedOpen}
          labels={labels}
          onChoose={(url) => {
            if (view && insertEmbed(url, keys)(view.state, view.dispatch, view)) view.focus()
          }}
          restoreFocus={() => view?.dom ?? null}
        />
      ) : null}
      {features.bubbleMenu && editable ? (
        <PortextLinkBubble
          view={view}
          state={state}
          labels={labels}
          keys={keys}
          focused={focused}
          // The context menu is already about the link under the caret, so the bubble steps aside.
          toolbarOpen={context.open || (linkOpen && !linkOnText)}
          formOpen={linkOpen && linkOnText}
          selectionToolbar={floating.shown}
          onFormOpenChange={setLinkOpen}
        />
      ) : null}
      {features.floatingToolbar && editable ? (
        <PortextFloatingToolbar
          view={view}
          state={state}
          preset={preset}
          labels={labels}
          floating={floating}
          toolbarRef={floatingBar}
          onLink={() => setLinkOpen(true)}
        />
      ) : null}
    </>
  )

  const previewPanel =
    preview === null ? null : (
      <div
        {...stylex.props(s.previewSurface, portextSurfaceSizes[size], fullPage && s.fullPageFill)}
      >
        <div {...stylex.props(portextEditorSizes[size], portextContentWidths[contentWidth])}>
          {preview.length === 0 ? (
            <div {...stylex.props(prose.empty, proseSizes[size])}>{labels.previewEmpty}</div>
          ) : (
            <PortextViewer
              value={preview}
              size={size}
              labels={labels}
              codeLineNumbers={features.codeLineNumbers}
            />
          )}
        </div>
      </div>
    )

  const outputPanel =
    output === null ? null : (
      <div
        {...stylex.props(outputStyles.panel, portextSurfaceSizes[size], fullPage && s.fullPageFill)}
      >
        <PortextOutputView value={output} labels={labels} />
      </div>
    )

  // The label is always rendered and a container rule hides it in a narrow editor, so the button
  // is only its icon there: it keeps its name as an `aria-label` and shows it in a tooltip.
  const plainTextLabel = current === 'source' ? labels.switchToRich : labels.switchToSource
  const plainTextButton = sourceButton ? (
    <Tip
      label={plainTextLabel}
      render={
        <Button
          variant='ghost'
          size='xsmall'
          icon={FileText}
          aria-label={plainTextLabel}
          disabled={disabled || current === 'preview' || current === 'output'}
          style={s.headerAction}
          onClick={() => {
            const next = current === 'source' ? 'rich' : 'source'
            setHandoff(next)
            changeView(next)
          }}
        />
      }
    >
      <span {...stylex.props(s.headerActionLabel)}>{plainTextLabel}</span>
    </Tip>
  ) : null

  const zenExit = zen ? (
    <Tip
      label={labels.zenExit}
      render={
        <Button
          variant='ghost'
          size='xsmall'
          icon={X}
          aria-label={labels.zenExit}
          style={[s.zenExit, s.touchSquare, zenNear && s.zenExitShown]}
          onClick={() => changeZen(false)}
        />
      }
    />
  ) : null

  const frameProps = {
    ...dataAttributes,
    'data-portext': 'editor',
    ref: frameRef,
    onFocus: fieldProps.onFocus as React.FocusEventHandler<HTMLDivElement> | undefined,
    onBlur: fieldProps.onBlur as React.FocusEventHandler<HTMLDivElement> | undefined,
    // The exit button fades in while the pointer is in the top strip of the page.
    onPointerMove: zen
      ? (event: React.PointerEvent<HTMLDivElement>) =>
          setZenNear(event.clientY - event.currentTarget.getBoundingClientRect().top < zenZone)
      : undefined,
    onPointerLeave: zen ? () => setZenNear(false) : undefined,
    ...(fullPage
      ? { role: 'region', 'aria-label': zen ? labels.zenRegion : labels.fullPageRegion }
      : null),
    ...stylex.props(controlBase.root, s.frame, style, fullPage && s.fullPageFrame)
  }

  if (!tabbed) {
    return (
      <div {...frameProps}>
        {plainTextButton && !zen ? (
          <div {...stylex.props(s.header, s.headerEnd)}>{plainTextButton}</div>
        ) : null}
        {write}
        {menus}
        {zenExit}
      </div>
    )
  }

  const tab = fullTabs
    ? current === 'rich'
      ? 'write'
      : current
    : current === 'preview' || current === 'output'
      ? current
      : 'write'
  const onTab = (next: unknown) => {
    setHandoff(null)
    if (next === 'write') changeView(fullTabs ? 'rich' : lastWrite.current)
    else if (next === 'preview' || next === 'source' || next === 'output') changeView(next)
  }

  return (
    <Tabs value={tab} onValueChange={onTab} style={s.tabsRoot} render={<div {...frameProps} />}>
      <div {...stylex.props(s.header, zen && s.zenHidden)}>
        <TabsList variant='borderless' size='small' aria-label={labels.views} style={s.tabList}>
          <TabsTrigger value='write' disabled={disabled} style={s.touchTab}>
            {labels.write}
          </TabsTrigger>
          {hasPreview ? (
            <TabsTrigger value='preview' disabled={disabled} style={s.touchTab}>
              {labels.preview}
            </TabsTrigger>
          ) : null}
          {sourceTab ? (
            <TabsTrigger value='source' disabled={disabled} style={s.touchTab}>
              {labels.source}
            </TabsTrigger>
          ) : null}
          {hasOutput ? (
            <TabsTrigger value='output' disabled={disabled} style={s.touchTab}>
              {labels.output}
            </TabsTrigger>
          ) : null}
        </TabsList>
        {plainTextButton}
      </div>
      <TabsContent
        value='write'
        keepMounted
        tabIndex={-1}
        style={[s.panel, fullPage && tab === 'write' ? s.fullPagePanel : null]}
      >
        {write}
        {menus}
      </TabsContent>
      {hasPreview ? (
        <TabsContent
          value='preview'
          tabIndex={-1}
          style={[s.panel, fullPage ? s.fullPagePanel : null]}
        >
          {previewPanel}
        </TabsContent>
      ) : null}
      {sourceTab ? (
        <TabsContent
          value='source'
          tabIndex={-1}
          style={[s.panel, fullPage ? s.fullPagePanel : null]}
        >
          {source}
        </TabsContent>
      ) : null}
      {hasOutput ? (
        <TabsContent
          value='output'
          tabIndex={-1}
          style={[s.panel, fullPage ? s.fullPagePanel : null]}
        >
          {outputPanel}
        </TabsContent>
      ) : null}
      {zenExit}
    </Tabs>
  )
}

/**
 * Renders as a `Field` control: inside a `Field` the label names the textbox, the description and
 * error describe it, and `invalid` and `disabled` draw the frame as they do for an `Input`.
 * Since v0.3.0.
 */
export function PortextEditor({
  disabled,
  tooltips = true,
  tooltipDelay = 700,
  ...props
}: PortextEditorProps) {
  // The node views render in a portal that the adapter's provider owns, so they read the editor's
  // labels and access from this store, which sits above the provider.
  const [envStore] = React.useState(createEnvStore)
  return (
    <EnvContext value={envStore}>
      <ProsemirrorAdapterProvider>
        <PortextTips enabled={tooltips} delay={tooltipDelay}>
          <BaseField.Control
            disabled={disabled}
            render={(fieldProps, fieldState) => (
              <PortextEditorBody
                {...props}
                fieldProps={fieldProps}
                fieldState={fieldState}
                envStore={envStore}
              />
            )}
          />
        </PortextTips>
      </ProsemirrorAdapterProvider>
    </EnvContext>
  )
}

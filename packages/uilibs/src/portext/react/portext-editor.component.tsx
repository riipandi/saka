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
 *     <Toolbar />              the formatting toolbar (not while read only; compact: Aa shows it)
 *     <div role='textbox' />   the ProseMirror editable, drawn by `prose.stylex.ts`
 *     <DragHandle />           the grip beside a block (full)
 *     <StatsFooter />          characters, words, reading time (full)
 *     <ActionBar />            Aa, the `actions` slot, the slash button, Send (compact)
 *     <SlashMenu />            a `Command` list in a `Popover` on the `/` (compact, full)
 *     <LinkBubble />           a popover over the link under the cursor (compact, full)
 *     <PortextSourceView />    the markdown text, a CodeMirror editor
 *     <PortextViewer />        the Preview tab
 * </PortextEditor>
 */

import { Field as BaseField } from '@base-ui/react/field'
import { FileText, Info } from '@keyline-icons/react'
import { ProsemirrorAdapterProvider } from '@prosemirror-adapter/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Button } from '../../base/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../base/tabs'
import { Alert, AlertDescription } from '../../extra/alert'
import { useMediaQuery } from '../../hooks/use-media-query'
import { controlBase } from '../../styles/control.stylex'
import type { StyleProp } from '../../styles/types'
import { insertSlash } from '../core/commands'
import { docToPt } from '../core/convert'
import type { PortextMarkdownDegradation } from '../core/markdown'
import { resolveFeatures, type PortextFeatures, type PortextPreset } from '../core/presets'
import { isDocEmpty } from '../core/toolbar-state'
import type { PortextValue } from '../core/types'
import { defaultPortextEditorLabels, type PortextEditorLabels } from './labels'
import { PortextActionBar } from './menus/action-bar'
import { PortextDragHandle } from './menus/drag-handle'
import { PortextLinkBubble } from './menus/link-bubble'
import { PortextSlashMenu } from './menus/slash-menu'
import { PortextStatsFooter } from './menus/stats-footer'
import { useEditorFocus, useSlashMenu, type PortextKeyHandler } from './menus/use-slash-menu'
import {
  portextEditorSizes,
  portextEditorStyles as s,
  portextSurfaceSizes
} from './portext-editor.stylex'
import { editableMarker } from './portext-marker.stylex'
import { portextCompactSizes } from './portext-menus.stylex'
import { PortextViewer } from './portext-viewer.component'
import { prose, proseSizes } from './prose.stylex'
import { PortextSourceView } from './source-view'
import { PortextLinkControl } from './toolbar/link-popover'
import { PortextToolbar } from './toolbar/portext-toolbar'
import { PortextTips, Tip } from './toolbar/tips'
import { usePortextView } from './use-portext-view'
import { useSourceSession } from './use-source-session'

/** The editor is always named: one of `aria-label` or `aria-labelledby` is required by type. */
export type PortextEditorName =
  | { 'aria-label': string; 'aria-labelledby'?: string }
  | { 'aria-label'?: string; 'aria-labelledby': string }

export type PortextEditorSize = 'small' | 'medium' | 'large'

/**
 * What the editor shows: `rich` the formatted text, `source` its markdown, `preview` the content as
 * `PortextViewer` draws it.
 */
export type PortextView = 'rich' | 'source' | 'preview'

export type PortextEditorProps = PortextEditorName &
  StyleProp & {
    /** The Portable Text, when the parent owns it. Pair it with `onChange`. */
    value?: PortextValue
    /** The Portable Text the editor starts from, when it owns it. */
    defaultValue?: PortextValue
    /**
     * Called once per edit with the Portable Text of the result, every block and span keyed. In
     * the source view an edit is converted from the markdown at once, so it is reported there too.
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
    /** Shown in the empty first paragraph. */
    placeholder?: string
    /** Shows the content and hides the toolbar; the text can still be selected and copied. */
    readOnly?: boolean
    /** Dims the editor and takes it out of the tab order. A `Field` that is disabled does the same. */
    disabled?: boolean
    /** The type and padding of the writing area; the toolbar stays dense. */
    size?: PortextEditorSize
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
}

function PortextEditorBody({
  fieldProps,
  fieldState,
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
  placeholder,
  readOnly = false,
  size = 'medium',
  labels: labelOverrides,
  style,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby
}: BodyProps) {
  const labels = { ...defaultPortextEditorLabels, ...labelOverrides }
  const features = resolveFeatures(preset, featureOverrides)
  const disabled = fieldState.disabled
  const editable = !readOnly && !disabled
  const [linkOpen, setLinkOpen] = React.useState(false)
  const compact = preset === 'compact'

  // The Aa toggle of the compact preset shows and hides the formatting toolbar. Every other preset
  // always shows it (a read only editor shows none).
  const [ownFormatting, setOwnFormatting] = React.useState(defaultFormattingVisible)
  const formattingVisible = formattingProp ?? ownFormatting
  const toolbarShown = !readOnly && (!compact || formattingVisible)
  const changeFormatting = (next: boolean) => {
    if (formattingProp === undefined) setOwnFormatting(next)
    onFormattingVisibleChange?.(next)
  }

  const className = stylex.props(
    editableMarker,
    prose.root,
    s.editable,
    proseSizes[size],
    portextEditorSizes[size],
    features.dragHandle && s.gutter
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
      // A read only editor is still a place to read and select, so it keeps its tab stop.
      ['tabindex', readOnly && !disabled ? '0' : undefined],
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
  const sourceTab = fullTabs && hasSource
  const sourceButton = !fullTabs && hasSource
  const tabbed = hasPreview || sourceTab

  const [ownView, setOwnView] = React.useState<PortextView>(defaultView)
  const requested = viewProp ?? ownView
  const current: PortextView =
    (requested === 'source' && !hasSource) || (requested === 'preview' && !hasPreview)
      ? 'rich'
      : requested
  // What the Write tab goes back to: the writing area the user was last in.
  const lastWrite = React.useRef<'rich' | 'source'>(current === 'source' ? 'source' : 'rich')
  if (current !== 'preview') lastWrite.current = current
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

  const { hostRef, view, state, replace } = usePortextView({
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
    paused: current === 'source',
    onSubmit: compact && onSubmit ? (submitted) => onSubmit(docToPt(submitted.doc)) : undefined,
    onKeyDown: (target, event) => menuKeys.current(target, event)
  })

  const focused = useEditorFocus(view)
  const slash = useSlashMenu({ view, state, features, labels, editable, focused })
  React.useLayoutEffect(() => {
    menuKeys.current = slash.handleKeyDown
  })
  const slashActive = slash.activeId
  const slashControls = slash.open ? slash.listId : undefined
  React.useEffect(() => {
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
    replace
  })

  React.useEffect(() => {
    if (handoff === 'rich' && current === 'rich') {
      view?.focus()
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

  const write = (
    <>
      <div ref={writeArea} {...stylex.props(s.writeArea, current !== 'rich' && s.offscreen)}>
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
                open={linkOpen}
                onOpenChange={setLinkOpen}
              />
            }
          />
        ) : null}
        <div
          ref={hostRef}
          // A click below the last line, or in the padding, still lands in the writing area.
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && editable) {
              event.preventDefault()
              view?.focus()
            }
          }}
          role='presentation'
          {...stylex.props(
            s.surface,
            surfaceProps.resizable && s.resizable,
            compact ? portextCompactSizes[size] : portextSurfaceSizes[size]
          )}
        />
        {features.dragHandle && editable ? (
          <PortextDragHandle view={view} state={state} labels={labels} area={writeArea} />
        ) : null}
        {features.stats ? <PortextStatsFooter state={state} labels={labels} /> : null}
        {compact && !readOnly ? (
          <PortextActionBar
            labels={labels}
            disabled={disabled}
            formattingVisible={formattingVisible}
            onFormattingVisibleChange={changeFormatting}
            actions={actions}
            onSlash={openSlash}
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
      {features.slashMenu ? (
        <PortextSlashMenu view={view} menu={slash} labels={labels} size={size} />
      ) : null}
      {features.bubbleMenu && editable ? (
        <PortextLinkBubble
          view={view}
          state={state}
          labels={labels}
          focused={focused}
          toolbarOpen={linkOpen && toolbarShown}
          formOpen={linkOpen && !toolbarShown}
          onFormOpenChange={setLinkOpen}
        />
      ) : null}
    </>
  )

  const previewPanel =
    preview === null ? null : (
      <div {...stylex.props(s.previewSurface, portextSurfaceSizes[size], portextEditorSizes[size])}>
        {preview.length === 0 ? (
          <div {...stylex.props(prose.empty, proseSizes[size])}>{labels.previewEmpty}</div>
        ) : (
          <PortextViewer value={preview} size={size} labels={labels} />
        )}
      </div>
    )

  // Under the `medium` breakpoint the tabs and this button share one row, so the button shrinks to
  // its icon: it keeps its name as an `aria-label` and shows it in a tooltip.
  const narrow = useMediaQuery('max-medium')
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
          disabled={disabled || current === 'preview'}
          style={s.headerAction}
          onClick={() => {
            const next = current === 'source' ? 'rich' : 'source'
            setHandoff(next)
            changeView(next)
          }}
        />
      }
    >
      {narrow ? undefined : plainTextLabel}
    </Tip>
  ) : null

  const frameProps = {
    ...dataAttributes,
    'data-portext': 'editor',
    onFocus: fieldProps.onFocus as React.FocusEventHandler<HTMLDivElement> | undefined,
    onBlur: fieldProps.onBlur as React.FocusEventHandler<HTMLDivElement> | undefined,
    ...stylex.props(controlBase.root, s.frame, style)
  }

  if (!tabbed) {
    return (
      <div {...frameProps}>
        {plainTextButton ? (
          <div {...stylex.props(s.header, s.headerEnd)}>{plainTextButton}</div>
        ) : null}
        {write}
        {menus}
      </div>
    )
  }

  const tab = fullTabs
    ? current === 'rich'
      ? 'write'
      : current
    : current === 'preview'
      ? 'preview'
      : 'write'
  const onTab = (next: unknown) => {
    setHandoff(null)
    if (next === 'write') changeView(fullTabs ? 'rich' : lastWrite.current)
    else if (next === 'preview' || next === 'source') changeView(next)
  }

  return (
    <Tabs value={tab} onValueChange={onTab} style={s.tabsRoot} render={<div {...frameProps} />}>
      <div {...stylex.props(s.header)}>
        <TabsList variant='borderless' size='small' aria-label={labels.views}>
          <TabsTrigger value='write' disabled={disabled}>
            {labels.write}
          </TabsTrigger>
          {hasPreview ? (
            <TabsTrigger value='preview' disabled={disabled}>
              {labels.preview}
            </TabsTrigger>
          ) : null}
          {sourceTab ? (
            <TabsTrigger value='source' disabled={disabled}>
              {labels.source}
            </TabsTrigger>
          ) : null}
        </TabsList>
        {plainTextButton}
      </div>
      <TabsContent value='write' keepMounted tabIndex={-1} style={s.panel}>
        {write}
        {menus}
      </TabsContent>
      {hasPreview ? (
        <TabsContent value='preview' tabIndex={-1} style={s.panel}>
          {previewPanel}
        </TabsContent>
      ) : null}
      {sourceTab ? (
        <TabsContent value='source' tabIndex={-1} style={s.panel}>
          {source}
        </TabsContent>
      ) : null}
    </Tabs>
  )
}

/**
 * Renders as a `Field` control: inside a `Field` the label names the textbox, the description and
 * error describe it, and `invalid` and `disabled` draw the frame as they do for an `Input`.
 */
export function PortextEditor({
  disabled,
  tooltips = true,
  tooltipDelay = 700,
  ...props
}: PortextEditorProps) {
  return (
    <ProsemirrorAdapterProvider>
      <PortextTips enabled={tooltips} delay={tooltipDelay}>
        <BaseField.Control
          disabled={disabled}
          render={(fieldProps, fieldState) => (
            <PortextEditorBody {...props} fieldProps={fieldProps} fieldState={fieldState} />
          )}
        />
      </PortextTips>
    </ProsemirrorAdapterProvider>
  )
}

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
 *     <Toolbar />              the formatting toolbar (not while read only)
 *     <div role='textbox' />   the ProseMirror editable, drawn by `prose.stylex.ts`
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
import { controlBase } from '../../styles/control.stylex'
import type { StyleProp } from '../../styles/types'
import { docToPt } from '../core/convert'
import type { PortextMarkdownDegradation } from '../core/markdown'
import { resolveFeatures, type PortextFeatures, type PortextPreset } from '../core/presets'
import type { PortextValue } from '../core/types'
import { defaultPortextEditorLabels, type PortextEditorLabels } from './labels'
import {
  portextEditorSizes,
  portextEditorStyles as s,
  portextSurfaceSizes
} from './portext-editor.stylex'
import { editableMarker } from './portext-marker.stylex'
import { PortextViewer } from './portext-viewer.component'
import { prose, proseSizes } from './prose.stylex'
import { PortextSourceView } from './source-view'
import { PortextLinkControl } from './toolbar/link-popover'
import { PortextToolbar } from './toolbar/portext-toolbar'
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
  }

type FieldRender = Extract<
  NonNullable<React.ComponentProps<typeof BaseField.Control>['render']>,
  (...args: never[]) => unknown
>

type FieldProps = Parameters<FieldRender>[0]
type FieldState = Parameters<FieldRender>[1]

interface BodyProps extends Omit<PortextEditorProps, 'disabled'> {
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

  const className = stylex.props(
    editableMarker,
    prose.root,
    s.editable,
    proseSizes[size],
    portextEditorSizes[size]
  ).className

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
    className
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
    paused: current === 'source'
  })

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
      <div {...stylex.props(current !== 'rich' && s.offscreen)}>
        {readOnly ? null : (
          <PortextToolbar
            view={view}
            state={state}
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
        )}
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
            portextSurfaceSizes[size]
          )}
        />
      </div>
      {!sourceTab && current === 'source' ? source : null}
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

  const plainTextButton = sourceButton ? (
    <Button
      variant='ghost'
      size='xsmall'
      icon={FileText}
      disabled={disabled || current === 'preview'}
      style={s.headerAction}
      onClick={() => {
        const next = current === 'source' ? 'rich' : 'source'
        setHandoff(next)
        changeView(next)
      }}
    >
      {current === 'source' ? labels.switchToRich : labels.switchToSource}
    </Button>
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
export function PortextEditor({ disabled, ...props }: PortextEditorProps) {
  return (
    <ProsemirrorAdapterProvider>
      <BaseField.Control
        disabled={disabled}
        render={(fieldProps, fieldState) => (
          <PortextEditorBody {...props} fieldProps={fieldProps} fieldState={fieldState} />
        )}
      />
    </ProsemirrorAdapterProvider>
  )
}

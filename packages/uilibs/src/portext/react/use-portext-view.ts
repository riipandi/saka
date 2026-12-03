/* oxlint-disable no-underscore-dangle -- Portable Text fields are `_type` and `_key` */
import { EditorState } from 'prosemirror-state'
import { EditorView, type NodeViewConstructor } from 'prosemirror-view'
import * as React from 'react'
import type { PortextSubmit } from '../core/commands'
import { docToPt, ptToDoc } from '../core/convert'
import type { PortextKeyOptions } from '../core/keys'
import { portextPlugins } from '../core/plugins'
import type { PortextFeatures, PortextPreset } from '../core/presets'
import type { PortextValue } from '../core/types'
import { pasteProps, safeClipboardParser } from './paste-handler'
import { ProseTableView, proseDropCursorClass, proseMarkViews, prosePlugins } from './prose-dom'

export interface UsePortextViewOptions {
  /** The controlled value. A new value that is not the one the editor last emitted replaces the document. */
  value?: PortextValue
  /** The value the document starts from when `value` is not given. */
  defaultValue?: PortextValue
  /** Called once per transaction that changes the document, with the keyed Portable Text of the result. */
  onChange?: (value: PortextValue) => void
  preset: PortextPreset
  features: PortextFeatures
  placeholder?: string
  /** False while the editor is read only or disabled. */
  editable: boolean
  /** The attributes of the editable element: its role, name, and class. */
  attributes: Record<string, string>
  /** Mod-K: the host opens its link editor. */
  onLink: () => void
  /** The name of a task checkbox. */
  taskLabel: string
  /** The text of the placeholder of an image that is uploading. */
  uploadLabel: (name: string) => string
  /** True while another view (the markdown source) holds the content: the outside `value` waits. */
  paused?: boolean
  /** Compact: what Enter and Mod+Enter send. Without it Enter is the plain Enter. */
  onSubmit?: PortextSubmit
  /**
   * Keys the host takes before the view's keymap does (the arrows and Enter of the slash menu).
   * Return true to handle the key.
   */
  onKeyDown?: (view: EditorView, event: KeyboardEvent) => boolean
  /** The key generator every node the editor creates is keyed with; read through a ref. */
  keys: PortextKeyOptions
  /** The node views the adapter built (`@prosemirror-adapter/react`), by node type name. */
  nodeViews: Record<string, NodeViewConstructor>
  /** Files of a paste or a drop: return true to take them. */
  onFiles?: (files: File[]) => boolean
}

/** The text of a value without its keys: two values with this text and shape are the same content. */
const contentOf = (value: PortextValue) =>
  JSON.stringify(value, (key, field: unknown) => (key === '_key' ? undefined : field))

/** Whether `incoming` is what `current` (the document's own value) already says, keys aside. */
export const sameContent = (
  incoming: PortextValue,
  current: PortextValue,
  keys?: PortextKeyOptions
) => contentOf(docToPt(ptToDoc(incoming, undefined, keys), keys)) === contentOf(current)

/** Keeps the newest `value` in a ref, so a long-lived callback reads it without being recreated. */
export function useLatest<T>(value: T) {
  const ref = React.useRef(value)
  React.useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}

/**
 * Owns the `EditorView` of a `PortextEditor`.
 *
 * - The view is created once the host element exists and destroyed on unmount. The state lives in a
 *   ref as well, so a view that React mounts a second time (StrictMode runs every effect twice in
 *   development) starts from the document the first one left.
 * - Every transaction goes through `dispatchTransaction`. A transaction that changes the document
 *   calls `onChange` once, with the value of the state after the plugins ran, so every block and
 *   span already has its key (`core/plugins/keys.ts` stamps them in `appendTransaction`).
 * - The outside `value` reaches the document only when it is not what the editor last emitted. The
 *   parent that stores what `onChange` gave it passes the same array back, which is a reference
 *   comparison and no work; a parent that clones or reorders it is compared by content. Either way
 *   typing never replaces the state, so the cursor stays where it is.
 */
export function usePortextView({
  value,
  defaultValue,
  onChange,
  preset,
  features,
  placeholder,
  editable,
  attributes,
  onLink,
  taskLabel,
  uploadLabel,
  paused = false,
  onSubmit,
  onKeyDown,
  keys,
  nodeViews,
  onFiles
}: UsePortextViewOptions) {
  const hostRef = React.useRef<HTMLDivElement>(null)
  const [view, setView] = React.useState<EditorView | null>(null)
  const viewRef = React.useRef<EditorView | null>(null)
  const onChangeRef = useLatest(onChange)
  const onLinkRef = useLatest(onLink)
  const taskLabelRef = useLatest(taskLabel)
  const uploadLabelRef = useLatest(uploadLabel)
  const editableRef = useLatest(editable)
  const attributesRef = useLatest(attributes)
  const onSubmitRef = useLatest(onSubmit)
  const onKeyDownRef = useLatest(onKeyDown)
  const keysRef = useLatest(keys)
  const onFilesRef = useLatest(onFiles)
  const nodeViewsRef = useLatest(nodeViews)
  const generator = keys.keyGenerator !== undefined
  // One stable wrapper: a new function each render does not rebuild the plugins.
  const stableKeys = React.useMemo<PortextKeyOptions>(
    () => (generator ? { keyGenerator: () => keysRef.current.keyGenerator!() } : {}),
    [generator, keysRef]
  )
  const hasSubmit = onSubmit !== undefined

  // Line numbers are drawn by the node views from their env; no plugin reads them, and a new plugin
  // set redraws every node view, which would drop the selection of each code editor.
  const pluginFeatures = { ...features, codeLineNumbers: false }
  const featuresKey = JSON.stringify(pluginFeatures)
  const plugins = React.useMemo(
    () => [
      ...portextPlugins({
        preset,
        features: pluginFeatures,
        placeholder,
        dropCursorClass: proseDropCursorClass(),
        keyGenerator: stableKeys.keyGenerator,
        tableView: ProseTableView,
        onLink: () => onLinkRef.current(),
        onSubmit: hasSubmit ? (submitted) => onSubmitRef.current?.(submitted) : undefined
      }),
      ...prosePlugins({
        taskLabel: () => taskLabelRef.current,
        uploadLabel: (name) => uploadLabelRef.current(name)
      })
    ],
    // `features` is a new object every render; its content is the key.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [preset, featuresKey, placeholder, hasSubmit, stableKeys]
  )

  const [state, setState] = React.useState(() =>
    EditorState.create({
      doc: ptToDoc(value ?? defaultValue ?? [], undefined, stableKeys),
      plugins
    })
  )
  const stateRef = React.useRef(state)
  // What the document held when the editor last emitted it, or was last given it from outside.
  const lastValue = React.useRef<PortextValue | undefined>(value)

  // A layout effect, not an effect: the node views the first state makes are mounted by
  // `@prosemirror-adapter/react` through `flushSync`, which it skips only until its own provider's
  // layout effect has run, and React refuses it inside a passive effect.
  React.useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const created: EditorView = new EditorView(host, {
      state: stateRef.current,
      editable: () => editableRef.current,
      attributes: attributesRef.current,
      handleKeyDown: (target, event) => onKeyDownRef.current?.(target, event) ?? false,
      markViews: proseMarkViews(),
      nodeViews: nodeViewsRef.current,
      clipboardParser: safeClipboardParser(stateRef.current.schema),
      ...pasteProps({ keys: stableKeys, onFiles: (files) => onFilesRef.current?.(files) ?? false }),
      dispatchTransaction(transaction) {
        const next = created.state.apply(transaction)
        created.updateState(next)
        stateRef.current = next
        setState(next)
        if (transaction.docChanged) {
          const emitted = docToPt(next.doc, stableKeys)
          lastValue.current = emitted
          onChangeRef.current?.(emitted)
        }
      }
    })
    viewRef.current = created
    setView(created)
    return () => {
      created.destroy()
      viewRef.current = null
      setView(null)
    }
  }, [attributesRef, editableRef, onChangeRef, onKeyDownRef, nodeViewsRef, onFilesRef, stableKeys])

  // A new preset, feature set, or placeholder rebuilds the plugins; the document stays.
  const appliedPlugins = React.useRef(plugins)
  React.useEffect(() => {
    if (appliedPlugins.current === plugins) return
    appliedPlugins.current = plugins
    const next = stateRef.current.reconfigure({ plugins })
    stateRef.current = next
    viewRef.current?.updateState(next)
    setState(next)
  }, [plugins])

  React.useEffect(() => {
    viewRef.current?.setProps({ editable: () => editable, attributes })
  }, [editable, attributes])

  /** Replaces the document with `next`, which the editor does not report: the caller already did. */
  const replace = React.useCallback(
    (next: PortextValue) => {
      const current = viewRef.current
      if (!current) return
      lastValue.current = next
      const replaced = EditorState.create({
        doc: ptToDoc(next, undefined, stableKeys),
        plugins: current.state.plugins
      })
      stateRef.current = replaced
      current.updateState(replaced)
      setState(replaced)
    },
    [stableKeys]
  )

  React.useEffect(() => {
    const current = viewRef.current
    if (paused || value === undefined || !current || value === lastValue.current) return
    if (sameContent(value, docToPt(current.state.doc, stableKeys), stableKeys)) {
      lastValue.current = value
      return
    }
    // The new document can make node views, which the adapter mounts with `flushSync`: React
    // refuses that inside an effect, so the replacement waits for the end of the commit.
    queueMicrotask(() => replace(value))
  }, [value, paused, replace, stableKeys])

  return { hostRef, view, state, replace, keys: stableKeys }
}

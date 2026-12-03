import * as React from 'react'
import type { PortextKeyOptions } from '../../core/keys'
import type { PortextEditorLabels } from '../labels'

/**
 * What the node views need from the editor that mounted them. `@prosemirror-adapter/react` renders a
 * node view through a portal that belongs to its provider, which sits above the editor's body, so
 * a node view cannot read the body's props from React context. The body writes them here after each
 * render and a node view subscribes, so a changed label or a `readOnly` editor reaches every view.
 */
export interface PortextNodeEnv {
  labels: PortextEditorLabels
  /** False while the editor is read only or disabled. */
  editable: boolean
  /** True while the editor is disabled: its node views leave the tab order. */
  disabled: boolean
  /** Whether code editors draw line numbers (`features.codeLineNumbers`). */
  codeLineNumbers: boolean
  /** The key generator every node a node view creates is keyed with. */
  keys: PortextKeyOptions
  /**
   * Sends the message: set in a compact editor with `onSubmit`, null elsewhere. A code block runs
   * it on Mod+Enter, because its keys never reach ProseMirror's own binding. False when there is
   * nothing to send.
   */
  submit: (() => boolean) | null
}

const shallowEqual = (a: object, b: object) => {
  const right = new Map(Object.entries(b))
  const left = Object.entries(a)
  return (
    left.length === right.size &&
    left.every(([name, value]) => right.has(name) && Object.is(value, right.get(name)))
  )
}

export interface PortextEnvStore {
  get: () => PortextNodeEnv | null
  set: (next: PortextNodeEnv) => void
  subscribe: (listener: () => void) => () => void
}

export function createEnvStore(): PortextEnvStore {
  let current: PortextNodeEnv | null = null
  const listeners = new Set<() => void>()
  return {
    get: () => current,
    set(next) {
      const changed =
        !current ||
        !shallowEqual(current.labels, next.labels) ||
        current.editable !== next.editable ||
        current.disabled !== next.disabled ||
        current.codeLineNumbers !== next.codeLineNumbers ||
        current.keys.keyGenerator !== next.keys.keyGenerator ||
        current.submit !== next.submit
      if (!changed) return
      current = next
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

/**
 * Provided above the adapter's provider (`PortextEditor`), because the adapter renders every node
 * view into a portal that is a sibling of the editor body, not a child of it.
 */
export const EnvContext = React.createContext<PortextEnvStore | null>(null)

/** The editor's labels and access, for a node view. Throws outside a `PortextEditor`. */
export function useNodeEnv(): PortextNodeEnv {
  const store = React.use(EnvContext)
  if (!store) throw new Error('portext: a node view needs the editor that mounted it')
  const env = React.useSyncExternalStore(store.subscribe, store.get, store.get)
  if (!env) throw new Error('portext: the editor has not published its environment yet')
  return env
}

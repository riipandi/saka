import { dropCursor } from 'prosemirror-dropcursor'
import { gapCursor } from 'prosemirror-gapcursor'
import { history } from 'prosemirror-history'
import type { Plugin } from 'prosemirror-state'
import { portextInputRules } from '../input-rules'
import { portextKeymap, type PortextKeymapOptions } from '../keymap'
import { keyStampingPlugin } from './keys'
import { listNumberingPlugin } from './list-numbering'
import { placeholderPlugin } from './placeholder'
import { slashPlugin } from './slash'
import { statsPlugin } from './stats'

export interface PortextPluginOptions extends PortextKeymapOptions {
  placeholder?: string
}

/**
 * Every plugin an editor needs, in the order they must run: input rules and keys first (they may
 * handle the event), then history, the cursors, and the plugins that only hold state or decorate.
 * Stats and slash state are on only where the features say so.
 */
export function portextPlugins(options: PortextPluginOptions): Plugin[] {
  const { features, placeholder } = options
  const plugins: Plugin[] = [
    portextInputRules(features),
    portextKeymap(options),
    history(),
    // The line is drawn by the stylesheet (phase 6): no color here, a class as the hook.
    dropCursor({ color: false, class: 'portext-drop-cursor' }),
    gapCursor(),
    keyStampingPlugin(),
    listNumberingPlugin()
  ]
  if (placeholder) plugins.push(placeholderPlugin(placeholder))
  if (features.stats) plugins.push(statsPlugin())
  if (features.slashMenu) plugins.push(slashPlugin())
  return plugins
}

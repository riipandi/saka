import { DOMParser as PmDOMParser, type Schema, type Slice } from 'prosemirror-model'
import { CellSelection } from 'prosemirror-tables'
import type { EditorView } from 'prosemirror-view'
import type { EditorProps } from 'prosemirror-view'
import type { PortextKeyOptions } from '../core/keys'
import { pasteToSlice, plainPasteToSlice } from '../core/paste'

// How the editor takes what the clipboard and a drop hand it.
//
// ProseMirror's own HTML paste would read the editor's `data-portext` markup (a snippet, an image,
// an embed, an unknown block) from ANY page, because those are the schema's `parseDOM` rules. So:
//
// - `handlePaste` takes every paste (a text paste, an HTML paste, a markdown paste) through
//   `pasteToSlice`, which converts to Portable Text first and so obeys the schema, repair, keys, and
//   the allowlists. It returns true even when the clipboard holds nothing the schema keeps: the
//   default handler must never run.
// - `clipboardParser` is the parser ProseMirror uses for HTML it reads itself (a drop from outside,
//   a cell paste in a table). It is the schema's parser without the `data-portext` rules.
// - A copy made inside an editor keeps its atom blocks: the slice that was copied is remembered with
//   the plain text it put on the clipboard, and a paste whose HTML is ProseMirror's own (`data-pm-slice`)
//   and whose text is that text pastes the remembered slice. The remembered slice is the user's own
//   selection, never something the clipboard carried, so a page that forges the markers can at most
//   make the user paste what they copied from the editor. It is shared by every editor on the page.
// - Mod+Shift+V pastes the text of the clipboard as plain text. `handlePaste` cannot tell that key
//   from Mod+V (the event is the same), so the keydown is remembered until the paste or the key up.

let lastCopy: { slice: Slice; text: string } | null = null

/** The rules of `schema` that read the editor's own `data-portext` blocks are the ones to leave out. */
export function safeClipboardParser(schema: Schema) {
  const rules = PmDOMParser.fromSchema(schema).rules.filter(
    (rule) => !rule.tag?.includes('data-portext')
  )
  return new PmDOMParser(schema, rules)
}

export interface PasteOptions {
  keys: PortextKeyOptions
  /** Files of a paste or a drop: return true to take them (the editor opens its image dialog). */
  onFiles?: (files: File[]) => boolean
}

const remember = (view: EditorView) => {
  const slice = view.state.selection.content()
  lastCopy = { slice, text: view.serializeForClipboard(slice).text }
  return false
}

/**
 * The slice to paste for what a clipboard holds: the remembered slice for a copy made in an editor
 * (it keeps atom blocks), otherwise `pasteToSlice`. `null` when the clipboard holds nothing the
 * schema keeps.
 */
export function sliceFor(
  view: EditorView,
  { html, text }: { html: string; text: string },
  keys: PortextKeyOptions,
  plain = false
): Slice | null {
  if (plain) return plainPasteToSlice(text, view.state.schema, keys)
  const own = lastCopy !== null && html.includes('data-pm-slice') && text === lastCopy.text
  return own ? lastCopy!.slice : pasteToSlice({ html, text }, view.state.schema, keys)
}

/** Replaces the selection with `slice`, as a paste does. */
export function insertSlice(view: EditorView, slice: Slice) {
  view.dispatch(
    view.state.tr
      .replaceSelection(slice)
      .scrollIntoView()
      .setMeta('paste', true)
      .setMeta('uiEvent', 'paste')
  )
}

/**
 * Paste from the context menu: reads the clipboard through the Clipboard API (which can be refused)
 * and pastes through the same path as the keyboard; `plain` pastes its text as plain text. Returns
 * false when the browser refused.
 */
export async function pasteFromClipboard(view: EditorView, keys: PortextKeyOptions, plain = false) {
  try {
    let html = ''
    let text = ''
    if (plain) {
      text = await navigator.clipboard.readText()
    } else if (typeof navigator.clipboard.read === 'function') {
      for (const item of await navigator.clipboard.read()) {
        if (item.types.includes('text/html')) html = await (await item.getType('text/html')).text()
        if (item.types.includes('text/plain'))
          text = await (await item.getType('text/plain')).text()
      }
    } else {
      text = await navigator.clipboard.readText()
    }
    view.focus()
    const slice = sliceFor(view, { html, text }, keys, plain)
    if (slice) insertSlice(view, slice)
    return true
  } catch {
    return false
  }
}

/** The props that route paste and drop through `pasteToSlice`; give them to the `EditorView`. */
export function pasteProps({ keys, onFiles }: PasteOptions): EditorProps {
  let plainKey = false
  return {
    handleDOMEvents: {
      copy: remember,
      cut: remember,
      keydown(_view, event) {
        plainKey =
          event.shiftKey &&
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          event.key.toLowerCase() === 'v'
        return false
      },
      keyup() {
        plainKey = false
        return false
      }
    },
    handlePaste(view, event) {
      const data = event.clipboardData
      if (!data) return false
      if (view.state.selection instanceof CellSelection) return false
      event.preventDefault()
      const files = [...data.files]
      if (files.length > 0 && onFiles?.(files)) return true
      const plain = plainKey
      plainKey = false
      const slice = sliceFor(
        view,
        { html: data.getData('text/html'), text: data.getData('text/plain') },
        keys,
        plain
      )
      if (slice) insertSlice(view, slice)
      return true
    },
    handleDrop(_view, event, _slice, moved) {
      const files = [...(event.dataTransfer?.files ?? [])]
      if (moved || files.length === 0 || !onFiles) return false
      event.preventDefault()
      return onFiles(files)
    }
  }
}

import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { classOf } from '../prose-maps'
import { imageStyles } from './node-views.stylex'

// The placeholder of an image that is uploading (D10; the idea of ProseMirror's upload example). A
// widget decoration holds the place in the document: it maps through every edit, so an upload that
// finishes after the user kept typing still lands where it began. A rejected upload only removes
// the widget; no node was ever inserted.

interface Upload {
  id: object
  /** The name of the file, for the placeholder's text. */
  name: string
}

const uploadsKey = new PluginKey<DecorationSet>('portextUploads')

const classes = {
  box: () => classOf('upload-box', imageStyles.pending),
  bar: () => classOf('upload-bar', imageStyles.pendingBar),
  fill: () => classOf('upload-fill', imageStyles.pendingFill)
}

function buildWidget(text: string) {
  const box = document.createElement('div')
  box.className = classes.box()
  box.contentEditable = 'false'
  box.setAttribute('role', 'status')
  const label = document.createElement('span')
  label.textContent = text
  const bar = document.createElement('div')
  bar.className = classes.bar()
  bar.setAttribute('aria-hidden', 'true')
  const fill = document.createElement('div')
  fill.className = classes.fill()
  bar.append(fill)
  box.append(label, bar)
  return box
}

/** The plugin; `uploadLabel` names the placeholder, and is read each time one is drawn. */
export const uploadPlugin = (uploadLabel: (name: string) => string) =>
  new Plugin<DecorationSet>({
    key: uploadsKey,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, set) {
        let next = set.map(tr.mapping, tr.doc)
        const meta: { add?: { pos: number; upload: Upload }; remove?: object } | undefined =
          tr.getMeta(uploadsKey)
        const add = meta?.add
        const remove = meta?.remove
        if (add) {
          next = next.add(tr.doc, [
            Decoration.widget(add.pos, () => buildWidget(uploadLabel(add.upload.name)), {
              upload: add.upload,
              side: -1
            })
          ])
        }
        if (remove) {
          next = next.remove(next.find(undefined, undefined, (spec) => spec.upload?.id === remove))
        }
        return next
      }
    },
    props: { decorations: (state) => uploadsKey.getState(state) }
  })

/** The top-level boundary after the block that holds the cursor, where an upload will land. */
function landingOf(state: EditorState) {
  const { $to } = state.selection
  return $to.depth === 0 ? $to.pos : $to.after(1)
}

/** Starts an upload: draws its placeholder at the landing place and returns its id. */
export function startUpload(view: EditorView, name: string) {
  const id = {}
  view.dispatch(
    view.state.tr.setMeta(uploadsKey, { add: { pos: landingOf(view.state), upload: { id, name } } })
  )
  return id
}

/** Where upload `id` is now, or `null` when its placeholder is gone. */
export function uploadAt(state: EditorState, id: object) {
  const found = uploadsKey
    .getState(state)
    ?.find(undefined, undefined, (spec) => spec.upload?.id === id)[0]
  return found ? found.from : null
}

/**
 * Takes the placeholder of upload `id` away. With `image`, in the same transaction, the image takes
 * its place: it replaces the empty paragraph the placeholder follows (the line the user was on), or
 * is inserted at the placeholder. A failed upload passes no `image` and changes nothing else.
 */
export function finishUpload(view: EditorView, id: object, image?: Node) {
  const tr = view.state.tr.setMeta(uploadsKey, { remove: id })
  const pos = uploadAt(view.state, id)
  if (image && pos !== null) {
    const before = tr.doc.resolve(pos).nodeBefore
    const empty =
      before !== null &&
      before.type === view.state.schema.nodes.textblock &&
      before.content.size === 0 &&
      before.attrs.listItem == null
    tr.replaceWith(empty ? pos - before.nodeSize : pos, pos, image)
  }
  view.dispatch(tr)
}

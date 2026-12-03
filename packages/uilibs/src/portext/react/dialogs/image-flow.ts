import type { EditorView } from 'prosemirror-view'
import { insertImage } from '../../core/commands'
import { createKey, type PortextKeyOptions } from '../../core/keys'
import { isSafeImageSrc } from '../../core/safe-url'
import { finishUpload, startUpload } from '../node-views/upload-placeholder'

/**
 * What `onUploadImage` resolves to: where the picture lives, and what it knows about it.
 * Since v0.3.0.
 */
export interface PortextUploadedImage {
  url: string
  alt?: string
  width?: number
  height?: number
}

/**
 * The callback that stores a file and says where it is; `uilibs` does not know the backend.
 * Since v0.3.0.
 */
export type PortextUploadImage = (file: File) => Promise<PortextUploadedImage>

const wholePixels = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null

/** An image block for an address the user typed: inserted where the cursor is. */
export function insertImageByUrl(
  view: EditorView,
  { src, alt }: { src: string; alt: string },
  keys: PortextKeyOptions
) {
  if (insertImage({ src, alt }, keys)(view.state, view.dispatch, view)) view.focus()
}

/**
 * Uploads `file` through `upload` and inserts the image where the upload began.
 *
 * - A placeholder is drawn at once (`upload-placeholder.ts`); it follows the text through edits made
 *   while the file is on its way.
 * - The image is inserted only when `upload` resolves with a usable address. A rejection, or an
 *   address that is not `http`, `https`, or relative, removes the placeholder, inserts no node, and
 *   calls `onFail`.
 * - The alt text the user wrote wins over the one the server suggests.
 * - A placeholder that the user removed meanwhile (the editor was replaced) inserts nothing.
 */
export async function uploadImage({
  view,
  file,
  alt,
  upload,
  keys,
  onFail
}: {
  view: EditorView
  file: File
  alt: string
  upload: PortextUploadImage
  keys: PortextKeyOptions
  onFail: (file: File) => void
}) {
  const id = startUpload(view, file.name)
  try {
    const result = await upload(file)
    const url = typeof result?.url === 'string' ? result.url.trim() : ''
    if (url === '' || !isSafeImageSrc(url))
      throw new TypeError('portext: upload gave no usable url')
    if (view.isDestroyed) return
    finishUpload(
      view,
      id,
      view.state.schema.nodes.image!.create({
        src: url,
        alt: alt || result.alt || null,
        title: null,
        width: wholePixels(result.width),
        height: wholePixels(result.height),
        key: createKey(keys)
      })
    )
  } catch {
    if (!view.isDestroyed) finishUpload(view, id)
    onFail(file)
  }
}

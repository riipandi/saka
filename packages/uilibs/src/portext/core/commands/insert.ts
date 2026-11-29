import type { Node, Schema } from 'prosemirror-model'
import {
  NodeSelection,
  Selection,
  TextSelection,
  type Command,
  type EditorState,
  type Transaction
} from 'prosemirror-state'
import { matchEmbed } from '../embed'
import { randomKey } from '../keys'
import { isHttpUrl, isSafeImageSrc } from '../safe-url'
import type { PortextCalloutTone } from '../schema'

const emptyLine = (schema: Schema) => schema.nodes.textblock!.create({ key: randomKey() })

/**
 * Puts `node` into the document at the selection of `tr`, and leaves the selection where the user
 * goes on from there; null (and `tr` untouched) when no ancestor accepts the node.
 * - A cursor in an empty text block replaces that block, and an empty one follows the node.
 * - Anything else inserts the node after the block the selection ends in, and after the callout
 *   when the node is not allowed inside it (a callout holds only text blocks).
 * - A node at the end of the document gets an empty paragraph after it, so a cursor can follow.
 * - The selection goes into a callout, onto a code block (its editor takes the focus, phase 9), and
 *   after any other node.
 */
export function placeBlock(tr: Transaction, node: Node): Transaction | null {
  const { doc, selection } = tr
  const { $from, $to } = selection
  const schema = doc.type.schema
  let at: number

  const $outer = $from.depth > 0 ? doc.resolve($from.before()) : null
  const replaces =
    selection.empty &&
    $from.parent.type === schema.nodes.textblock &&
    $from.parent.content.size === 0 &&
    $outer?.parent.canReplaceWith($outer.index(), $outer.index() + 1, node.type)
  const isCallout = node.type === schema.nodes.callout
  if (replaces) {
    // The empty line the user was on becomes the node and a new empty line under it.
    at = $from.before()
    tr.replaceWith(at, $from.after(), isCallout ? [node] : [node, emptyLine(schema)])
  } else {
    let $at = $to.parent.inlineContent ? doc.resolve($to.after()) : $to
    while (!$at.parent.canReplaceWith($at.index(), $at.index(), node.type)) {
      if ($at.depth === 0) return null
      $at = doc.resolve($at.after())
    }
    at = $at.pos
    tr.insert(at, node)
  }

  const after = at + node.nodeSize
  if (after === tr.doc.content.size) tr.insert(after, emptyLine(schema))
  if (node.type === schema.nodes.callout) {
    tr.setSelection(TextSelection.create(tr.doc, at + 2))
  } else if (node.type === schema.nodes.code_block) {
    tr.setSelection(NodeSelection.create(tr.doc, at))
  } else {
    const $after = tr.doc.resolve(after)
    tr.setSelection(Selection.findFrom($after, 1, true) ?? Selection.near($after, 1))
  }
  return tr
}

const insertNode =
  (create: (state: EditorState) => Node | null): Command =>
  (state, dispatch) => {
    const node = create(state)
    const tr = node ? placeBlock(state.tr, node) : null
    if (!tr) return false
    if (dispatch) dispatch(tr.scrollIntoView())
    return true
  }

export const insertCodeBlock = ({
  language,
  code = ''
}: { language?: string; code?: string } = {}) =>
  insertNode((state) =>
    state.schema.nodes.code_block!.create({ language: language ?? null, code, key: randomKey() })
  )

export const insertDivider = (): Command =>
  insertNode((state) => state.schema.nodes.horizontal_rule!.create({ key: randomKey() }))

export interface PortextImageAttrs {
  src: string
  alt?: string | null
  title?: string | null
  width?: number | null
  height?: number | null
}

/** An image block; the `src` must be `http`, `https`, or relative, or the command is false. */
export const insertImage = ({ src, alt, title, width, height }: PortextImageAttrs): Command =>
  insertNode((state) => {
    const target = src.trim()
    if (target === '' || !isSafeImageSrc(target)) return null
    return state.schema.nodes.image!.create({
      src: target,
      alt: alt ?? null,
      title: title ?? null,
      width: width ?? null,
      height: height ?? null,
      key: randomKey()
    })
  })

/**
 * An embed block for an `http` or `https` URL. The provider comes from the allowlist (`matchEmbed`);
 * any other URL is still an embed, with no provider, and renders as a link card (D11).
 */
export const insertEmbed = (url: string): Command =>
  insertNode((state) => {
    const target = url.trim()
    if (!isHttpUrl(target)) return null
    return state.schema.nodes.embed!.create({
      url: target,
      provider: matchEmbed(target)?.provider ?? null,
      key: randomKey()
    })
  })

/** A callout with one empty paragraph, the cursor in it. */
export const insertCallout = (tone: PortextCalloutTone = 'note'): Command =>
  insertNode(({ schema }) =>
    schema.nodes.callout!.create({ tone, key: randomKey() }, emptyLine(schema))
  )

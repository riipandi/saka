import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'

/** Since v0.3.0. */
export const wordsPerMinute = 200

/** Since v0.3.0. */
export interface PortextStats {
  /** Graphemes of text, spaces included, line breaks not. */
  characters: number
  words: number
  /** Whole minutes at 200 words a minute: 0 for no words, else at least 1. */
  readingTimeMinutes: number
}

// Chinese, Japanese, and Korean text has no spaces to split on, so each character counts as a word.
const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u
const cjkEach = new RegExp(cjk.source, 'gu')
let wordSegmenter: Intl.Segmenter | undefined
let graphemeSegmenter: Intl.Segmenter | undefined

function countWords(text: string) {
  wordSegmenter ??= new Intl.Segmenter(undefined, { granularity: 'word' })
  let words = 0
  for (const { segment, isWordLike } of wordSegmenter.segment(text)) {
    if (isWordLike) words += cjk.test(segment) ? Array.from(segment).length : 1
    // Firefox's segmenter reports a Han run set between spaces ("Harry 哈利 Potter") as not
    // word-like, so a segment with CJK letters counts them whatever `isWordLike` says.
    else words += segment.match(cjkEach)?.length ?? 0
  }
  return words
}

function countCharacters(text: string) {
  graphemeSegmenter ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return [...graphemeSegmenter.segment(text.replaceAll(/[\r\n]/g, ''))].length
}

/** The text of a block that holds text: a line break reads as a space, a mention as the `@label` it shows. */
function textOf(node: Node): string {
  if (node.type.name === 'code_block') return node.attrs.code
  return node.textBetween(0, node.content.size, undefined, (leaf) =>
    leaf.type.name === 'mention' ? `@${leaf.attrs.label}` : ' '
  )
}

// A ProseMirror node never changes, and an edit keeps every block it did not touch as the same
// object, so a block is counted once however many edits follow. Without this, each keystroke would
// count the whole document again.
const counted = new WeakMap<Node, { characters: number; words: number }>()

function countsOf(node: Node) {
  let counts = counted.get(node)
  if (!counts) {
    const text = textOf(node)
    counts = { characters: countCharacters(text), words: countWords(text) }
    counted.set(node, counts)
  }
  return counts
}

/** Since v0.3.0. */
export function computeStats(doc: Node): PortextStats {
  let characters = 0
  let words = 0
  doc.descendants((node) => {
    if (!node.isTextblock && node.type.name !== 'code_block') return true
    const counts = countsOf(node)
    characters += counts.characters
    words += counts.words
    return !node.isTextblock
  })
  return {
    characters,
    words,
    readingTimeMinutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / wordsPerMinute))
  }
}

/** Since v0.3.0. */
export const statsKey = new PluginKey<PortextStats>('portextStats')

/** Keeps the stats of the document current; read them with `getStats`. Since v0.3.0. */
export const statsPlugin = (): Plugin<PortextStats> =>
  new Plugin({
    key: statsKey,
    state: {
      init: (_config, { doc }) => computeStats(doc),
      apply: (tr, stats) => (tr.docChanged ? computeStats(tr.doc) : stats)
    }
  })

/** Since v0.3.0. */
export const getStats = (state: EditorState): PortextStats =>
  statsKey.getState(state) ?? computeStats(state.doc)

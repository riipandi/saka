import { InputRule, inputRules } from 'prosemirror-inputrules'
import type { Attrs, Node } from 'prosemirror-model'
import type { Plugin } from 'prosemirror-state'
import { findWrapping } from 'prosemirror-transform'
import { noListAttrs } from './commands/blocks'
import { placeBlock } from './commands/insert'
import { createKey, type PortextKeyOptions } from './keys'
import { canonicalLanguage } from './languages'
import { decoratorMarkNames } from './pm-schema'
import type { PortextFeatures } from './presets'
import { portextCalloutTones, type PortextDecorator, type PortextList } from './schema'

// Markdown shortcuts: text typed that turns into structure or a mark. Each rule matches the text
// before the cursor plus the character just typed (which is not in the document yet), so it ends
// with `$`; a block rule starts with `^` too, so it fires only at the start of a block. Backspace
// right after a rule undoes it and leaves the typed text (`undoInputRule`, in the keymap).
//
// Every node a rule creates gets its key at once: a key stamped afterwards (`./plugins/keys`)
// would be a second transaction, and `undoInputRule` works only while the rule's is the last one.
//
// Which rules exist depends on `features`: none without `markdownShortcuts`; no task rule without
// `taskLists`; no code block rule without `codeBlocks`; no callout rule without `callouts`.

const listAttrs = (kind: PortextList, block: Node, checked = false) => ({
  style: 'normal',
  listItem: kind,
  level: typeof block.attrs.listItem === 'string' ? block.attrs.level : 1,
  checked: kind === 'task' ? checked : null
})

/** A rule that deletes the typed marker and writes `attrsOf` over the block; null leaves the text. */
function blockRule(match: RegExp, attrsOf: (match: RegExpMatchArray, block: Node) => Attrs | null) {
  return new InputRule(match, (state, matched, start, end) => {
    const $start = state.doc.resolve(start)
    const block = $start.parent
    const attrs = block.type.name === 'textblock' ? attrsOf(matched, block) : null
    if (!attrs) return null
    const tr = state.tr.delete(start, end)
    return tr.setNodeMarkup($start.before(), undefined, { ...block.attrs, ...attrs })
  })
}

/** A rule for a block that holds nothing but the marker: it becomes the node `nodeType`. */
function replaceRule(
  match: RegExp,
  nodeType: string,
  attrsOf: (match: RegExpMatchArray) => Attrs,
  options: PortextKeyOptions
) {
  return new InputRule(match, (state, matched, start, end) => {
    const $start = state.doc.resolve(start)
    const type = state.schema.nodes[nodeType]
    // Text after the cursor, or a block that is not a plain text block, is not a marker line.
    if (
      !type ||
      $start.parent.type.name !== 'textblock' ||
      $start.parent.content.size !== end - start
    ) {
      return null
    }
    const node = type.create({ ...attrsOf(matched), key: createKey(options) })
    return placeBlock(state.tr.delete(start, end), node, options)
  })
}

/**
 * `**x**`, `*x*`, `~~x~~`, and `` `x` ``: when the closing delimiter is typed, both delimiters go
 * and `x` takes the mark. The closing one is not in the document yet, only the delimiter's first
 * characters are. `x` starts with a new span key, so the rule does not leave two spans with one
 * key (and stamping afterwards would be a second transaction).
 */
function markRule(
  match: RegExp,
  decorator: PortextDecorator,
  delimiter: number,
  options: PortextKeyOptions
) {
  return new InputRule(
    match,
    (state, matched, start, end) => {
      const { marks } = state.schema
      const mark = marks[decoratorMarkNames[decorator]]!
      const spanType = marks.span!
      const text = matched[1] ?? ''
      const tr = state.tr
      if (delimiter > 1) tr.delete(end - (delimiter - 1), end)
      tr.delete(start, start + delimiter)
      tr.addMark(start, start + text.length, spanType.create({ key: createKey(options) }))
      tr.addMark(start, start + text.length, mark.create())
      // What is typed next goes after the marked text, not into it.
      return tr.removeStoredMark(mark)
    },
    { inCodeMark: false }
  )
}

/** `> [!NOTE] ` on a quote: the quote becomes a callout of that tone, holding the (now plain) block. */
function calloutRule(options: PortextKeyOptions) {
  const tones = portextCalloutTones.join('|')
  return new InputRule(
    new RegExp(String.raw`^\[!(${tones})\]\s$`, 'i'),
    (state, matched, start, end) => {
      const $start = state.doc.resolve(start)
      const block = $start.parent
      const tone = portextCalloutTones.find((name) => name === matched[1]?.toLowerCase())
      if (block.attrs.style !== 'blockquote' || !tone || $start.depth !== 1) return null
      const tr = state.tr.delete(start, end)
      tr.setNodeMarkup($start.before(), undefined, { ...block.attrs, style: 'normal' })
      const range = tr.doc.resolve($start.start()).blockRange()
      const wrapping =
        range && findWrapping(range, state.schema.nodes.callout!, { tone, key: createKey(options) })
      if (!wrapping) return null
      tr.wrap(range, wrapping)
      // A callout that ends the document gets its paragraph here, in the rule's own transaction:
      // one the trailing-node plugin appended would reset the state `undoInputRule` reads.
      if (tr.doc.lastChild?.type === state.schema.nodes.callout) {
        tr.insert(
          tr.doc.content.size,
          state.schema.nodes.textblock!.create({ key: createKey(options) })
        )
      }
      return tr
    }
  )
}

// An emphasis run starts and ends on a character that is not a space or the delimiter, so `2 * 3 * 4`
// and `a **` stay text. A single `*` and a backtick must not follow a word character or themselves.
const run = (delimiter: string) =>
  String.raw`([^\s${delimiter}](?:[^${delimiter}]*[^\s${delimiter}])?)`

/** The rules `features` allows; none when markdown shortcuts are off. Since v0.3.0. */
export function buildInputRules(
  features: PortextFeatures,
  options: PortextKeyOptions = {}
): InputRule[] {
  if (!features.markdownShortcuts) return []
  const rules: InputRule[] = [
    blockRule(/^(#{1,6})\s$/, (matched, block) => {
      const style = `h${matched[1]!.length}`
      return block.attrs.style === style ? null : { style, ...noListAttrs }
    }),
    blockRule(/^>\s$/, (_matched, block) =>
      block.attrs.style === 'blockquote' ? null : { style: 'blockquote', ...noListAttrs }
    ),
    blockRule(/^[-*]\s$/, (_matched, block) =>
      block.attrs.listItem === 'bullet' ? null : listAttrs('bullet', block)
    ),
    blockRule(/^1\.\s$/, (_matched, block) =>
      block.attrs.listItem === 'number' ? null : listAttrs('number', block)
    ),
    replaceRule(/^---$/, 'horizontal_rule', () => ({}), options)
  ]
  if (features.taskLists) {
    rules.push(
      blockRule(/^\[([ xX])\]\s$/, (matched, block) =>
        block.attrs.listItem === 'task' ? null : listAttrs('task', block, matched[1] !== ' ')
      )
    )
  }
  if (features.codeBlocks) {
    // Three backticks, an optional language, and a space: `` ```rust ``.
    rules.push(
      replaceRule(
        /^```([\w#+.-]*)\s$/,
        'code_block',
        (matched) => ({ language: matched[1] ? canonicalLanguage(matched[1]) : null }),
        options
      )
    )
  }
  if (features.callouts) rules.push(calloutRule(options))
  rules.push(
    markRule(new RegExp(String.raw`\*\*${run('*')}\*\*$`), 'strong', 2, options),
    markRule(new RegExp(String.raw`(?<![*\w])\*${run('*')}\*$`), 'em', 1, options),
    markRule(new RegExp(String.raw`~~${run('~')}~~$`), 'strike-through', 2, options),
    markRule(new RegExp(String.raw`(?<![\`\w])\`${run('`')}\`$`), 'code', 1, options)
  )
  return rules
}

/** The input rules plugin for `features`. Since v0.3.0. */
export const portextInputRules = (
  features: PortextFeatures,
  options: PortextKeyOptions = {}
): Plugin => inputRules({ rules: buildInputRules(features, options) })

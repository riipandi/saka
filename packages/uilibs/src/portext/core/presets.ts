// The features of each preset. `features` on the editor overrides
// the preset per feature; core reads the resolved object to decide which input rules, keys, and
// plugins to build, and the React layer reads it to decide which controls to mount.

/** Since v0.3.0. */
export type PortextPreset = 'minimal' | 'compact' | 'full'

/** Since v0.3.0. */
export interface PortextFeatures {
  slashMenu: boolean
  markdownShortcuts: boolean
  bubbleMenu: boolean
  stats: boolean
  dragHandle: boolean
  tables: boolean
  images: boolean
  embeds: boolean
  callouts: boolean
  codeBlocks: boolean
  taskLists: boolean
  textAlign: boolean
  subSuperscript: boolean
  sourceView: boolean
  previewView: boolean
  /** `@` opens a mention menu. Off everywhere by default: the consumer brings the search. */
  mentions: boolean
  /** An HTML, CSS, and JavaScript block. Only the `full` preset offers it, and it starts off. */
  snippets: boolean
  /** A tab that shows the generated Portable Text, read only. */
  outputView: boolean
  /**
   * A small formatting toolbar that floats above a text selection. Off in `minimal` and `compact`,
   * where the toolbar or the composer is the place for formatting. Since v0.6.0.
   */
  floatingToolbar: boolean
  /**
   * A button in the toolbar that makes the editor cover the page for focused writing, and the
   * props `fullPage`, `defaultFullPage`, and `onFullPageChange`. Off in `minimal` and `compact`.
   * Since v0.6.0.
   */
  fullPage: boolean
  /**
   * A button in the toolbar that covers the page like full page and hides every control but the
   * text, and the props `zen`, `defaultZen`, and `onZenChange`. Only the `full` preset has it on.
   * Since v0.7.0.
   */
  zenMode: boolean
  /**
   * Line numbers in the code block and in the code tabs of a snippet, and in the Preview view.
   * Off everywhere: it is how the host shows code, not part of the content. The Output view always
   * has them. Since v0.7.0.
   */
  codeLineNumbers: boolean
}

/** Since v0.3.0. */
export const portextPresetFeatures = {
  // GitHub and GitLab: a short toolbar, Write/Preview tabs, and a way to the markdown source.
  minimal: {
    slashMenu: false,
    markdownShortcuts: true,
    bubbleMenu: false,
    stats: false,
    dragHandle: false,
    tables: false,
    images: false,
    embeds: false,
    callouts: false,
    codeBlocks: true,
    taskLists: true,
    textAlign: false,
    subSuperscript: false,
    sourceView: true,
    previewView: true,
    mentions: false,
    snippets: false,
    outputView: false,
    floatingToolbar: false,
    fullPage: false,
    zenMode: false,
    codeLineNumbers: false
  },
  // Slack: formatting on top, an action bar below, and no task lists, tables, or media blocks.
  compact: {
    slashMenu: true,
    markdownShortcuts: true,
    bubbleMenu: true,
    stats: false,
    dragHandle: false,
    tables: false,
    images: false,
    embeds: false,
    callouts: false,
    codeBlocks: true,
    taskLists: false,
    textAlign: false,
    subSuperscript: false,
    sourceView: false,
    previewView: false,
    mentions: false,
    snippets: false,
    outputView: false,
    floatingToolbar: false,
    fullPage: false,
    zenMode: false,
    codeLineNumbers: false
  },
  // EmDash: everything.
  full: {
    slashMenu: true,
    markdownShortcuts: true,
    bubbleMenu: true,
    stats: true,
    dragHandle: true,
    tables: true,
    images: true,
    embeds: true,
    callouts: true,
    codeBlocks: true,
    taskLists: true,
    textAlign: true,
    subSuperscript: true,
    sourceView: true,
    previewView: true,
    mentions: false,
    snippets: false,
    outputView: false,
    floatingToolbar: true,
    fullPage: true,
    zenMode: true,
    codeLineNumbers: false
  }
} as const satisfies Record<PortextPreset, PortextFeatures>

const isFeatureName = (name: string): name is keyof PortextFeatures =>
  Object.hasOwn(portextPresetFeatures.full, name)

/**
 * The features of `preset`, with each feature in `overrides` replacing the preset's value. An
 * override that is `undefined` (a prop that was not passed) keeps the preset's value. `snippets`
 * stays off outside the `full` preset, whatever the override says. Since v0.3.0.
 */
export function resolveFeatures(
  preset: PortextPreset = 'minimal',
  overrides: Partial<PortextFeatures> = {}
): PortextFeatures {
  const features: PortextFeatures = { ...portextPresetFeatures[preset] }
  for (const [name, value] of Object.entries(overrides)) {
    if (isFeatureName(name) && value !== undefined) features[name] = value
  }
  if (preset !== 'full') features.snippets = false
  return features
}

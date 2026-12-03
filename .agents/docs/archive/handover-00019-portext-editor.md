---
status: done
created: 2026-11-30T08:48:20+07:00
plan: plan-00016-portext-editor
---

# Handover: Plan 00016 closed, PortextEditor and PortextViewer landed

## What this session did

Plan 00016 ran phases 8 to 10, with phase 9 split into 9a (core) and 9b (React), all on the local branch `feat/portext-editor`, not pushed. Phase 10 synced the agent docs. `frontend.md` gained a portext part under "UI library": the `core/` and `react/` split and its guard, flat lists, the steps to add a block type, the three presets and their features, keys, paste, the snippet security rules, and the Storybook group `Rich Editor` (D26). `architecture.md` gained records for D1, D2, D5, D7, D9, D18, D25, D28, D31, and D33, each with its rejected alternatives. `shape.md` gained the `packages/uilibs/src/portext/` row. `components.mdx` and the `# Portext` install line in `introduction.mdx` were checked against the tree and were already right. `portext.mdx` gained a `Keys` section with the `keyGenerator` example D33 asked for.

The ledger moved: `plan-00016-portext-editor.md` (status done, every phase committed) moved to `archive/`; `handover-00018-uilibs-storybook-polish.md` moved to `archive/` because this newer handover landed; `issue-00012-portext-editor-leftovers.md` was filed with two items.

## Commits (this slice)

The phase commits on `feat/portext-editor`, in order:

- `1ad73c8` feat(uilibs): add the portext Portable Text schema and core boundary
- `78d059d` feat(uilibs): convert portext values between Portable Text and ProseMirror
- `a60b9fc` feat(uilibs): add portext markdown conversion and paste
- `a04fe2d` feat(uilibs): add portext commands, keymaps, input rules, and plugins
- `d3dbad5` feat(uilibs): add portext tables
- `c47644c` feat(uilibs): add PortextEditor with the minimal preset
- `5d8e1bc` feat(uilibs): add portext source and preview views and PortextViewer
- `89bd7cf` feat(uilibs): add the portext full preset menus and the compact preset
- `3a934d0` feat(uilibs): add portext core for mentions, snippets, column widths, and key generators (phase 9a)
- `3f580a1` feat(uilibs): add portext node views for code, images, embeds, callouts, and tables (phase 9b)

The docs commit does not exist yet. The phase 10 note in the archived plan says "see the docs commit", so that commit has to be made before the note points anywhere.

Note (2026-12-03): the claim above is superseded; the docs commit is `cc975381`.

## Public API

`import { PortextEditor, PortextViewer } from 'uilibs/portext'`. The editor takes `value` or `defaultValue`, `onChange`, `view` or `defaultView` with `onViewChange`, `preset` (`minimal`, `compact`, `full`), `features`, `keyGenerator`, `onUploadImage`, `onMentionSearch`, `onSubmit`, `actions`, `formattingVisible`, `placeholder`, `readOnly`, `disabled`, `size`, `labels`, `tooltips`, `tooltipDelay`, `onDegradation`, and one of `aria-label` or `aria-labelledby`. The viewer takes `value`, `size`, `labels`, and `renderMention`. The index also exports the schema, the converters, markdown, paste, presets, embed and sanitize helpers, the commands, and the plugins.

## What stayed open / the trap

Phase 11 (final validation) is green: typecheck, lint, format, rumdl, `check-ui-docs`, `storybook:build` with `check:docs:render` (82 of 82), `just verify` (Rust 29 of 29), and `just test-ui` in Chromium (2453 passed), Firefox (2453 passed), and WebKit (2449 passed, 4 existing `skip-webkit`). The engine run found one product bug (Firefox's `Intl.Segmenter` marks a Han run between spaces as not word-like; the stats count fixed in `core/plugins/stats.ts`) and Chromium-only assumptions in tests and stories, fixed in `c798d31` without new skips. E2E is n/a (D15).

Caveats the next owner should know: a wrapped toolbar line can start indented (D34, issue-00012); `portext-nodes.test.tsx` has a 30 s timeout (`:18`); an inline snippet keeps `https` and relative `<img src>` only, as markdown images do; there is no webapp consumer yet, so the editor is not proven in a real page and the entry budget did not move.

The trap: the snippet frame and the embed frame use different sandboxes on purpose. A snippet is `allow-scripts` only, so its code has an opaque origin. An embed keeps `allow-same-origin`, because a provider's player needs its own origin. Copying the embed sandbox onto a snippet would give the author's code the page's cookies and storage.

## Next steps (from the plan's Out of scope)

- A webapp consumer and backend storage, in the next plan, with `PortextEditor` imported lazily so the entry budget holds.
- A Rust PT renderer for email or SSR, when the server must produce HTML from Portable Text.
- SolidJS bindings, when a Solid app exists; `core/` is already prepared.
- Real-time collaboration on Yjs, when there is a multi-author need; `_key` is already stable.
- Media library, emoji picker, attachments, video, audio, comments, and AI stay consumer buttons in the `actions` slot (D20). Mentions shipped (D25) and only need `onMentionSearch`.
- Document outline and focus mode.
